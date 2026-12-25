import type { AuthError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, createPlainClient } from "@/lib/supabase/admin";
import { sendSignupCode } from "@/lib/email/mailer";
import { hashSignupCode, hashTicket, newSignupCode, newTicket, signupSecretMissing } from "@/lib/auth/signup-codes";
import type { LoginInput, RegistrationDetails } from "./validation";

// The auth functions. Route handlers (and the pages) call these.

export type AuthFailure = {
  ok: false;
  status: number;
  code: string;
  message: string;
  // a problem with one form field, e.g. { phone: "..." }
  fields?: Record<string, string>;
};

export type UserSummary = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: string;
  establishmentId: string | null;
  /** false only for logins left by the old sign-up (code confirmed, form never finished) */
  registrationCompleted: boolean;
};

export type LoginResult = { ok: true; user: UserSummary } | AuthFailure;

const isProduction = process.env.NODE_ENV === "production";

function fail(status: number, code: string, message: string, fields?: Record<string, string>): AuthFailure {
  return fields ? { ok: false, status, code, message, fields } : { ok: false, status, code, message };
}

// Turns a Supabase error into a safe, friendly answer.
// Error codes come from @supabase/auth-js (lib/error-codes).
function mapAuthError(error: AuthError): AuthFailure {
  switch (error.code) {
    case "invalid_credentials":
      return fail(401, "invalid_credentials", "Invalid email or password.");
    case "email_not_confirmed":
      return fail(
        403,
        "email_not_confirmed",
        "Please confirm your email first. Enter the 6-digit code we sent you."
      );
    case "otp_expired":
      return fail(
        400,
        "invalid_code",
        "That code is wrong or has expired. Request a new one."
      );
    case "same_password":
      return fail(
        422,
        "same_password",
        "Your new password must be different from your old one."
      );
    case "weak_password":
      return fail(422, "weak_password", "That password is too weak. Try a longer or less common one.");
    case "user_already_exists":
    case "email_exists":
      return fail(
        409,
        "account_exists",
        "Could not create the account. If you already registered, try logging in."
      );
    case "signup_disabled":
      return fail(403, "signup_disabled", "Sign-ups are currently disabled.");
    case "email_address_invalid":
      return fail(400, "email_invalid", "That email address can't be used. Try another one.");
    case "email_address_not_authorized":
      return fail(
        400,
        "email_not_authorized",
        isProduction
          ? "We can't send a code to that email address right now."
          : "Supabase's built-in email service only sends to your project's team members. Set up custom SMTP in Supabase to email other addresses."
      );
    case "over_email_send_rate_limit":
      return fail(
        429,
        "email_rate_limited",
        "Too many emails were sent recently. Please wait a minute and try again."
      );
    case "over_request_rate_limit":
      return fail(429, "rate_limited", "Too many attempts. Please wait and try again.");
    case "unexpected_failure":
      console.error("[auth] Supabase reported a failure:", error.message);
      return fail(
        500,
        "account_not_created",
        isProduction
          ? "We couldn't create the account. Check your details and try again."
          : `Supabase said: ${error.message} (if this says "Database error saving new user", check migration 002 was run and see Logs > Postgres in Supabase)`
      );
    default:
      console.error("[auth] unexpected Supabase error:", error.code, error.message);
      return fail(
        error.status && error.status >= 400 ? error.status : 500,
        "auth_error",
        isProduction
          ? "Something went wrong. Please try again."
          : `Supabase said: ${error.code ?? "no code"} - ${error.message}`
      );
  }
}

async function loadProfile(
  userId: string,
  email: string | null
): Promise<UserSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, role, establishment_id, registration_completed")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    console.error("[auth] could not read profile:", error.message);
    return null;
  }
  if (!data) {
    console.error(
      "[auth] no profile row for user",
      userId,
      "- was migration 001 (the signup trigger) run?"
    );
    return null;
  }
  return {
    id: data.id,
    email,
    fullName: data.full_name,
    role: data.role,
    establishmentId: data.establishment_id,
    registrationCompleted: data.registration_completed === true && !!data.full_name,
  };
}

// ---------- Sign up ----------
// 1. sendEmailCode:        we email a 6-digit code (our own mailer, see lib/email/mailer.ts)
// 2. verifyEmailCode:      the code is right -> a ticket for the httpOnly cookie
// 3. completeRegistration: "Create account" -> only now the login and profile are saved
// Nothing is saved in auth.users or profiles before step 3 (migration 013).

export type VerifiedEmail = { ok: true; email: string; ticket: string } | AuthFailure;

function notSetUp(what: string): AuthFailure {
  console.error("[auth] sign-up is not set up:", what);
  return fail(500, "not_configured", isProduction ? "Sign-up is not available right now. Please try again later." : what);
}

// friendly answer when a migration-013 function fails
function codeDbFailure(error: { code?: string; message?: string }): AuthFailure {
  console.error("[auth] sign-up code:", error.code, error.message);
  if (error.code === "PGRST202" || error.code === "42883" || error.code === "42P01") {
    return notSetUp("The database is missing migration 013 (signup_email_codes). Run it in the Supabase SQL Editor.");
  }
  return fail(500, "server_error", "Something went wrong. Please try again.");
}

function adminOrNull() {
  try {
    return createAdminClient();
  } catch (e) {
    console.error("[auth]", e instanceof Error ? e.message : e);
    return null;
  }
}

export async function sendEmailCode(email: string): Promise<{ ok: true } | AuthFailure> {
  if (signupSecretMissing()) return notSetUp("SIGNUP_CODE_SECRET is missing in .env.local (any random text, 32+ characters).");
  const admin = adminOrNull();
  if (!admin) return notSetUp("SUPABASE_SECRET_KEY is missing in .env.local.");

  const code = newSignupCode();
  const { data, error } = await admin.rpc("signup_code_start", { p_email: email, p_code_hash: hashSignupCode(email, code) });
  if (error) return codeDbFailure(error);

  switch (data) {
    case "ok":
      break;
    case "registered": {
      const msg = "This email already has an account. Log in instead.";
      return fail(409, "already_registered", msg, { email: msg });
    }
    case "wait":
      return fail(429, "email_rate_limited", "Please wait a minute before asking for a new code.");
    case "too_many":
      return fail(429, "too_many_codes", "Too many codes were sent to this email. Try again in an hour.");
    default:
      return codeDbFailure({ message: `unexpected answer: ${String(data)}` });
  }

  const sent = await sendSignupCode(email, code);
  if (!sent.ok) {
    // let them try again right away
    await admin.rpc("signup_code_unsend", { p_email: email });
    if (sent.reason === "not_configured") return notSetUp("GMAIL_USER or GMAIL_APP_PASSWORD is missing in .env.local.");
    return fail(502, "email_not_sent", "We couldn't send the email right now. Please try again in a minute.");
  }
  return { ok: true };
}

export async function verifyEmailCode(email: string, code: string): Promise<VerifiedEmail> {
  if (signupSecretMissing()) return notSetUp("SIGNUP_CODE_SECRET is missing in .env.local (any random text, 32+ characters).");
  const admin = adminOrNull();
  if (!admin) return notSetUp("SUPABASE_SECRET_KEY is missing in .env.local.");

  const ticket = newTicket();
  const { data, error } = await admin.rpc("signup_code_check", {
    p_email: email,
    p_code_hash: hashSignupCode(email, code),
    p_ticket_hash: hashTicket(ticket),
  });
  if (error) return codeDbFailure(error);

  switch (data) {
    case "ok":
      return { ok: true, email: email.trim().toLowerCase(), ticket };
    case "wrong":
      return fail(400, "invalid_code", "That code didn't work. Check the email and try again.");
    case "expired":
    case "no_code":
      return fail(400, "code_expired", "That code has expired. Send a new code.");
    case "too_many_tries":
      return fail(429, "too_many_tries", "Too many wrong tries. Send a new code.");
    default:
      return codeDbFailure({ message: `unexpected answer: ${String(data)}` });
  }
}

// the email that a ticket (from the cookie) confirmed, or null
export async function emailForTicket(ticket: string | undefined): Promise<string | null> {
  if (!ticket) return null;
  const admin = adminOrNull();
  if (!admin) return null;
  const { data, error } = await admin.rpc("signup_ticket_email", { p_ticket_hash: hashTicket(ticket) });
  if (error) {
    console.error("[auth] signup ticket:", error.code, error.message);
    return null;
  }
  return typeof data === "string" ? data : null;
}

// "Create account": make the login, then save the details as that user.
// If saving the details fails, the login is deleted again, so nothing half-made is left.
export async function completeRegistration(input: RegistrationDetails, ticket: string | undefined): Promise<LoginResult> {
  const admin = adminOrNull();
  if (!admin) return notSetUp("SUPABASE_SECRET_KEY is missing in .env.local.");

  const email = await emailForTicket(ticket);
  if (!email) {
    return fail(401, "email_not_verified", "Your email confirmation expired. Send a new code to continue.");
  }

  const create = () =>
    admin.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName },
    });
  let created = await create();

  // an empty login from the old sign-up (code confirmed, never finished): remove it and try again
  if (created.error?.code === "email_exists" || created.error?.code === "user_already_exists") {
    const { data: oldId } = await admin.rpc("signup_unfinished_user", { p_email: email });
    if (typeof oldId !== "string") {
      return fail(409, "already_registered", "This email already has an account. Log in instead.");
    }
    const removed = await admin.auth.admin.deleteUser(oldId);
    if (removed.error) {
      console.error("[auth] could not remove unfinished login:", removed.error.message);
      return fail(500, "account_not_created", "We couldn't create the account. Please try again.");
    }
    created = await create();
  }
  if (created.error) return mapAuthError(created.error);
  const userId = created.data.user?.id;
  if (!userId) return fail(500, "account_not_created", "We couldn't create the account. Please try again.");

  const undo = async () => {
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) console.error("[auth] could not remove half-made account", userId, error.message);
  };

  // log in as the new user (no cookies) so complete_registration runs as them
  const asUser = createPlainClient();
  const signIn = await asUser.auth.signInWithPassword({ email, password: input.password });
  if (signIn.error) {
    await undo();
    return mapAuthError(signIn.error);
  }

  const isBusiness = input.accountType === "establishment";
  const { error: rpcError } = await asUser.rpc("complete_registration", {
    p_account_type: input.accountType,
    p_full_name: input.fullName,
    p_phone: input.phone,
    p_barangay: isBusiness ? null : input.barangay,
    p_address_line: isBusiness ? null : input.addressLine,
    p_business_name: isBusiness ? input.businessName : null,
    p_business_trade: isBusiness ? input.businessTrade : null,
    p_business_barangay: isBusiness ? input.businessBarangay : null,
    p_business_address_line: isBusiness ? input.businessAddressLine : null,
    p_business_phone: isBusiness ? input.businessPhone : null,
    p_permit_number: isBusiness ? input.permitNumber : null,
    p_latitude: isBusiness ? null : (input.pin?.lat ?? null),
    p_longitude: isBusiness ? null : (input.pin?.lng ?? null),
    p_business_latitude: isBusiness ? (input.businessPin?.lat ?? null) : null,
    p_business_longitude: isBusiness ? (input.businessPin?.lng ?? null) : null,
    p_municipality: isBusiness ? null : input.municipality,
    p_province: isBusiness ? null : input.province,
  });
  // done with this login either way; they log in on the login page
  await asUser.auth.signOut();
  if (rpcError) {
    await undo();
    return mapRegistrationError(rpcError.message);
  }

  // the ticket can't be used again
  const done = await admin.rpc("signup_ticket_done", { p_ticket_hash: hashTicket(ticket!) });
  if (done.error) console.error("[auth] signup_ticket_done:", done.error.message);

  const { data: row } = await admin
    .from("profiles")
    .select("full_name, role, establishment_id")
    .eq("id", userId)
    .maybeSingle();
  return {
    ok: true,
    user: {
      id: userId,
      email,
      fullName: row?.full_name ?? input.fullName,
      role: row?.role ?? (isBusiness ? "owner" : "customer"),
      establishmentId: row?.establishment_id ?? null,
      registrationCompleted: true,
    },
  };
}

// The database function raises short codes; turn them into friendly answers.
function mapRegistrationError(message: string): AuthFailure {
  // from migration 012: one number per account, PH mobiles only
  if (message.includes("profiles_phone_unique")) {
    const msg = "This number is already used by another account.";
    return fail(409, "phone_taken", msg, { phone: msg });
  }
  if (message.includes("profiles_phone_ph_mobile")) {
    const msg = "Enter a Philippine mobile number, like 0917 123 4567.";
    return fail(400, "validation_failed", msg, { phone: msg });
  }
  switch (message) {
    case "already_registered":
      return fail(409, "already_registered", "This email already has an account. Log in instead.");
    case "business_name_required":
    case "business_trade_invalid":
    case "details_required":
    case "account_type_invalid":
      return fail(400, "validation_failed", "Please check your details and try again.");
    case "pin_outside_ipil":
      return fail(400, "validation_failed", "Your business pin must be inside Ipil. Move it or remove it.");
    case "pin_invalid":
      return fail(400, "validation_failed", "The map pin is not valid. Pin it again or remove it.");
    case "not_authenticated":
      return fail(401, "email_not_verified", "Confirm your email with the code first.");
    default:
      console.error("[auth] complete_registration failed:", message);
      return fail(
        500,
        "registration_failed",
        isProduction
          ? "We couldn't save your details. Please try again."
          : `Database said: ${message} (were migrations 009 to 012 run?)`
      );
  }
}

// ---------- Forgot password ----------

// Step 1: email a reset code. Uses Supabase's "Reset password" email template,
// which must contain {{ .Token }}. Supabase only emails addresses that have an
// account, and the caller always gets the same answer, so the page cannot be
// used to find out who is registered.
export async function sendPasswordResetCode(email: string): Promise<{ ok: true } | AuthFailure> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email);
  if (error) {
    // Rate limits and bad addresses are worth showing; anything else gets the same answer.
    if (
      error.code === "over_email_send_rate_limit" ||
      error.code === "over_request_rate_limit" ||
      error.code === "email_address_invalid"
    ) {
      return mapAuthError(error);
    }
    console.error("[auth] resetPasswordForEmail failed:", error.code, error.message);
  }
  return { ok: true };
}

// Remembers, for 10 minutes, that this browser already proved the reset code.
// The code can only be used once, so without this a person who picks an
// unusable password (for example their old one) would need a new code.
const RESET_COOKIE = "esm_pw_reset";
const RESET_COOKIE_MAX_AGE = 10 * 60;

// Step 2: check the code and set the new password. A correct code signs the
// person in (Supabase uses the code up). If the new password is refused, they
// stay signed in for 10 minutes and can try another password with the same
// code; only this browser, and only for this account, can do that.
export async function resetPasswordWithCode(
  email: string,
  code: string,
  newPassword: string
): Promise<LoginResult> {
  const supabase = await createClient();
  const cookieStore = await cookies();

  // Already proved the code in this browser a moment ago?
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const alreadyVerified =
    !!claims?.sub &&
    typeof claims.email === "string" &&
    claims.email.toLowerCase() === email &&
    cookieStore.get(RESET_COOKIE)?.value === claims.sub;

  let userId: string;
  let userEmail: string | null;
  if (alreadyVerified) {
    userId = claims!.sub as string;
    userEmail = claims!.email as string;
  } else {
    const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) return mapAuthError(error);
    if (!data.user) {
      return fail(500, "verification_failed", "Could not verify the code. Please try again.");
    }
    userId = data.user.id;
    userEmail = data.user.email ?? null;
    cookieStore.set(RESET_COOKIE, userId, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      path: "/api/auth/password",
      maxAge: RESET_COOKIE_MAX_AGE,
    });
  }

  const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
  if (updateError) {
    // Keep the session and the cookie, so they can try a different password.
    const mapped = mapAuthError(updateError);
    return { ...mapped, message: `${mapped.message} Type a different password and try again.` };
  }

  cookieStore.delete({ name: RESET_COOKIE, path: "/api/auth/password" });

  const user = await loadProfile(userId, userEmail);
  if (!user) {
    await supabase.auth.signOut();
    return fail(
      500,
      "profile_unavailable",
      "Your password was changed, but your profile could not be loaded. Log in again."
    );
  }
  return { ok: true, user };
}

export async function loginUser(input: LoginInput): Promise<LoginResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error) return mapAuthError(error);

  const user = await loadProfile(data.user.id, data.user.email ?? null);
  if (!user) {
    // Signed in, but the profile is unreadable. Don't leave a half-login behind.
    await supabase.auth.signOut();
    return fail(500, "profile_unavailable", "Your account profile could not be loaded.");
  }
  return { ok: true, user };
}

export async function logoutUser(): Promise<{ ok: true } | AuthFailure> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) return mapAuthError(error);
  return { ok: true };
}

// Returns the signed-in user, or null. Uses getClaims() (verified token),
// never getSession(), on the server.
export async function getCurrentUser(): Promise<UserSummary | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;
  const email = typeof claims.email === "string" ? claims.email : null;
  return loadProfile(claims.sub, email);
}
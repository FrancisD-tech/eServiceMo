import type { AuthError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import type { LoginInput, RegistrationDetails } from "./validation";


// The auth functions. Route handlers (and the pages) call these.

export type AuthFailure = {
  ok: false;
  status: number;
  code: string;
  message: string;
};

export type UserSummary = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: string;
  establishmentId: string | null;
  /** false while someone has confirmed their email but not yet finished the form */
  registrationCompleted: boolean;
};

export type LoginResult = { ok: true; user: UserSummary } | AuthFailure;

const isProduction = process.env.NODE_ENV === "production";

function fail(status: number, code: string, message: string): AuthFailure {
  return { ok: false, status, code, message };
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

export async function sendEmailCode(email: string): Promise<{ ok: true } | AuthFailure> {
  const supabase = await createClient();

  const { data: registered, error: checkError } = await supabase.rpc("is_email_registered", {
    p_email: email,
  });
  if (checkError) {
    console.error("[auth] is_email_registered failed:", checkError.message);
    return fail(
      500,
      "check_failed",
      isProduction
        ? "Something went wrong. Please try again."
        : `Database said: ${checkError.message} (was migration 004 run?)`
    );
  }
  if (registered === true) {
    return fail(409, "already_registered", "This email is already registered. Log in instead.");
  }

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) return mapAuthError(error);
  return { ok: true };
}


export async function verifyEmailCode(
  email: string,
  code: string
): Promise<LoginResult> {
  const supabase = await createClient();

  let { data, error } = await supabase.auth.verifyOtp({
    email,
    token: code,
    type: "email",
  });

  // Supabase's docs use type "email" for codes; older sign-up tokens used
  // "signup". If the first try is rejected, try the other before giving up.
  if (error?.code === "otp_expired") {
    const retry = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "signup",
    });
    if (!retry.error) {
      data = retry.data;
      error = null;
    }
  }

  if (error) return mapAuthError(error);
  if (!data.user) {
    return fail(500, "verification_failed", "Could not verify the code. Please try again.");
  }

  const user = await loadProfile(data.user.id, data.user.email ?? null);
  if (!user) {
    await supabase.auth.signOut();
    return fail(500, "profile_unavailable", "Your account profile could not be loaded.");
  }
  return { ok: true, user };
}

// Step 3 of registration: the person has confirmed their email (they are signed
// in by the code), now they set a password and save their details.
export async function completeRegistration(
  input: RegistrationDetails
): Promise<LoginResult> {
  const supabase = await createClient();

  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError || !claims?.sub) {
    return fail(401, "email_not_verified", "Confirm your email with the 6-digit code first.");
  }
  const email = typeof claims.email === "string" ? claims.email : null;

  // Check BEFORE touching the password: an already-registered account must not
  // have its password replaced through this form.
  const existing = await loadProfile(claims.sub, email);
  if (!existing) {
    return fail(500, "profile_unavailable", "Your account profile could not be loaded.");
  }
  if (existing.registrationCompleted) {
    return fail(409, "already_registered", "This email already has an account. Log in instead.");
  }

    const { error: passwordError } = await supabase.auth.updateUser({
      password: input.password,
      data: { full_name: input.fullName },
    });
  if (passwordError) return mapAuthError(passwordError);

  const isBusiness = input.accountType === "establishment";
  const { error: rpcError } = await supabase.rpc("complete_registration", {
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
  });
  if (rpcError) return mapRegistrationError(rpcError.message);

  const user = await loadProfile(claims.sub, email);
  if (!user) {
    return fail(500, "profile_unavailable", "Your account profile could not be loaded.");
  }
  return { ok: true, user };
}

// The database function raises short codes; turn them into friendly answers.
function mapRegistrationError(message: string): AuthFailure {
  switch (message) {
    case "already_registered":
      return fail(409, "already_registered", "This email already has an account. Log in instead.");
    case "business_name_required":
    case "business_trade_invalid":
    case "details_required":
    case "account_type_invalid":
      return fail(400, "validation_failed", "Please check your details and try again.");
    case "not_authenticated":
      return fail(401, "email_not_verified", "Confirm your email with the 6-digit code first.");
    default:
      console.error("[auth] complete_registration failed:", message);
      return fail(
        500,
        "registration_failed",
        isProduction
          ? "We couldn't save your details. Please try again."
          : `Database said: ${message} (was migration 003 run?)`
      );
  }
}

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


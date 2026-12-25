import { cookies } from "next/headers";
import { failure, readJson, success } from "@/lib/http";
import { completeRegistration, logoutUser } from "@/lib/auth/service";
import { SIGNUP_TICKET_COOKIE } from "@/lib/auth/signup-codes";
import { validateRegistration } from "@/lib/auth/validation";

// POST /api/auth/complete-registration   (the email must be confirmed first: signup_ticket cookie)
// This is the "Create account" button. Only now the login and profile are saved.
//   customer:      { accountType: "customer", password, fullName, phone, barangay, addressLine, municipality, province, latitude?, longitude? }
//   establishment: { accountType: "establishment", password, fullName, phone,
//                    businessName, businessTrade, businessBarangay, businessAddressLine,
//                    businessPhone?, permitNumber, businessLatitude?, businessLongitude? }
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateRegistration(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
  }

  const ticket = (await cookies()).get(SIGNUP_TICKET_COOKIE)?.value;
  const result = await completeRegistration(input.value, ticket);
  if (!result.ok) return failure(result.status, result.code, result.message, result.fields);

  // in case an old login cookie is still there, so they log in fresh
  const out = await logoutUser();
  if (!out.ok) console.error("[register] sign out after sign up failed:", out.code);

  const res = success({ user: result.user }, 201);
  res.cookies.delete(SIGNUP_TICKET_COOKIE);
  // lets the login page fill in their email. Short life, login page only.
  if (result.user.email) {
    res.cookies.set("signup_email", result.user.email, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/login",
      maxAge: 300,
    });
  }
  return res;
}
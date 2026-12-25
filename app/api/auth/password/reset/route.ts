import { failure, readJson, success } from "@/lib/http";
import { logoutUser, resetPasswordWithCode } from "@/lib/auth/service";
import { validatePasswordReset } from "@/lib/auth/validation";

// After the change, the user is signed out and sent to the login page.
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validatePasswordReset(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
  }

  const result = await resetPasswordWithCode(input.value.email, input.value.code, input.value.password);
  if (!result.ok) return failure(result.status, result.code, result.message);

  // sign them out so they log in with the new password
  const out = await logoutUser();
  if (!out.ok) console.error("[reset] sign out after password change failed:", out.code);

  const res = success({ user: result.user });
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
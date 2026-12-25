import { failure, success } from "@/lib/http";
import { logoutUser } from "@/lib/auth/service";
import { SIGNUP_TICKET_COOKIE } from "@/lib/auth/signup-codes";

// POST /api/auth/logout
// Also forgets a confirmed sign-up email (used by "Change email" on the sign-up page).
export async function POST() {
  const result = await logoutUser();
  if (!result.ok) return failure(result.status, result.code, result.message);
  const res = success({ message: "Logged out." });
  res.cookies.delete(SIGNUP_TICKET_COOKIE);
  return res;
}
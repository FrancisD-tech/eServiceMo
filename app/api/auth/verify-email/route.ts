import { failure, readJson, success } from "@/lib/http";
import { verifyEmailCode } from "@/lib/auth/service";
import { SIGNUP_TICKET_COOKIE, ticketCookieOptions } from "@/lib/auth/signup-codes";
import { validateVerifyCode } from "@/lib/auth/validation";

// POST /api/auth/verify-email   { email, code }
// Right code: sets the signup_ticket cookie (1 hour). No account is made yet.
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateVerifyCode(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please check the code and try again.", input.errors);
  }

  const result = await verifyEmailCode(input.value.email, input.value.code);
  if (!result.ok) return failure(result.status, result.code, result.message);

  const res = success({ email: result.email });
  res.cookies.set(SIGNUP_TICKET_COOKIE, result.ticket, ticketCookieOptions());
  return res;
}
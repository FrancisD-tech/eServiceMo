import { failure, readJson, success } from "@/lib/http";
import { sendEmailCode } from "@/lib/auth/service";
import { validateEmailOnly } from "@/lib/auth/validation";

// POST /api/auth/send-code   { email }
// Emails a 6-digit sign-up code (works 10 minutes). Use it again to send a new one,
// up to once a minute and 5 times an hour. No account is made here.
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateEmailOnly(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Enter a valid email address.", input.errors);
  }

  const result = await sendEmailCode(input.value.email);
  if (!result.ok) return failure(result.status, result.code, result.message, result.fields);

  return success({ message: "We sent a 6-digit code to your email." });
}
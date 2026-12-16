import { failure, readJson, success } from "@/lib/http";
import { sendPasswordResetCode } from "@/lib/auth/service";
import { validateEmailOnly } from "@/lib/auth/validation";

// POST /api/auth/password/send-code   { email }
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateEmailOnly(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Enter a valid email address.", input.errors);
  }

  const result = await sendPasswordResetCode(input.value.email);
  if (!result.ok) return failure(result.status, result.code, result.message);

  // Same answer whether or not the email has an account.
  return success({ message: "If an account uses this email, we sent it a reset code." });
}
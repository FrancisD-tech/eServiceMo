import { failure, readJson, success } from "@/lib/http";
import { verifyEmailCode } from "@/lib/auth/service";
import { validateVerifyCode } from "@/lib/auth/validation";

// POST /api/auth/verify-email   { email, code }
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateVerifyCode(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please check the code and try again.", input.errors);
  }

  const result = await verifyEmailCode(input.value.email, input.value.code);
  if (!result.ok) return failure(result.status, result.code, result.message);

  return success({ user: result.user });
}
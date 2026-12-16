import { failure, readJson, success } from "@/lib/http";
import { resetPasswordWithCode } from "@/lib/auth/service";
import { validatePasswordReset } from "@/lib/auth/validation";

// POST /api/auth/password/reset   { email, code, password }
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validatePasswordReset(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
  }

  const result = await resetPasswordWithCode(input.value.email, input.value.code, input.value.password);
  if (!result.ok) return failure(result.status, result.code, result.message);

  return success({ user: result.user });
}
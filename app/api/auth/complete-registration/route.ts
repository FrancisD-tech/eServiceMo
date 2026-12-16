import { failure, readJson, success } from "@/lib/http";
import { completeRegistration } from "@/lib/auth/service";
import { validateRegistration } from "@/lib/auth/validation";

// POST /api/auth/complete-registration   (must be signed in by the email code first)
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateRegistration(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
  }

  const result = await completeRegistration(input.value);
  if (!result.ok) return failure(result.status, result.code, result.message);

  return success({ user: result.user }, 201);
}
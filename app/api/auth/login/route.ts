import { failure, readJson, success } from "@/lib/http";
import { loginUser } from "@/lib/auth/service";
import { validateLogin } from "@/lib/auth/validation";

// POST /api/auth/login   { email, password }
export async function POST(request: Request) {
  const parsedBody = await readJson(request);
  if (!parsedBody.ok) return parsedBody.response;

  const input = validateLogin(parsedBody.body);
  if (!input.ok) {
    return failure(400, "validation_failed", "Please fix the highlighted fields.", input.errors);
  }

  const result = await loginUser(input.value);
  if (!result.ok) return failure(result.status, result.code, result.message);

  return success({ user: result.user });
}
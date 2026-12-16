import { NextResponse } from "next/server";
import type { FieldErrors } from "@/lib/auth/validation";

export function success<T extends Record<string, unknown>>(
  data: T,
  status = 200
) {
  return NextResponse.json({ ok: true, ...data }, { status });
}

export function failure(
  status: number,
  code: string,
  message: string,
  fields?: FieldErrors
) {
  return NextResponse.json(
    { ok: false, error: { code, message, ...(fields ? { fields } : {}) } },
    { status }
  );
}


export async function readJson(
  request: Request
): Promise<{ ok: true; body: unknown } | { ok: false; response: NextResponse }> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return {
      ok: false,
      response: failure(
        415,
        "unsupported_media_type",
        "Send the request as JSON (Content-Type: application/json)."
      ),
    };
  }
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return {
      ok: false,
      response: failure(400, "invalid_json", "The request body is not valid JSON."),
    };
  }
}
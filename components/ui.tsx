// Shared class names for form controls and buttons on the signed-in pages.
export const inputClass =
  "mt-1 block min-h-11 w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)]";

export const primaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--ink)] px-5 font-medium text-white " +
  "hover:bg-[var(--ink-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButton =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--ink)] bg-white px-5 font-medium " +
  "hover:bg-[var(--glass)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export const dangerButton =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--danger)] bg-white px-5 font-medium text-[var(--danger)] " +
  "hover:bg-[var(--pink)]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export type ApiResult = {
  ok?: boolean;
  message?: string;
  error?: { code?: string; message?: string; fields?: Record<string, string> };
};

// fetch + JSON, never throws.
export async function sendJson(method: string, path: string, body: unknown): Promise<{ status: number; json: ApiResult | null }> {
  try {
    const res = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let json: ApiResult | null = null;
    try {
      json = await res.json();
    } catch {}
    return { status: res.status, json };
  } catch {
    return { status: 0, json: { ok: false, error: { message: "Could not reach the server. Check your connection and try again." } } };
  }
}

export function FieldError({ id, text }: { id: string; text?: string }) {
  if (!text) return null;
  return (
    <p id={id} className="mt-1 text-sm font-medium text-[var(--danger)]">
      {text}
    </p>
  );
}
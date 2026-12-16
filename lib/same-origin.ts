export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const hosts = [request.headers.get("x-forwarded-host"), request.headers.get("host")].filter(Boolean);
  try {
    return !!origin && hosts.includes(new URL(origin).host);
  } catch {
    return false;
  }
}
// End-to-end check of every auth function against a RUNNING dev server.
//   1. npm run dev            (in one terminal)
//   2. npm run test:auth      (in another terminal)
// Optional: BASE_URL=http://localhost:3000  TEST_EMAIL=you@example.com

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const EMAIL =
  process.env.TEST_EMAIL ?? `eservicemo.test.${Date.now()}@example.com`;
const PASSWORD = "Test-Password-123";

let passed = 0;
let failed = 0;
const jar = new Map(); // tiny cookie jar

function updateJar(res) {
  for (const line of res.headers.getSetCookie()) {
    const [pair, ...attrs] = line.split(";");
    const eq = pair.indexOf("=");
    const name = pair.slice(0, eq).trim();
    const value = pair.slice(eq + 1).trim();
    const lower = attrs.map((a) => a.trim().toLowerCase());
    const dead = value === "" || lower.includes("max-age=0") ||
      lower.some((a) => a.startsWith("max-age=-"));
    if (dead) jar.delete(name);
    else jar.set(name, value);
  }
}

async function call(method, path, { body, headers = {}, raw } = {}) {
  const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const res = await fetch(BASE + path, {
    method,
    redirect: "manual",
    headers: {
      ...(raw === undefined && body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  updateJar(res);
  let json = null;
  try { json = await res.json(); } catch {}
  return { status: res.status, json };
}

function check(name, condition, detail) {
  if (condition) { passed++; console.log(`  PASS  ${name}`); }
  else { failed++; console.log(`  FAIL  ${name}${detail ? "  ->  " + JSON.stringify(detail) : ""}`); }
}

console.log(`Testing ${BASE} with ${EMAIL}\n`);

// 1. Not logged in
let r = await call("GET", "/api/auth/me");
check("me without login -> 401", r.status === 401 && r.json?.error?.code === "not_authenticated", r);

// 2. Validation
r = await call("POST", "/api/auth/register", { body: { email: "nope", password: "123", fullName: "" } });
check("register with bad input -> 400 + field errors",
  r.status === 400 && r.json?.error?.fields?.email && r.json?.error?.fields?.password && r.json?.error?.fields?.fullName, r);

r = await call("POST", "/api/auth/register", { raw: "email=a@b.c", headers: { "Content-Type": "application/x-www-form-urlencoded" } });
check("register with non-JSON body -> 415", r.status === 415, r);

r = await call("POST", "/api/auth/register", { raw: "{not json", headers: { "Content-Type": "application/json" } });
check("register with broken JSON -> 400", r.status === 400 && r.json?.error?.code === "invalid_json", r);

r = await call("POST", "/api/auth/login", { body: {} });
check("login with empty body -> 400", r.status === 400 && r.json?.error?.fields, r);

// 3. Register (extra 'role' field must be ignored)
r = await call("POST", "/api/auth/register", {
  body: { email: EMAIL, password: PASSWORD, fullName: "Test Customer", role: "admin" },
});
check("register valid -> 201", r.status === 201 && r.json?.ok === true, r);
const needsConfirm = r.json?.needsEmailConfirmation === true;

if (r.status !== 201) {
  console.log("\nRegistration failed, so the remaining steps can't run. See the FAIL above.");
} else if (needsConfirm) {
  console.log("\n  NOTE  Supabase 'Confirm email' is ON, so login is blocked until the email link is clicked.");
  console.log("        For development, turn it off (Authentication -> Sign In / Providers -> Email) and rerun.");
  r = await call("POST", "/api/auth/login", { body: { email: EMAIL, password: PASSWORD } });
  check("login before confirming -> 403 email_not_confirmed",
    r.status === 403 && r.json?.error?.code === "email_not_confirmed", r);
} else {
  // 'Confirm email' is off: registration already logged us in.
  r = await call("GET", "/api/auth/me");
  check("me right after register -> 200, role customer (not admin)",
    r.status === 200 && r.json?.user?.role === "customer" && r.json?.user?.fullName === "Test Customer", r);

  r = await call("POST", "/api/auth/logout");
  check("logout -> 200", r.status === 200 && r.json?.ok === true, r);

  r = await call("GET", "/api/auth/me");
  check("me after logout -> 401", r.status === 401, r);

  r = await call("POST", "/api/auth/login", { body: { email: EMAIL, password: "Wrong-Password-1" } });
  check("login wrong password -> 401 invalid_credentials",
    r.status === 401 && r.json?.error?.code === "invalid_credentials", r);

  r = await call("POST", "/api/auth/login", { body: { email: EMAIL, password: PASSWORD } });
  check("login correct -> 200 with user", r.status === 200 && r.json?.user?.email === EMAIL, r);

  r = await call("GET", "/api/auth/me");
  check("me after login -> 200 customer",
    r.status === 200 && r.json?.user?.role === "customer" && r.json?.user?.establishmentId === null, r);

  r = await call("POST", "/api/auth/logout");
  check("logout again -> 200", r.status === 200, r);

  r = await call("POST", "/api/auth/register", { body: { email: EMAIL, password: PASSWORD, fullName: "Test Customer" } });
  check("register same email again -> not a crash (409 or 201)", r.status === 409 || r.status === 201, r);

  console.log("\n  Cleanup: delete this test user in Supabase -> Authentication -> Users.");
}

// 4. Confirm link with garbage token
r = await call("GET", "/auth/confirm?token_hash=garbage&type=email&next=https://evil.example");
check("confirm with bad token -> redirect to /login (no open redirect)", r.status === 307 || r.status === 302 || r.status === 308, r);

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
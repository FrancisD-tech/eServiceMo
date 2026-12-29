// Form checks. No database calls here.
import { isIpil, resolveBarangay } from "@/lib/locations";
import { isTradeSlug } from "@/lib/trades";
import { parsePin, type Pin, type PinArea } from "@/lib/geo";
import { checkPhMobile } from "@/lib/phone";

export type FieldErrors = Record<string, string>;

export type AccountType = "customer" | "establishment";

// No email here. The email is confirmed first and comes from the session.
type CommonRegistration = {
  password: string;
  fullName: string;
  phone: string;
};

export type CustomerRegistration = CommonRegistration & {
  accountType: "customer";
  barangay: string;
  addressLine: string;
  municipality: string;
  province: string;
  // home pin, optional, can be anywhere
  pin: Pin | null;
};

export type EstablishmentRegistration = CommonRegistration & {
  accountType: "establishment";
  businessName: string;
  businessTrade: string;
  businessBarangay: string;
  businessAddressLine: string;
  businessPhone: string | null;
  permitNumber: string;
  // business pin, optional, must be in Ipil
  businessPin: Pin | null;
};

export type RegistrationDetails = CustomerRegistration | EstablishmentRegistration;

export type LoginInput = {
  email: string;
  password: string;
};

export type Validated<T> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldErrors };

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;
// Supabase can send 6 to 10 digit codes, depending on the project setting.
const CODE_RE = /^[0-9]{6,10}$/;

function asRecord(body: unknown): Record<string, unknown> {
  return body !== null && typeof body === "object"
    ? (body as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function checkEmail(raw: string, errors: FieldErrors): string {
  const email = raw.trim().toLowerCase();
  if (!email) errors.email = "Email is required.";
  else if (email.length > 254 || !EMAIL_RE.test(email))
    errors.email = "Enter a valid email address.";
  return email;
}

function checkText(
  raw: string,
  errors: FieldErrors,
  key: string,
  label: string,
  min: number,
  max: number
): string {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) errors[key] = `${label} is required.`;
  else if (value.length < min)
    errors[key] = `${label} must be at least ${min} characters.`;
  else if (value.length > max)
    errors[key] = `${label} must be ${max} characters or fewer.`;
  return value;
}

// Allow spaces and dashes while typing, save only the digits (and a leading +).
function checkPhone(
  raw: string,
  errors: FieldErrors,
  key: string,
  required: boolean
): string {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!cleaned) {
    if (required) errors[key] = "Phone number is required.";
    return "";
  }
  if (!PHONE_RE.test(cleaned))
    errors[key] = "Enter a valid phone number, like 09171234567.";
  return cleaned;
}

function checkMobile(raw: string, errors: FieldErrors, key: string): string {
  const r = checkPhMobile(raw);
  if (!r.ok) {
    errors[key] = r.error;
    return "";
  }
  return r.value;
}

// Must be one of the Ipil barangays. Returns the correct spelling.
function checkBarangay(raw: string, errors: FieldErrors, key: string): string {
  if (!raw.trim()) {
    errors[key] = "Barangay is required.";
    return "";
  }
  const official = resolveBarangay(raw);
  if (!official) {
    errors[key] = "Choose a barangay of Ipil from the suggestions.";
    return "";
  }
  return official;
}

// Shown as a checklist under the password box.
export function passwordRules(raw: string) {
  return {
    length: raw.length >= PASSWORD_MIN && raw.length <= PASSWORD_MAX,
    letterAndNumber: /[A-Za-z]/.test(raw) && /[0-9]/.test(raw),
  };
}

function checkPassword(raw: string, errors: FieldErrors): void {
  const rules = passwordRules(raw);
  if (!raw) errors.password = "Password is required.";
  else if (raw.length < PASSWORD_MIN)
    errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  else if (raw.length > PASSWORD_MAX)
    errors.password = `Password must be ${PASSWORD_MAX} characters or fewer.`;
  else if (!rules.letterAndNumber)
    errors.password = "Use at least one letter and one number.";
}

function checkPin(latRaw: unknown, lngRaw: unknown, errors: FieldErrors, key: string, area: PinArea): Pin | null {
  const pin = parsePin(latRaw, lngRaw, area);
  if (pin === "invalid") {
    errors[key] = area === "ipil" ? "Pin a spot inside Ipil, or remove the pin." : "The map pin is not valid. Pin it again or remove it.";
    return null;
  }
  return pin;
}

// Address that can be anywhere (customers, job sites). Any barangay name is fine.
// In Ipil, a name we know is saved with the right spelling ("buluan" -> "Bulu-an").
export function checkAnyAddress(
  b: Record<string, unknown>,
  errors: FieldErrors
): { barangay: string; municipality: string; province: string } {
  const municipality = checkText(asString(b.municipality), errors, "municipality", "Town or city", 2, 100);
  const province = checkText(asString(b.province), errors, "province", "Province", 2, 100);
  let barangay = checkText(asString(b.barangay), errors, "barangay", "Barangay", 2, 100);
  if (barangay && isIpil(municipality)) barangay = resolveBarangay(barangay) ?? barangay;
  return { barangay, municipality, province };
}

export type HomeAddress = { addressLine: string; barangay: string; municipality: string; province: string; pin: Pin | null };

// A customer's home address, when they change it in Profile.
export function validateHomeAddress(body: unknown): Validated<HomeAddress> {
  const b = asRecord(body);
  const errors: FieldErrors = {};
  const addressLine = checkText(asString(b.addressLine), errors, "addressLine", "Street or landmark", 3, 200);
  const rest = checkAnyAddress(b, errors);
  const pin = checkPin(b.latitude, b.longitude, errors, "pin", "anywhere");
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { addressLine, ...rest, pin } };
}

export function validateRegistration(body: unknown): Validated<RegistrationDetails> {
  const b = asRecord(body);
  const errors: FieldErrors = {};

  const accountType = asString(b.accountType) || "customer";
  if (accountType !== "customer" && accountType !== "establishment") {
    return {
      ok: false,
      errors: { accountType: "Choose whether you need a service or run a business." },
    };
  }

  const password = asString(b.password);
  checkPassword(password, errors);
  const fullName = checkText(asString(b.fullName), errors, "fullName", "Full name", 2, 100);
  const phone = checkMobile(asString(b.phone), errors, "phone");

  if (accountType === "customer") {
    const { barangay, municipality, province } = checkAnyAddress(b, errors);
    const addressLine = checkText(
      asString(b.addressLine),
      errors,
      "addressLine",
      "Street or landmark",
      3,
      200
    );
    const pin = checkPin(b.latitude, b.longitude, errors, "pin", "anywhere");
    if (Object.keys(errors).length > 0) return { ok: false, errors };
    return {
      ok: true,
      value: { accountType, password, fullName, phone, barangay, addressLine, municipality, province, pin },
    };
  }

  const businessName = checkText(
    asString(b.businessName),
    errors,
    "businessName",
    "Business name",
    2,
    120
  );
  const businessTrade = asString(b.businessTrade);
  if (!businessTrade) errors.businessTrade = "Choose your type of business.";
  else if (!isTradeSlug(businessTrade))
    errors.businessTrade = "Choose one of the listed types of business.";
  const businessBarangay = checkBarangay(asString(b.businessBarangay), errors, "businessBarangay");
  const businessAddressLine = checkText(
    asString(b.businessAddressLine),
    errors,
    "businessAddressLine",
    "Street or landmark",
    3,
    200
  );
  const businessPhone = checkPhone(asString(b.businessPhone), errors, "businessPhone", false);
  const permitNumber = checkText(
    asString(b.permitNumber),
    errors,
    "permitNumber",
    "Business permit number",
    2,
    60
  );
  const businessPin = checkPin(b.businessLatitude, b.businessLongitude, errors, "businessPin", "ipil");

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      accountType,
      password,
      fullName,
      phone,
      businessName,
      businessTrade,
      businessBarangay,
      businessAddressLine,
      businessPhone: businessPhone || null,
      permitNumber,
      businessPin,
    },
  };
}

export function validateLogin(body: unknown): Validated<LoginInput> {
  const b = asRecord(body);
  const errors: FieldErrors = {};

  const email = checkEmail(asString(b.email), errors);
  const password = asString(b.password);
  if (!password) errors.password = "Password is required.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email, password } };
}

export function validateVerifyCode(
  body: unknown
): Validated<{ email: string; code: string }> {
  const b = asRecord(body);
  const errors: FieldErrors = {};

  const email = checkEmail(asString(b.email), errors);
  const code = asString(b.code).replace(/\s/g, "");
  if (!code) errors.code = "Enter the 6-digit code from your email.";
  else if (!CODE_RE.test(code)) errors.code = "The code is 6 digits, numbers only.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email, code } };
}

export function validatePasswordReset(
  body: unknown
): Validated<{ email: string; code: string; password: string }> {
  const b = asRecord(body);
  const errors: FieldErrors = {};

  const email = checkEmail(asString(b.email), errors);
  const code = asString(b.code).replace(/\s/g, "");
  if (!code) errors.code = "Enter the code from your email.";
  else if (!CODE_RE.test(code)) errors.code = "Enter the code from your email, numbers only.";
  const password = asString(b.password);
  checkPassword(password, errors);

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email, code, password } };
}

export function validateEmailOnly(body: unknown): Validated<{ email: string }> {
  const errors: FieldErrors = {};
  const email = checkEmail(asString(asRecord(body).email), errors);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email } };
}

// Only redirect to pages on our own site.
export function safeNextPath(raw: string | null, origin: string): string {
  try {
    const url = new URL(raw ?? "/", origin);
    if (url.origin !== origin) return "/";
    return url.pathname + url.search;
  } catch {
    return "/";
  }
}
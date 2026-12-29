"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AddressFields } from "@/components/address-fields";
import { AuthFrame, Paper } from "@/components/auth/auth-frame";
import { headerLinkClass } from "@/components/brand-shell";
import { LocationPicker } from "@/components/location-picker";
import { PasswordInput } from "@/components/password-input";
import { formatPin, type Pin } from "@/lib/geo";
import { passwordRules, validateRegistration } from "@/lib/auth/validation";
import { BARANGAYS, formatAddress, formatBarangayLabel } from "@/lib/locations";
import { TRADES } from "@/lib/trades";
import { PH_MOBILE_HINT, formatPhMobile, normalizePhMobile } from "@/lib/phone";

// Sign up in 4 steps:
// 1 confirm email, 2 details, 3 location, 4 password and review.

type AccountType = "customer" | "establishment";
type Values = Record<string, string>;
type Errors = Record<string, string>;
type EmailState = "idle" | "sending" | "sent" | "verifying";
type Step = 1 | 2 | 3 | 4;

const RESEND_SECONDS = 60;
const STEP_NAMES: Record<Step, string> = { 1: "Email", 2: "Details", 3: "Location", 4: "Password" };

// Fields on each step, so an error can send the person back to the right step.
const STEP_FIELDS: Record<AccountType, Record<2 | 3 | 4, string[]>> = {
  customer: {
    2: ["fullName", "phone"],
    3: ["addressLine", "barangay", "municipality", "province", "pin"],
    4: ["password", "confirmPassword"],
  },
  establishment: {
    2: ["fullName", "phone", "businessName", "businessTrade", "businessPhone", "permitNumber"],
    3: ["businessBarangay", "businessAddressLine", "businessPin"],
    4: ["password", "confirmPassword"],
  },
};

const inputClass =
  "mt-1 block min-h-11 w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)] read-only:bg-[var(--glass)]";

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--ink)] px-5 py-3 text-base font-medium text-white auth-button " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const secondaryClass =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--ink)] bg-white px-5 py-3 text-base font-medium " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]";

const linkButtonClass =
  "min-h-11 rounded-md text-sm font-medium underline underline-offset-4 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:no-underline disabled:opacity-60";

type ApiResponse = {
  ok?: boolean;
  user?: { registrationCompleted?: boolean };
  error?: { code?: string; message?: string; fields?: Record<string, string> };
};

async function postJson(path: string, body?: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  let json: ApiResponse | null = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json };
}

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? (
    <p id={id} className="mt-1 text-sm font-medium text-[var(--danger)]">
      {text}
    </p>
  ) : null;
}

function Field(props: {
  name: string;
  label: string;
  values: Values;
  errors: Errors;
  onChange: (name: string, value: string) => void;
  type?: string;
  autoComplete?: string;
  hint?: string;
  optional?: boolean;
  inputMode?: "tel" | "email" | "text";
  placeholder?: string;
}) {
  const { name, label, values, errors, onChange } = props;
  const error = errors[name];
  const describedBy = [props.hint ? `${name}-hint` : "", error ? `${name}-error` : ""].filter(Boolean).join(" ");
  return (
    <div>
      <label htmlFor={name} className="text-sm font-medium">
        {label}
        {props.optional ? <span className="font-normal"> (optional)</span> : null}
      </label>
      <input
        id={name}
        name={name}
        type={props.type ?? "text"}
        value={values[name] ?? ""}
        onChange={(e) => onChange(name, e.target.value)}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        placeholder={props.placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={inputClass}
      />
      {props.hint ? (
        <p id={`${name}-hint`} className="mt-1 text-sm">
          {props.hint}
        </p>
      ) : null}
      <FieldError id={`${name}-error`} text={error} />
    </div>
  );
}

function Progress({ step }: { step: Step }) {
  return (
    <div className="mt-6">
      <p className="text-sm font-medium">
        Step {step} of 4: {STEP_NAMES[step]}
      </p>
      <ol aria-hidden="true" className="mt-2 grid grid-cols-4 gap-2">
        {([1, 2, 3, 4] as Step[]).map((s) => (
          <li key={s}>
            <span className="block h-2 overflow-hidden rounded-full bg-[var(--rule)]/60">
              <span className={`block h-full origin-left rounded-full bg-[var(--teal)] transition-transform duration-500 ease-out motion-reduce:transition-none ${s <= step ? "scale-x-100" : "scale-x-0"}`} />
            </span>
            <span className={`mt-1 block text-xs ${s === step ? "font-semibold" : ""}`}>{STEP_NAMES[s]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return (
    <li className={`flex items-center gap-2 ${ok ? "text-[var(--teal)]" : ""}`}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2">
        {ok ? <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" /> : <circle cx="10" cy="10" r="6" />}
      </svg>
      <span>
        {text}
        <span className="sr-only">{ok ? " (done)" : " (not yet)"}</span>
      </span>
    </li>
  );
}

export function RegisterForm({ initialVerifiedEmail = null }: { initialVerifiedEmail?: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(initialVerifiedEmail ? 2 : 1);
  const [accountType, setAccountType] = useState<AccountType>("customer");
  const [values, setValues] = useState<Values>(initialVerifiedEmail ? { email: initialVerifiedEmail } : {});
  const [pins, setPins] = useState<{ pin: Pin | null; businessPin: Pin | null }>({ pin: null, businessPin: null });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);

  const [emailState, setEmailState] = useState<EmailState>("idle");
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmedBanner, setConfirmedBanner] = useState(!!initialVerifiedEmail);
  const [cooldown, setCooldown] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // account made: show the message for a bit, then go to login
  useEffect(() => {
    if (!created) return;
    const t = setTimeout(() => router.replace("/login?created=1"), 3000);
    return () => clearTimeout(t);
  }, [created, router]);

  // when the step changes, move focus to its heading
  function setValue(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setFormError("");
    setErrors((e) => {
      if (!e[name]) return e;
      const next = { ...e };
      delete next[name];
      return next;
    });
  }

  const fieldProps = { values, errors, onChange: setValue };
  const email = (values.email ?? "").trim();
  const isBusiness = accountType === "establishment";

  // step 1: email
  async function sendCode() {
    if (emailState === "sending" || (cooldown > 0 && emailState === "sent")) return;
    setEmailError("");
    setCodeError("");
    setNotice("");
    const before = emailState;
    setEmailState("sending");
    try {
      const { status, json } = await postJson("/api/auth/send-code", { email });
      if (status === 200 && json?.ok) {
        setEmailState("sent");
        setCode("");
        setCooldown(RESEND_SECONDS);
        setNotice(`We sent a code to ${email}.`);
        return;
      }
      setEmailState(before === "sent" ? "sent" : "idle");
      setEmailError(json?.error?.fields?.email ?? json?.error?.message ?? "Could not send the code.");
      if (status === 429) setCooldown(RESEND_SECONDS);
    } catch {
      setEmailState(before === "sent" ? "sent" : "idle");
      setEmailError("Could not reach the server. Check your connection and try again.");
    }
  }

  async function verifyCode() {
    if (emailState !== "sent" || code.length < 6) return;
    setEmailState("verifying");
    setCodeError("");
    try {
      const { status, json } = await postJson("/api/auth/verify-email", { email, code });
      if (status === 200 && json?.ok) {
        // email confirmed. Nothing is saved yet, that happens at "Create account".
        setConfirmedBanner(true);
        setStep(2);
        return;
      }
      setEmailState("sent");
      setCodeError(json?.error?.message ?? "The code could not be confirmed. Please try again.");
    } catch {
      setEmailState("sent");
      setCodeError("Could not reach the server. Check your connection and try again.");
    }
  }

  async function changeEmail() {
    if (step > 1) {
      // sign out first so the new email starts fresh
      try {
        await postJson("/api/auth/logout");
      } catch {}
    }
    setStep(1);
    setEmailState("idle");
    setConfirmedBanner(false);
    setCode("");
    setCodeError("");
    setEmailError("");
    setNotice("");
    setCooldown(0);
  }

  // steps 2 to 4
  function payload() {
    const details: Record<string, unknown> = { ...values, accountType };
    delete details.email;
    delete details.confirmPassword;
    if (isBusiness) {
      details.businessLatitude = pins.businessPin?.lat ?? null;
      details.businessLongitude = pins.businessPin?.lng ?? null;
    } else {
      details.latitude = pins.pin?.lat ?? null;
      details.longitude = pins.pin?.lng ?? null;
    }
    return details;
  }

  // same checks as the server, but only for this step's fields
  function stepErrors(s: 2 | 3 | 4): Errors {
    const fields = STEP_FIELDS[accountType][s];
    const checked = validateRegistration({ ...payload(), password: s === 4 ? (values.password ?? "") : "Placeholder1" });
    const all: Errors = checked.ok ? {} : checked.errors;
    if (s === 4 && (values.confirmPassword ?? "") !== (values.password ?? "")) {
      all.confirmPassword = values.confirmPassword ? "The passwords don't match." : "Type the password again.";
    }
    return Object.fromEntries(Object.entries(all).filter(([k]) => fields.includes(k)));
  }

  function goNext(s: 2 | 3) {
    const errs = stepErrors(s);
    setErrors(errs);
    setFormError("");
    if (Object.keys(errs).length) {
      setFormError("Please fix the highlighted fields.");
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
      return;
    }
    setConfirmedBanner(false);
    setStep((s + 1) as Step);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (step !== 4) return;
    if (busy) return;
    const errs = stepErrors(4);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    setFormError("");
    try {
      const { status, json } = await postJson("/api/auth/complete-registration", payload());
      if (status === 201 && json?.ok) {
        // the server signed them out, so they log in next
        setCreated(true);
        return;
      }
      if (json?.error?.code === "email_not_verified") {
        await changeEmail();
        setEmailError("Your email confirmation expired. Send a new code to continue.");
      } else if (json?.error?.fields) {
        const fields = json.error.fields;
        setErrors(fields);
        // go back to the first step with a problem
        const target = ([2, 3, 4] as const).find((s) => STEP_FIELDS[accountType][s].some((f) => fields[f]));
        if (target && target !== 4) setStep(target);
        setFormError("Please fix the highlighted fields.");
      } else {
        setFormError(json?.error?.message ?? "Something went wrong. Please try again.");
      }
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const pinKey = isBusiness ? "businessPin" : "pin";
  const rules = passwordRules(values.password ?? "");
  const matches = !!values.password && values.password === values.confirmPassword;
  const currentPin = pins[pinKey];
  const tradeName = TRADES.find((t) => t.slug === values.businessTrade)?.name;

  const heading = (text: string) => (
    <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight focus:outline-none">
      {text}
    </h2>
  );

  // The page around the form. The paper on the left copies what they type;
  // it never shows the password.
  const frame = (content: React.ReactNode) => (
    <AuthFrame
      title="Create your account"
      lead={isBusiness ? "Fill this in once, then start taking bookings" : "Fill this in once, then book anytime"}
      wide
      nav={
        <Link href="/login" className={headerLinkClass}>
          Log in
        </Link>
      }
      paper={
        <Paper
          title="Your account"
          rows={[
            { label: "Email", value: email },
            { label: "Account", value: step > 1 ? (isBusiness ? "Business" : "Customer") : "" },
            { label: isBusiness ? "Business" : "Name", value: (isBusiness ? values.businessName : values.fullName) ?? "" },
            { label: "Mobile", value: values.phone ?? "" },
            { label: "Address", value: isBusiness ? (values.businessBarangay ? `${values.businessBarangay}, Ipil` : "") : [values.barangay, values.municipality].filter(Boolean).join(", ") },
            { label: "Password", value: matches && rules.length && rules.letterAndNumber ? "Set" : "" },
          ]}
          stamp={created ? "Account created" : step > 1 ? "Email confirmed" : null}
        />
      }
    >
      {content}
    </AuthFrame>
  );

  if (created) {
    return frame(
      <div role="status" className="mt-6 rounded-lg border border-[var(--teal)] bg-white p-5">
        <div className="flex items-start gap-3">
          <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-6 w-6 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div>
            <p className="text-lg font-semibold">Account created successfully! Please log in.</p>
            <p className="mt-1 text-sm">Taking you to the login page...</p>
          </div>
        </div>
        <button type="button" onClick={() => router.replace("/login?created=1")} className={`${buttonClass} mt-4 w-full sm:w-auto`}>
          Log in now
        </button>
      </div>
    );
  }

  return frame(
    <div>
      <Progress step={step} />

      {/* step 1 */}
      {step === 1 ? (
        <div className="auth-step mt-6 space-y-5">
          {heading("Confirm your email")}
          <p>We&apos;ll email you a code. Once your email is confirmed, you&apos;ll fill in your details.</p>
          <div>
            <label htmlFor="email" className="text-sm font-medium">
              Email
            </label>
            <div className="mt-1 flex flex-col gap-2 sm:flex-row">
              <input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={values.email ?? ""}
                readOnly={emailState === "sent" || emailState === "verifying"}
                onChange={(e) => {
                  setValue("email", e.target.value);
                  setEmailError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && emailState === "idle") {
                    e.preventDefault();
                    sendCode();
                  }
                }}
                aria-invalid={emailError ? true : undefined}
                aria-describedby={emailError ? "email-error" : undefined}
                className={`${inputClass} !mt-0 sm:flex-1`}
              />
              {emailState === "idle" || emailState === "sending" ? (
                <button type="button" onClick={sendCode} disabled={emailState === "sending" || !email} className={buttonClass}>
                  {emailState === "sending" ? "Sending..." : "Send code"}
                </button>
              ) : (
                <button type="button" onClick={changeEmail} className={`${linkButtonClass} self-start sm:self-center`}>
                  Use a different email
                </button>
              )}
            </div>
            {emailError ? (
              <p id="email-error" role="alert" className="mt-1 text-sm font-medium text-[var(--danger)]">
                {emailError}
              </p>
            ) : null}
          </div>

          {emailState === "sent" || emailState === "verifying" ? (
            <div className="rounded-lg border border-[var(--rule)] bg-white p-4">
              <p role="status">{notice}</p>
              <p className="mt-1 text-sm">The code is valid for 1 hour. Check your spam folder if you don&apos;t see it.</p>
              <label htmlFor="code" className="mt-4 block text-sm font-medium">
                Code from the email
              </label>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <input
                  id="code"
                  name="code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setCodeError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      verifyCode();
                    }
                  }}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={10}
                  aria-invalid={codeError ? true : undefined}
                  aria-describedby={codeError ? "code-error" : undefined}
                  className={`${inputClass} !mt-0 w-56 max-w-full text-center text-2xl tracking-[0.3em]`}
                />
                <button type="button" onClick={verifyCode} disabled={emailState === "verifying" || code.length < 6} className={buttonClass}>
                  {emailState === "verifying" ? "Checking..." : "Confirm email"}
                </button>
              </div>
              {codeError ? (
                <p id="code-error" role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
                  {codeError}
                </p>
              ) : null}
              <button type="button" onClick={sendCode} disabled={cooldown > 0} className={`${linkButtonClass} mt-2`}>
                {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* steps 2 to 4 are one form */}
      {step > 1 ? (
        <form key={step} onSubmit={submit} noValidate className="auth-step mt-6 space-y-6">
          {confirmedBanner ? (
            <div role="status" className="flex items-start gap-3 rounded-lg border border-[var(--teal)] bg-white p-4">
              <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <p>
                <strong>Your email has been confirmed.</strong> Please continue filling in your details.
              </p>
            </div>
          ) : null}
          <p className="flex flex-wrap items-center gap-x-3 text-sm">
            <span className="[overflow-wrap:anywhere]">
              Signing up as <strong>{email}</strong>
            </span>
            <button type="button" onClick={changeEmail} className={linkButtonClass}>
              Use a different email
            </button>
          </p>

          {step === 2 ? (
            <>
              {heading(isBusiness ? "Owner and business details" : "Your details")}
              <fieldset>
                <legend className="text-sm font-medium">I want to</legend>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      ["customer", "Book services", "Find and book local service businesses."],
                      ["establishment", "Register my business", "Receive bookings and manage your crew."],
                    ] as const
                  ).map(([value, text, sub]) => (
                    <label
                      key={value}
                      className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors duration-300 has-focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                        accountType === value ? "border-[var(--ink)] bg-[var(--carbon)]" : "border-[var(--rule)] bg-white hover:border-[var(--ink)]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="accountType"
                        value={value}
                        checked={accountType === value}
                        onChange={() => {
                          setAccountType(value);
                          setErrors({});
                          setFormError("");
                        }}
                        className="mt-1 accent-[var(--teal)]"
                      />
                      <span>
                        <span className="block font-medium">{text}</span>
                        <span className="block text-sm">{sub}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-4">
                <Field name="fullName" label={isBusiness ? "Owner's full name" : "Full name"} autoComplete="name" {...fieldProps} />
                <Field name="phone" label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" hint="Example: 0917 123 4567" {...fieldProps} />
                {isBusiness ? (
                  <>
                    <Field name="businessName" label="Business name" autoComplete="organization" {...fieldProps} />
                    <div>
                      <label htmlFor="businessTrade" className="text-sm font-medium">
                        Type of service
                      </label>
                      <select
                        id="businessTrade"
                        value={values.businessTrade ?? ""}
                        onChange={(e) => setValue("businessTrade", e.target.value)}
                        aria-invalid={errors.businessTrade ? true : undefined}
                        aria-describedby={errors.businessTrade ? "businessTrade-error" : undefined}
                        className={inputClass}
                      >
                        <option value="">Choose one</option>
                        {TRADES.map((t) => (
                          <option key={t.slug} value={t.slug}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <FieldError id="businessTrade-error" text={errors.businessTrade} />
                    </div>
                    <Field name="businessPhone" label="Business phone" type="tel" inputMode="tel" optional hint="Leave blank to use your mobile number." {...fieldProps} />
                    <Field name="permitNumber" label="Business permit number" hint="The administrator checks this before your business goes live." {...fieldProps} />
                  </>
                ) : null}
              </div>
            </>
          ) : null}

          {step === 3 ? (
            isBusiness ? (
              <>
                {heading("Business location")}
                <LocationPicker
                  key="businessPin"
                  id="businessPin"
                  area="ipil"
                  label="Pin your business on the map"
                  hint="Your business must be in Ipil. Use your location, search, or tap the map."
                  value={pins.businessPin}
                  error={errors.businessPin}
                  onPick={(pin, found) => {
                    setPins((p) => ({ ...p, businessPin: pin }));
                    setErrors((e) => ({ ...e, businessPin: "" }));
                    if (found.barangay !== null) setValue("businessBarangay", found.barangay);
                    if (found.addressLine && !(values.businessAddressLine ?? "").trim()) setValue("businessAddressLine", found.addressLine);
                  }}
                  onClear={() => setPins((p) => ({ ...p, businessPin: null }))}
                />
                <div className="space-y-4">
                  <div>
                    <label htmlFor="businessBarangay" className="text-sm font-medium">
                      Barangay (Ipil)
                    </label>
                    <select
                      id="businessBarangay"
                      value={values.businessBarangay ?? ""}
                      onChange={(e) => setValue("businessBarangay", e.target.value)}
                      aria-invalid={errors.businessBarangay ? true : undefined}
                      aria-describedby={errors.businessBarangay ? "businessBarangay-error" : undefined}
                      className={inputClass}
                    >
                      <option value="">Choose a barangay</option>
                      {BARANGAYS.map((b) => (
                        <option key={b.name} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                    <FieldError id="businessBarangay-error" text={errors.businessBarangay} />
                  </div>
                  <Field
                    name="businessAddressLine"
                    label="Street, purok or landmark"
                    autoComplete="street-address"
                    placeholder="e.g. National Highway, near the plaza"
                    hint="Filled in from your pin when we can find it. Edit it if it's wrong."
                    {...fieldProps}
                  />
                </div>
              </>
            ) : (
              <>
                {heading("Your address")}
                <LocationPicker
                  key="pin"
                  id="pin"
                  area="anywhere"
                  label="Pin your home on the map"
                  hint="You can be anywhere. Use your location, search, or tap the map."
                  value={pins.pin}
                  error={errors.pin}
                  onPick={(pin, found) => {
                    setPins((p) => ({ ...p, pin }));
                    setErrors((e) => ({ ...e, pin: "" }));
                    // fill in what the map knows, but keep a street they already typed
                    if (found.barangay !== null) setValue("barangay", found.barangay);
                    if (found.town) setValue("municipality", found.town);
                    if (found.province) setValue("province", found.province);
                    if (found.addressLine && !(values.addressLine ?? "").trim()) setValue("addressLine", found.addressLine);
                  }}
                  onClear={() => setPins((p) => ({ ...p, pin: null }))}
                />
                <AddressFields
                  values={values}
                  errors={errors}
                  onChange={(name, v) => setValue(name, v)}
                  streetHint="Filled in from your pin when we can find it. Edit it if it's wrong."
                />
              </>
            )
          ) : null}

          {step === 4 ? (
            <>
              {heading("Set a password")}
              <div className="space-y-4">
                <PasswordInput
                  id="password"
                  label="Password"
                  value={values.password ?? ""}
                  onChange={(v) => setValue("password", v)}
                  error={errors.password}
                  describedBy="password-rules"
                />
                <ul id="password-rules" className="space-y-1 text-sm">
                  <Check ok={rules.length} text="At least 8 characters" />
                  <Check ok={rules.letterAndNumber} text="At least one letter and one number" />
                </ul>
                <PasswordInput
                  id="confirmPassword"
                  label="Confirm password"
                  value={values.confirmPassword ?? ""}
                  onChange={(v) => setValue("confirmPassword", v)}
                  error={errors.confirmPassword}
                  describedBy="password-match"
                />
                <p id="password-match" className={`text-sm ${matches ? "text-[var(--teal)]" : ""}`} aria-live="polite">
                  {values.confirmPassword ? (matches ? "Passwords match." : "The passwords don't match yet.") : ""}
                </p>
              </div>

              <section aria-labelledby="review-h" className="rounded-lg border border-[var(--rule)] bg-white p-4">
                <h3 id="review-h" className="font-semibold">
                  Check your details
                </h3>
                <dl className="mt-2 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm [overflow-wrap:anywhere]">
                  <dt className="font-medium">Account</dt>
                  <dd>{isBusiness ? "Business" : "Customer"}</dd>
                  <dt className="font-medium">Name</dt>
                  <dd>{values.fullName}</dd>
                  <dd>{formatPhMobile(normalizePhMobile(values.phone ?? "")) || values.phone}</dd>
                  <dd>{values.phone}</dd>
                  {isBusiness ? (
                    <>
                      <dt className="font-medium">Business</dt>
                      <dd>
                        {values.businessName}
                        {tradeName ? ` · ${tradeName}` : ""}
                      </dd>
                    </>
                  ) : null}
                  <dt className="font-medium">Address</dt>
                  <dd>
                    {isBusiness
                      ? [values.businessAddressLine, values.businessBarangay ? formatBarangayLabel(values.businessBarangay) : ""].filter(Boolean).join(", ")
                      : formatAddress(values)}
                  </dd>
                  <dt className="font-medium">Map pin</dt>
                  <dd>{currentPin ? formatPin(currentPin) : "Not pinned"}</dd>
                </dl>
                <div className="mt-2 flex flex-wrap gap-x-4">
                  <button type="button" onClick={() => setStep(2)} className={linkButtonClass}>
                    Change details
                  </button>
                  <button type="button" onClick={() => setStep(3)} className={linkButtonClass}>
                    Change location
                  </button>
                </div>
              </section>
            </>
          ) : null}

          {formError ? (
            <p role="alert" className="font-medium text-[var(--danger)]">
              {formError}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            {step > 2 ? (
              <button type="button" onClick={() => { setFormError(""); setStep((step - 1) as Step); }} className={secondaryClass}>
                Back
              </button>
            ) : (
              <span />
            )}
            {/* Different keys on purpose. If React reused the Continue button as the
                submit button, the click would also submit the form. */}
            {step < 4 ? (
              <button key="continue" type="button" onClick={() => goNext(step as 2 | 3)} className={buttonClass}>
                Continue
              </button>
            ) : (
              <button key="create" type="submit" disabled={busy} className={buttonClass}>
                {busy ? "Creating account..." : "Create account"}
              </button>
            )}
          </div>
        </form>
      ) : null}
    </div>
  );
}
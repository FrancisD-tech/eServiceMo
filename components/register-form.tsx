"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AutocompleteInput, type Suggestion } from "@/components/autocomplete-input";
import { formatBarangayLabel, resolveBarangay, searchBarangays } from "@/lib/locations";
import { TRADES } from "@/lib/trades";

type AccountType = "customer" | "establishment";
type Values = Record<string, string>;
type Errors = Record<string, string>;
type EmailState = "idle" | "sending" | "sent" | "verifying" | "verified";

const RESEND_SECONDS = 60;

const inputClass =
  "mt-1 block w-full rounded-md border border-[var(--rule)] bg-white px-3 py-2.5 text-base " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--teal)] " +
  "aria-[invalid=true]:border-[var(--danger)] read-only:bg-[var(--glass)]";

const buttonClass =
  "rounded-md bg-[var(--ink)] px-5 py-3 text-base font-medium text-white hover:bg-[#1b4552] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:cursor-not-allowed disabled:opacity-50";

const linkButtonClass =
  "rounded-md text-sm font-medium underline underline-offset-4 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] " +
  "disabled:no-underline disabled:opacity-60";

type ApiResponse = {
  ok?: boolean;
  enabled?: boolean;
  suggestions?: Suggestion[];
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
}) {
  const { name, label, values, errors, onChange } = props;
  const error = errors[name];
  const hintId = `${name}-hint`;
  const errorId = `${name}-error`;
  const describedBy = [props.hint ? hintId : "", error ? errorId : ""].filter(Boolean).join(" ");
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
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={inputClass}
      />
      {props.hint ? (
        <p id={hintId} className="mt-1 text-sm">
          {props.hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1 text-sm font-medium text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

const placesCredit = (
  <>
    Powered by{" "}
    <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer" className="underline">
      Geoapify
    </a>{" "}
    ·{" "}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
      © OpenStreetMap contributors
    </a>
  </>
);

export function RegisterForm({ initialVerifiedEmail = null }: { initialVerifiedEmail?: string | null }) {
  const router = useRouter();
  const [accountType, setAccountType] = useState<AccountType>("customer");
  const [values, setValues] = useState<Values>(initialVerifiedEmail ? { email: initialVerifiedEmail } : {});
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const [emailState, setEmailState] = useState<EmailState>(initialVerifiedEmail ? "verified" : "idle");
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [placesEnabled, setPlacesEnabled] = useState(true);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function setValue(name: string, value: string) {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => {
      if (!e[name]) return e;
      const next = { ...e };
      delete next[name];
      return next;
    });
  }

  const fieldProps = { values, errors, onChange: setValue };
  const email = (values.email ?? "").trim();

  // ---------- Email confirmation ----------
  async function sendCode() {
    if (emailState === "sending" || cooldown > 0 && emailState === "sent") return;
    setEmailError("");
    setCodeError("");
    setNotice("");
    setEmailState("sending");
    try {
      const { status, json } = await postJson("/api/auth/send-code", { email });
      if (status === 200 && json?.ok) {
        setEmailState("sent");
        setCooldown(RESEND_SECONDS);
        setNotice(`We sent a 6-digit code to ${email}.`);
        return;
      }
      setEmailState(emailState === "sent" ? "sent" : "idle");
      setEmailError(json?.error?.fields?.email ?? json?.error?.message ?? "Could not send the code.");
      if (status === 429) setCooldown(RESEND_SECONDS);
    } catch {
      setEmailState(emailState === "sent" ? "sent" : "idle");
      setEmailError("Could not reach the server. Check your connection and try again.");
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (emailState !== "sent") return;
    setEmailState("verifying");
    setCodeError("");
    try {
      const { status, json } = await postJson("/api/auth/verify-email", { email, code });
      if (status === 200 && json?.ok) {
                if (json.user?.registrationCompleted) {
                    // Backup check: never let the register page sign in to a finished account.
                    try {
                      await postJson("/api/auth/logout");
                    } catch {}
                    setEmailState("idle");
                    setCode("");
                    setCooldown(0);
                    setNotice("");
                    setEmailError("This email is already registered. Log in instead.");
                    return;
                  }
        setEmailState("verified");
        setNotice("");
        return;
      }
      setEmailState("sent");
      setCodeError(json?.error?.fields?.code ?? json?.error?.message ?? "Could not confirm the code.");
    } catch {
      setEmailState("sent");
      setCodeError("Could not reach the server. Check your connection and try again.");
    }
  }

  async function changeEmail() {
    if (emailState === "verified") {
      // Sign out of the half-finished account so the next email starts clean.
      try {
        await postJson("/api/auth/logout");
      } catch {}
    }
    setEmailState("idle");
    setCode("");
    setCodeError("");
    setEmailError("");
    setNotice("");
    setCooldown(0);
  }

  // ---------- Create account ----------
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || emailState !== "verified") return;
    setBusy(true);
    setFormError("");
    setErrors({});
    try {
      const details: Values = { ...values };
      delete details.email;
      const { status, json } = await postJson("/api/auth/complete-registration", {
        ...details,
        accountType,
      });
      if (status === 201 && json?.ok) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      if (json?.error?.code === "email_not_verified") {
        setEmailState("idle");
        setFormError("Your email confirmation expired. Confirm your email again.");
      } else if (json?.error?.fields) {
        setErrors(json.error.fields);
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

  // ---------- Location suggestions ----------
  const barangaySuggestions = async (text: string): Promise<Suggestion[]> => searchBarangays(text);

  async function placeSuggestions(text: string, signal: AbortSignal): Promise<Suggestion[]> {
    const barangay = accountType === "customer" ? values.barangay : values.businessBarangay;
    const params = new URLSearchParams({ q: text, barangay: barangay ?? "" });
    const res = await fetch(`/api/locations/places?${params}`, { signal });
    if (!res.ok) return [];
    const json: ApiResponse = await res.json();
    setPlacesEnabled(json.enabled !== false);
    return json.suggestions ?? [];
  }

  function barangayConfirmed(raw: string | undefined): string | undefined {
    const official = raw ? resolveBarangay(raw) : null;
    return official ? formatBarangayLabel(official) : undefined;
  }

  const isBusiness = accountType === "establishment";
  const verified = emailState === "verified";
  const emailLocked = emailState !== "idle" && emailState !== "sending";

  return (
    <form onSubmit={submit} className="mt-6 space-y-8" noValidate>
      <fieldset>
        <legend className="text-sm font-medium">I want to</legend>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ["customer", "Book services"],
              ["establishment", "Register my business"],
            ] as const
          ).map(([value, text]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-md border px-4 py-3 text-base font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--teal)] ${
                accountType === value
                  ? "border-[var(--ink)] bg-white"
                  : "border-[var(--rule)] bg-transparent"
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
                className="mr-2 accent-[var(--teal)]"
              />
              {text}
            </label>
          ))}
        </div>
      </fieldset>

      {/* ---------- Step 1: confirm the email ---------- */}
      <fieldset>
        <legend className="text-xl font-bold">Confirm your email</legend>
        <div className="mt-4">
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
              readOnly={emailLocked}
              onChange={(e) => {
                setValue("email", e.target.value);
                setEmailError("");
              }}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={["email-hint", emailError ? "email-error" : ""].filter(Boolean).join(" ")}
              className={`${inputClass} !mt-0 sm:flex-1`}
            />
            {emailState === "idle" || emailState === "sending" ? (
              <button
                type="button"
                onClick={sendCode}
                disabled={emailState === "sending" || !email}
                className={buttonClass}
              >
                {emailState === "sending" ? "Sending..." : "Send code"}
              </button>
            ) : (
              <button type="button" onClick={changeEmail} className={`${linkButtonClass} self-start py-3 sm:self-center`}>
                Use a different email
              </button>
            )}
          </div>
          <p id="email-hint" className="mt-1 text-sm">
            We will send a 6-digit code to this address.
          </p>
          {emailError ? (
            <p id="email-error" role="alert" className="mt-1 text-sm font-medium text-[var(--danger)]">
              {emailError}
            </p>
          ) : null}
        </div>

        {emailState === "sent" || emailState === "verifying" ? (
          <div className="mt-5 rounded-md border border-[var(--rule)] bg-white p-4">
            <p role="status" className="text-base">
              {notice}
            </p>
            <p className="mt-1 text-sm">The code is valid for 1 hour. Look in spam if you don&apos;t see it.</p>
            <label htmlFor="code" className="mt-4 block text-sm font-medium">
                Code from your email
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
                  if (e.key === "Enter") verifyCode(e);
                }}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={10}
                aria-invalid={codeError ? true : undefined}
                aria-describedby={codeError ? "code-error" : undefined}
                className={`${inputClass} !mt-0 max-w-48 text-center text-2xl tracking-[0.4em]`}
                style={{ fontFamily: "var(--font-entry), ui-monospace, monospace" }}
              />
              <button
                type="button"
                onClick={verifyCode}
                disabled={emailState === "verifying" || code.length < 6}
                className={buttonClass}
              >
                {emailState === "verifying" ? "Checking..." : "Confirm code"}
              </button>
            </div>
            {codeError ? (
              <p id="code-error" role="alert" className="mt-2 text-sm font-medium text-[var(--danger)]">
                {codeError}
              </p>
            ) : null}
            <button type="button" onClick={sendCode} disabled={cooldown > 0} className={`${linkButtonClass} mt-3`}>
              {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
            </button>
          </div>
        ) : null}

        {verified ? (
          <p role="status" className="mt-4 flex items-center gap-2 font-medium text-[var(--teal)]">
            <svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 10.5l4 4 8-9" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Email confirmed
          </p>
        ) : null}
        {notice && verified ? <p className="mt-2 text-sm">{notice}</p> : null}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xl font-bold">{isBusiness ? "Owner details" : "Your details"}</legend>
        <Field name="fullName" label="Full name" autoComplete="name" {...fieldProps} />
        <Field
          name="phone"
          label="Mobile number"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          hint="Example: 0917 123 4567"
          {...fieldProps}
        />
        {!isBusiness ? (
          <>
            <AutocompleteInput
              name="barangay"
              label="Barangay"
              value={values.barangay ?? ""}
              onChange={(v) => setValue("barangay", v)}
              getSuggestions={barangaySuggestions}
              debounceMs={0}
              hint="Start typing, for example “Sanito”, then choose from the list."
              confirmed={barangayConfirmed(values.barangay)}
              error={errors.barangay}
            />
            <AutocompleteInput
              name="addressLine"
              label="Street, purok or landmark"
              value={values.addressLine ?? ""}
              onChange={(v) => setValue("addressLine", v)}
              getSuggestions={placeSuggestions}
              minChars={3}
              autoComplete="street-address"
              hint="Choose a suggestion, or write it yourself."
              error={errors.addressLine}
              footer={placesCredit}
              noMatchText={placesEnabled ? "No match found. Keep what you typed if it is correct." : undefined}
            />
          </>
        ) : null}
      </fieldset>

      {isBusiness ? (
        <fieldset className="space-y-4">
          <legend className="text-xl font-bold">Business details</legend>
          <Field name="businessName" label="Business name" autoComplete="organization" {...fieldProps} />
          <div>
            <label htmlFor="businessTrade" className="text-sm font-medium">
              Type of service
            </label>
            <select
              id="businessTrade"
              name="businessTrade"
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
            {errors.businessTrade ? (
              <p id="businessTrade-error" className="mt-1 text-sm font-medium text-[var(--danger)]">
                {errors.businessTrade}
              </p>
            ) : null}
          </div>
          <AutocompleteInput
            name="businessBarangay"
            label="Business barangay"
            value={values.businessBarangay ?? ""}
            onChange={(v) => setValue("businessBarangay", v)}
            getSuggestions={barangaySuggestions}
            debounceMs={0}
            hint="Start typing, for example “Sanito”, then choose from the list."
            confirmed={barangayConfirmed(values.businessBarangay)}
            error={errors.businessBarangay}
          />
          <AutocompleteInput
            name="businessAddressLine"
            label="Business street, purok or landmark"
            value={values.businessAddressLine ?? ""}
            onChange={(v) => setValue("businessAddressLine", v)}
            getSuggestions={placeSuggestions}
            minChars={3}
            hint="Choose a suggestion, or write it yourself."
            error={errors.businessAddressLine}
            footer={placesCredit}
            noMatchText={placesEnabled ? "No match found. Keep what you typed if it is correct." : undefined}
          />
          <Field
            name="businessPhone"
            label="Business phone"
            type="tel"
            inputMode="tel"
            optional
            hint="Leave blank to use your mobile number."
            {...fieldProps}
          />
          <Field
            name="permitNumber"
            label="Business permit number"
            hint="The administrator checks this before your business goes live."
            {...fieldProps}
          />
        </fieldset>
      ) : null}

      <fieldset className="space-y-4">
        <legend className="text-xl font-bold">Set a password</legend>
        <Field
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          {...fieldProps}
        />
      </fieldset>

      {formError ? (
        <p role="alert" className="font-medium text-[var(--danger)]">
          {formError}
        </p>
      ) : null}

      <div>
        <button
          type="submit"
          disabled={busy || !verified}
          aria-describedby={verified ? undefined : "create-hint"}
          className={buttonClass}
        >
          {busy ? "Creating account..." : "Create account"}
        </button>
        {!verified ? (
          <p id="create-hint" className="mt-2 text-sm">
            Confirm your email with the 6-digit code to unlock this button.
          </p>
        ) : null}
      </div>
    </form>
  );
}
import "server-only";
import crypto from "node:crypto";

// Sign-up codes and the "email confirmed" ticket.
// .env.local needs SIGNUP_CODE_SECRET: any long random text (32+ characters).

export const SIGNUP_TICKET_COOKIE = "signup_ticket";
export const SIGNUP_TICKET_MAX_AGE = 60 * 60; // 1 hour, same as the database

export function signupSecretMissing(): boolean {
  return (process.env.SIGNUP_CODE_SECRET ?? "").length < 32;
}

// 000000 to 999999, from a secure random source
export function newSignupCode(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

// the database only keeps this, never the code
export function hashSignupCode(email: string, code: string): string {
  return crypto
    .createHmac("sha256", process.env.SIGNUP_CODE_SECRET ?? "")
    .update(`${email.trim().toLowerCase()}:${code}`)
    .digest("hex");
}

export function newTicket(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashTicket(ticket: string): string {
  return crypto.createHash("sha256").update(ticket).digest("hex");
}

export function ticketCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SIGNUP_TICKET_MAX_AGE,
  };
}
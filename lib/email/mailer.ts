import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

let transport: Transporter | null = null;

function getTransport(): Transporter | null {
  const user = process.env.GMAIL_USER;
  // Google shows the app password in groups of 4, spaces are not part of it
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  transport ??= nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });
  return transport;
}

export type MailResult = { ok: true } | { ok: false; reason: "not_configured" | "send_failed" };

export async function sendMail(to: string, subject: string, text: string, html: string): Promise<MailResult> {
  const t = getTransport();
  if (!t) {
    console.error("[mail] GMAIL_USER or GMAIL_APP_PASSWORD is missing in .env.local");
    return { ok: false, reason: "not_configured" };
  }
  try {
    await t.sendMail({ from: `eServiceMo <${process.env.GMAIL_USER}>`, to, subject, text, html });
    return { ok: true };
  } catch (e) {
    // wrong app password, Gmail limit reached, no internet...
    console.error("[mail] send failed:", e instanceof Error ? e.message : e);
    return { ok: false, reason: "send_failed" };
  }
}

// the sign-up code email
export async function sendSignupCode(to: string, code: string): Promise<MailResult> {
  // for testing on your own computer: EMAIL_LOG_CODES=1 prints the code in the terminal instead
  if (process.env.EMAIL_LOG_CODES === "1") {
    console.warn(`[mail] EMAIL_LOG_CODES is on, not sending. Sign-up code for ${to}: ${code}`);
    return { ok: true };
  }
  const text = `Your eServiceMo code is ${code}\n\nType it on the sign-up page. It works for 10 minutes.\nIf you didn't try to sign up, you can ignore this email.`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#111">
  <p>Your eServiceMo code is</p>
  <p style="font-size:32px;font-weight:bold;letter-spacing:6px;margin:8px 0">${code}</p>
  <p>Type it on the sign-up page. It works for 10 minutes.</p>
  <p style="color:#555;font-size:14px">If you didn't try to sign up, you can ignore this email.</p>
</div>`;
  return sendMail(to, `${code} is your eServiceMo code`, text, html);
}
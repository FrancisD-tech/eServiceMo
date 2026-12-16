import Link from "next/link";
import { BrandShell, focusRing } from "@/components/brand-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata = { title: "Reset password | eServiceMo" };

export default function ForgotPasswordPage() {
  return (
    <BrandShell
      nav={
        <Link
          href="/login"
          className={`rounded-md px-3 py-2 text-sm font-medium underline-offset-4 hover:underline ${focusRing}`}
        >
          Log in
        </Link>
      }
    >
      <main className="mx-auto max-w-sm px-5 pb-20 pt-10 sm:px-0">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Reset your password</h1>
        <ForgotPasswordForm />
      </main>
    </BrandShell>
  );
}
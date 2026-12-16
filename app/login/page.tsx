import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandShell, headerLinkClass } from "@/components/brand-shell";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth/service";

export const metadata = { title: "Log in | eServiceMo" };

// Reads the login cookie, so it sits inside <Suspense> (needed when
// cacheComponents is on).
//  - already registered and signed in: go to the dashboard
//  - signed in but never finished registering: go back to the register form
async function LoginContent() {
    await connection();
  const user = await getCurrentUser();
  if (user?.registrationCompleted) redirect("/dashboard");
  if (user) redirect("/register");
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <BrandShell
      nav={
        <Link
          href="/register"
            className={headerLinkClass}
        >
          Create account
        </Link>
      }
    >
      <main className="mx-auto max-w-sm px-5 pb-20 pt-10 sm:px-0">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Log in</h1>
        <Suspense fallback={<p className="mt-6">Loading...</p>}>
          <LoginContent />
        </Suspense>
      </main>
    </BrandShell>
  );
}
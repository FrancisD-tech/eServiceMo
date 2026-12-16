import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BrandShell, focusRing } from "@/components/brand-shell";
import { RegisterForm } from "@/components/register-form";
import { getCurrentUser } from "@/lib/auth/service";

export const metadata = { title: "Create account | eServiceMo" };

// Reads the login cookie, so it sits inside <Suspense> (needed when
// cacheComponents is on).
//  - already registered: go to the dashboard
//  - email confirmed earlier but details not saved: continue where they left off
async function RegisterContent() {
    await connection();
  const user = await getCurrentUser();
  if (user?.registrationCompleted) redirect("/dashboard");
  return <RegisterForm initialVerifiedEmail={user?.email ?? null} />;
}

export default function RegisterPage() {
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
      <main className="mx-auto max-w-xl px-5 pb-20 pt-6 sm:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Create your account</h1>
        <Suspense fallback={<p className="mt-6">Loading...</p>}>
          <RegisterContent />
        </Suspense>
      </main>
    </BrandShell>
  );
}
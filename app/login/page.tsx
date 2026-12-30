import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { AuthFrame, SampleJob } from "@/components/auth/auth-frame";
import { BrandRoot, headerLinkClass } from "@/components/brand-shell";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth/service";

export const metadata = { title: "Log in | eServiceMo" };

// Reads the login cookie, so it sits inside <Suspense> (needed when
// cacheComponents is on).
//  - already registered and signed in: go to the dashboard
//  - signed in but never finished registering: go back to the register form
async function LoginContent() {
  // Wait for the real request before reading the session (the auth library
  // reads the clock, which Next does not allow while prerendering).
  await connection();
  const user = await getCurrentUser();
  if (user?.registrationCompleted) redirect("/dashboard");
  if (user) redirect("/register");
  // set after sign up or a password change, so the email is filled in
  const signupEmail = (await cookies()).get("signup_email")?.value ?? "";
  return <LoginForm defaultEmail={signupEmail.slice(0, 254)} />;
}

export default function LoginPage() {
  return (
    <BrandRoot>
      <AuthFrame
        title="Log in"
        lead="Every job, from request to fully paid"
        paper={<SampleJob />}
        nav={
          <Link href="/register" className={headerLinkClass}>
            Create account
          </Link>
        }
      >
        <Suspense fallback={<p className="mt-6">Loading...</p>}>
          <LoginContent />
        </Suspense>
      </AuthFrame>
    </BrandRoot>
  );
}
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { BrandRoot } from "@/components/brand-shell";
import { RegisterForm } from "@/components/register-form";
import { emailForTicket, getCurrentUser } from "@/lib/auth/service";
import { SIGNUP_TICKET_COOKIE } from "@/lib/auth/signup-codes";

export const metadata = { title: "Create account | eServiceMo" };
// Reads the login cookie, so it sits inside <Suspense> (needed when
// cacheComponents is on).
//  - already registered: go to the dashboard
//  - email confirmed in the last hour (signup_ticket cookie): continue at step 2
async function RegisterContent() {
  // Wait for the real request before reading the session (the auth library
  // reads the clock, which Next does not allow while prerendering).
  await connection();
  const user = await getCurrentUser();
  if (user?.registrationCompleted) redirect("/dashboard");
  const confirmed = await emailForTicket((await cookies()).get(SIGNUP_TICKET_COOKIE)?.value);
  // the form draws the whole page, because the paper beside it fills in while typing
  return <RegisterForm initialVerifiedEmail={confirmed} />;
}

export default function RegisterPage() {
  return (
    <BrandRoot>
      <Suspense fallback={<p className="p-6">Loading...</p>}>
        <RegisterContent />
      </Suspense>
    </BrandRoot>
  );
}
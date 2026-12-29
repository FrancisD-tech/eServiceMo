import Link from "next/link";
import { AuthFrame, SampleJob } from "@/components/auth/auth-frame";
import { BrandRoot, headerLinkClass } from "@/components/brand-shell";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata = { title: "Reset password | eServiceMo" };

export default function ForgotPasswordPage() {
  return (
    <BrandRoot>
      <AuthFrame
        title="Reset your password"
        lead="Every job, from request to fully paid"
        paper={<SampleJob />}
        nav={
          <Link href="/login" className={headerLinkClass}>
            Log in
          </Link>
        }
      >
        <ForgotPasswordForm />
      </AuthFrame>
    </BrandRoot>
  );
}
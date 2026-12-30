import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { AccountDetail } from "@/components/admin/account-detail";

export const metadata = { title: "Business | eServiceMo" };

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountDetail kind="business" params={props.params} />
    </Suspense>
  );
}
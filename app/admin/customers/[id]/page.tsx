import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { AccountDetail } from "@/components/admin/account-detail";

export const metadata = { title: "Customer | eServiceMo" };

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountDetail kind="customer" params={props.params} />
    </Suspense>
  );
}
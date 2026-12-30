import { PageSkeleton } from "@/components/page-skeleton"; import { Suspense } from "react";
import { AccountList, type ListParams } from "@/components/admin/account-list";

export const metadata = { title: "Businesses | eServiceMo" };

export default function Page(props: { searchParams: ListParams }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AccountList kind="business" searchParams={props.searchParams} />
    </Suspense>
  );
}
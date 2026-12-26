import { Suspense } from "react";
import { AccountList, type ListParams } from "@/components/admin/account-list";

export const metadata = { title: "Customers | eServiceMo" };

export default function Page(props: { searchParams: ListParams }) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <AccountList kind="customer" searchParams={props.searchParams} />
    </Suspense>
  );
}
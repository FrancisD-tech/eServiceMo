import { Suspense } from "react";
import { AccountDetail } from "@/components/admin/account-detail";

export const metadata = { title: "Customer | eServiceMo" };

export default function Page(props: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <AccountDetail kind="customer" params={props.params} />
    </Suspense>
  );
}
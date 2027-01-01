import { Suspense } from "react";
import AccountDashboard from "@/views/Account/Dashboard";

export const metadata = { title: "My Account" };

export default function Page() {
  return (
    <Suspense fallback={<div className="container-x py-8"><div className="skeleton h-72" /></div>}>
      <AccountDashboard />
    </Suspense>
  );
}

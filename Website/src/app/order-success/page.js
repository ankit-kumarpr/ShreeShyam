import { Suspense } from "react";
import PageSkeleton from "@/components/common/Skeleton";
import OrderSuccess from "@/views/Checkout/OrderSuccess";

export const metadata = { title: "Order Confirmation", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderSuccess />
    </Suspense>
  );
}

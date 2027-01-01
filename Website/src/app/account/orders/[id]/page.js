import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageSkeleton from "@/components/common/Skeleton";
import OrderDetails from "@/views/Account/OrderDetails";
import { isObjectId } from "@/utils/catalog";

export const metadata = { title: "Order Details", robots: { index: false } };

export default function Page({ params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Order params={params} />
    </Suspense>
  );
}

async function Order({ params }) {
  const { id } = await params;
  if (!isObjectId(id)) notFound();
  return <OrderDetails id={id} />;
}

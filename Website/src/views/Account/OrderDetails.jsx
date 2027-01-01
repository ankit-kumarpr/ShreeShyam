"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { MapPin } from "lucide-react";
import AuthGate from "@/components/common/AuthGate";
import Button from "@/components/common/Button";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import { ListSkeleton } from "@/components/common/Skeleton";
import BillSummary from "@/components/cart/BillSummary";
import OrderItems from "@/components/cart/OrderItems";
import { useApi } from "@/hooks/useApi";
import { useRetryPayment } from "@/hooks/usePayment";
import { ROUTES } from "@/routes/paths";
import { cancelOrder, fetchOrder } from "@/services/orderService";
import { confirmDialog, toast } from "@/store/uiStore";
import { formatAmount, formatDateTime, titleCase } from "@/utils/format";
import { formatAddress } from "@/utils/order";
import { DeliveryCode, OrderBadge } from "./OrderCard";
import Timeline from "./Timeline";

function Details({ id }) {
  const { data, error, loading, retry } = useApi(id, () => fetchOrder(id));
  const [updated, setUpdated] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const onSettled = useCallback((o) => { setUpdated(o); if (!o) retry(); }, [retry]);
  const payment = useRetryPayment(onSettled);

  if (loading) return <div className="container-x py-8"><ListSkeleton /></div>;
  if (error) return <div className="container-x py-8"><ErrorState title="Couldn't load this order" message={error} onRetry={retry} /></div>;

  const order = updated || data;
  const { pricing, deliveryAddress: address } = order;

  const cancel = async () => {
    if (!(await confirmDialog({ title: "Cancel this order?", message: `Order #${order.orderNumber} will be cancelled.`, confirmLabel: "Cancel Order" }))) return;
    setCancelling(true);
    try {
      setUpdated(await cancelOrder(order.id, "Cancelled by customer"));
      toast("Order cancelled", { type: "info" });
    } catch (err) {
      toast(err.message, { type: "error" });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader
        title={`Order #${order.orderNumber}`}
        subtitle={`Placed on ${formatDateTime(order.createdAt)}`}
        crumbs={[{ label: "My Orders", href: ROUTES.orders }, { label: order.orderNumber }]}
        action={<OrderBadge status={order.orderStatus} />}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <h2 className="mb-5 text-lg">Tracking</h2>
            <DeliveryCode code={order.deliveryCode} className="mb-5" />
            <Timeline order={order} />
          </section>
          <section className="card p-5 sm:p-6">
            <h2 className="mb-2 text-lg">Items</h2>
            <OrderItems items={order.items} linked />
          </section>
        </div>
        <aside className="space-y-4 lg:sticky lg:top-28">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-base"><MapPin className="size-4 text-primary" aria-hidden /> Delivery Address</h2>
            <p className="mt-3 text-sm font-bold">{titleCase(address.type)} · {address.fullName}</p>
            <p className="text-sm text-muted-strong">{formatAddress(address)}</p>
            <p className="text-sm text-muted-strong">+91 {address.phone}</p>
            <p className="mt-3 text-sm">
              <span className="text-muted-strong">Payment: </span>
              <span className="font-semibold">{order.paymentMethod === "COD" ? "Cash on Delivery" : "Online"} · {titleCase(order.paymentStatus)}</span>
            </p>
          </div>
          <BillSummary pricing={pricing} couponCode={order.coupon?.code} className="card p-5" />
          {order.canRetryPayment && <Button block loading={payment.busy} onClick={() => payment.retry(order.id)}>Pay {formatAmount(order.grandTotal)}</Button>}
          {order.canCancel && <Button variant="danger" block loading={cancelling} onClick={cancel}>Cancel Order</Button>}
          <Button href={ROUTES.contact} variant="outline" block>Need Help?</Button>
          <div className="relative hidden h-28 lg:block">
            <Image src="/images/banners/scooter.webp" alt="" fill sizes="200px" className="object-contain object-left" />
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function OrderDetails({ id }) {
  return <AuthGate title="Order Details" text="Log in to view this order."><Details key={id} id={id} /></AuthGate>;
}

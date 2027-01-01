"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { CircleCheck, CircleX, Clock, ShoppingBag } from "lucide-react";
import AuthGate from "@/components/common/AuthGate";
import Button from "@/components/common/Button";
import ErrorState from "@/components/common/ErrorState";
import EmptyState from "@/components/common/EmptyState";
import FloatingItem from "@/components/common/FloatingItem";
import ParallaxScene from "@/components/common/ParallaxScene";
import OrderItems from "@/components/cart/OrderItems";
import { useApi } from "@/hooks/useApi";
import { syncAfterOrder, useRetryPayment } from "@/hooks/usePayment";
import { ROUTES } from "@/routes/paths";
import { fetchPaymentStatus } from "@/services/orderService";
import { toast } from "@/store/uiStore";
import { isObjectId } from "@/utils/catalog";
import { cn, formatAmount, formatDateTime } from "@/utils/format";
import { formatAddress, isOrderPlaced, paymentLabel } from "@/utils/order";

const views = {
  placed: { Icon: CircleCheck, tone: "bg-mint text-primary", title: "Order placed!" },
  pending: { Icon: Clock, tone: "bg-amber-50 text-amber-700", title: "Payment not completed" },
  cancelled: { Icon: CircleX, tone: "bg-red-50 text-red-600", title: "Order cancelled" },
};

export default function OrderSuccess() {
  const id = useSearchParams().get("id");
  if (!isObjectId(id)) {
    return (
      <div className="container-x py-10">
        <EmptyState icon={ShoppingBag} title="No order to show" text="Find your recent orders in your account.">
          <Button href={ROUTES.orders}>View Orders</Button>
          <Button href={ROUTES.shop} variant="outline">Start Shopping</Button>
        </EmptyState>
      </div>
    );
  }
  return <AuthGate title="Order Confirmation" next={ROUTES.orderSuccess(id)}><Result key={id} id={id} /></AuthGate>;
}

function Result({ id }) {
  const { data, error, loading, retry: reload } = useApi(id, () => fetchPaymentStatus(id));
  const [updated, setUpdated] = useState(null);
  const [checking, setChecking] = useState(false);
  const onSettled = useCallback((order) => (order ? setUpdated(order) : reload()), [reload]);
  const payment = useRetryPayment(onSettled);

  if (loading) return <div className="container-x py-16"><div className="skeleton mx-auto h-80 max-w-2xl" /></div>;
  if (error) return <div className="container-x py-10"><ErrorState title="Couldn't load your order" message={error} onRetry={reload} /></div>;

  const order = updated || data;
  const placed = isOrderPlaced(order);
  const cancelled = order.orderStatus === "CANCELLED";
  const { Icon, tone, title } = views[placed ? "placed" : cancelled ? "cancelled" : "pending"];

  const check = async () => {
    setChecking(true);
    try {
      const latest = await fetchPaymentStatus(id);
      setUpdated(latest);
      if (isOrderPlaced(latest)) await syncAfterOrder(latest);
      else if (latest.orderStatus === "PENDING") toast("Payment is still pending", { type: "info" });
    } catch (err) {
      toast(err.message, { type: "error" });
    } finally {
      setChecking(false);
    }
  };

  return (
    <ParallaxScene as="section" className="relative isolate overflow-hidden">
      <FloatingItem name="ghee" className="top-10 left-[8%] hidden w-16 lg:block" tilt={-8} />
      <FloatingItem name="chai" className="right-[8%] bottom-16 hidden w-16 lg:block" tilt={10} slow />
      <div className="container-x py-10 sm:py-14">
        <div className="card mx-auto max-w-2xl animate-pop p-6 text-center sm:p-10">
          {placed && (
            <div className="relative mx-auto mb-2 h-32 w-40">
              <Image src="/images/banners/scooter.webp" alt="" fill sizes="160px" className="object-contain product-shadow" />
            </div>
          )}
          <span className={cn("mx-auto grid size-14 place-items-center rounded-full", tone)}><Icon className="size-8" aria-hidden /></span>
          <h1 className="mt-4 text-2xl sm:text-3xl">{title}</h1>
          <p className="mt-2 text-muted-strong">
            Order <strong className="text-ink">#{order.orderNumber}</strong>.{" "}
            {placed ? "Thank you for shopping with us." : cancelled ? order.cancellation?.reason || "" : "Your items are still in your cart."}
          </p>
          {!placed && !cancelled && order.paymentExpiresAt && order.canRetryPayment && (
            <p className="mt-1 text-sm text-muted-strong">Complete payment before {formatDateTime(order.paymentExpiresAt)}.</p>
          )}
          <dl className="mt-6 space-y-2 text-left text-sm">
            <div className="flex justify-between gap-4"><dt className="shrink-0 text-muted-strong">Deliver to</dt><dd className="text-right font-semibold">{formatAddress(order.deliveryAddress)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted-strong">Payment</dt><dd className="font-semibold">{order.paymentMethod === "COD" ? paymentLabel("COD") : order.paymentStatus === "PAID" ? "Paid online" : "Online"}</dd></div>
            <div className="flex justify-between gap-4 border-t border-line pt-2 text-base"><dt className="font-bold">{placed && order.paymentMethod === "COD" ? "To pay on delivery" : "Total"}</dt><dd className="font-extrabold">{formatAmount(order.grandTotal)}</dd></div>
          </dl>
          <div className="mt-3"><OrderItems items={order.items} /></div>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {placed ? (
              <>
                <Button href={ROUTES.order(order.id)}>Track Order</Button>
                <Button href={ROUTES.shop} variant="outline">Continue Shopping</Button>
              </>
            ) : cancelled ? (
              <>
                <Button href={ROUTES.cart}>Back to Cart</Button>
                <Button href={ROUTES.order(order.id)} variant="outline">View Order</Button>
              </>
            ) : (
              <>
                {order.canRetryPayment && <Button loading={payment.busy} disabled={checking} onClick={() => payment.retry(order.id)}>Retry Payment</Button>}
                <Button variant="outline" loading={checking} disabled={payment.busy} onClick={check}>Check Status</Button>
                <Button href={ROUTES.cart} variant="ghost">Back to Cart</Button>
              </>
            )}
          </div>
        </div>
      </div>
    </ParallaxScene>
  );
}

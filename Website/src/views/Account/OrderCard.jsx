import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import ProductImage from "@/components/product/ProductImage";
import { ORDER_STATUS } from "@/constants/commerce";
import { ROUTES } from "@/routes/paths";
import { formatDay, formatAmount, pluralize, titleCase } from "@/utils/format";
import { toImageSrc } from "@/utils/image";

export function OrderBadge({ status }) {
  const s = ORDER_STATUS[status] || { label: titleCase(status), tone: "neutral" };
  return <Badge tone={s.tone} dot>{s.label}</Badge>;
}

export function DeliveryCode({ code, className }) {
  if (!code) return null;
  return (
    <p className={`rounded-xl bg-mint px-3 py-2 text-sm text-primary ${className || ""}`}>
      Delivery code <strong className="ml-1 text-base tracking-[0.2em]">{code}</strong>
    </p>
  );
}

export default function OrderCard({ order }) {
  const active = !["DELIVERED", "CANCELLED"].includes(order.orderStatus);
  const extra = order.lineCount - order.items.length;

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={ROUTES.order(order.id)} className="font-extrabold hover:text-primary">#{order.orderNumber}</Link>
          <p className="text-xs text-muted-strong">{formatDay(order.createdAt)} · {pluralize(order.itemCount, "item")}</p>
        </div>
        <OrderBadge status={order.orderStatus} />
      </div>
      <div className="mt-3 flex items-center gap-2">
        {order.items.map((i) => <ProductImage key={i.variantId} src={toImageSrc(i.productImage, 120)} alt={i.productName} className="size-12" sizes="48px" />)}
        {extra > 0 && <span className="text-xs font-bold text-muted-strong">+{extra}</span>}
        <span className="ml-auto text-base font-extrabold">{formatAmount(order.grandTotal)}</span>
      </div>
      <DeliveryCode code={order.deliveryCode} className="mt-3" />
      <div className="mt-4">
        <Button href={ROUTES.order(order.id)} size="sm" variant={active ? "primary" : "outline"}>
          {order.canRetryPayment ? "Complete Payment" : active ? "Track Order" : "View Details"} <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </article>
  );
}

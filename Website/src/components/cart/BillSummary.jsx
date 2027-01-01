import { cn, formatAmount } from "@/utils/format";

export function BillRow({ label, value, tone, strong }) {
  return (
    <div className={cn("flex items-center justify-between gap-4", strong ? "border-t border-line pt-3 text-lg font-extrabold" : "text-sm")}>
      <dt className={strong ? "" : "text-muted-strong"}>{label}</dt>
      <dd className={cn("text-right font-bold tabular-nums", strong && "font-extrabold", tone)}>{value}</dd>
    </div>
  );
}

// Renders the backend's pricing object, shared by checkout and order details.
export default function BillSummary({ pricing, couponCode, className }) {
  const p = pricing;
  return (
    <dl className={cn("space-y-3", className)}>
      <BillRow label="Item Total (MRP)" value={formatAmount(p.subtotal)} />
      {p.productDiscount > 0 && <BillRow label="Product Discount" value={`−${formatAmount(p.productDiscount)}`} tone="text-fresh-700" />}
      {p.couponDiscount > 0 && <BillRow label={`Coupon${couponCode ? ` (${couponCode})` : ""}`} value={`−${formatAmount(p.couponDiscount)}`} tone="text-fresh-700" />}
      <BillRow label="Delivery Fee" value={p.deliveryCharge ? formatAmount(p.deliveryCharge) : "FREE"} tone={!p.deliveryCharge && "text-fresh-700"} />
      {p.handlingCharge > 0 && <BillRow label="Handling Fee" value={formatAmount(p.handlingCharge)} />}
      {!p.taxInclusive && p.taxAmount > 0 && <BillRow label="Taxes" value={formatAmount(p.taxAmount)} />}
      <BillRow label="Total" value={formatAmount(p.grandTotal)} strong />
      {p.taxInclusive && <p className="text-right text-xs text-muted-strong">Inclusive of all taxes</p>}
    </dl>
  );
}

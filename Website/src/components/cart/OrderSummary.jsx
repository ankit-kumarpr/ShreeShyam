"use client";

import Link from "next/link";
import { ShieldCheck, Tag } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { ROUTES } from "@/routes/paths";
import { formatAmount, pluralize } from "@/utils/format";
import { BillRow } from "./BillSummary";
import DeliveryMeter from "./DeliveryMeter";

export default function OrderSummary({ action }) {
  const { lines, estimate, bill, charges, signedIn } = useCart();
  if (!lines.length) return null;
  const t = bill?.totals;
  const pending = signedIn ? "…" : "At checkout";

  return (
    <aside className="card space-y-5 p-5 sm:p-6">
      <h2 className="text-lg">Order Summary</h2>
      <DeliveryMeter subtotal={estimate.subtotal} charges={charges} />
      <dl className="space-y-3 border-t border-line pt-4">
        <BillRow label={`Subtotal (${pluralize(t ? t.itemCount : estimate.itemCount, "item")})`} value={formatAmount(t ? t.subtotal : estimate.subtotal)} />
        <BillRow label="Delivery Fee" value={t ? (t.deliveryCharge ? formatAmount(t.deliveryCharge) : "FREE") : pending} tone={t && !t.deliveryCharge && "text-fresh-700"} />
        {t?.handlingCharge > 0 && <BillRow label="Handling Fee" value={formatAmount(t.handlingCharge)} />}
        {t && !bill.charges.taxInclusive && t.tax > 0 && <BillRow label="Taxes" value={formatAmount(t.tax)} />}
        {(t ? t.savings : estimate.savings) > 0 && <BillRow label="You save on MRP" value={formatAmount(t ? t.savings : estimate.savings)} tone="text-fresh-700" />}
        <BillRow label={t || signedIn ? "Total" : "Estimated Total"} value={formatAmount(t ? t.grandTotal : estimate.subtotal)} strong />
      </dl>
      <p className="flex items-center gap-2 text-xs text-muted-strong">
        <Tag className="size-4 shrink-0 text-primary" aria-hidden />
        <span>Apply coupons at checkout. <Link href={ROUTES.offers} className="font-bold text-primary hover:underline">See offers</Link></span>
      </p>
      {action}
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-strong">
        <ShieldCheck className="size-4 text-primary" aria-hidden /> Safe and secure checkout
      </p>
    </aside>
  );
}

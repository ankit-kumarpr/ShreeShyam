import { Truck } from "lucide-react";
import { formatPrice } from "@/utils/format";

export default function DeliveryMeter({ subtotal, charges }) {
  const threshold = charges?.freeDeliveryThreshold || 0;
  if (!threshold || !charges.deliveryCharge) return null;
  const remaining = threshold - subtotal;
  const progress = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div className="rounded-2xl bg-mint p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Truck className="size-4 shrink-0" aria-hidden />
        {remaining <= 0 ? "Yay! You've unlocked free delivery" : `Add ${formatPrice(Math.ceil(remaining))} more for free delivery`}
      </p>
      <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white">
        <div className="h-full rounded-full bg-gradient-to-r from-fresh to-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}

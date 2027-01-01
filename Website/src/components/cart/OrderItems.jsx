import Link from "next/link";
import ProductImage from "@/components/product/ProductImage";
import { ROUTES } from "@/routes/paths";
import { variantLabel } from "@/services/productService";
import { formatAmount } from "@/utils/format";
import { toImageSrc } from "@/utils/image";

// Line items from a checkout quote or a placed order.
export default function OrderItems({ items, linked }) {
  return (
    <ul className="divide-y divide-line text-left">
      {items.map((i) => (
        <li key={i.variantId} className="flex items-center gap-3 py-3">
          <ProductImage src={toImageSrc(i.productImage, 160)} alt="" className="size-14" sizes="56px" />
          <div className="min-w-0 flex-1 text-sm">
            {linked ? <Link href={ROUTES.product({ id: i.productId })} className="block truncate font-semibold hover:text-primary">{i.productName}</Link> : <p className="truncate font-semibold">{i.productName}</p>}
            <p className="text-xs text-muted-strong">{variantLabel({ name: i.variantName, quantity: i.packQuantity, unit: i.unit })} × {i.quantity}</p>
          </div>
          <span className="text-sm font-bold">{formatAmount(i.itemTotal)}</span>
        </li>
      ))}
    </ul>
  );
}

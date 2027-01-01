import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ROUTES } from "@/routes/paths";

export default function Breadcrumbs({ items }) {
  const trail = [{ label: "Home", href: ROUTES.home }, ...items];
  return (
    <nav aria-label="Breadcrumb" className="mb-5 text-[13px] text-muted-strong">
      <ol className="flex flex-wrap items-center gap-1">
        {trail.map((item, i) => (
          <li key={item.label} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
            {item.href && i < trail.length - 1 ? (
              <Link href={item.href} className="hover:text-primary">{item.label}</Link>
            ) : (
              <span aria-current="page" className="font-semibold text-ink">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

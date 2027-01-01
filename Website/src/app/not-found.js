import Image from "next/image";
import { House, Search } from "lucide-react";
import Button from "@/components/common/Button";
import { ROUTES } from "@/routes/paths";

export const metadata = { title: "Page Not Found" };

export default function NotFound() {
  return (
    <div className="container-x flex flex-col items-center py-16 text-center sm:py-24">
      <div className="relative h-40 w-56">
        <Image src="/images/banners/staples.webp" alt="" fill sizes="224px" className="object-contain product-shadow" />
      </div>
      <p className="mt-4 text-6xl font-extrabold tracking-tighter text-primary">404</p>
      <h1 className="mt-2 text-2xl sm:text-3xl">This aisle is empty</h1>
      <p className="mt-2 max-w-md text-muted-strong">The page you&apos;re looking for may have moved or no longer exists. Let&apos;s get you back to fresh groceries.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button href={ROUTES.home}><House className="size-4" aria-hidden /> Back to Home</Button>
        <Button href={ROUTES.shop} variant="outline"><Search className="size-4" aria-hidden /> Browse Shop</Button>
      </div>
    </div>
  );
}

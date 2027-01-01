import { Mail } from "lucide-react";
import NewsletterForm from "@/components/forms/NewsletterForm";
import FloatingItem from "./FloatingItem";

export default function Newsletter() {
  return (
    <section className="container-x pb-12 lg:pb-16">
      <div className="relative isolate grid items-center gap-6 overflow-hidden rounded-panel bg-hero-forest p-6 text-white sm:p-10 lg:grid-cols-2 lg:gap-12 lg:p-14">
        <FloatingItem name="honey" className="-top-6 -right-4 -z-10 w-24 opacity-40" tilt={18} />
        <div>
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-white/10 text-lime-300"><Mail className="size-6" aria-hidden /></span>
          <h2 className="text-2xl sm:text-3xl">Fresh Deals in Your Inbox</h2>
          <p className="mt-2 max-w-md text-sm text-white/75 sm:text-base">Subscribe for weekly offers, seasonal arrivals and healthy recipes.</p>
        </div>
        <NewsletterForm />
      </div>
    </section>
  );
}

import Link from "next/link";
import Accordion from "@/components/common/Accordion";
import Button from "@/components/common/Button";
import ContentUnavailable from "@/components/common/ContentUnavailable";
import PageBanner from "@/components/common/PageBanner";
import { ROUTES } from "@/routes/paths";
import { getContent } from "@/services/server/content";

export const metadata = { title: "FAQs" };

export default async function Page() {
  const { faqs, site } = (await getContent()).data;
  return (
    <>
      <PageBanner eyebrow="Help centre" title="Frequently Asked Questions" subtitle="Answers about orders, delivery, payments and returns" theme="green" image="/images/banners/dairy.webp" />
      <div className="container-x mx-auto max-w-3xl py-10 sm:py-14">
        {faqs.length ? <Accordion items={faqs} /> : <ContentUnavailable title="No FAQs available right now" />}
        <div className="mt-10 rounded-panel bg-hero-forest p-6 text-center text-white sm:p-8">
          <h2 className="text-xl">Still have a question?</h2>
          {site.hours && <p className="mt-2 text-sm text-white/75">Support hours: {site.hours}</p>}
          <Button href={ROUTES.contact} variant="light" className="mt-5">Contact Support</Button>
          <p className="mt-4 text-xs text-white/60">You can also read our <Link href={ROUTES.shipping} className="font-bold text-lime-300 hover:underline">shipping policy</Link>.</p>
        </div>
      </div>
    </>
  );
}

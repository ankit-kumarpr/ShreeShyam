import { Clock, Mail, MapPin, Phone } from "lucide-react";
import Accordion from "@/components/common/Accordion";
import ContentUnavailable from "@/components/common/ContentUnavailable";
import PageBanner from "@/components/common/PageBanner";
import SectionHeader from "@/components/common/SectionHeader";
import { ROUTES } from "@/routes/paths";
import { phoneHref } from "@/services/contentService";
import { getContent } from "@/services/server/content";
import ContactForm from "@/views/StaticPages/ContactForm";

export const metadata = { title: "Contact Us" };

export default async function Page() {
  const { site, pages, faqs } = (await getContent()).data;
  const help = pages.help;
  const details = [
    { Icon: Phone, title: "Call us", text: site.phone, href: phoneHref(site.phone) },
    { Icon: Phone, title: "Alternate number", text: site.alternatePhone, href: phoneHref(site.alternatePhone) },
    { Icon: Mail, title: "Email", text: site.email, href: `mailto:${site.email}` },
    { Icon: MapPin, title: "Visit", text: site.address },
    { Icon: Clock, title: "Support hours", text: site.hours },
  ].filter((d) => d.text);

  return (
    <>
      <PageBanner eyebrow="We're here to help" title={help?.title || "Contact Us"} subtitle={help?.body} theme="cream" image="/images/banners/care.webp" />
      <div className="container-x grid items-start gap-8 py-10 lg:grid-cols-[1fr_380px] lg:py-14">
        <div className="space-y-10">
          {site.email && <ContactForm to={site.email} />}
          {faqs.length > 0 && (
            <section>
              <SectionHeader title="Common Questions" href={ROUTES.faq} />
              <Accordion items={faqs.slice(0, 4)} />
            </section>
          )}
          {!site.email && !faqs.length && <ContentUnavailable />}
        </div>
        <ul className="order-first space-y-3 lg:order-none">
          {details.map(({ Icon, title, text, href }) => (
            <li key={title} className="card flex gap-4 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint text-primary"><Icon className="size-5" aria-hidden /></span>
              <div className="min-w-0">
                <p className="text-sm font-bold">{title}</p>
                {href ? <a href={href} className="text-sm break-all text-muted-strong hover:text-primary">{text}</a> : <p className="text-sm text-muted-strong">{text}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

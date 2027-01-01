import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import Logo from "@/components/common/Logo";
import { FOOTER_LINKS, SITE } from "@/constants/site";
import { phoneHref } from "@/services/contentService";
import { ACCEPTED_PAYMENTS } from "@/constants/commerce";
import FooterCategories from "./FooterCategories";

export default function Footer({ site }) {
  const contact = [
    { Icon: MapPin, text: site.address },
    { Icon: Phone, text: site.phone, href: phoneHref(site.phone) },
    { Icon: Mail, text: site.email, href: `mailto:${site.email}` },
    { Icon: Clock, text: site.hours },
  ].filter((c) => c.text);

  return (
    <footer className="mt-auto bg-forest pb-16 text-white/75 lg:pb-0">
      <div className="container-x grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(4,1fr)] lg:gap-8 lg:py-16">
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo light site={site} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed">{site.tagline}</p>
          <ul className="mt-5 space-y-2.5 text-sm">
            {contact.map(({ Icon, text, href }) => (
              <li key={text} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-lime-300" aria-hidden />
                {href ? <a href={href} className="break-all hover:text-white">{text}</a> : <span>{text}</span>}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:col-span-2 sm:grid-cols-4 lg:contents">
          <div>
            <h2 className="mb-4 text-sm tracking-wide text-white">Categories</h2>
            <ul className="space-y-2.5 text-sm"><FooterCategories /></ul>
          </div>
          {FOOTER_LINKS.map((col) => (
            <div key={col.title}>
              <h2 className="mb-4 text-sm tracking-wide text-white">{col.title}</h2>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}><Link href={l.href} className="transition-colors hover:text-lime-300">{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-4 py-6 text-center text-[13px] md:flex-row md:text-left">
          <p className="text-base font-bold text-white">{site.tagline}</p>
          <p>© {SITE.year} {site.name}. All rights reserved.</p>
          <ul className="flex flex-wrap justify-center gap-2" aria-label="Accepted payment methods">
            {ACCEPTED_PAYMENTS.map((m) => (
              <li key={m} className="rounded-md bg-white/10 px-2 py-1 text-[11px] font-semibold text-white/85">{m}</li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

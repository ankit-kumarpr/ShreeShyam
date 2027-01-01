import Image from "next/image";
import { Award, Eye, Target } from "lucide-react";
import { ROUTES } from "@/routes/paths";
import Button from "./Button";
import Reveal from "./Reveal";
import SectionHeader from "./SectionHeader";

export default function WhyChooseUs({ about, tagline }) {
  if (!about) return null;
  const points = [[Award, "Why choose us", about.whyChoose], [Target, "Our mission", about.mission], [Eye, "Our vision", about.vision]].filter((p) => p[2]);

  return (
    <section className="bg-white">
      <div className="container-x section-y grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <Reveal className="relative overflow-hidden rounded-panel bg-hero-forest p-6 text-white sm:p-10">
          <p className="text-xs font-bold tracking-[0.14em] text-lime-300 uppercase">Our promise</p>
          <p className="mt-3 max-w-sm text-2xl leading-tight font-extrabold tracking-tight sm:text-3xl">{about.tagline || tagline}</p>
          <div className="relative mx-auto mt-6 h-52 sm:h-64">
            <Image src="/images/banners/staples.webp" alt="" fill sizes="360px" className="animate-float-slow object-contain drop-shadow-2xl" />
          </div>
        </Reveal>
        <div>
          <SectionHeader eyebrow="About us" title={about.title} subtitle={about.body} />
          <ul className="space-y-5">
            {points.map(([Icon, title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint text-primary"><Icon className="size-5" aria-hidden /></span>
                <div>
                  <h3 className="text-base">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-strong">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button href={ROUTES.about} variant="outline" className="mt-7">Learn More</Button>
        </div>
      </div>
    </section>
  );
}

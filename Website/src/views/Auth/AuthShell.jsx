import Image from "next/image";
import Logo from "@/components/common/Logo";
import { getContent } from "@/services/server/content";
import FloatingItem from "@/components/common/FloatingItem";
import { cn } from "@/utils/format";

export default async function AuthShell({ title, subtitle, step, children }) {
  const { site } = (await getContent()).data;
  return (
    <div className="container-x grid items-center gap-8 py-8 lg:grid-cols-2 lg:gap-14 lg:py-14">
      <div className="relative isolate hidden overflow-hidden rounded-panel bg-hero-cream p-10 lg:block">
        <FloatingItem name="chai" className="top-6 right-8 w-16" tilt={12} />
        <FloatingItem name="ghee" className="bottom-10 left-6 w-14" tilt={-8} slow />
        <Logo site={site} />
        <h2 className="mt-8 text-4xl leading-tight text-forest">Good Food<br />Good Mood</h2>
        <p className="mt-3 max-w-xs text-ink/70">Fresh groceries, honest prices and doorstep delivery for your family.</p>
        <div className="relative mt-6 h-72">
          <Image src="/images/banners/chai.webp" alt="" fill sizes="420px" className="animate-float-slow object-contain hero-shadow" />
        </div>
      </div>
      <div className="card mx-auto w-full max-w-md p-6 sm:p-8">
        {step && (
          <div className="mb-5">
            <p className="mb-2 text-xs font-bold tracking-wide text-primary uppercase">Step {step} of 2</p>
            <div className="flex gap-2" aria-hidden>
              {[1, 2].map((n) => <span key={n} className={cn("h-1.5 flex-1 rounded-full", n <= step ? "bg-primary" : "bg-line")} />)}
            </div>
          </div>
        )}
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm text-muted-strong">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

import { cn } from "@/utils/format";

export default function EmptyState({ icon: Icon, title, text, children, tone = "default", className }) {
  return (
    <div className={cn("card flex flex-col items-center px-6 py-14 text-center", className)}>
      {Icon && (
        <div className={cn("mb-5 grid size-20 place-items-center rounded-full ring-8", tone === "error" ? "bg-red-50 text-red-600 ring-red-50/50" : "bg-mint text-primary ring-mint/50")}>
          <Icon className="size-9" strokeWidth={1.6} aria-hidden />
        </div>
      )}
      <h2 className="text-xl">{title}</h2>
      {text && <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-strong">{text}</p>}
      {children && <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div>}
    </div>
  );
}

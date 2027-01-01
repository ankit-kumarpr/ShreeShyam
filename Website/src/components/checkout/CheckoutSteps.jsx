import { Check } from "lucide-react";
import { cn } from "@/utils/format";

const steps = ["Shipping", "Payment", "Review"];

export default function CheckoutSteps({ current, onBack }) {
  return (
    <ol className="mb-8 flex items-center" aria-label="Checkout progress">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className={cn("flex items-center", i < steps.length - 1 && "flex-1")}>
            <button type="button" disabled={!done} onClick={() => onBack(i)} aria-current={active ? "step" : undefined} className="flex flex-col items-center gap-1.5 disabled:cursor-default">
              <span className={cn("grid size-9 place-items-center rounded-full text-sm font-extrabold ring-2 transition-colors", done ? "bg-primary text-white ring-primary" : active ? "bg-mint text-primary ring-primary" : "bg-white text-muted ring-line")}>
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <span className={cn("text-xs font-bold", active || done ? "text-primary" : "text-muted-strong")}>{label}</span>
            </button>
            {i < steps.length - 1 && <span className={cn("mx-3 mb-5 h-0.5 flex-1 rounded", done ? "bg-primary" : "bg-line")} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}

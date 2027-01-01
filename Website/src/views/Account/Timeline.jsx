import { Check, CircleX } from "lucide-react";
import { ORDER_STEPS } from "@/constants/commerce";
import { cn, formatDateTime } from "@/utils/format";

export default function Timeline({ order }) {
  if (order.orderStatus === "CANCELLED") {
    const c = order.cancellation;
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800">
        <CircleX className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <p className="font-bold">Order cancelled</p>
          {c?.reason && <p className="text-red-700/80">{c.reason}</p>}
          {c?.at && <p className="text-xs text-red-700/80">{formatDateTime(c.at)}</p>}
        </div>
      </div>
    );
  }
  const current = ORDER_STEPS.findIndex((s) => s.id === order.orderStatus);
  const reachedAt = new Map(order.timeline.filter((t) => t.type === "ORDER").map((t) => [t.status, t.at]));

  return (
    <ol className="relative space-y-6 pl-2">
      {ORDER_STEPS.map((s, i) => {
        const done = i <= current;
        const at = reachedAt.get(s.id);
        return (
          <li key={s.id} className="relative flex gap-4">
            {i < ORDER_STEPS.length - 1 && <span className={cn("absolute top-8 left-[15px] h-[calc(100%-8px)] w-0.5", i < current ? "bg-primary" : "bg-line")} aria-hidden />}
            <span className={cn("relative z-10 grid size-8 shrink-0 place-items-center rounded-full", done ? "bg-primary text-white" : "bg-sand text-muted")}>
              {done ? <Check className="size-4" /> : <span className="size-2 rounded-full bg-current" />}
            </span>
            <div>
              <p className={cn("text-sm font-bold", !done && "text-muted-strong")}>{s.label}</p>
              <p className="text-xs text-muted-strong">{done ? (at ? formatDateTime(at) : "Done") : i === current + 1 ? "Up next" : "Pending"}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

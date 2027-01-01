import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/utils/format";

export default function FormAlert({ message, tone = "error", className }) {
  if (!message) return null;
  const ok = tone === "success";
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <div role={ok ? "status" : "alert"} className={cn("flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm font-medium", ok ? "border-primary/20 bg-mint text-primary" : "border-red-200 bg-red-50 text-red-700", className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

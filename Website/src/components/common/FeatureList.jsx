import Icon from "./Icon";
import { cn } from "@/utils/format";

export function FeatureIcon({ name, className }) {
  return (
    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary-600 to-forest text-white shadow-btn sm:size-12", className)}>
      <Icon name={name} className="size-5 sm:size-[22px]" />
    </span>
  );
}

export default function FeatureList({ items, className }) {
  return (
    <ul className={cn("card grid grid-cols-2 gap-px overflow-hidden lg:grid-cols-4", className)}>
      {items.map((f) => (
        <li key={f.title} className="flex flex-col items-center gap-2 p-4 text-center outline outline-line sm:flex-row sm:gap-3.5 sm:p-5 sm:text-left lg:justify-center">
          <FeatureIcon name={f.icon} />
          <div>
            <p className="text-sm font-extrabold sm:text-[15px]">{f.title}</p>
            <p className="text-xs text-muted-strong sm:text-[13px]">{f.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

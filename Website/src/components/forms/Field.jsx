"use client";

import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/utils/format";

export const inputClass = (error) =>
  cn(
    "w-full rounded-xl border bg-white px-4 text-[15px] text-ink transition-colors placeholder:text-muted/80 focus:ring-4 focus:outline-none sm:text-sm",
    error ? "border-red-400 focus:border-red-500 focus:ring-red-100" : "border-[#e2dccf] hover:border-[#cfc7b6] focus:border-primary focus:ring-primary/10",
  );

function Wrapper({ id, label, error, hint, className, children }) {
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>}
      {children}
      {error ? (
        <p id={`${id}-msg`} role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
      ) : hint ? (
        <p id={`${id}-msg`} className="mt-1.5 text-xs text-muted-strong">{hint}</p>
      ) : null}
    </div>
  );
}

const a11y = (id, error, hint) => ({
  id,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error || hint ? `${id}-msg` : undefined,
});

export function Input({ label, error, hint, className, type = "text", ...props }) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} className={className}>
      <div className="relative">
        <input {...a11y(id, error, hint)} type={isPassword && show ? "text" : type} className={cn(inputClass(error), "h-12", isPassword && "pr-12")} {...props} />
        {isPassword && (
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute inset-y-0 right-1 my-auto grid size-10 place-items-center rounded-lg text-muted-strong hover:text-ink">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        )}
      </div>
    </Wrapper>
  );
}

export function Textarea({ label, error, hint, className, rows = 4, ...props }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} className={className}>
      <textarea {...a11y(id, error, hint)} rows={rows} className={cn(inputClass(error), "resize-y py-3")} {...props} />
    </Wrapper>
  );
}

export function Select({ label, error, hint, className, options, placeholder, ...props }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} className={className}>
      <select {...a11y(id, error, hint)} className={cn(inputClass(error), "h-12")} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return <option key={opt.value} value={opt.value}>{opt.label}</option>;
        })}
      </select>
    </Wrapper>
  );
}

export function Checkbox({ label, error, value, className, ...props }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="inline-flex items-start gap-2.5 text-sm text-ink/80">
        <input {...a11y(id, error)} type="checkbox" checked={Boolean(value)} className="mt-0.5 size-4 shrink-0" {...props} />
        <span>{label}</span>
      </label>
      {error && <p id={`${id}-msg`} role="alert" className="mt-1 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}

export function Switch({ label, description, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="block text-xs text-muted-strong">{description}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-[#d6d0c3] transition-colors peer-checked:bg-primary peer-focus-visible:ring-2 peer-focus-visible:ring-fresh after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
    </label>
  );
}

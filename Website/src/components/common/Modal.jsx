"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useLockBody } from "@/hooks/useUi";
import { cn } from "@/utils/format";

const layouts = {
  center: { wrap: "items-end justify-center sm:items-center sm:p-4", panel: "max-h-[90dvh] w-full rounded-t-3xl animate-sheet sm:max-w-lg sm:rounded-3xl sm:animate-pop" },
  left: { wrap: "justify-start", panel: "h-full w-[86%] max-w-sm animate-drawer rounded-r-3xl" },
  bottom: { wrap: "items-end", panel: "max-h-[85dvh] w-full rounded-t-3xl animate-sheet" },
};

export default function Modal({ open, onClose, title, children, footer, variant = "center", className }) {
  const id = useId();
  const panel = useRef(null);
  useLockBody(open, onClose);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    panel.current?.focus();
    return () => previous?.focus?.();
  }, [open]);

  if (!open) return null;
  const l = layouts[variant];

  return createPortal(
    <div className={cn("fixed inset-0 z-[80] flex", l.wrap)}>
      <div className="absolute inset-0 animate-fade bg-forest/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={cn("relative flex flex-col overflow-hidden bg-white shadow-2xl outline-none", l.panel, className)}>
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 id={id} className="text-lg">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full text-muted-strong hover:bg-sand">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex gap-3 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

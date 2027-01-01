"use client";

import Link from "next/link";
import { AnimatePresence, LazyMotion, domAnimation, m } from "framer-motion";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
import { useUiStore } from "@/store/uiStore";

const styles = {
  success: { Icon: CircleCheck, color: "text-lime-300" },
  error: { Icon: CircleAlert, color: "text-red-300" },
  info: { Icon: Info, color: "text-sky-300" },
};

export default function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismiss);

  return (
    <LazyMotion features={domAnimation} strict>
      <div aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-36 z-[90] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 lg:bottom-6 lg:items-end">
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const { Icon, color } = styles[t.type] || styles.success;
            return (
              <m.div
                key={t.id}
                initial={{ opacity: 0, y: 16, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.15 } }}
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-forest py-3 pr-2 pl-4 text-sm text-white shadow-lift"
              >
                <Icon className={`size-5 shrink-0 ${color}`} aria-hidden />
                <p className="flex-1 font-medium">{t.message}</p>
                {t.action && (
                  <Link href={t.action.href} onClick={() => dismiss(t.id)} className="shrink-0 font-bold text-lime-300 hover:underline">
                    {t.action.label}
                  </Link>
                )}
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-white/10">
                  <X className="size-4" />
                </button>
              </m.div>
            );
          })}
        </AnimatePresence>
      </div>
    </LazyMotion>
  );
}

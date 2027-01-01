"use client";

import { cn } from "@/utils/format";

function onMove(e) {
  if (e.pointerType !== "mouse") return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width - 0.5) * 6).toFixed(2)}deg`);
  el.style.setProperty("--rx", `${(((e.clientY - r.top) / r.height - 0.5) * -6).toFixed(2)}deg`);
}
function onLeave(e) {
  e.currentTarget.style.setProperty("--rx", "0deg");
  e.currentTarget.style.setProperty("--ry", "0deg");
}

export default function TiltCard({ className, children }) {
  return (
    <article className={cn("tilt-card", className)} onPointerMove={onMove} onPointerLeave={onLeave}>
      {children}
    </article>
  );
}

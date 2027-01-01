"use client";

import { useRef } from "react";

// Writes pointer position to CSS variables; no React re-renders.
export default function ParallaxScene({ as: Tag = "div", className, children, ...props }) {
  const frame = useRef(0);

  const onMove = (e) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--px", ((clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty("--py", ((clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  };
  const onLeave = (e) => {
    cancelAnimationFrame(frame.current);
    e.currentTarget.style.setProperty("--px", 0);
    e.currentTarget.style.setProperty("--py", 0);
  };

  return (
    <Tag className={className} onPointerMove={onMove} onPointerLeave={onLeave} {...props}>
      {children}
    </Tag>
  );
}

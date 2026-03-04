"use client";

import { useEffect, useRef, useState } from "react";

export function AnimatedNumber({
  value,
  durationMs = 700
}: {
  value: number;
  durationMs?: number;
}) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevValueRef = useRef(value);

  useEffect(() => {
    const from = prevValueRef.current;
    const to = value;
    if (from === to) return;

    let raf = 0;
    const start = performance.now();
    const delta = to - from;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + delta * eased;
      setDisplayValue(Math.round(current));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = to;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [durationMs, value]);

  return <>{displayValue}</>;
}

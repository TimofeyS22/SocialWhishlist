import React, { useEffect, useRef, useState } from 'react';
import { Text, TextProps } from 'react-native';

export function AnimatedNumber({
  value,
  durationMs = 420,
  textProps,
}: {
  value: number;
  durationMs?: number;
  textProps?: TextProps;
}) {
  const [display, setDisplay] = useState(value);
  const rafRef = useRef<number | null>(null);
  const fromRef = useRef(value);

  useEffect(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    const start = Date.now();
    const startValue = fromRef.current;
    const delta = value - startValue;

    const step = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startValue + delta * eased);
      setDisplay(next);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [durationMs, value]);

  return <Text {...textProps}>{display}</Text>;
}

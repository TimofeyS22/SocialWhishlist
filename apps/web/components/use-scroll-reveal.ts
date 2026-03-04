"use client";

import { useCallback, useEffect, useState } from "react";

export function useScrollReveal<T extends HTMLElement>() {
  const [node, setNode] = useState<T | null>(null);
  const ref = useCallback((element: T | null) => {
    setNode(element);
  }, []);

  useEffect(() => {
    const root = node;
    if (!root) return;

    document.documentElement.classList.add("reveal-ready");

    const markVisible = (target: Element) => {
      target.classList.add("is-visible");
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          markVisible(entry.target);
          observer.unobserve(entry.target);
        }
      },
      {
        threshold: 0.16,
        rootMargin: "0px 0px -8% 0px"
      }
    );

    const targets = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    if (root.hasAttribute("data-reveal")) {
      targets.unshift(root);
    }
    const viewportHeight = window.innerHeight || 0;
    targets.forEach((target) => {
      const rect = target.getBoundingClientRect();
      if (rect.top < viewportHeight * 0.92) {
        markVisible(target);
      } else {
        observer.observe(target);
      }
    });

    return () => observer.disconnect();
  }, [node]);

  return ref;
}

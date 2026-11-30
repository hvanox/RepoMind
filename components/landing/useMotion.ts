"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP, ScrollTrigger);
  gsap.defaults({ ease: "expo.out", duration: 0.9 });
}

const numberFormat = new Intl.NumberFormat("en-US");

/**
 * Motion layer for the landing page.
 *
 * The markup always renders the final, readable state first. GSAP only adds
 * motion that CSS does not already own: section entrances, the measured figures
 * in the proof table, and the scroll drift of the margin notes. The hero
 * headline keeps its CSS mask reveal so there is no flash before hydration.
 *
 * With reduced motion GSAP sets end states and creates no scroll animation.
 */
export function useMotion() {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;

      const reveal = gsap.utils.toArray<HTMLElement>("[data-reveal]", root);
      const counters = gsap.utils.toArray<HTMLElement>("[data-count]", root);

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(reveal, { clearProps: "all", opacity: 1, y: 0 });
      }, root);

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        document.documentElement.classList.add("has-gsap");

        // Sections enter once: 18px rise, 70ms apart, in page order.
        gsap.set(reveal, { opacity: 0, y: 18 });

        ScrollTrigger.batch(reveal, {
          start: "top 88%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              opacity: 1,
              y: 0,
              duration: 0.8,
              ease: "expo.out",
              stagger: 0.07,
              overwrite: true
            })
        });

        // Measured figures count up when the proof table arrives.
        for (const el of counters) {
          const end = Number(el.dataset.count ?? "0");
          if (!Number.isFinite(end)) continue;
          const value = { current: 0 };
          const format = el.dataset.countFormat === "number" ? numberFormat : null;

          gsap.to(value, {
            current: end,
            duration: 1.1,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 92%", once: true },
            onUpdate: () => {
              const rounded = Math.round(value.current);
              el.textContent = format ? format.format(rounded) : String(rounded);
            },
            onComplete: () => {
              el.textContent = format ? format.format(end) : String(end);
            }
          });
        }

        // The margin notes drift slower than the headline: depth, not decoration.
        gsap.to(".hero-annot", {
          y: -56,
          ease: "none",
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
        });

        gsap.to(".hero-title", {
          y: 44,
          ease: "none",
          scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
        });

        ScrollTrigger.refresh();

        return () => {
          document.documentElement.classList.remove("has-gsap");
        };
      }, root);

      return () => mm.revert();
    },
    { scope }
  );

  return scope;
}

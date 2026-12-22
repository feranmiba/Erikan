import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Badge } from "@/components/ui/badge";

const PHRASES = [
  "Paid once.",
  "Their own keys.",
  "Safe to resume.",
  "Private payslips.",
] as const;

export function SpellLine() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % PHRASES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [reduce]);

  const current = PHRASES[index] ?? PHRASES[0];

  return (
    <div className="min-w-0">
      <div className="mb-5 flex flex-wrap items-center gap-2.5">
        <Badge
          variant="outline"
          className="gap-2 rounded-full border-primary/25 bg-card/80 px-3 py-1 text-xs font-medium text-foreground shadow-xs backdrop-blur"
        >
          <span className="live-dot" aria-hidden="true" />
          Stellar Testnet · Soroban Confidential Payroll
        </Badge>
      </div>
      <h1 className="text-4xl leading-[1.04] tracking-tight sm:text-5xl md:text-6xl lg:text-[4.25rem]">
        <span className="sr-only">{`Pay every person on Stellar. ${current}`}</span>
        <span className="block max-w-[12ch]" aria-hidden="true">
          Pay every person on Stellar.
        </span>
        <span
          className="relative mt-1.5 block min-h-[1.22em] overflow-hidden"
          aria-hidden="true"
        >
          {reduce ? (
            <span className="hero-gradient-text inline-block pb-1">{PHRASES[0]}</span>
          ) : (
            <AnimatePresence mode="wait">
              <motion.span
                key={current}
                initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -20, filter: "blur(6px)" }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                className="hero-gradient-text inline-block pb-1"
              >
                {current}
              </motion.span>
            </AnimatePresence>
          )}
        </span>
      </h1>
    </div>
  );
}

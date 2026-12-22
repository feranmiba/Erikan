import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Eye, ExternalLink, Globe, KeyRound, Lock, ShieldCheck, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PublicRun } from "@/run-store";

type LensMode = "public" | "employee" | "auditor";

const MODES: Array<{ id: LensMode; label: string; caption: string }> = [
  {
    id: "public",
    label: "Public chain",
    caption: "Anyone on Stellar sees settled transfers and contract marks, never the book’s amounts.",
  },
  {
    id: "employee",
    label: "Amina’s key",
    caption: "Amina’s local viewing key opens only her own payslip. Co-workers’ lines stay locked.",
  },
  {
    id: "auditor",
    label: "Auditor key",
    caption: "The auditor viewing key decrypts every line in the run for compliance verification.",
  },
];

const DEMO_ROWS = [
  { name: "Amina Bello", work: "Nurse", amount: "250", cipher: "0x4a8f…c19e", mine: true },
  { name: "Kofi Mensah", work: "Driver", amount: "180", cipher: "0x9d12…77b4", mine: false },
  { name: "Tunde Okafor", work: "Dispenser", amount: "310", cipher: "0x2e6c…f03a", mine: false },
] as const;

export function PrivacyLens({
  chainRun,
  txUrl,
}: {
  chainRun: PublicRun | null;
  txUrl: (hash: string) => string;
}) {
  const reduce = useReducedMotion();
  const [modeIndex, setModeIndex] = useState(1);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduce || paused) return;
    const timer = window.setInterval(() => {
      setModeIndex((current) => (current + 1) % MODES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [paused, reduce]);

  const active = MODES[modeIndex] ?? MODES[0];

  const liveTransfers = chainRun?.employees.filter((e) => e.transferTx) ?? [];

  return (
    <div
      className="stage-shell p-5 sm:p-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Mode Switcher Pill Bar */}
      <div
        className="grid grid-cols-3 gap-1 rounded-xl border border-border/80 bg-muted/70 p-1"
        role="tablist"
        aria-label="Key perspective"
      >
        {MODES.map((item, idx) => {
          const selected = idx === modeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setModeIndex(idx);
                setPaused(true);
              }}
              className={`relative flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors sm:text-sm ${
                selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="privacy-lens-pill"
                  className="absolute inset-0 rounded-lg border border-border/80 bg-card shadow-xs"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-1.5">
                {item.id === "public" && <Globe className="size-3.5 shrink-0" />}
                {item.id === "employee" && <KeyRound className="size-3.5 shrink-0" />}
                {item.id === "auditor" && <Eye className="size-3.5 shrink-0" />}
                <span className="truncate">{item.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Mode Caption */}
      <div className="mt-4 min-h-[2.75rem]">
        <AnimatePresence mode="wait">
          <motion.p
            key={active.id}
            initial={reduce ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -5 }}
            transition={{ duration: 0.22 }}
            className="text-sm text-muted-foreground"
          >
            {active.caption}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Animated Rows */}
      <div className="mt-4 grid gap-2.5">
        {DEMO_ROWS.map((row) => {
          const unlocked =
            active.id === "auditor" || (active.id === "employee" && row.mine);

          return (
            <div
              key={row.name}
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                unlocked
                  ? "border-emerald-500/30 bg-emerald-500/[0.06]"
                  : "border-border/75 bg-background/75"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{row.name}</p>
                <p className="text-xs text-muted-foreground">{row.work}</p>
              </div>

              <AnimatePresence mode="wait">
                {unlocked ? (
                  <motion.div
                    key={`${active.id}-${row.name}-open`}
                    initial={reduce ? false : { opacity: 0, scale: 0.9, filter: "blur(4px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={reduce ? undefined : { opacity: 0, scale: 0.9, filter: "blur(4px)" }}
                    transition={{ duration: 0.24 }}
                    className="flex items-center gap-2"
                  >
                    <span className="font-serif text-xl font-semibold text-foreground">
                      {row.amount}
                    </span>
                    <Badge
                      variant="outline"
                      className="gap-1 border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    >
                      <Unlock className="size-3" />
                      Opened
                    </Badge>
                  </motion.div>
                ) : (
                  <motion.div
                    key={`${active.id}-${row.name}-locked`}
                    initial={reduce ? false : { opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={reduce ? undefined : { opacity: 0, scale: 0.92 }}
                    transition={{ duration: 0.22 }}
                    className="flex items-center gap-2"
                  >
                    <span className="cipher-mask rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {active.id === "public" ? row.cipher : "••••••"}
                    </span>
                    <Badge variant="outline" className="gap-1 text-muted-foreground">
                      <Lock className="size-3" />
                      {active.id === "public" ? "Off-site" : "Locked"}
                    </Badge>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Simulation transparency note */}
      <p className="mt-4 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
        Illustrative simulation with fictional names, sample amounts, and example cipher tags. On-chain testnet proofs currently use <code className="cipher-mask">zk: false</code>.
      </p>

      {/* Optional live chain transfers from this browser's run */}
      {liveTransfers.length > 0 && (
        <div className="mt-4 border-t border-border/70 pt-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" />
            Live transfers from your browser run
          </p>
          <div className="flex flex-wrap gap-2">
            {liveTransfers.map((employee) => (
              <Button key={employee.account} variant="outline" size="xs" asChild>
                <a href={txUrl(employee.transferTx as string)} target="_blank" rel="noreferrer">
                  {employee.name}
                  <ExternalLink className="size-3" />
                </a>
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

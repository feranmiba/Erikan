import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  Lock,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type LineTone = "neutral" | "info" | "active" | "success" | "shield" | "locked";

type PreviewLine = {
  initials: string;
  name: string;
  work: string;
  meta: string;
  state: string;
  tone: LineTone;
};

type Frame = {
  id: string;
  phase: string;
  title: string;
  note: string;
  progress: number;
  ledgerTag: string;
  lines: PreviewLine[];
};

const FRAMES: Frame[] = [
  {
    id: "book",
    phase: "Step 01 · Book",
    title: "The pay book is drafted",
    note: "Employer writes the period, roles, and amounts locally in the browser.",
    progress: 14,
    ledgerTag: "Local draft · 0 secrets on server",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "Invite link ready · awaiting wallet",
        state: "Waiting",
        tone: "neutral",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "Invite link ready · awaiting wallet",
        state: "Waiting",
        tone: "neutral",
      },
    ],
  },
  {
    id: "join",
    phase: "Step 02 · Join",
    title: "Each person joins with own keys",
    note: "Public viewing keys register on-chain. Private keys never leave their device.",
    progress: 34,
    ledgerTag: "Self-custody join records verified",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "pvk: 0x9f2a…c41 · sk stays local",
        state: "Joined",
        tone: "info",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "pvk: 0x4b8e…19d · sk stays local",
        state: "Joined",
        tone: "info",
      },
    ],
  },
  {
    id: "paying",
    phase: "Step 03 · Run",
    title: "Confidential transfer in flight",
    note: "Proving and dispatching line 1 through the Stellar confidential token.",
    progress: 56,
    ledgerTag: "Soroban RPC · proving transfer…",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "cipher: 0x7c3e…a91d · settling",
        state: "Paying",
        tone: "active",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "Queued behind line 1",
        state: "Queued",
        tone: "neutral",
      },
    ],
  },
  {
    id: "settled",
    phase: "Step 04 · Marked",
    title: "Amina is paid & marked on-chain",
    note: "Run contract records the settlement so this line can never be paid twice.",
    progress: 76,
    ledgerTag: "tx d158…af4 · marked paid",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "tx d158…af4 · amount off-site",
        state: "Paid",
        tone: "success",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "Run interrupted before line 2",
        state: "Unpaid",
        tone: "neutral",
      },
    ],
  },
  {
    id: "resume",
    phase: "Step 05 · Safe Resume",
    title: "Second press skips anyone paid",
    note: "Idempotent Soroban guard skips Amina automatically and finishes Kofi.",
    progress: 100,
    ledgerTag: "Idempotent guard · 0 double-pays",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "Already marked paid on contract",
        state: "Skipped",
        tone: "shield",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "tx 0b29…8bd · settled & marked",
        state: "Paid",
        tone: "success",
      },
    ],
  },
  {
    id: "read",
    phase: "Step 06 · Dual View",
    title: "Two keys, two views of one run",
    note: "Amina’s payslip unlocks only her amount. Kofi’s stays cryptographically locked.",
    progress: 100,
    ledgerTag: "Payslip view · Amina’s local key",
    lines: [
      {
        initials: "AB",
        name: "Amina Bello",
        work: "Nurse",
        meta: "Decrypted with Amina’s viewing key",
        state: "250 · Opened",
        tone: "success",
      },
      {
        initials: "KM",
        name: "Kofi Mensah",
        work: "Driver",
        meta: "0x8e1b…f02a · key mismatch",
        state: "Locked",
        tone: "locked",
      },
    ],
  },
];

const FRAME_MS = 2800;

function ToneIcon({ tone }: { tone: LineTone }) {
  switch (tone) {
    case "active":
      return <Loader2 className="size-3.5 animate-spin" />;
    case "success":
      return <CheckCircle2 className="size-3.5" />;
    case "shield":
      return <ShieldCheck className="size-3.5" />;
    case "info":
      return <KeyRound className="size-3.5" />;
    case "locked":
      return <Lock className="size-3.5" />;
    default:
      return <Clock className="size-3.5" />;
  }
}

function badgeClass(tone: LineTone): string {
  switch (tone) {
    case "active":
      return "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300";
    case "success":
      return "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";
    case "shield":
      return "border-teal-500/40 bg-teal-500/14 text-teal-800 dark:text-teal-200";
    case "info":
      return "border-primary/30 bg-primary/10 text-primary";
    case "locked":
      return "border-border bg-muted text-muted-foreground";
    default:
      return "border-border bg-background text-muted-foreground";
  }
}

function avatarClass(tone: LineTone): string {
  switch (tone) {
    case "active":
      return "bg-sky-500/15 text-sky-700 ring-2 ring-sky-500/40 dark:text-sky-300";
    case "success":
      return "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/35 dark:text-emerald-300";
    case "shield":
      return "bg-teal-500/15 text-teal-800 ring-1 ring-teal-500/40 dark:text-teal-200";
    case "info":
      return "bg-primary/15 text-primary ring-1 ring-primary/30";
    default:
      return "bg-secondary text-secondary-foreground";
  }
}

export function RunPreview() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const frame = FRAMES[index] ?? FRAMES[0];

  useEffect(() => {
    if (reduce || paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % FRAMES.length);
    }, FRAME_MS);
    return () => window.clearInterval(timer);
  }, [paused, reduce]);

  return (
    <div
      className="stage-shell p-5 sm:p-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Console header */}
      <div className="flex items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="live-dot shrink-0" aria-hidden="true" />
          <span className="truncate text-xs font-medium tracking-wide uppercase text-muted-foreground">
            Live Run Simulation
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="cipher-mask text-[11px] font-medium">
            {String(index + 1).padStart(2, "0")} / {String(FRAMES.length).padStart(2, "0")}
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="rounded-full text-muted-foreground hover:text-foreground"
            aria-label={paused ? "Resume simulation" : "Pause simulation"}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
          </Button>
        </div>
      </div>

      {/* Animated Frame Title & Note */}
      <div className="mt-4 min-h-[5.5rem]">
        <AnimatePresence mode="wait">
          <motion.div
            key={frame.id}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide uppercase text-primary">
                {frame.phase}
              </span>
            </div>
            <p className="mt-1 font-serif text-2xl leading-tight tracking-tight">{frame.title}</p>
            <p className="mt-1.5 text-sm text-muted-foreground">{frame.note}</p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Animated Progress Bar */}
      <div className="mt-4">
        <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary via-teal-400 to-emerald-400"
            initial={false}
            animate={{ width: `${frame.progress}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
      </div>

      {/* Staff Rows */}
      <div className="mt-4 grid gap-2.5">
        {frame.lines.map((line) => (
          <motion.div
            key={line.name}
            layout={!reduce}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/75 bg-background/85 px-3.5 py-3 shadow-2xs"
          >
            <div className="flex items-center gap-3 min-w-0">
              <motion.div
                animate={
                  !reduce && line.tone === "active"
                    ? { scale: [1, 1.06, 1] }
                    : { scale: 1 }
                }
                transition={{ duration: 1.2, repeat: line.tone === "active" ? Infinity : 0 }}
                className={`grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold transition-colors ${avatarClass(line.tone)}`}
              >
                {line.tone === "locked" ? (
                  <Lock className="size-3.5" />
                ) : line.state.includes("Opened") ? (
                  <Unlock className="size-3.5" />
                ) : (
                  line.initials
                )}
              </motion.div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-2">
                  <p className="truncate text-sm font-semibold">{line.name}</p>
                  <span className="text-xs text-muted-foreground">{line.work}</span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.p
                    key={`${frame.id}-${line.meta}`}
                    initial={reduce ? false : { opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={reduce ? undefined : { opacity: 0, x: 4 }}
                    transition={{ duration: 0.2 }}
                    className="cipher-mask truncate text-xs text-muted-foreground"
                  >
                    {line.meta}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${frame.id}-${line.state}`}
                initial={reduce ? false : { opacity: 0, scale: 0.88 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduce ? undefined : { opacity: 0, scale: 0.88 }}
                transition={{ type: "spring", stiffness: 420, damping: 28 }}
              >
                <Badge
                  variant="outline"
                  className={`gap-1.5 px-2.5 py-0.5 text-xs font-medium ${badgeClass(line.tone)}`}
                >
                  <ToneIcon tone={line.tone} />
                  {line.state}
                </Badge>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        ))}
      </div>

      {/* Ledger Footer + Clickable Frame Scrubber */}
      <div className="mt-4 flex items-center justify-between gap-3 pt-1">
        <span className="cipher-mask truncate text-[11px] text-muted-foreground">
          {frame.ledgerTag}
        </span>
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {paused ? "Paused" : "Auto-playing"}
        </span>
      </div>

      <div className="mt-3 flex gap-1.5" role="tablist" aria-label="Simulation frames">
        {FRAMES.map((item, frameIndex) => {
          const active = frameIndex === index;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Jump to ${item.title}`}
              onClick={() => setIndex(frameIndex)}
              className="group relative h-2 flex-1 overflow-hidden rounded-full bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            >
              {active && (
                <motion.span
                  layoutId="preview-scrubber-active"
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                />
              )}
              {!active && frameIndex < index && (
                <span className="absolute inset-0 rounded-full bg-primary/35" />
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
        Illustrative simulation using fictional names and sample figures. Connect Freighter to run real Stellar Testnet transactions.
      </p>
    </div>
  );
}

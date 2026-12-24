import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, BookOpen, Eye, KeyRound, Play } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Reveal } from "@/components/reveal";

type Scene = [string, string];

type PathStep = {
  num: string;
  href: string;
  place: string;
  title: string;
  body: string;
  go: string;
  icon: LucideIcon;
  start?: boolean;
  scenes?: Scene[];
};

const homeSteps: PathStep[] = [
  {
    num: "01",
    href: "#/book",
    place: "Book",
    title: "Write the staff list & schedule",
    body: "Name the period, choose a recurring cadence (monthly, bi-weekly, weekly, or one-time), and pick Fixed or Streaming / Scheduled pay.",
    go: "Open Book",
    icon: BookOpen,
    start: true,
    scenes: [
      ["Amina Bello", "Monthly · Nurse"],
      ["Kofi Mensah", "Monthly · Driver"],
    ],
  },
  {
    num: "02",
    href: "#/join",
    place: "Join",
    title: "Each person joins once with their own keys",
    body: "Send an invite. They connect Freighter and send back a public join record that carries over across recurring periods.",
    go: "Open Join",
    icon: KeyRound,
    scenes: [
      ["Invite link", "Copied"],
      ["Join record", "Reused every period"],
    ],
  },
  {
    num: "03",
    href: "#/run",
    place: "Run",
    title: "Run payroll & roll to the next period",
    body: "Pay accrued or full balances. A second press skips anyone already paid. When settled, start the next period on a new Soroban run ID without double-paying.",
    go: "Open Run",
    icon: Play,
    scenes: [
      ["Period 1", "Paid · Run #1"],
      ["Period 2", "Same keys · Run #2"],
    ],
  },
  {
    num: "04",
    href: "#/auditor",
    place: "Auditor & Payslip",
    title: "Read each period two ways",
    body: "Switch between periods to inspect every line in Auditor, or decrypt a single employee’s payslip locally.",
    go: "Open Auditor",
    icon: Eye,
    scenes: [
      ["Auditor", "Every line / period"],
      ["Payslip", "One person"],
    ],
  },
];

const howSteps: PathStep[] = [
  {
    num: "01",
    href: "#/book",
    place: "Book",
    title: "Write the staff list & recurring schedule",
    body: "On Book, add each person with a name, work, and whole amount (or import CSV). Pick a recurring cadence (Monthly, Bi-weekly, Weekly, or One-time) and either Fixed run or Streaming / Scheduled accrual.",
    go: "Open Book",
    icon: BookOpen,
    start: true,
  },
  {
    num: "02",
    href: "#/join",
    place: "Join",
    title: "Join once with your wallet",
    body: "On Book, copy an invite link. Each person opens it on their own computer, connects Freighter, generates a local viewing key, and sends the public join record back. They never need to re-join for future recurring periods.",
    go: "Open Join",
    icon: KeyRound,
  },
  {
    num: "03",
    href: "#/run",
    place: "Run",
    title: "Pay unpaid lines & start the next period",
    body: "On Run, press Run payroll (or Pay accrued now, then Run full payroll on a streaming window). A second press skips anyone already paid. Once settled, click Start next period to archive the run, advance the period, and open a new Soroban run ID with the same staff and keys.",
    go: "Open Run",
    icon: Play,
  },
  {
    num: "04",
    href: "#/auditor",
    place: "Auditor & Payslip",
    title: "Verify every period",
    body: "After one or more periods run in this browser, switch periods in Activity, Auditor, or Payslip. Auditor opens every amount for that period; Payslip opens one person’s amount with their local viewing key.",
    go: "Open Auditor",
    icon: Eye,
  },
];

export function PathSteps({ detailed = false }: { detailed?: boolean }) {
  const reduce = useReducedMotion();
  const steps = detailed ? howSteps : homeSteps;
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (reduce || hovered) return;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % steps.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [hovered, reduce, steps.length]);

  return (
    <div
      className="grid gap-4 md:grid-cols-2"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {steps.map((step, index) => {
        const Icon = step.icon;
        const isLit = !reduce && activeIndex === index;
        return (
          <Reveal key={step.num} delay={index * 0.06}>
            <a
              href={step.href}
              onMouseEnter={() => setActiveIndex(index)}
              className={`group relative flex h-full flex-col gap-4 overflow-hidden rounded-2xl border p-5 transition-all duration-300 ${
                isLit
                  ? "border-primary/50 bg-card shadow-lg shadow-primary/10"
                  : "border-border bg-card/85 hover:border-primary/40 hover:shadow-md"
              }`}
            >
              {isLit && (
                <motion.div
                  layoutId="path-step-glow"
                  className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent"
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                />
              )}

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-xl transition-colors ${
                      isLit || step.start
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "bg-secondary text-foreground group-hover:bg-primary/15 group-hover:text-primary"
                    }`}
                    aria-hidden="true"
                  >
                    <Icon className="size-5" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="cipher-mask text-xs font-semibold text-primary">
                        {step.num}
                      </span>
                      <span className="text-sm font-semibold text-foreground">{step.place}</span>
                    </div>
                    {step.start && (
                      <Badge variant="secondary" className="mt-0.5 h-5 px-2 text-[11px] text-primary">
                        Start here
                      </Badge>
                    )}
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground transition-transform duration-200 group-hover:translate-x-1 group-hover:text-primary" />
              </div>

              <div>
                <h3 className="font-serif text-2xl leading-snug tracking-tight">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              </div>

              {step.scenes && (
                <div className="mt-auto grid gap-1.5 pt-1">
                  {step.scenes.map(([left, right]) => (
                    <div
                      key={left}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/75 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-foreground">{left}</span>
                      <span className="cipher-mask text-muted-foreground">{right}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-auto flex items-center gap-1.5 pt-1 text-sm font-semibold text-primary">
                <span>{step.go}</span>
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-1" />
              </div>
            </a>
          </Reveal>
        );
      })}
    </div>
  );
}

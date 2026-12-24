import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { CalendarClock, Clock, Radio, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  accrualProgress,
  accruedExact,
  accruedWhole,
  cadenceLabel,
  defaultSchedule,
  formatCountdown,
  isAmount,
  type PayCadence,
  type PayMode,
  type PaySchedule,
  type Person,
} from "@/store";

export function useLiveClock(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

export function SchedulePanel({
  schedule,
  people,
  editable,
  onChange,
}: {
  schedule?: PaySchedule;
  people: Person[];
  editable: boolean;
  onChange?: (next: PaySchedule) => void;
}) {
  const reduce = useReducedMotion();
  const current = schedule ?? defaultSchedule("fixed", "monthly");
  const isStreaming = current.mode === "streaming";
  const cadence: PayCadence = current.cadence ?? "monthly";
  const isRecurring = cadence !== "one-time";
  const now = useLiveClock(isStreaming);
  const progress = accrualProgress(current, now);
  const pct = Math.round(progress * 1000) / 10;

  const totalFull = people.reduce((sum, p) => sum + (isAmount(p.amount) ? Number(p.amount) : 0), 0);
  const totalAccruedExact = people.reduce((sum, p) => sum + accruedExact(p.amount, progress), 0);
  const totalAccruedWhole = people.reduce((sum, p) => sum + accruedWhole(p.amount, progress), 0);

  if (!editable && !isStreaming && !isRecurring) return null;

  const cadences: ReadonlyArray<{ value: PayCadence; label: string }> = [
    { value: "one-time", label: "One-time" },
    { value: "weekly", label: "Weekly" },
    { value: "biweekly", label: "Bi-weekly" },
    { value: "monthly", label: "Monthly" },
  ];

  return (
    <div className="grid gap-4 rounded-xl border border-border/80 bg-background/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {isStreaming ? (
            <span className="live-dot shrink-0" aria-hidden="true" />
          ) : isRecurring ? (
            <Repeat className="size-4 text-primary" />
          ) : (
            <CalendarClock className="size-4 text-primary" />
          )}
          <span className="text-sm font-semibold text-foreground">
            {isRecurring
              ? isStreaming
                ? "Recurring & streaming payroll"
                : "Recurring / Scheduled payroll"
              : isStreaming
                ? "Streaming & scheduled pay window"
                : "Pay schedule"}
          </span>
        </div>
        {editable && onChange ? (
          <Tabs
            value={current.mode}
            onValueChange={(value) => {
              const mode = value as PayMode;
              onChange({
                ...current,
                mode,
              });
            }}
          >
            <TabsList>
              <TabsTrigger value="fixed">Fixed run</TabsTrigger>
              <TabsTrigger value="streaming" className="gap-1.5">
                <Radio className="size-3.5" />
                Streaming / Scheduled
              </TabsTrigger>
            </TabsList>
          </Tabs>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {isRecurring && (
              <Badge
                variant="outline"
                className="gap-1.5 border-primary/35 bg-primary/10 text-primary"
              >
                <Repeat className="size-3" />
                {cadenceLabel(cadence)} recurring
              </Badge>
            )}
            {isStreaming && (
              <Badge
                variant="outline"
                className="gap-1.5 border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              >
                <Clock className="size-3" />
                {formatCountdown(current.endAt, now)}
              </Badge>
            )}
          </div>
        )}
      </div>

      {editable && onChange && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-card/70 px-3 py-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Repeat className="size-3.5 text-primary" />
            <span>Recurring cadence</span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Recurring cadence">
            {cadences.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant={cadence === item.value ? "default" : "outline"}
                className="h-7 rounded-full px-3 text-xs"
                onClick={() => onChange({ ...current, cadence: item.value })}
              >
                {item.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {isStreaming ? (
        <>
          {editable && onChange && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="schedule-start" className="text-xs text-muted-foreground">
                  Accrual start
                </Label>
                <Input
                  id="schedule-start"
                  type="datetime-local"
                  value={current.startAt}
                  onChange={(event) => onChange({ ...current, startAt: event.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="schedule-end" className="text-xs text-muted-foreground">
                  Scheduled pay date (100% vested)
                </Label>
                <Input
                  id="schedule-end"
                  type="datetime-local"
                  value={current.endAt}
                  onChange={(event) => onChange({ ...current, endAt: event.target.value })}
                />
              </div>
            </div>
          )}

          {/* Live animated vesting progress bar */}
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                Elapsed window:{" "}
                <strong className="cipher-mask text-foreground">{pct.toFixed(1)}%</strong>
              </span>
              <span className="cipher-mask text-muted-foreground">
                {editable ? formatCountdown(current.endAt, now) : `Ends ${current.endAt.replace("T", " ")}`}
              </span>
            </div>
            <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-secondary">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-primary via-teal-400 to-emerald-400"
                initial={false}
                animate={{ width: `${Math.min(100, Math.max(0, progress * 100))}%` }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 22 }}
              />
            </div>
          </div>

          {/* Live totals strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Accrued live</p>
              <p className="cipher-mask mt-0.5 font-serif text-xl font-semibold text-primary">
                {totalAccruedExact.toFixed(2)}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Settleable now</p>
              <p className="cipher-mask mt-0.5 font-serif text-xl font-semibold">
                {totalAccruedWhole}
              </p>
            </div>
            <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
              <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Full period</p>
              <p className="cipher-mask mt-0.5 font-serif text-xl font-semibold">
                {totalFull}
              </p>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Earned balances stream continuously across the pay window. Freighter signs when you press{" "}
            <strong>Pay accrued now</strong> or <strong>Run full payroll</strong>, recording an idempotent checkpoint on the Soroban contract.
            {isRecurring && " When this period settles, start the next period to reuse the same staff accounts and viewing keys on a new Soroban run ID."}
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {isRecurring
            ? `${cadenceLabel(cadence)} recurring payroll pays each person’s full whole amount in one employer-signed run. After a period settles, start the next period to reuse the same joined wallets and viewing keys on a fresh idempotent Soroban run.`
            : "Fixed mode pays each person’s full whole amount in one employer-signed run. Switch to Streaming / Scheduled to track live vesting across a pay window and settle accrued balances early."}
        </p>
      )}
    </div>
  );
}

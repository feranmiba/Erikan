import { CheckCircle2, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Reveal } from "@/components/reveal";

const DEMO_TRANSFER_TX = "d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4";
const DEMO_MARK_TX = "10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2";

export function TransferCompare() {
  return (
    <section className="grid gap-7">
      <Reveal>
        <Badge variant="outline" className="mb-3 rounded-full border-primary/30 text-primary">
          On-chain comparison
        </Badge>
        <h2 className="text-4xl tracking-tight">Standard payment vs. an EriKan run</h2>
        <p className="mt-2.5 max-w-2xl text-muted-foreground">
          Inspect a real December 2026 Stellar Testnet settlement from EriKan’s confidential token and Soroban run contract, side by side with a plain transfer.
        </p>
      </Reveal>

      <div className="grid gap-4 md:grid-cols-2">
        <Reveal>
          <Card className="h-full border-border/80 bg-card/75">
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Badge variant="secondary" className="gap-1.5">
                  <ShieldAlert className="size-3.5 text-muted-foreground" />
                  Standard Stellar payment
                </Badge>
              </div>
              <CardTitle className="font-serif text-2xl">Plain amount, no replay guard</CardTitle>
              <CardDescription>
                A regular payment operation writes the exact salary directly to the ledger and has no built-in payroll run state.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/70 px-3.5 py-2.5">
                <span className="text-muted-foreground">Operation</span>
                <span className="cipher-mask text-xs font-medium">payment(amount: 250 XLM)</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/70 px-3.5 py-2.5">
                <span className="text-muted-foreground">Retry after disconnect</span>
                <span className="text-xs font-medium text-destructive">Risk of paying twice</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/70 px-3.5 py-2.5">
                <span className="text-muted-foreground">Role-scoped disclosure</span>
                <span className="text-xs text-muted-foreground">None (public to everyone)</span>
              </div>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delay={0.08}>
          <Card className="h-full border-primary/35 bg-gradient-to-br from-card via-card to-primary/[0.05] shadow-md shadow-primary/5">
            <CardHeader>
              <div className="mb-1 flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="gap-1.5 border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                >
                  <ShieldCheck className="size-3.5" />
                  EriKan Testnet run (Verified)
                </Badge>
              </div>
              <CardTitle className="font-serif text-2xl">Confidential token + Soroban mark</CardTitle>
              <CardDescription>
                Uses the shared confidential token contract and EriKan’s own Soroban run contract to prevent duplicate payments and support viewing keys.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2.5 text-sm">
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/80 px-3.5 py-2.5">
                <span className="text-muted-foreground">Token call</span>
                <span className="cipher-mask text-xs font-medium text-primary">confidential_transfer</span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/80 px-3.5 py-2.5">
                <span className="text-muted-foreground">Retry after disconnect</span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="size-3.5" />
                  Skipped via mark_paid
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/80 px-3.5 py-2.5">
                <span className="text-muted-foreground">Viewing keys</span>
                <span className="text-xs font-medium">Auditor (all) · Employee (own)</span>
              </div>
              <div className="mt-1 flex flex-wrap gap-2 pt-1">
                <Button variant="outline" size="sm" className="gap-1.5 rounded-full" asChild>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${DEMO_TRANSFER_TX}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Inspect transfer d158…8af4
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
                <Button variant="outline" size="sm" className="gap-1.5 rounded-full" asChild>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${DEMO_MARK_TX}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Inspect mark_paid 10ed…3ca2
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              </div>
              <p className="pt-1 text-[11px] text-muted-foreground">
                Prototype note: confidential-token proofs currently run with <code className="cipher-mask">zk: false</code>, so salaries are not yet zero-knowledge on-chain.
              </p>
            </CardContent>
          </Card>
        </Reveal>
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  KeyRound,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Moon,
  Printer,
  Repeat,
  ShieldCheck,
  Sparkles,
  Sun,
  Unlock,
  Upload,
  Wallet,
} from "lucide-react";
import { EriKanLogo, EriKanMark } from "@/components/erikan-logo";
import { PathSteps } from "@/components/path-steps";
import { PrivacyLens } from "@/components/privacy-lens";
import { SchedulePanel, useLiveClock } from "@/components/schedule-panel";
import { SpellLine } from "@/components/spell-line";
import { TransferCompare } from "@/components/transfer-compare";
import { PageMotion, Reveal } from "@/components/reveal";
import { RunPreview } from "@/components/run-preview";
import { TESTNET } from "./deployments";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { createViewingSecret } from "./keys";
import {
  decodeInvite,
  inviteUrl,
  loadLocalInvite,
  parseJoinRecord,
  saveLocalInvite,
  type JoinInvite,
} from "./invite";
import { parseHash, titleFor, type Route } from "./routes";
import {
  archiveVisitorRun,
  clearArchivedRuns,
  clearVisitorRun,
  loadAllVisitorRuns,
  loadVisitorRun,
  publicRun,
  type PublicRun,
  type VisitorRun,
} from "./run-store";
import {
  accrualProgress,
  accruedExact,
  accruedWhole,
  advancePeriodName,
  cadenceLabel,
  clearBook,
  dropKey,
  isAmount,
  isStellarAccount,
  loadBook,
  loadKeys,
  newId,
  rolloverBookForNextPeriod,
  saveBook,
  saveKey,
  type Book,
  type HeldKey,
  type PaySchedule,
  type Person,
} from "./store";
import { currentTheme, toggleTheme, type Theme } from "./theme";
import { connectWallet, disconnectWallet, restoreWallet } from "./wallet";

type BookFilter = "all" | "waiting" | "unpaid" | "paid";

type PayslipView = {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
  otherName: string;
  otherKeyOpenedOtherAmount: boolean;
};

const NAV = [
  ["#/", "Home"],
  ["#/book", "Book"],
  ["#/join", "Join"],
  ["#/run", "Run"],
  ["#/auditor", "Auditor"],
  ["#/payslip", "Payslip"],
] as const;

const PUBLIC_NAV = [
  ["#/", "Home"],
  ["#/how", "How it works"],
  ["#/limits", "Limits"],
] as const;

const PROTECTED_ROUTES = new Set<Route>([
  "book",
  "run",
  "auditor",
  "payslip",
  "activity",
  "settings",
  "person",
]);

export default function App() {
  const [parsed, setParsed] = useState(() => parseHash());
  const [book, setBook] = useState<Book>(() => loadBook());
  const [keys, setKeys] = useState<Record<string, HeldKey>>(() => loadKeys());
  const [chainRun, setChainRun] = useState<PublicRun | null>(null);
  const [theme, setTheme] = useState<Theme>(() => currentTheme());
  const [menuOpen, setMenuOpen] = useState(false);

  const [name, setName] = useState("");
  const [work, setWork] = useState("");
  const [amount, setAmount] = useState("");
  const [nameError, setNameError] = useState("");
  const [workError, setWorkError] = useState("");
  const [amountError, setAmountError] = useState("");
  const [periodError, setPeriodError] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const [bookFilter, setBookFilter] = useState<BookFilter>("all");
  const [removeId, setRemoveId] = useState("");
  const [copyNote, setCopyNote] = useState("");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState("");
  const [importBusy, setImportBusy] = useState(false);

  const [joinFor, setJoinFor] = useState("");
  const [joinWallet, setJoinWallet] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joinBusy, setJoinBusy] = useState(false);
  const [joinStatus, setJoinStatus] = useState("");
  const [wallet, setWallet] = useState("");
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletError, setWalletError] = useState("");

  const [staffError, setStaffError] = useState("");
  const [payrollRunning, setPayrollRunning] = useState(false);
  const [payrollError, setPayrollError] = useState("");
  const [payrollDone, setPayrollDone] = useState("");
  const [payrollNow, setPayrollNow] = useState("");
  const [payrollLive, setPayrollLive] = useState<Record<string, { state: string; tx?: string }>>({});
  const [payrollPaid, setPayrollPaid] = useState<Set<string>>(new Set());

  const [auditorBusy, setAuditorBusy] = useState(false);
  const [auditorError, setAuditorError] = useState("");
  const [auditorLines, setAuditorLines] = useState<
    Array<{ name: string; work: string; amount: string; transferTx: string }>
  >([]);

  const [payslipAccount, setPayslipAccount] = useState("");
  const [payslipBusy, setPayslipBusy] = useState(false);
  const [payslipError, setPayslipError] = useState("");
  const [payslipView, setPayslipView] = useState<PayslipView | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [faucetBusy, setFaucetBusy] = useState(false);
  const [faucetNote, setFaucetNote] = useState("");
  const [csvNote, setCsvNote] = useState("");
  const [rolloverNote, setRolloverNote] = useState("");
  const [selectedRunIdx, setSelectedRunIdx] = useState(0);
  const [runHistoryVersion, setRunHistoryVersion] = useState(0);

  const visitorRuns = useMemo(() => loadAllVisitorRuns(), [chainRun, runHistoryVersion, parsed.route]);

  const people = useMemo(() => markedPeople(book, chainRun, payrollPaid), [book, chainRun, payrollPaid]);
  const person = people.find((item) => item.id === parsed.personId);

  useEffect(() => {
    const onHash = () => {
      setParsed(parseHash());
      setNameError("");
      setWorkError("");
      setAmountError("");
      setPeriodError("");
      setJoinError("");
      setStaffError("");
      setRemoveId("");
      setClearOpen(false);
      setMenuOpen(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    document.title = titleFor(parsed.route, person?.name);
  }, [parsed.route, person?.name]);

  useEffect(() => {
    void refreshChainRun(setChainRun);
  }, [parsed.route]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setTheme(currentTheme());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    void restoreWallet().then((address) => {
      if (!address) return;
      setWallet(address);
      setJoinWallet((current) => current || address);
    });
  }, []);

  async function connectEmployerOrEmployee() {
    if (walletBusy) return;
    setWalletBusy(true);
    setWalletError("");
    try {
      const address = await connectWallet();
      setWallet(address);
      setJoinWallet(address);
    } catch (error) {
      setWalletError(error instanceof Error ? error.message : "The wallet did not connect.");
    } finally {
      setWalletBusy(false);
    }
  }

  function handleDisconnectWallet() {
    disconnectWallet();
    setWallet("");
    setJoinWallet("");
    setWalletError("");
    setAuditorLines([]);
    setAuditorError("");
    setPayslipView(null);
    setPayslipError("");
    setPayrollLive({});
    setPayrollNow("");
    setPayrollDone("");
    setPayrollError("");
    setStaffError("");
    setMenuOpen(false);
  }

  function persistBook(next: Book) {
    saveBook(next);
    setBook(next);
  }

  function startNextPeriod() {
    const current = loadVisitorRun();
    if (current && current.employees.some((employee) => employee.transferTx)) {
      archiveVisitorRun(current);
    }
    clearVisitorRun();
    const nextBook = rolloverBookForNextPeriod(book);
    persistBook(nextBook);
    setPayrollLive({});
    setPayrollPaid(new Set());
    setPayrollDone("");
    setPayrollNow("");
    setPayrollError("");
    setStaffError("");
    setAuditorLines([]);
    setAuditorError("");
    setPayslipView(null);
    setPayslipError("");
    setSelectedRunIdx(0);
    setRunHistoryVersion((v) => v + 1);
    const joinedCount = nextBook.people.filter((p) => p.account).length;
    setRolloverNote(
      `Started ${nextBook.period}. Reused ${joinedCount} joined ${joinedCount === 1 ? "wallet" : "wallets"} and viewing keys — ready to run on a new Soroban run ID without re-joining.`,
    );
    void refreshChainRun(setChainRun);
  }

  async function copyInvite(person: Person) {
    const invite: JoinInvite = {
      v: 1,
      id: person.id,
      name: person.name,
      work: person.work,
      period: book.period,
    };
    try {
      await navigator.clipboard.writeText(inviteUrl(invite));
      setCopyNote(`${person.name}’s invite is copied.`);
    } catch {
      setCopyNote(inviteUrl(invite));
    }
  }

  async function importJoinRecord() {
    if (importBusy) return;
    const record = parseJoinRecord(importText.trim());
    if (!record) {
      setImportError("That join record is not complete.");
      return;
    }
    const match = book.people.find((item) => item.id === record.id);
    if (!match || match.name !== record.name) {
      setImportError("That join record does not match a line in this book.");
      return;
    }
    setImportError("");
    setImportBusy(true);
    try {
      const { readRegisteredViewingKey } = await import("./register-account");
      const onChain = await readRegisteredViewingKey(record.account);
      if (onChain.x !== record.pvk.x || onChain.y !== record.pvk.y) {
        throw new Error("The viewing key does not match the account on chain.");
      }
      persistBook({
        ...book,
        people: book.people.map((item) =>
          item.id === match.id ? { ...item, account: record.account, pvk: record.pvk } : item,
        ),
      });
      setImportText("");
      setCopyNote(`${match.name} joined from their own computer.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "That join record could not be checked.";
      setImportError(
        message.includes("dynamically imported module")
          ? "This page is out of date. Reload it, then add the join record again."
          : message,
      );
    } finally {
      setImportBusy(false);
    }
  }

  function handleImportCsv(text: string) {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setCsvNote("That CSV file is empty.");
      return;
    }
    const existingNames = new Set(book.people.map((p) => p.name.toLowerCase()));
    const added: Person[] = [];
    let skipped = 0;

    for (const [idx, raw] of lines.entries()) {
      const parts = raw.split(",").map((cell) => cell.trim().replace(/^"|"$/g, ""));
      if (parts.length < 3) {
        skipped += 1;
        continue;
      }
      const [rowName, rowWork, rowAmount] = parts;
      if (idx === 0 && rowName.toLowerCase() === "name" && rowAmount.toLowerCase().includes("amount")) {
        continue;
      }
      if (!rowName || !rowWork || !isAmount(rowAmount) || existingNames.has(rowName.toLowerCase())) {
        skipped += 1;
        continue;
      }
      existingNames.add(rowName.toLowerCase());
      added.push({
        id: newId(),
        name: rowName,
        work: rowWork,
        amount: rowAmount,
        account: null,
        paid: false,
      });
    }

    if (added.length > 0) {
      persistBook({ ...book, people: [...book.people, ...added] });
    }
    setCsvNote(
      added.length > 0
        ? `Imported ${added.length} ${added.length === 1 ? "person" : "people"}${skipped > 0 ? ` (${skipped} skipped)` : ""}.`
        : "No valid rows found. Use columns: name,work,amount",
    );
  }

  async function fundWalletViaFriendbot() {
    if (!wallet || faucetBusy) return;
    setFaucetBusy(true);
    setFaucetNote("");
    try {
      const res = await fetch(`${TESTNET.friendbot}?addr=${encodeURIComponent(wallet)}`);
      if (res.ok) {
        setFaucetNote("Wallet funded via Friendbot.");
      } else {
        const body = await res.text().catch(() => "");
        if (body.includes("createAccountAlreadyExist")) {
          setFaucetNote("This wallet is already funded.");
        } else {
          setFaucetNote("Friendbot did not fund this account. Try again.");
        }
      }
    } catch {
      setFaucetNote("Could not reach Stellar Friendbot.");
    } finally {
      setFaucetBusy(false);
    }
  }

  function addPerson(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const nextWork = work.trim();
    const nextAmount = amount.trim();
    const nextNameError = nextName ? "" : "Write the person’s name.";
    const nextWorkError = nextWork ? "" : "Write what they do.";
    const nextAmountError = isAmount(nextAmount) ? "" : "Write a whole amount, 1 or more.";
    const duplicate = book.people.some((item) => item.name.toLowerCase() === nextName.toLowerCase());
    setNameError(nextName && duplicate ? "That name is already in the book." : nextNameError);
    setWorkError(nextWorkError);
    setAmountError(nextAmountError);
    if (!nextName || duplicate || nextWorkError || nextAmountError) return;
    persistBook({
      ...book,
      people: [...book.people, { id: newId(), name: nextName, work: nextWork, amount: nextAmount, account: null, paid: false }],
    });
    setName("");
    setWork("");
    setAmount("");
  }

  async function joinHere(event: FormEvent) {
    event.preventDefault();
    if (joinBusy) return;
    const waiting = book.people.filter((item) => !item.account);
    const chosen = book.people.find((item) => item.id === (joinFor || waiting[0]?.id));
    if (!chosen) {
      setJoinError("Pick the line that is yours.");
      return;
    }
    const address = joinWallet.trim();
    if (!isStellarAccount(address)) {
      setJoinError("Enter the wallet address.");
      return;
    }
    if (!wallet) {
      setJoinError("Connect that wallet in Freighter.");
      return;
    }
    if (wallet !== address) {
      setJoinError("Connect the wallet you entered.");
      return;
    }
    if (book.people.some((item) => item.account === address)) {
      setJoinError("That wallet is already on another line.");
      return;
    }
    setJoinBusy(true);
    setJoinError("");
    setJoinStatus("Registering the wallet.");
    try {
      const existing = loadKeys()[chosen.id];
      const held = existing?.publicKey === address ? existing : { publicKey: address, sk: createViewingSecret() };
      saveKey(chosen.id, held);
      setKeys(loadKeys());
      const { registerHeldAccount } = await import("./register-account");
      const result = await registerHeldAccount(held, (text) => setJoinStatus(text));
      persistBook({
        ...book,
        people: book.people.map((item) =>
          item.id === chosen.id ? { ...item, account: address, pvk: result.pvk } : item,
        ),
      });
      setJoinStatus("");
      setJoinFor("");
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Join did not finish.");
      setJoinStatus("");
    } finally {
      setJoinBusy(false);
    }
  }

  async function finishInviteJoin(invite: JoinInvite) {
    if (joinBusy) return;
    const address = joinWallet.trim() || wallet;
    if (!isStellarAccount(address)) {
      setJoinError("Enter the wallet address.");
      return;
    }
    if (!wallet) {
      setJoinError("Connect that wallet in Freighter.");
      return;
    }
    if (wallet !== address) {
      setJoinError("Connect the wallet you entered.");
      return;
    }
    setJoinBusy(true);
    setJoinError("");
    setJoinStatus("Registering the wallet.");
    try {
      const existing = loadKeys()[invite.id];
      const held = existing?.publicKey === address ? existing : { publicKey: address, sk: createViewingSecret() };
      saveKey(invite.id, held);
      setKeys(loadKeys());
      const { registerHeldAccount } = await import("./register-account");
      const result = await registerHeldAccount(held, (text) => setJoinStatus(text));
      saveLocalInvite({
        v: 1,
        id: invite.id,
        name: invite.name,
        work: invite.work,
        period: invite.period,
        account: held.publicKey,
        pvk: result.pvk,
      });
      setJoinStatus("");
      setCopyNote("");
    } catch (error) {
      setJoinError(error instanceof Error ? error.message : "Join did not finish.");
    } finally {
      setJoinBusy(false);
    }
  }

  async function startPayroll(settlementMode: "full" | "accrued" = "full") {
    if (payrollRunning) return;
    if (!wallet) {
      setStaffError("Connect the employer wallet in Freighter.");
      setPayrollError("");
      return;
    }
    const ready = staffReady(book);
    if (ready.error) {
      setStaffError(ready.error);
      setPayrollError("");
      return;
    }
    const missingKey = book.people.find((item) => {
      if (!item.account) return false;
      const held = keys[item.id];
      return (!held || held.publicKey !== item.account) && !item.pvk;
    });
    if (missingKey) {
      setStaffError(`${missingKey.name} joined, but this browser has neither their key nor their viewing key.`);
      return;
    }
    const useAccrued = settlementMode === "accrued" && book.schedule?.mode === "streaming";
    const progress = useAccrued ? accrualProgress(book.schedule, Date.now()) : 1;
    if (useAccrued) {
      const tooSmall = book.people.find((item) => accruedWhole(item.amount, progress) < 1);
      if (tooSmall) {
        setStaffError(
          `${tooSmall.name} has less than 1 whole unit accrued so far. Wait for more accrual or press Run full payroll.`,
        );
        return;
      }
    }
    const runPeriod = useAccrued
      ? `${book.period} · Accrued ${Math.round(progress * 100)}%`
      : book.period;
    setStaffError("");
    setPayrollError("");
    setPayrollDone("");
    setPayrollNow(useAccrued ? "Starting accrued pay checkpoint." : "Starting the pay run.");
    setPayrollLive({});
    setPayrollPaid(new Set());
    setPayrollRunning(true);
    try {
      const { runPayroll } = await import("./payroll");
      await runPayroll(
        {
          period: runPeriod,
          cadence: book.schedule?.cadence ?? "monthly",
          employer: wallet,
          people: book.people.map((item) => {
            if (!item.account) throw new Error(`${item.name} has not joined yet.`);
            const held = keys[item.id];
            const heldHere = held?.publicKey === item.account ? held : null;
            return {
              name: item.name,
              work: item.work,
              amount: useAccrued ? String(accruedWhole(item.amount, progress)) : item.amount,
              account: item.account,
              secret: heldHere?.secret,
              sk: heldHere?.sk,
              pvkX: item.pvk?.x,
              pvkY: item.pvk?.y,
            };
          }),
        },
        (event) => {
          if (event.kind === "step" && event.text) {
            setPayrollNow(payrollHeadline(event.text));
            const paying = event.text.match(/^Paying (.+)\.$/);
            const registering = event.text.match(/^Registering (.+)\.$/);
            const named = paying?.[1] ?? registering?.[1];
            const line = named ? book.people.find((item) => item.name === named) : undefined;
            if (line?.account) {
              setPayrollLive((current) => ({
                ...current,
                [line.account as string]: { state: paying ? "Paying" : "Registering" },
              }));
            }
          } else if (event.kind === "tx" && event.text) {
            setPayrollNow(payrollHeadline(event.text));
          } else if (event.kind === "line" && event.name && event.state && event.account) {
            const labels: Record<string, string> = {
              registered: "Registered",
              checking: "Checking",
              paid: "Paid",
              skipped: "Skipped",
              marked: "Marked",
            };
            if (event.state === "paid" || event.state === "skipped") {
              setPayrollPaid((current) => new Set(current).add(event.account as string));
            }
            setPayrollLive((current) => ({
              ...current,
              [event.account as string]: { state: labels[event.state as string] ?? event.state, tx: event.tx },
            }));
            setPayrollNow(`${event.name}: ${labels[event.state] ?? event.state}.`);
          } else if ((event.kind === "done" || event.kind === "stopped") && event.text) {
            setPayrollDone(event.text);
            setPayrollNow("");
          }
        },
      );
      setPayrollDone((current) => current || "The pay run finished.");
      setRolloverNote("");
      setRunHistoryVersion((v) => v + 1);
      await refreshChainRun(setChainRun);
    } catch (error) {
      setPayrollError(error instanceof Error ? error.message : "The pay run failed.");
      setPayrollNow("");
    } finally {
      setPayrollRunning(false);
    }
  }

  async function showAuditor(targetRun?: VisitorRun) {
    const visitor = targetRun ?? visitorRuns[selectedRunIdx] ?? loadVisitorRun();
    if (!visitor || auditorBusy) return;
    setAuditorBusy(true);
    setAuditorError("");
    setAuditorLines([]);
    try {
      const { openAuditorView } = await import("./chain-views");
      setAuditorLines(await openAuditorView(visitor));
    } catch (error) {
      setAuditorError(error instanceof Error ? error.message : "The auditor view could not open this run.");
    } finally {
      setAuditorBusy(false);
    }
  }

  async function showPayslip(targetRun?: VisitorRun) {
    const visitor = targetRun ?? visitorRuns[selectedRunIdx] ?? loadVisitorRun();
    const local = loadLocalInvite();
    const account = payslipAccount || payslipHolders(book, keys)[0]?.account || "";
    const holder =
      book.people.find((item) => item.account === account) ??
      (local?.account === account
        ? { id: local.id, name: local.name, work: local.work, account: local.account }
        : undefined);
    const held = holder ? keys[holder.id] : undefined;
    if (!holder?.account || !held || payslipBusy) return;
    setPayslipBusy(true);
    setPayslipError("");
    setPayslipView(null);
    try {
      const views = await import("./chain-views");
      const onThisRun = visitor?.employees.some((employee) => employee.publicKey === holder.account);
      setPayslipView(
        onThisRun && visitor
          ? await views.openPayslip(visitor, holder.account, held.sk)
          : await views.openHeldPayslip(holder.account, held.sk, holder.name, holder.work),
      );
    } catch (error) {
      setPayslipError(error instanceof Error ? error.message : "This payslip could not be opened.");
    } finally {
      setPayslipBusy(false);
    }
  }

  const filtered = people.filter((item) => {
    if (bookFilter === "waiting" && item.account) return false;
    if (bookFilter === "unpaid" && item.paid) return false;
    if (bookFilter === "paid" && !item.paid) return false;
    const query = bookQuery.trim().toLowerCase();
    if (!query) return true;
    return item.name.toLowerCase().includes(query) || item.work.toLowerCase().includes(query);
  });

  const reduceMotion = useReducedMotion();
  const visibleNav = wallet ? NAV : PUBLIC_NAV;
  const requiresWallet =
    !wallet &&
    (PROTECTED_ROUTES.has(parsed.route) ||
      (parsed.route === "join" && !parsed.invitePayload));

  return (
    <TooltipProvider>
    <div className="ambient-canvas min-h-screen bg-background">
      <div className="ambient-grid" aria-hidden="true" />
      <a
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
        href="#content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("content")?.focus();
        }}
      >
        Skip to the content
      </a>
      <header className="glass-header sticky top-0 z-40 border-b border-border/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Tooltip>
            <TooltipTrigger asChild>
              <a href="#/" className="inline-flex items-center gap-2.5">
                <EriKanLogo markSize={36} />
              </a>
            </TooltipTrigger>
            <TooltipContent>Ẹ̀rí kan (Yoruba) — One proof, one witness</TooltipContent>
          </Tooltip>
          <nav className="hidden items-center gap-1 rounded-full border border-border/70 bg-card/70 p-1 shadow-2xs md:flex" aria-label="Pages">
            {visibleNav.map(([href, label]) => {
              const active = isCurrent(parsed.route, href);
              return (
                <a
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId={reduceMotion ? undefined : "header-nav-pill"}
                      className="absolute inset-0 rounded-full bg-secondary shadow-2xs"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{label}</span>
                </a>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            {wallet ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" className="gap-2 rounded-full">
                    <span className="live-dot" aria-hidden="true" />
                    <span className="cipher-mask text-xs sm:text-sm">{shortAddress(wallet)}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="font-normal">
                    <p className="text-xs text-muted-foreground">Connected Stellar wallet</p>
                    <p className="cipher-mask mt-0.5 truncate text-xs font-medium text-foreground">
                      {wallet}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      void navigator.clipboard?.writeText(wallet);
                    }}
                  >
                    <Copy className="size-4" />
                    Copy address
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onClick={handleDisconnectWallet}>
                    <LogOut className="size-4" />
                    Disconnect wallet
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                variant="default"
                className="hero-cta-glow gap-2 rounded-full"
                disabled={walletBusy}
                onClick={() => void connectEmployerOrEmployee()}
              >
                {walletBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Wallet className="size-4" />
                )}
                <span>{walletBusy ? "Connecting…" : "Connect wallet"}</span>
              </Button>
            )}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-full"
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  onClick={() => setTheme(toggleTheme())}
                >
                  {theme === "dark" ? <Sun /> : <Moon />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{theme === "dark" ? "Light mode" : "Dark mode"}</TooltipContent>
            </Tooltip>
            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-full md:hidden" aria-label="Open the menu">
                  <Menu />
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>
                    <EriKanLogo showMeaning markSize={32} />
                  </SheetTitle>
                </SheetHeader>
                <nav className="grid gap-2 px-4" aria-label="Pages">
                  {visibleNav.map(([href, label]) => (
                    <Button key={href} variant={isCurrent(parsed.route, href) ? "secondary" : "ghost"} className="justify-start" asChild>
                      <a href={href}>{label}</a>
                    </Button>
                  ))}
                  {wallet && (
                    <>
                      <Separator className="my-2" />
                      <Button
                        variant="ghost"
                        className="justify-start text-destructive hover:text-destructive"
                        onClick={handleDisconnectWallet}
                      >
                        <LogOut className="size-4" />
                        Disconnect wallet
                      </Button>
                    </>
                  )}
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
      {walletError && (
        <p className="mx-auto max-w-6xl px-4 pt-3 text-destructive" role="alert">
          {walletError}
        </p>
      )}

      <main id="content" tabIndex={-1} className="mx-auto min-w-0 max-w-6xl px-4 py-10 outline-none">
        <PageMotion routeKey={`${parsed.route}:${parsed.invitePayload}:${parsed.personId}:${wallet ? "in" : "out"}`}>
        {requiresWallet ? (
          <WalletGate
            route={parsed.route}
            walletBusy={walletBusy}
            walletError={walletError}
            onConnect={() => void connectEmployerOrEmployee()}
          />
        ) : (
        <>
        {parsed.route === "home" && (
          <HomePage
            book={book}
            people={people}
            chainRun={wallet && loadVisitorRun() ? chainRun : null}
            wallet={wallet}
            walletBusy={walletBusy}
            onConnect={() => void connectEmployerOrEmployee()}
          />
        )}
        {parsed.route === "book" && (
          <BookPage
            book={book}
            people={people}
            filtered={filtered}
            name={name}
            work={work}
            amount={amount}
            nameError={nameError}
            workError={workError}
            amountError={amountError}
            periodError={periodError}
            bookQuery={bookQuery}
            bookFilter={bookFilter}
            copyNote={copyNote}
            csvNote={csvNote}
            rolloverNote={rolloverNote}
            importText={importText}
            importError={importError}
            importBusy={importBusy}
            removeId={removeId}
            payrollLive={payrollLive}
            onImportCsv={handleImportCsv}
            onSchedule={(schedule) => persistBook({ ...book, schedule })}
            onNextPeriod={startNextPeriod}
            onPeriodBlur={(value) => {
              const next = value.trim();
              if (!next) {
                setPeriodError("Name the period, for example December 2026.");
                return;
              }
              setPeriodError("");
              persistBook({ ...book, period: next });
            }}
            onName={setName}
            onWork={setWork}
            onAmount={setAmount}
            onAdd={addPerson}
            onQuery={setBookQuery}
            onFilter={setBookFilter}
            onCopyInvite={copyInvite}
            onImportText={setImportText}
            onImport={() => void importJoinRecord()}
            onAskRemove={setRemoveId}
            onRemove={(id) => {
              persistBook({ ...book, people: book.people.filter((item) => item.id !== id) });
              dropKey(id);
              setKeys(loadKeys());
              setRemoveId("");
            }}
          />
        )}
        {parsed.route === "join" && (
          <JoinPage
            book={book}
            keys={keys}
            people={people}
            invitePayload={parsed.invitePayload}
            joinFor={joinFor}
            joinWallet={joinWallet}
            joinError={joinError}
            joinBusy={joinBusy}
            joinStatus={joinStatus}
            wallet={wallet}
            walletBusy={walletBusy}
            walletError={walletError}
            faucetBusy={faucetBusy}
            faucetNote={faucetNote}
            copyNote={copyNote}
            payrollLive={payrollLive}
            onJoinFor={setJoinFor}
            onJoinWallet={setJoinWallet}
            onConnect={() => void connectEmployerOrEmployee()}
            onFundTestnet={() => void fundWalletViaFriendbot()}
            onJoinHere={(event) => void joinHere(event)}
            onInviteJoin={(invite) => void finishInviteJoin(invite)}
            onCopyRecord={async (text) => {
              try {
                await navigator.clipboard.writeText(text);
                setCopyNote("The join record is copied.");
              } catch {
                setCopyNote("Select the join record and copy it.");
              }
            }}
          />
        )}
        {parsed.route === "run" && (
          <RunPage
            book={book}
            keys={keys}
            people={people}
            chainRun={chainRun}
            staffError={staffError}
            payrollRunning={payrollRunning}
            payrollError={payrollError}
            payrollDone={payrollDone}
            payrollNow={payrollNow}
            payrollLive={payrollLive}
            wallet={wallet}
            walletBusy={walletBusy}
            walletError={walletError}
            faucetBusy={faucetBusy}
            faucetNote={faucetNote}
            rolloverNote={rolloverNote}
            pastPeriodsCount={visitorRuns.length}
            onConnect={() => void connectEmployerOrEmployee()}
            onFundTestnet={() => void fundWalletViaFriendbot()}
            onRun={() => void startPayroll("full")}
            onRunAccrued={() => void startPayroll("accrued")}
            onNextPeriod={startNextPeriod}
            onDownloadStaff={() => {
              const ready = staffReady(book);
              if (ready.error) {
                setStaffError(ready.error);
                return;
              }
              setStaffError("");
              downloadJson("erikan-staff.json", { period: book.period, people: ready.people });
            }}
          />
        )}
        {parsed.route === "auditor" && (
          <AuditorPage
            runs={visitorRuns}
            selectedRunIdx={selectedRunIdx}
            busy={auditorBusy}
            error={auditorError}
            lines={auditorLines}
            onSelectRun={(idx) => {
              setSelectedRunIdx(idx);
              setAuditorLines([]);
              setAuditorError("");
            }}
            onOpen={(run) => void showAuditor(run)}
          />
        )}
        {parsed.route === "payslip" && (
          <PayslipPage
            book={book}
            runs={visitorRuns}
            selectedRunIdx={selectedRunIdx}
            keys={keys}
            account={payslipAccount}
            busy={payslipBusy}
            error={payslipError}
            view={payslipView}
            onSelectRun={(idx) => {
              setSelectedRunIdx(idx);
              setPayslipView(null);
              setPayslipError("");
            }}
            onAccount={(value) => {
              setPayslipAccount(value);
              setPayslipView(null);
              setPayslipError("");
            }}
            onOpen={(run) => void showPayslip(run)}
          />
        )}
        {parsed.route === "activity" && (
          <ActivityPage
            chainRun={chainRun}
            runs={visitorRuns}
            selectedRunIdx={selectedRunIdx}
            onSelectRun={setSelectedRunIdx}
          />
        )}
        {parsed.route === "settings" && (
          <SettingsPage
            book={book}
            chainRun={chainRun}
            periodError={periodError}
            clearOpen={clearOpen}
            onPeriodBlur={(value) => {
              const next = value.trim();
              if (!next) {
                setPeriodError("Name the period, for example December 2026.");
                return;
              }
              setPeriodError("");
              persistBook({ ...book, period: next });
            }}
            onAskClear={() => setClearOpen(true)}
            onKeep={() => setClearOpen(false)}
            onClear={() => {
              clearBook();
              clearVisitorRun();
              clearArchivedRuns();
              setBook(loadBook());
              setKeys(loadKeys());
              setChainRun(null);
              setAuditorLines([]);
              setPayslipView(null);
              setRolloverNote("");
              setSelectedRunIdx(0);
              setRunHistoryVersion((v) => v + 1);
              setClearOpen(false);
              setBookQuery("");
              setBookFilter("all");
            }}
          />
        )}
        {parsed.route === "person" && <PersonPage person={person} chainRun={chainRun} />}
        {parsed.route === "how" && <HowPage />}
        {parsed.route === "limits" && <LimitsPage />}
        {parsed.route === "missing" && <MissingPage />}
        </>
        )}
        </PageMotion>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.3fr_1fr]">
          <div>
            <EriKanLogo showMeaning markSize={34} />
            <p className="mt-4 max-w-xl text-sm text-muted-foreground">
              Recurring confidential payroll on Stellar Testnet. On-chain proofs from the confidential-token library currently run with{" "}
              <code className="cipher-mask">zk: false</code> and are not yet zero-knowledge.{" "}
              <a className="underline underline-offset-4" href="https://developers.stellar.org/docs/build/apps/privacy" target="_blank" rel="noreferrer">
                Privacy on Stellar
              </a>
              .
            </p>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <FooterCol title={wallet ? "Workspace" : "Explore"} links={visibleNav} />
            <FooterCol
              title="Records and reference"
              links={
                wallet
                  ? [
                      ["#/activity", "Activity"],
                      ["#/settings", "Settings"],
                      ["#/how", "How a run works"],
                      ["#/limits", "Limits"],
                    ]
                  : [
                      ["#/how", "How a run works"],
                      ["#/limits", "Limits"],
                    ]
              }
            />
          </div>
        </div>
      </footer>
    </div>
    </TooltipProvider>
  );
}

function WalletGate({
  route,
  walletBusy,
  walletError,
  onConnect,
}: {
  route: Route;
  walletBusy: boolean;
  walletError: string;
  onConnect: () => void;
}) {
  const labels: Partial<Record<Route, string>> = {
    book: "the pay book",
    join: "wallet registration",
    run: "payroll runs",
    auditor: "the auditor view",
    payslip: "employee payslips",
    activity: "run activity",
    settings: "book settings",
    person: "this staff record",
  };
  const target = labels[route] ?? "this workspace";

  return (
    <div className="mx-auto max-w-xl py-8">
      <Reveal>
        <Card className="stage-shell overflow-hidden">
          <CardHeader className="items-center text-center">
            <div className="mb-2 flex items-center justify-center">
              <EriKanMark size={52} />
            </div>
            <Badge variant="outline" className="gap-1.5 rounded-full border-primary/30 text-primary">
              <Lock className="size-3.5" />
              Wallet required
            </Badge>
            <CardTitle className="mt-2 font-serif text-3xl sm:text-4xl">
              Connect your wallet to open {target}
            </CardTitle>
            <CardDescription className="max-w-md text-base">
              Your pay book, staff list, runs, auditor view, and payslips stay hidden while no wallet is connected.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                className="hero-cta-glow gap-2 rounded-full px-6"
                disabled={walletBusy}
                onClick={onConnect}
              >
                {walletBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Wallet className="size-4" />
                )}
                {walletBusy ? "Connecting…" : "Connect Freighter wallet"}
              </Button>
              <Button size="lg" variant="outline" className="rounded-full" asChild>
                <a href="#/">Back to Home</a>
              </Button>
            </div>
            {walletError && (
              <p className="text-center text-sm text-destructive" role="alert">
                {walletError}
              </p>
            )}
            <Separator />
            <div className="grid gap-2 text-center text-xs text-muted-foreground">
              <p className="font-medium text-foreground">Judge quick setup (Stellar Testnet)</p>
              <p>
                1. Install{" "}
                <a
                  className="font-medium text-primary underline underline-offset-4"
                  href="https://www.freighter.app/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Freighter wallet
                </a>{" "}
                and switch to <strong>Testnet</strong>. 2. Connect above and fund with one click on Run via Friendbot. 3. On Book, choose a recurring cadence (Monthly / Bi-weekly / Weekly) with Fixed or Streaming / Scheduled mode and join 2 people. 4. Run Period 1, press again to verify idempotent skips, then click <strong>Start next period</strong> to run Period 2 reusing the same staff wallets and viewing keys on a new Soroban run ID.
              </p>
            </div>
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}

function HomePage({
  book,
  people,
  chainRun,
  wallet,
  walletBusy,
  onConnect,
}: {
  book: Book;
  people: Person[];
  chainRun: PublicRun | null;
  wallet: string;
  walletBusy: boolean;
  onConnect: () => void;
}) {
  const job = nextJob(people);
  const showPersonalBook = Boolean(wallet);
  const guarantees = [
    {
      icon: Repeat,
      badge: "Recurring",
      title: "Repeat periods without re-joining",
      body: "Set a monthly, bi-weekly, or weekly schedule. Each new period reuses every employee’s Freighter account and viewing key on a fresh Soroban run ID.",
    },
    {
      icon: ShieldCheck,
      badge: "Idempotent",
      title: "A stopped run does not pay twice",
      body: "Every settled line is marked on the Soroban run contract. Re-running skips anyone already paid automatically.",
    },
    {
      icon: KeyRound,
      badge: "Self-custody",
      title: "Keys stay with each person",
      body: "The book stores only the public account and viewing key. Join records never expose a private secret.",
    },
    {
      icon: Eye,
      badge: "Role-scoped",
      title: "Each role reads its own view",
      body: "Auditor opens every line per period. An employee’s key opens only their own payslip.",
    },
  ] as const;

  return (
    <div className="grid min-w-0 gap-20">
      {/* Hero */}
      <section className="grid min-w-0 items-center gap-10 pt-2 md:grid-cols-[1.04fr_0.96fr] md:gap-12">
        <Reveal>
          <SpellLine />
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
            {showPersonalBook && people.length > 0
              ? job.text
              : "Recurring and scheduled confidential payroll on Stellar Testnet. Each person joins once with their own wallet, streaming windows can pay accrued balances early, and every new period reuses the same staff and viewing keys on an idempotent Soroban run."}
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {showPersonalBook ? (
              <Button size="lg" className="hero-cta-glow gap-2 rounded-full px-6" asChild>
                <a href={people.length > 0 ? job.href : "#/book"}>
                  {people.length > 0 ? job.label : "Open the book"}
                  <ArrowRight className="size-4" />
                </a>
              </Button>
            ) : (
              <Button
                size="lg"
                className="hero-cta-glow gap-2 rounded-full px-6"
                disabled={walletBusy}
                onClick={onConnect}
              >
                {walletBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Wallet className="size-4" />
                )}
                {walletBusy ? "Connecting…" : "Connect wallet to open book"}
              </Button>
            )}
            <Button size="lg" variant="outline" className="rounded-full px-6" asChild>
              <a href="#/how">How a run works</a>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border/70 pt-5 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Repeat className="size-4 text-primary" />
              Recurring / Scheduled payroll
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-primary" />
              Idempotent Soroban guard
            </span>
            <span className="flex items-center gap-1.5">
              <KeyRound className="size-4 text-primary" />
              Local viewing keys
            </span>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <RunPreview />
        </Reveal>
      </section>

      {/* Deployed Protocol Strip */}
      <Reveal>
        <div className="grid gap-3 rounded-2xl border border-border/80 bg-card/75 p-4 backdrop-blur sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Run Contract",
              value: shortAddress(TESTNET.paybookContractId),
              href: `https://lab.stellar.org/r/testnet/contract/${TESTNET.paybookContractId}`,
            },
            {
              label: "Confidential Token",
              value: shortAddress(TESTNET.contracts.token),
              href: `https://lab.stellar.org/r/testnet/contract/${TESTNET.contracts.token}`,
            },
            {
              label: "Verifier Contract",
              value: shortAddress(TESTNET.contracts.verifier),
              href: `https://lab.stellar.org/r/testnet/contract/${TESTNET.contracts.verifier}`,
            },
            {
              label: "Network",
              value: "Stellar",
              href: "#/activity",
            },
          ].map((item) => (
            <a
              key={item.label}
              href={item.href}
              target={item.href.startsWith("http") ? "_blank" : undefined}
              rel={item.href.startsWith("http") ? "noreferrer" : undefined}
              className="group flex items-center justify-between gap-2 rounded-xl border border-transparent bg-background/70 px-3.5 py-2.5 transition-colors hover:border-primary/30 hover:bg-background"
            >
              <div className="min-w-0">
                <p className="text-[11px] font-medium tracking-wide uppercase text-muted-foreground">
                  {item.label}
                </p>
                <p className="cipher-mask truncate text-sm font-semibold text-foreground">
                  {item.value}
                </p>
              </div>
              <ExternalLink className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
            </a>
          ))}
        </div>
      </Reveal>

      {showPersonalBook && people.length > 0 && (
        <Reveal>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="People" value={String(people.length)} />
            <Stat label="Joined" value={String(people.filter((item) => item.account).length)} />
            <Stat label="Paid" value={String(people.filter((item) => item.paid).length)} />
            <Stat
              label="Total"
              value={String(people.reduce((sum, item) => sum + (isAmount(item.amount) ? Number(item.amount) : 0), 0))}
            />
          </div>
        </Reveal>
      )}

      {showPersonalBook && people.length > 0 ? (
        <Reveal>
          <Card className="lift-card min-w-0">
            <CardHeader>
              <CardTitle className="font-serif text-3xl">{`Staff list for ${book.period}`}</CardTitle>
              <CardDescription>Saved locally in this browser.</CardDescription>
            </CardHeader>
            <CardContent>
              <StaffTable people={people} payrollLive={{}} editable={false} />
            </CardContent>
          </Card>
        </Reveal>
      ) : (
        <Reveal>
          <Card className="lift-card overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/[0.04]">
            <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <Badge variant="secondary" className="gap-1 text-primary">
                  <Sparkles className="size-3" />
                  {showPersonalBook ? "Try it live in 60 seconds" : "Wallet-gated workspace"}
                </Badge>
                <CardTitle className="font-serif text-3xl">
                  {showPersonalBook
                    ? "Start a fresh pay book in this browser"
                    : "Connect your wallet to unlock the pay book"}
                </CardTitle>
                <CardDescription className="max-w-2xl">
                  {showPersonalBook
                    ? "Write each person’s name, work, and amount on Book. Keep a fixed run, or switch to Streaming / Scheduled. Send an invite so they join with their wallet, then pay from Run."
                    : "Your staff list, invites, payroll runs, auditor view, and payslips stay hidden until you connect a Stellar wallet."}
                </CardDescription>
              </div>
              {showPersonalBook ? (
                <Button className="mt-4 shrink-0 gap-2 rounded-full sm:mt-0" asChild>
                  <a href="#/book">
                    Add the first person
                    <ArrowRight className="size-4" />
                  </a>
                </Button>
              ) : (
                <Button
                  className="mt-4 shrink-0 gap-2 rounded-full sm:mt-0"
                  disabled={walletBusy}
                  onClick={onConnect}
                >
                  {walletBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Wallet className="size-4" />
                  )}
                  {walletBusy ? "Connecting…" : "Connect wallet"}
                </Button>
              )}
            </CardHeader>
          </Card>
        </Reveal>
      )}

      {/* Animated Workflow Pipeline */}
      <section className="grid gap-7">
        <Reveal>
          <Badge variant="outline" className="mb-3 rounded-full border-primary/30 text-primary">
            Workflow
          </Badge>
          <h2 className="text-4xl tracking-tight">How a run works</h2>
          <p className="mt-2.5 max-w-2xl text-muted-foreground">
            Write the staff list, let each person join, then pay. A streaming window can settle what has vested first, then the remainder. Click any card to open that stage.
          </p>
        </Reveal>
        <PathSteps />
      </section>

      {/* Interactive Dual-Key Privacy Lens */}
      <section className="grid items-center gap-10 md:grid-cols-[minmax(18rem,25rem)_1fr]">
        <Reveal>
          <Badge variant="outline" className="mb-3 rounded-full border-primary/30 text-primary">
            Role-based disclosure
          </Badge>
          <h2 className="text-4xl tracking-tight">Two views of the same run</h2>
          <p className="mt-3 text-muted-foreground">
            Watch the same settled run through three lenses. Auditor opens every amount; an employee’s key opens only theirs.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="default" className="gap-2 rounded-full" asChild>
              <a href="#/auditor">
                <Eye className="size-4" />
                Open Auditor
              </a>
            </Button>
            <Button variant="outline" className="gap-2 rounded-full" asChild>
              <a href="#/payslip">
                <KeyRound className="size-4" />
                Open Payslip
              </a>
            </Button>
          </div>
        </Reveal>
        <Reveal delay={0.08}>
          <PrivacyLens chainRun={chainRun} txUrl={txUrl} />
        </Reveal>
      </section>

      {/* Real On-Chain Transfer Comparison */}
      <TransferCompare />

      {/* Bento Grid: What the book keeps straight */}
      <section className="grid gap-7">
        <Reveal>
          <Badge variant="outline" className="mb-3 rounded-full border-primary/30 text-primary">
            Guarantees
          </Badge>
          <h2 className="text-4xl tracking-tight">What the book keeps straight</h2>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2">
          {guarantees.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 0.06}>
                <Card className="lift-card h-full bg-card/90">
                  <CardHeader className="pb-2">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
                        <Icon className="size-5" />
                      </span>
                      <Badge variant="secondary" className="text-xs">
                        {item.badge}
                      </Badge>
                    </div>
                    <CardTitle className="font-serif text-2xl leading-snug">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </CardContent>
                </Card>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Closing CTA */}
      <Reveal>
        <Card className="relative overflow-hidden border-primary/30 bg-primary text-primary-foreground shadow-xl shadow-primary/15">
          <div
            className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-white/10 blur-3xl"
            aria-hidden="true"
          />
          <CardHeader className="relative">
            <CardTitle className="font-serif text-3xl text-primary-foreground sm:text-4xl">
              {showPersonalBook && people.length > 0
                ? `Continue ${book.period}`
                : showPersonalBook
                  ? "Open the book for this period"
                  : "Connect your wallet to start a run"}
            </CardTitle>
            <CardDescription className="max-w-xl text-base text-primary-foreground/85">
              {showPersonalBook && people.length > 0
                ? job.text
                : showPersonalBook
                  ? "Write the first line, send the invites, then press Run payroll."
                  : "Connect Freighter to access your book, runs, auditor view, and payslips."}
            </CardDescription>
          </CardHeader>
          <CardContent className="relative flex flex-wrap gap-3">
            {showPersonalBook ? (
              <>
                <Button variant="secondary" size="lg" className="gap-2 rounded-full" asChild>
                  <a href={people.length > 0 ? job.href : "#/book"}>
                    {people.length > 0 ? job.label : "Add the first person"}
                    <ArrowRight className="size-4" />
                  </a>
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  className="rounded-full text-primary-foreground hover:bg-primary-foreground/12 hover:text-primary-foreground"
                  asChild
                >
                  <a href="#/activity">Inspect Activity</a>
                </Button>
                <Button
                  variant="ghost"
                  size="lg"
                  className="rounded-full text-primary-foreground hover:bg-primary-foreground/12 hover:text-primary-foreground"
                  asChild
                >
                  <a href="#/settings">Settings</a>
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                size="lg"
                className="gap-2 rounded-full"
                disabled={walletBusy}
                onClick={onConnect}
              >
                {walletBusy ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Wallet className="size-4" />
                )}
                {walletBusy ? "Connecting…" : "Connect Freighter wallet"}
              </Button>
            )}
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}

function BookPage(props: {
  book: Book;
  people: Person[];
  filtered: Person[];
  name: string;
  work: string;
  amount: string;
  nameError: string;
  workError: string;
  amountError: string;
  periodError: string;
  bookQuery: string;
  bookFilter: BookFilter;
  copyNote: string;
  csvNote: string;
  rolloverNote: string;
  importText: string;
  importError: string;
  importBusy: boolean;
  removeId: string;
  payrollLive: Record<string, { state: string; tx?: string }>;
  onImportCsv: (text: string) => void;
  onSchedule: (schedule: PaySchedule) => void;
  onNextPeriod: () => void;
  onPeriodBlur: (value: string) => void;
  onName: (value: string) => void;
  onWork: (value: string) => void;
  onAmount: (value: string) => void;
  onAdd: (event: FormEvent) => void;
  onQuery: (value: string) => void;
  onFilter: (value: BookFilter) => void;
  onCopyInvite: (person: Person) => void;
  onImportText: (value: string) => void;
  onImport: () => void;
  onAskRemove: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const waiting = props.book.people.filter((person) => !person.account);
  const allPaid = props.people.length > 0 && props.people.every((person) => person.paid);
  const nextPeriod = advancePeriodName(props.book.period, props.book.schedule?.cadence ?? "monthly");
  const csvInputRef = useRef<HTMLInputElement | null>(null);
  return (
    <PageLayout
      title="The book"
      lede="Write who is to be paid, and how much. Each person joins with their own wallet. A line is paid once per period."
      note="The list stays in this browser. Copy an invite link for each person, then paste the join record they send back."
    >
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>{props.book.period}</CardTitle>
          {props.people.length > 0 && (
            <Button
              type="button"
              variant={allPaid ? "default" : "outline"}
              size="sm"
              className="gap-1.5 rounded-full"
              onClick={props.onNextPeriod}
            >
              <Repeat className="size-3.5" />
              Start next period ({nextPeriod})
            </Button>
          )}
        </CardHeader>
        <CardContent className="grid gap-6">
          {props.rolloverNote && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-foreground">
              {props.rolloverNote}
            </div>
          )}
          <Field label="Period" error={props.periodError}>
            <Input key={props.book.period} defaultValue={props.book.period} onBlur={(event) => props.onPeriodBlur(event.target.value)} />
          </Field>
          <SchedulePanel
            schedule={props.book.schedule}
            people={props.people}
            editable
            onChange={props.onSchedule}
          />
          <form className="grid gap-4" onSubmit={props.onAdd} noValidate>
            <div className="grid gap-4">
              <Field label="Name" error={props.nameError}>
                <Input value={props.name} onChange={(event) => props.onName(event.target.value)} placeholder="Given name and family name" autoComplete="name" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
                <Field label="Work" error={props.workError}>
                  <Input value={props.work} onChange={(event) => props.onWork(event.target.value)} placeholder="What they do" autoComplete="organization" />
                </Field>
                <Field label="Amount" error={props.amountError}>
                  <Input value={props.amount} onChange={(event) => props.onAmount(event.target.value)} placeholder="250" inputMode="numeric" autoComplete="off" />
                </Field>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit">Add to the book</Button>
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  void file.text().then((text) => props.onImportCsv(text));
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="gap-1.5"
                onClick={() => csvInputRef.current?.click()}
              >
                <Upload className="size-4" />
                Import CSV
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground"
                onClick={() => {
                  const sample = "name,work,amount\nAmina Bello,Nurse,2\nKofi Mensah,Driver,1\n";
                  const blob = new Blob([sample], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "erikan-sample-staff.csv";
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download className="size-3.5" />
                Sample CSV
              </Button>
            </div>
            {props.csvNote && <p className="text-sm text-muted-foreground">{props.csvNote}</p>}
          </form>
          <FactRow people={props.people} />
          {waiting.length > 0 && (
            <div className="grid gap-3">
              <h2 className="text-2xl">Invite links</h2>
              <p className="text-muted-foreground">Send each person their link. They join on their own computer and send a join record back.</p>
              <div className="flex flex-wrap gap-2">
                {waiting.map((person) => (
                  <Button key={person.id} variant="outline" onClick={() => props.onCopyInvite(person)}>
                    Copy {person.name}’s invite
                  </Button>
                ))}
              </div>
              {props.copyNote && <p className="text-sm text-muted-foreground">{props.copyNote}</p>}
            </div>
          )}
          <div className="grid gap-3">
            <h2 className="text-2xl">Add a join record</h2>
            <p className="text-muted-foreground">Paste the join record a person sends after they connect their wallet.</p>
            <Field label="Join record">
              <Textarea value={props.importText} disabled={props.importBusy} onChange={(event) => props.onImportText(event.target.value)} />
            </Field>
            <Button variant="outline" onClick={props.onImport} disabled={props.importBusy}>
              {props.importBusy ? "Checking the account…" : "Add the join record"}
            </Button>
            {props.importBusy && <p aria-live="polite">Checking that account on the confidential token.</p>}
            {props.importError && <p className="text-destructive">{props.importError}</p>}
          </div>
          <Field label="Find a person">
            <Input value={props.bookQuery} onChange={(event) => props.onQuery(event.target.value)} placeholder="Name or work" />
          </Field>
          <Tabs value={props.bookFilter} onValueChange={(value) => props.onFilter(value as BookFilter)}>
            <TabsList>
              <TabsTrigger value="all">Everyone</TabsTrigger>
              <TabsTrigger value="waiting">Not joined</TabsTrigger>
              <TabsTrigger value="unpaid">Not paid</TabsTrigger>
              <TabsTrigger value="paid">Paid</TabsTrigger>
            </TabsList>
          </Tabs>
          <StaffTable
            people={props.filtered}
            empty={props.book.people.length === 0 ? "The book has no one in it yet." : "No line matches that search."}
            payrollLive={props.payrollLive}
            schedule={props.book.schedule}
            editable
            removeId={props.removeId}
            onAskRemove={props.onAskRemove}
            onRemove={props.onRemove}
            onKeep={() => props.onAskRemove("")}
          />
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function JoinPage(props: {
  book: Book;
  keys: Record<string, HeldKey>;
  people: Person[];
  invitePayload: string;
  joinFor: string;
  joinWallet: string;
  joinError: string;
  joinBusy: boolean;
  joinStatus: string;
  wallet: string;
  walletBusy: boolean;
  walletError: string;
  faucetBusy: boolean;
  faucetNote: string;
  copyNote: string;
  payrollLive: Record<string, { state: string; tx?: string }>;
  onJoinFor: (value: string) => void;
  onJoinWallet: (value: string) => void;
  onConnect: () => void;
  onFundTestnet: () => void;
  onJoinHere: (event: FormEvent) => void;
  onInviteJoin: (invite: JoinInvite) => void;
  onCopyRecord: (text: string) => void;
}) {
  const invite = props.invitePayload ? decodeInvite(props.invitePayload) : null;
  if (props.invitePayload && !invite) {
    return (
      <PageLayout title="This invite is not usable" lede="Ask the employer for a new invite link.">
        <span />
      </PageLayout>
    );
  }
  if (invite) {
    const local = loadLocalInvite();
    const done = local?.id === invite.id ? local : null;
    const record = done
      ? JSON.stringify({ v: 1, id: done.id, name: done.name, account: done.account, pvk: done.pvk }, null, 2)
      : "";
    return (
      <PageLayout title={invite.name} lede={`${invite.work}. ${invite.period}. Connect your wallet on this computer, then send the join record back to the employer.`}>
        <Card>
          <CardContent className="grid gap-4 pt-6">
            {!done ? (
              <>
                <WalletFields
                  wallet={props.wallet}
                  joinWallet={props.joinWallet}
                  walletBusy={props.walletBusy}
                  walletError={props.walletError}
                  faucetBusy={props.faucetBusy}
                  faucetNote={props.faucetNote}
                  onJoinWallet={props.onJoinWallet}
                  onConnect={props.onConnect}
                  onFundTestnet={props.onFundTestnet}
                />
                <Button disabled={props.joinBusy} onClick={() => props.onInviteJoin(invite)}>
                  {props.joinBusy ? "Registering…" : "Join with this wallet"}
                </Button>
                {props.joinStatus && <p aria-live="polite">{props.joinStatus}</p>}
                {props.joinError && <p className="text-destructive">{props.joinError}</p>}
              </>
            ) : (
              <>
                <p>Your viewing key stays on this computer. Send this join record to the employer.</p>
                <pre className="overflow-x-auto rounded-lg bg-muted p-4 text-sm">{record}</pre>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => props.onCopyRecord(record)}>Copy the join record</Button>
                  <Button
                    variant="outline"
                    onClick={() =>
                      downloadJson(`${keyFileName(done.name).replace(/\.json$/, "")}-join.json`, {
                        v: 1,
                        id: done.id,
                        name: done.name,
                        account: done.account,
                        pvk: done.pvk,
                      })
                    }
                  >
                    Download the join record
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const held = props.keys[done.id];
                      if (!held) return;
                      downloadJson(keyFileName(done.name), {
                        name: done.name,
                        publicKey: held.publicKey,
                        sk: held.sk,
                      });
                    }}
                  >
                    Download the key file
                  </Button>
                </div>
                {props.copyNote && <p className="text-sm text-muted-foreground">{props.copyNote}</p>}
                <Button variant="outline" asChild>
                  <a href="#/payslip">Open the payslip</a>
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </PageLayout>
    );
  }

  const waiting = props.book.people.filter((person) => !person.account);
  const heldPeople = props.book.people.filter((person) => props.keys[person.id]);
  return (
    <PageLayout
      title="Join with your wallet"
      lede="If you are on another computer, open the invite link the employer sent. If the book is on this computer, pick your line, enter your wallet, and connect it in Freighter. The book keeps the public account."
    >
      <Card>
        <CardContent className="grid gap-6 pt-6">
          {waiting.length === 0 ? (
            <p>{props.book.people.length ? "Everyone in the book has joined." : "The book is empty. Add a person on Book, then copy their invite link."}</p>
          ) : (
            <form className="grid gap-4" onSubmit={props.onJoinHere}>
              <Field label="Who is joining" error={props.joinError}>
                <Select value={props.joinFor || waiting[0]?.id} onValueChange={props.onJoinFor}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {waiting.map((person) => (
                      <SelectItem key={person.id} value={person.id}>
                        {person.name}, {person.work}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <WalletFields
                wallet={props.wallet}
                joinWallet={props.joinWallet}
                walletBusy={props.walletBusy}
                walletError={props.walletError}
                faucetBusy={props.faucetBusy}
                faucetNote={props.faucetNote}
                onJoinWallet={props.onJoinWallet}
                onConnect={props.onConnect}
                onFundTestnet={props.onFundTestnet}
              />
              <Button type="submit" disabled={props.joinBusy}>
                {props.joinBusy ? "Registering…" : "Join with this wallet"}
              </Button>
              {props.joinStatus && <p aria-live="polite">{props.joinStatus}</p>}
            </form>
          )}
          {heldPeople.length > 0 && (
            <div className="grid gap-3">
              <h2 className="text-2xl">Keys held in this browser</h2>
              <p className="text-muted-foreground">Download your key file and keep it. The staff list the employer uses does not include the viewing key.</p>
              <div className="flex flex-wrap gap-2">
                {heldPeople.map((person) => (
                  <Button
                    key={person.id}
                    variant="outline"
                    onClick={() => {
                      const held = props.keys[person.id];
                      if (!held) return;
                      downloadJson(keyFileName(person.name), {
                        name: person.name,
                        publicKey: held.publicKey,
                        sk: held.sk,
                      });
                    }}
                  >
                    Download {person.name}’s key file
                  </Button>
                ))}
              </div>
            </div>
          )}
          <StaffTable
            people={props.people}
            payrollLive={props.payrollLive}
            schedule={props.book.schedule}
            editable={false}
          />
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function RunPage(props: {
  book: Book;
  keys: Record<string, HeldKey>;
  people: Person[];
  chainRun: PublicRun | null;
  staffError: string;
  payrollRunning: boolean;
  payrollError: string;
  payrollDone: string;
  payrollNow: string;
  payrollLive: Record<string, { state: string; tx?: string }>;
  wallet: string;
  walletBusy: boolean;
  walletError: string;
  faucetBusy: boolean;
  faucetNote: string;
  rolloverNote: string;
  pastPeriodsCount: number;
  onConnect: () => void;
  onFundTestnet: () => void;
  onRun: () => void;
  onRunAccrued: () => void;
  onNextPeriod: () => void;
  onDownloadStaff: () => void;
}) {
  if (props.book.people.length === 0) {
    return (
      <PageLayout title="This run" lede="This page pays the staff list in this browser.">
        <Card>
          <CardContent className="grid gap-4 pt-6">
            <p>The book has no one in it yet. Add people on Book, then return here to run payroll.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <a href="#/book">Open the book</a>
              </Button>
              {props.chainRun && (
                <Button variant="outline" asChild>
                  <a href="#/activity">Inspect run activity</a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </PageLayout>
    );
  }

  const heldPeople = props.book.people.filter((person) => props.keys[person.id]);
  const allPaid = props.people.length > 0 && props.people.every((person) => person.paid);
  const nextPeriod = advancePeriodName(props.book.period, props.book.schedule?.cadence ?? "monthly");
  const cadence = props.book.schedule?.cadence ?? "monthly";
  return (
    <PageLayout
      title="This run"
      lede={`${props.book.period} pays lines that have an amount and an account. Pay accrued now sends what has vested. Run full payroll sends only what is still owed.`}
      note="Each person joins with their own wallet. The employer wallet signs every transfer. A later press pays the remainder, then skips anyone already settled."
    >
      <Card>
        <CardContent className="grid gap-4 pt-6">
          {props.rolloverNote && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-foreground">
              {props.rolloverNote}
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            The first proof can take a minute while the proving files load. Amounts stay in this browser.
          </p>
          <SchedulePanel schedule={props.book.schedule} people={props.people} editable={false} />
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">
              {props.wallet ? `Employer wallet ${props.wallet}` : "Connect the employer wallet before running payroll."}
            </p>
            {props.walletError && <p className="text-destructive">{props.walletError}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" disabled={props.walletBusy || props.payrollRunning} onClick={props.onConnect}>
                {props.walletBusy ? "Connecting…" : props.wallet ? "Wallet connected" : "Connect employer wallet"}
              </Button>
              {props.wallet && (
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  disabled={props.faucetBusy || props.payrollRunning}
                  onClick={props.onFundTestnet}
                >
                  {props.faucetBusy ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Droplets className="size-4 text-primary" />
                  )}
                  {props.faucetBusy ? "Funding…" : "Fund wallet (Friendbot)"}
                </Button>
              )}
            </div>
            {props.faucetNote && <p className="text-sm text-muted-foreground">{props.faucetNote}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {props.book.schedule?.mode === "streaming" && (
              <Button disabled={props.payrollRunning || !props.wallet} onClick={props.onRunAccrued}>
                {props.payrollRunning ? "Paying…" : "Pay accrued now"}
              </Button>
            )}
            <Button
              variant={props.book.schedule?.mode === "streaming" ? "outline" : "default"}
              disabled={props.payrollRunning || !props.wallet}
              onClick={props.onRun}
            >
              {props.payrollRunning
                ? "Paying…"
                : props.book.schedule?.mode === "streaming"
                  ? "Run full payroll"
                  : "Run payroll"}
            </Button>
            <Button variant="outline" disabled={props.payrollRunning} onClick={props.onDownloadStaff}>
              Download the staff list
            </Button>
            {allPaid && (
              <Button
                type="button"
                variant="secondary"
                className="gap-1.5"
                disabled={props.payrollRunning}
                onClick={props.onNextPeriod}
              >
                <Repeat className="size-4 text-primary" />
                Start next period ({nextPeriod})
              </Button>
            )}
            {heldPeople.length > 0 && (
              <Button
                variant="outline"
                disabled={props.payrollRunning}
                onClick={() => {
                  for (const person of heldPeople) {
                    const held = props.keys[person.id];
                    if (!held) continue;
                      downloadJson(keyFileName(person.name), {
                        name: person.name,
                        publicKey: held.publicKey,
                        sk: held.sk,
                      });
                  }
                }}
              >
                Download key files held here
              </Button>
            )}
          </div>
          {props.staffError && <p className="text-destructive">{props.staffError}</p>}
          {props.payrollError && <p className="text-destructive">{props.payrollError}</p>}
          {(props.payrollRunning || props.payrollNow) && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="grid gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] p-4"
            >
              <div className="flex items-center gap-2.5">
                {props.payrollRunning && <Loader2 className="size-5 shrink-0 animate-spin text-primary" />}
                <p className="font-serif text-2xl" aria-live="polite">
                  {props.payrollNow || "Starting the pay run."}
                </p>
              </div>
              <Progress
                value={
                  props.people.length
                    ? Math.max(
                        12,
                        Math.round(
                          (props.people.filter((p) => p.paid).length / props.people.length) * 100,
                        ),
                      )
                    : 12
                }
              />
            </motion.div>
          )}
          {allPaid && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/[0.06] p-4">
              <div className="grid gap-1">
                <p className="text-sm font-semibold text-foreground">
                  {props.book.period} is settled · Ready for {nextPeriod}
                </p>
                <p className="text-xs text-muted-foreground">
                  {cadenceLabel(cadence)} recurring cycle: starting {nextPeriod} archives this period, keeps all joined wallets and viewing keys, and opens a fresh idempotent Soroban run ID so nobody is paid twice.
                  {props.pastPeriodsCount > 1 ? ` (${props.pastPeriodsCount} periods recorded in this browser.)` : ""}
                </p>
              </div>
              <Button
                type="button"
                className="gap-1.5"
                disabled={props.payrollRunning}
                onClick={props.onNextPeriod}
              >
                <Repeat className="size-4" />
                Start {nextPeriod}
              </Button>
            </div>
          )}
          {props.payrollDone && <p className="text-muted-foreground">{props.payrollDone}</p>}
          {props.chainRun?.contractId && (
            <p className="text-sm text-muted-foreground">
              Contract{" "}
              <a className="break-all underline" href={`https://lab.stellar.org/r/testnet/contract/${props.chainRun.contractId}`} target="_blank" rel="noreferrer">
                {props.chainRun.contractId}
              </a>
            </p>
          )}
          <StaffTable
            people={props.people}
            payrollLive={props.payrollLive}
            schedule={props.book.schedule}
            editable={false}
          />
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function AuditorPage({
  runs,
  selectedRunIdx,
  busy,
  error,
  lines,
  onSelectRun,
  onOpen,
}: {
  runs: VisitorRun[];
  selectedRunIdx: number;
  busy: boolean;
  error: string;
  lines: Array<{ name: string; work: string; amount: string; transferTx: string }>;
  onSelectRun: (idx: number) => void;
  onOpen: (run: VisitorRun) => void;
}) {
  const safeIdx = selectedRunIdx < runs.length ? selectedRunIdx : 0;
  const visitor = runs[safeIdx] ?? null;
  return (
    <PageLayout
      title="What the auditor can read"
      lede="The auditor key opens every amount from the chain events for the selected pay period. Those amounts stay in this browser."
    >
      <Card>
        <CardContent className="grid gap-4 pt-6">
          {!visitor ? (
            <>
              <p>Run payroll in this browser first. Auditor then opens the amounts from that run.</p>
              <Button asChild>
                <a href="#/run">Open this run</a>
              </Button>
            </>
          ) : (
            <>
              {runs.length > 1 && (
                <Field label="Pay period">
                  <Select
                    value={String(safeIdx)}
                    onValueChange={(value) => onSelectRun(Number(value))}
                    disabled={busy}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {runs.map((run, idx) => (
                        <SelectItem key={`${run.period}-${run.contractRunId ?? idx}`} value={String(idx)}>
                          {run.period}
                          {run.contractRunId ? ` · Run #${run.contractRunId}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <p className="text-muted-foreground">
                Auditor opens every amount from <strong>{visitor.period}</strong>
                {visitor.contractRunId ? ` (Soroban run #${visitor.contractRunId})` : ""}. The opened amounts stay in this browser.
              </p>
              <Button disabled={busy} onClick={() => onOpen(visitor)}>
                {busy ? "Opening…" : "Open the amounts"}
              </Button>
              {busy && <p aria-live="polite">Opening every amount from the chain events.</p>}
              {error && <p className="text-destructive">{error}</p>}
              {lines.map((line) => (
                <div key={line.transferTx} className="border-b py-3 last:border-0">
                  <p className="font-medium">
                    {line.name}, {line.work}
                  </p>
                  <p>{line.amount}</p>
                  <a className="text-sm underline" href={txUrl(line.transferTx)} target="_blank" rel="noreferrer">
                    Transfer
                  </a>
                </div>
              ))}
            </>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function PayslipPage({
  book,
  runs,
  selectedRunIdx,
  keys,
  account,
  busy,
  error,
  view,
  onSelectRun,
  onAccount,
  onOpen,
}: {
  book: Book;
  runs: VisitorRun[];
  selectedRunIdx: number;
  keys: Record<string, HeldKey>;
  account: string;
  busy: boolean;
  error: string;
  view: PayslipView | null;
  onSelectRun: (idx: number) => void;
  onAccount: (value: string) => void;
  onOpen: (run?: VisitorRun) => void;
}) {
  const safeIdx = selectedRunIdx < runs.length ? selectedRunIdx : 0;
  const visitor = runs[safeIdx] ?? null;
  const holders = payslipHolders(book, keys);
  const selected = account && holders.some((person) => person.account === account) ? account : holders[0]?.account ?? "";
  const activePeriod = visitor?.period ?? book.period;

  return (
    <PageLayout
      title="One payslip"
      lede="Each employee’s key opens that employee’s payment. The same key does not open the other person’s amount."
    >
      <Card>
        <CardContent className="grid gap-4 pt-6">
          {!visitor && holders.length === 0 ? (
            <>
              <p>Join with your wallet first. Payslip then opens a payment to the account held on this computer.</p>
              <Button asChild>
                <a href="#/join">Open Join</a>
              </Button>
            </>
          ) : holders.length === 0 ? (
            <>
              <p>No key for this run is held in this browser. Join with your wallet first.</p>
              <Button asChild>
                <a href="#/join">Open Join</a>
              </Button>
            </>
          ) : (
            <>
              {runs.length > 1 && (
                <Field label="Pay period">
                  <Select
                    value={String(safeIdx)}
                    onValueChange={(value) => onSelectRun(Number(value))}
                    disabled={busy}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {runs.map((run, idx) => (
                        <SelectItem key={`${run.period}-${run.contractRunId ?? idx}`} value={String(idx)}>
                          {run.period}
                          {run.contractRunId ? ` · Run #${run.contractRunId}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              )}
              <Field label="Payslip for">
                <Select value={selected} onValueChange={onAccount} disabled={busy}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {holders.map((person) => (
                      <SelectItem key={person.account} value={person.account ?? ""}>
                        {person.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Button disabled={busy} onClick={() => onOpen(visitor ?? undefined)}>
                {busy ? "Opening…" : "Open this payslip"}
              </Button>
              {busy && <p aria-live="polite">Opening this payment with the key held here.</p>}
              {error && <p className="text-destructive">{error}</p>}
              <AnimatePresence>
                {view && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ type: "spring", stiffness: 320, damping: 28 }}
                    className="print-receipt grid gap-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/[0.06] p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <EriKanMark size={26} />
                        <Badge
                          variant="outline"
                          className="gap-1.5 border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                        >
                          <Unlock className="size-3.5" />
                          Decrypted payslip · {activePeriod}
                        </Badge>
                      </div>
                      <div className="no-print flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1.5 rounded-full"
                          onClick={() => window.print()}
                        >
                          <Printer className="size-3.5" />
                          Print / Save PDF
                        </Button>
                        <Button variant="outline" size="sm" className="gap-1.5 rounded-full" asChild>
                          <a href={txUrl(view.transferTx)} target="_blank" rel="noreferrer">
                            Transfer
                            <ExternalLink className="size-3.5" />
                          </a>
                        </Button>
                      </div>
                    </div>
                    <p className="font-serif text-5xl font-semibold tracking-tight">{view.amount}</p>
                    <div className="grid gap-1 text-sm">
                      <p className="font-medium text-foreground">
                        {view.name} · <span className="text-muted-foreground">{view.work}</span>
                      </p>
                      <p className="cipher-mask break-all text-xs text-muted-foreground">
                        Transaction: {view.transferTx}
                      </p>
                    </div>
                    {view.otherName && (
                      <p className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Lock className="size-3.5 shrink-0 text-primary" />
                        {view.otherKeyOpenedOtherAmount
                          ? `${view.name}’s key opened ${view.otherName}’s amount.`
                          : `${view.name}’s key does not open ${view.otherName}’s amount.`}
                      </p>
                    )}
                    <p className="border-t border-border/60 pt-2.5 text-xs text-muted-foreground">
                      Compliance note: opened locally with the employee’s viewing key. The auditor key can independently verify every line in this run.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function ActivityPage({
  chainRun,
  runs,
  selectedRunIdx,
  onSelectRun,
}: {
  chainRun: PublicRun | null;
  runs: VisitorRun[];
  selectedRunIdx: number;
  onSelectRun: (idx: number) => void;
}) {
  const safeIdx = selectedRunIdx < runs.length ? selectedRunIdx : 0;
  const activeRun: PublicRun | null = runs.length > 0 ? publicRun(runs[safeIdx]) : chainRun;
  return (
    <PageLayout
      title="Activity"
      lede={
        runs.length > 0
          ? `${runs.length} ${runs.length === 1 ? "period" : "periods"} recorded in this browser, with each Soroban run ID and confidential transfer link.`
          : "The latest testnet run, with the transfer and contract mark for each person who was paid."
      }
    >
      <Card>
        <CardContent className="grid gap-4 pt-6">
          {runs.length > 1 && (
            <Field label="Pay period">
              <Select value={String(safeIdx)} onValueChange={(value) => onSelectRun(Number(value))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {runs.map((run, idx) => (
                    <SelectItem key={`${run.period}-${run.contractRunId ?? idx}`} value={String(idx)}>
                      {run.period}
                      {run.contractRunId ? ` · Run #${run.contractRunId}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          {!activeRun ? (
            <>
              <p>No run is in this browser yet. Open Run to pay the staff list.</p>
              <Button asChild>
                <a href="#/run">Open this run</a>
              </Button>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{activeRun.period}</span>
                {activeRun.contractRunId != null && (
                  <Badge variant="outline" className="cipher-mask">
                    Soroban run #{activeRun.contractRunId}
                  </Badge>
                )}
                <span>
                  Paid {activeRun.employees.filter((employee) => employee.transferTx).length} of {activeRun.employees.length}.
                </span>
              </div>
              {activeRun.openRunTx && (
                <p className="text-sm">
                  Open run tx:{" "}
                  <a className="break-all underline" href={txUrl(activeRun.openRunTx)} target="_blank" rel="noreferrer">
                    {activeRun.openRunTx}
                  </a>
                </p>
              )}
              <p className="text-sm">
                Employer{" "}
                <a className="break-all underline" href={`https://stellar.expert/explorer/testnet/account/${activeRun.employer}`} target="_blank" rel="noreferrer">
                  {activeRun.employer}
                </a>
              </p>
              {activeRun.employees.map((employee) => (
                <div key={employee.account} className="border-b py-3 last:border-0">
                  <p className="font-medium">
                    {employee.name}, {employee.work}
                  </p>
                  {employee.transferTx && (
                    <a className="block text-sm underline" href={txUrl(employee.transferTx)} target="_blank" rel="noreferrer">
                      Transfer
                    </a>
                  )}
                  {employee.markPaidTx && (
                    <a className="block text-sm underline" href={txUrl(employee.markPaidTx)} target="_blank" rel="noreferrer">
                      Marked paid
                    </a>
                  )}
                </div>
              ))}
            </>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function SettingsPage({
  book,
  chainRun,
  periodError,
  clearOpen,
  onPeriodBlur,
  onAskClear,
  onKeep,
  onClear,
}: {
  book: Book;
  chainRun: PublicRun | null;
  periodError: string;
  clearOpen: boolean;
  onPeriodBlur: (value: string) => void;
  onAskClear: () => void;
  onKeep: () => void;
  onClear: () => void;
}) {
  return (
    <PageLayout title="Settings" lede="The period name, and the book kept in this browser.">
      <Card>
        <CardContent className="grid gap-6 pt-6">
          <Field label="Period" error={periodError}>
            <Input defaultValue={book.period} onBlur={(event) => onPeriodBlur(event.target.value)} />
          </Field>
          {chainRun && (
            <p className="text-sm text-muted-foreground">
              The latest employer is{" "}
              <a className="break-all underline" href={`https://stellar.expert/explorer/testnet/account/${chainRun.employer}`} target="_blank" rel="noreferrer">
                {chainRun.employer}
              </a>
              .
            </p>
          )}
          <Separator />
          <div className="grid gap-3">
            <h2 className="text-2xl">Clear this browser</h2>
            <p className="text-muted-foreground">
              This removes the staff list, the keys held here, and this browser’s run. It does not undo a payment already sent.
            </p>
            <Button variant="destructive" onClick={onAskClear}>
              Clear the book
            </Button>
          </div>
        </CardContent>
      </Card>
      <Dialog open={clearOpen} onOpenChange={(open) => !open && onKeep()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear the book and the keys held in this browser?</DialogTitle>
            <DialogDescription>This does not undo a payment already sent.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={onKeep}>
              Keep the book
            </Button>
            <Button variant="destructive" onClick={onClear}>
              Clear the book
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageLayout>
  );
}

function PersonPage({ person, chainRun }: { person?: Person; chainRun: PublicRun | null }) {
  if (!person) {
    return (
      <PageLayout title="This person is not in the book" lede="The line may have been removed from this browser.">
        <Button asChild>
          <a href="#/book">Back to the book</a>
        </Button>
      </PageLayout>
    );
  }
  const chain = chainRun?.employees.find((employee) => employee.account === person.account);
  return (
    <PageLayout
      title={person.name}
      lede={`${person.work}. ${person.amount || "No amount"}. ${person.account ? "Joined." : "Not joined."} ${person.paid ? "Paid." : "Not paid."}`}
    >
      <Card>
        <CardContent className="grid gap-4 pt-6">
          <Fact label="Work" value={person.work} />
          <Fact label="Amount" value={person.amount || "No amount"} />
          <Fact label="Account" value={person.account ?? "Not joined"} />
          <Fact label="Payment" value={person.paid ? "Paid" : "Not paid"} />
          <div className="flex flex-wrap gap-2">
            {!person.account ? (
              <Button asChild>
                <a href="#/join">Open Join</a>
              </Button>
            ) : !person.paid ? (
              <Button asChild>
                <a href="#/run">Open this run</a>
              </Button>
            ) : (
              <Button asChild>
                <a href="#/payslip">Open the payslip</a>
              </Button>
            )}
            <Button variant="outline" asChild>
              <a href="#/book">Back to the book</a>
            </Button>
          </div>
          {chain?.transferTx && (
            <a className="underline" href={txUrl(chain.transferTx)} target="_blank" rel="noreferrer">
              See the transfer
            </a>
          )}
        </CardContent>
      </Card>
    </PageLayout>
  );
}

function HowPage() {
  return (
    <PageLayout
      title="How a run works"
      lede="The employer keeps the book and sets a recurring or one-time schedule. Each person joins once with their own wallet. Run payroll pays from the employer wallet, streaming windows can settle accrued pay early, and starting the next period reuses the same staff and viewing keys on a fresh Soroban run ID."
    >
      <PathSteps detailed />
    </PageLayout>
  );
}

function LimitsPage() {
  const items = [
    ["Testnet prototype (zk: false)", "EriKan runs on Stellar Testnet using the shared confidential-token demo contracts. On-chain proofs currently run with zk: false and are not yet zero-knowledge, so EriKan does not claim salaries are private on-chain."],
    ["The employer pays from a connected wallet", "Every fixed, streaming, or recurring period asks the employer’s Freighter wallet to sign. The book never holds the employer secret and does not auto-sign in the background."],
    ["The auditor can open every amount", "Auditor uses the published demo auditor key (auditor 0) for this testnet token. An employee’s local viewing key opens only that employee’s payslip."],
    ["Soroban run contract scope", "The EriKan run contract records hashed line IDs, amount commitments, and employer-signed paid marks per period. It cannot inspect confidential transfers directly; the run verifies each transfer on-chain before calling mark_paid."],
  ] as const;

  return (
    <PageLayout
      title="Limits"
      lede="These are the limits an employer should see before trusting a salary to EriKan."
    >
      <div className="grid gap-4">
        <Card>
          <CardContent className="pt-2">
            <Accordion type="multiple" defaultValue={[items[0][0]]}>
              {items.map(([title, body]) => (
                <AccordionItem key={title} value={title}>
                  <AccordionTrigger className="text-left font-serif text-xl">{title}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{body}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}

function MissingPage() {
  return (
    <PageLayout
      title="This page is not in EriKan"
      lede="The address does not match Home, Book, Join, Run, Auditor, Payslip, Activity, Settings, How a run works, or Limits."
    >
      <Button asChild>
        <a href="#/">Back to Home</a>
      </Button>
    </PageLayout>
  );
}

function PageLayout({
  title,
  lede,
  note,
  children,
}: {
  title: string;
  lede: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(16rem,22rem)_1fr]">
      <Reveal>
        <h1 className="text-4xl tracking-tight md:text-5xl">{title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">{lede}</p>
        {note && <p className="mt-4 text-muted-foreground">{note}</p>}
      </Reveal>
      <Reveal delay={0.06}>
        {children}
      </Reveal>
    </div>
  );
}

function StaffTable({
  people,
  empty,
  payrollLive,
  schedule,
  editable,
  removeId,
  onAskRemove,
  onRemove,
  onKeep,
}: {
  people: Person[];
  empty?: string;
  payrollLive: Record<string, { state: string; tx?: string }>;
  schedule?: PaySchedule;
  editable: boolean;
  removeId?: string;
  onAskRemove?: (id: string) => void;
  onRemove?: (id: string) => void;
  onKeep?: () => void;
}) {
  const isStreaming = schedule?.mode === "streaming";
  const now = useLiveClock(isStreaming);
  const progress = isStreaming ? accrualProgress(schedule, now) : 1;

  if (people.length === 0) return <p className="text-muted-foreground">{empty ?? "The book has no one in it yet."}</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Work</TableHead>
          <TableHead>{isStreaming ? "Accrued / Full" : "Amount"}</TableHead>
          <TableHead>Account</TableHead>
          <TableHead>Payment</TableHead>
          {editable && <TableHead />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {people.map((person) => {
          const live = person.account ? payrollLive[person.account] : undefined;
          const earned = isStreaming ? accruedExact(person.amount, progress) : 0;
          return (
            <TableRow key={person.id}>
              <TableCell>
                <a className="font-medium underline-offset-4 hover:underline" href={`#/person/${person.id}`}>
                  {person.name}
                </a>
              </TableCell>
              <TableCell>{person.work}</TableCell>
              <TableCell>
                {isStreaming && isAmount(person.amount) ? (
                  <div className="grid min-w-[7.5rem] gap-1">
                    <span className="cipher-mask text-sm">
                      <strong className="text-primary">{earned.toFixed(2)}</strong>
                      <span className="text-muted-foreground"> / {person.amount}</span>
                    </span>
                    <div className="h-1.5 w-24 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  person.amount || "No amount"
                )}
              </TableCell>
              <TableCell className="max-w-[12rem] truncate">{person.account ?? "Not joined"}</TableCell>
              <TableCell>
                <Badge
                  variant={person.paid ? "default" : "secondary"}
                  className={
                    person.paid
                      ? "gap-1 border-emerald-500/35 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
                      : live?.state === "Paying" || live?.state === "Registering"
                        ? "gap-1 border-sky-500/35 bg-sky-500/15 text-sky-700 dark:text-sky-300"
                        : undefined
                  }
                >
                  {person.paid ? (
                    <CheckCircle2 className="size-3" />
                  ) : live?.state === "Paying" || live?.state === "Registering" ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : null}
                  {person.paid ? (live?.state === "Skipped" ? "Skipped" : "Paid") : live?.state ?? "Not paid"}
                </Badge>
                {live?.tx && (
                  <a className="ml-2 text-sm underline" href={txUrl(live.tx)} target="_blank" rel="noreferrer">
                    Open
                  </a>
                )}
              </TableCell>
              {editable && (
                <TableCell>
                  {person.paid ? null : removeId === person.id ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="destructive" onClick={() => onRemove?.(person.id)}>
                        Remove the line
                      </Button>
                      <Button size="sm" variant="outline" onClick={onKeep}>
                        Keep the line
                      </Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => onAskRemove?.(person.id)}>
                      Remove
                    </Button>
                  )}
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function FactRow({ people }: { people: Person[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="People" value={String(people.length)} />
      <Stat label="Joined" value={String(people.filter((person) => person.account).length)} />
      <Stat label="Paid" value={String(people.filter((person) => person.paid).length)} />
      <Stat
        label="Total"
        value={String(people.reduce((sum, person) => sum + (isAmount(person.amount) ? Number(person.amount) : 0), 0))}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="lift-card rounded-xl border border-border/80 bg-card/85 px-4 py-3 shadow-2xs">
      <p className="text-xs font-medium tracking-wide uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 font-serif text-3xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="break-all text-right">{value}</span>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: ReadonlyArray<readonly [string, string]> }) {
  return (
    <nav aria-label={title}>
      <p className="font-medium">{title}</p>
      <ul className="mt-2 grid gap-1">
        {links.map(([href, label]) => (
          <li key={href}>
            <a className="text-muted-foreground hover:text-foreground" href={href}>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function isCurrent(route: Route, href: string): boolean {
  if (href === "#/") return route === "home";
  return route === href.slice(2);
}

function nextJob(people: Person[]): { href: string; label: string; text: string } {
  if (people.length === 0) {
    return { href: "#/book", label: "Add the first person", text: "The book is empty. Write the first line, with a name, the work, and an amount." };
  }
  const waiting = people.find((person) => !person.account);
  if (waiting) {
    return { href: "#/book", label: "Copy an invite", text: `${waiting.name} has not joined yet. Copy their invite link from Book.` };
  }
  const unpaid = people.filter((person) => !person.paid);
  if (unpaid.length > 0) {
    return {
      href: "#/run",
      label: "Open this run",
      text: unpaid.length === 1 ? `${unpaid[0].name} is ready to pay. A line is paid once.` : `${unpaid.length} lines are ready to pay. A line is paid once.`,
    };
  }
  return { href: "#/activity", label: "Open Activity", text: "Every line in this book is paid. Open Activity to inspect the transfers." };
}

function markedPeople(book: Book, chainRun: PublicRun | null, payrollPaid: Set<string>): Person[] {
  const samePeriod =
    Boolean(chainRun) &&
    chainRun!.period.replace(/\s*·\s*Accrued \d+%$/, "").trim() === book.period.trim();
  return book.people.map((person) => {
    const paidOnChain =
      samePeriod &&
      Boolean(chainRun?.employees.some((employee) => employee.account === person.account && employee.transferTx));
    const paidNow = Boolean(person.account && payrollPaid.has(person.account));
    return paidOnChain || paidNow ? { ...person, paid: true } : person;
  });
}

function payslipHolders(book: Book, keys: Record<string, HeldKey>): Person[] {
  const holders = book.people.filter((person) => person.account && keys[person.id]?.publicKey === person.account);
  const local = loadLocalInvite();
  if (local && keys[local.id]?.publicKey === local.account && !holders.some((person) => person.account === local.account)) {
    holders.push({
      id: local.id,
      name: local.name,
      work: local.work,
      amount: "",
      account: local.account,
      paid: false,
      pvk: local.pvk,
    });
  }
  return holders;
}

function staffReady(book: Book): { people: Array<{ name: string; work: string; amount: string; account: string }>; error: string } {
  if (book.people.length === 0) return { people: [], error: "Add people to the book before running payroll." };
  const missingAmount = book.people.find((person) => !isAmount(person.amount));
  if (missingAmount) return { people: [], error: `${missingAmount.name} needs a whole amount before payroll can run.` };
  const missingAccount = book.people.find((person) => !person.account);
  if (missingAccount) return { people: [], error: `${missingAccount.name} has not joined yet.` };
  return {
    people: book.people.map((person) => ({
      name: person.name,
      work: person.work,
      amount: person.amount,
      account: person.account as string,
    })),
    error: "",
  };
}

async function refreshChainRun(setChainRun: (run: PublicRun | null) => void) {
  const visitor = loadVisitorRun();
  if (visitor) {
    setChainRun(publicRun(visitor));
    return;
  }
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}run.json`);
    if (!response.ok) throw new Error("missing");
    setChainRun((await response.json()) as PublicRun);
  } catch {
    setChainRun(null);
  }
}

function WalletFields(props: {
  wallet: string;
  joinWallet: string;
  walletBusy: boolean;
  walletError: string;
  faucetBusy: boolean;
  faucetNote: string;
  onJoinWallet: (value: string) => void;
  onConnect: () => void;
  onFundTestnet: () => void;
}) {
  return (
    <div className="grid gap-3">
      <Field label="Wallet address">
        <Input
          value={props.joinWallet}
          onChange={(event) => props.onJoinWallet(event.target.value.trim())}
          placeholder="G…"
          autoComplete="off"
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={props.walletBusy} onClick={props.onConnect}>
          {props.walletBusy ? "Connecting…" : props.wallet ? "Wallet connected" : "Connect Freighter"}
        </Button>
        {props.wallet && (
          <Button
            type="button"
            variant="outline"
            className="gap-1.5"
            disabled={props.faucetBusy}
            onClick={props.onFundTestnet}
          >
            {props.faucetBusy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Droplets className="size-4 text-primary" />
            )}
            {props.faucetBusy ? "Funding…" : "Fund wallet (Friendbot)"}
          </Button>
        )}
      </div>
      {props.wallet && <p className="break-all text-sm text-muted-foreground">Connected {props.wallet}</p>}
      {props.faucetNote && <p className="text-sm text-muted-foreground">{props.faucetNote}</p>}
      {props.walletError && <p className="text-destructive">{props.walletError}</p>}
    </div>
  );
}

function shortAddress(value: string): string {
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

function payrollHeadline(text: string): string {
  if (text.startsWith("Employer account ")) return "The employer account is ready.";
  if (text.startsWith("Opened contract run")) return "The contract run is open.";
  return text;
}

function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function keyFileName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "employee"}.json`;
}

function txUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

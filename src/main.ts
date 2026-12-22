import "./style.css";
import { buildHomePage } from "./home";
import { createHeldKey } from "./keys";
import {
  clearBook,
  dropKey,
  isAmount,
  loadBook,
  loadKeys,
  newId,
  saveBook,
  saveKey,
  type Person,
} from "./store";
import { clearVisitorRun, loadVisitorRun, publicRun } from "./run-store";
import { decodeInvite, inviteUrl, loadLocalInvite, parseJoinRecord, saveLocalInvite, type JoinInvite } from "./invite";
import { currentTheme, initTheme, toggleTheme } from "./theme";

type Route =
  | "home"
  | "book"
  | "join"
  | "run"
  | "auditor"
  | "payslip"
  | "activity"
  | "settings"
  | "person"
  | "how"
  | "limits"
  | "missing";

type BookFilter = "all" | "waiting" | "unpaid" | "paid";

type ChainRun = {
  period: string;
  employer: string;
  contractId?: string | null;
  contractRunId?: number | null;
  openRunTx?: string | null;
  employees: Array<{
    name: string;
    work: string;
    account: string;
    transferTx: string | null;
    markPaidTx?: string | null;
  }>;
};

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("Missing #app");
let paintedRoute: Route | null = null;

let book = loadBook();
let keys = loadKeys();
let invitePayload = "";
let personId = "";
let route = readRoute();
let nameError = "";
let workError = "";
let amountError = "";
let periodError = "";
let joinError = "";
let joinFor = "";
let joinBusy = false;
let joinStatus = "";
let importText = "";
let importError = "";
let importBusy = false;
let copyNote = "";
let staffError = "";
let removeId = "";
let freshId = "";
let chainRun: ChainRun | null = null;
let bookQuery = "";
let bookFilter: BookFilter = "all";
let clearOpen = false;
let payrollRunning = false;
let payrollError = "";
let payrollDone = "";
let payrollNow = "";
let payrollLive: Record<string, { state: string; tx?: string }> = {};
const payrollPaid = new Set<string>();
let auditorBusy = false;
let auditorError = "";
let auditorLines: Array<{ name: string; work: string; amount: string; transferTx: string }> = [];
let payslipAccount = "";
let payslipBusy = false;
let payslipError = "";
let payslipView: {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
  otherName: string;
  otherKeyOpenedOtherAmount: boolean;
} | null = null;

const nameDraft = { value: "" };
const workDraft = { value: "" };
const amountDraft = { value: "" };

window.addEventListener("hashchange", () => {
  route = readRoute();
  clearErrors();
  render();
  if (route === "home" || route === "run" || route === "activity" || route === "person" || route === "auditor" || route === "payslip") {
    void loadChainRun();
  }
});

initTheme();
render();
void loadChainRun();

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "" || hash === "home") return "home";
  if (hash === "book") return "book";
  if (hash === "join") {
    invitePayload = "";
    return "join";
  }
  if (hash.startsWith("join/i/")) {
    invitePayload = hash.slice("join/i/".length);
    return "join";
  }
  if (hash === "run") return "run";
  if (hash === "auditor") return "auditor";
  if (hash === "payslip") return "payslip";
  if (hash === "activity") return "activity";
  if (hash === "settings") return "settings";
  if (hash === "how") return "how";
  if (hash === "limits") return "limits";
  if (hash.startsWith("person/")) {
    personId = hash.slice("person/".length);
    return personId ? "person" : "missing";
  }
  return "missing";
}

function clearErrors(): void {
  nameError = "";
  workError = "";
  amountError = "";
  periodError = "";
  joinError = "";
  staffError = "";
  removeId = "";
  clearOpen = false;
}

function render(): void {
  if (!app) return;
  const keepScroll = payrollRunning || importBusy || joinBusy || auditorBusy || payslipBusy;
  const entering = paintedRoute !== route;
  paintedRoute = route;
  const y = window.scrollY;
  document.title = titleFor(route);
  app.replaceChildren(skipLink(), shell());
  const fresh = freshId;
  freshId = "";
  if (fresh) {
    document.getElementById(`person-${fresh}`)?.classList.add("is-new");
  }
  if (entering) document.getElementById("content")?.classList.add("is-entering");
  if (keepScroll) window.scrollTo(0, y);
}

function titleFor(current: Route): string {
  if (current === "home") return "Home, EriKan";
  if (current === "join") return "Join, EriKan";
  if (current === "run") return "This run, EriKan";
  if (current === "auditor") return "Auditor, EriKan";
  if (current === "payslip") return "Payslip, EriKan";
  if (current === "activity") return "Activity, EriKan";
  if (current === "settings") return "Settings, EriKan";
  if (current === "person") {
    const person = markedPeople().find((item) => item.id === personId);
    return person ? `${person.name}, EriKan` : "Not in the book, EriKan";
  }
  if (current === "how") return "How a run works, EriKan";
  if (current === "limits") return "Limits, EriKan";
  if (current === "missing") return "Not in EriKan, EriKan";
  return "The book, EriKan";
}

function publicFile(name: string): string {
  return `${import.meta.env.BASE_URL}${name}`;
}

async function loadChainRun(): Promise<void> {
  const visitor = loadVisitorRun();
  if (visitor) {
    chainRun = publicRun(visitor);
    render();
    return;
  }
  try {
    const response = await fetch(publicFile("run.json"));
    if (!response.ok) throw new Error("missing");
    chainRun = (await response.json()) as ChainRun;
  } catch {
    chainRun = null;
  }
  render();
}

function skipLink(): HTMLAnchorElement {
  const link = document.createElement("a");
  link.className = "skip";
  link.href = "#content";
  link.textContent = "Skip to the content";
  return link;
}

function shell(): HTMLElement {
  const shellEl = el("div", "shell");
  shellEl.append(masthead(), page(), footer());
  return shellEl;
}

function masthead(): HTMLElement {
  const header = el("header", "mast");
  const home = el("a", "word") as HTMLAnchorElement;
  home.href = "#/";
  home.textContent = "EriKan";
  const nav = el("nav", "nav");
  nav.setAttribute("aria-label", "Pages");
  nav.append(
    navLink("#/", "Home", route === "home"),
    navLink("#/book", "Book", route === "book"),
    navLink("#/join", "Join", route === "join"),
    navLink("#/run", "Run", route === "run"),
    navLink("#/auditor", "Auditor", route === "auditor"),
    navLink("#/payslip", "Payslip", route === "payslip"),
  );
  const tools = el("div", "mast-tools");
  tools.append(nav, themeToggle());
  header.append(home, tools);
  return header;
}

function themeToggle(): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "theme-toggle";
  syncThemeButton(button);
  button.addEventListener("click", () => {
    toggleTheme();
    syncThemeButton(button);
  });
  return button;
}

function syncThemeButton(button: HTMLButtonElement): void {
  const dark = currentTheme() === "dark";
  button.textContent = dark ? "Light" : "Dark";
  button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  button.setAttribute("aria-pressed", dark ? "true" : "false");
}

function navLink(href: string, label: string, current: boolean): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = href;
  link.textContent = label;
  if (current) link.setAttribute("aria-current", "page");
  return link;
}

function page(): HTMLElement {
  const main = el("main");
  main.id = "content";
  if (route === "home") main.append(homePage());
  else if (route === "book") main.append(bookPage());
  else if (route === "join") main.append(joinPage());
  else if (route === "run") main.append(runPage());
  else if (route === "auditor") main.append(auditorPage());
  else if (route === "payslip") main.append(payslipPage());
  else if (route === "activity") main.append(activityPage());
  else if (route === "settings") main.append(settingsPage());
  else if (route === "person") main.append(personPage());
  else if (route === "how") main.append(howPage());
  else if (route === "limits") main.append(limitsPage());
  else main.append(missingPage());
  return main;
}

function homePage(): HTMLElement {
  const people = markedPeople();
  return buildHomePage({
    period: book.period,
    people,
    job: nextJob(people),
    chainRun: loadVisitorRun() ? chainRun : null,
    renderLedger: ledger,
    renderFacts: deskFacts,
    tickPhrase,
  });
}

function nextJob(people: Person[]): { href: string; label: string; text: string } {
  if (people.length === 0) {
    return {
      href: "#/book",
      label: "Add the first person",
      text: "The book is empty. Write the first line, with a name, the work, and an amount.",
    };
  }
  const waiting = people.find((person) => !person.account);
  if (waiting) {
    return {
      href: "#/book",
      label: "Copy an invite",
      text: `${waiting.name} has not joined yet. Copy their invite link from Book.`,
    };
  }
  const unpaid = people.filter((person) => !person.paid);
  if (unpaid.length > 0) {
    return {
      href: "#/run",
      label: "Open this run",
      text:
        unpaid.length === 1
          ? `${unpaid[0].name} is ready to pay. A line is paid once.`
          : `${unpaid.length} lines are ready to pay. A line is paid once.`,
    };
  }
  return {
    href: "#/activity",
    label: "Open Activity",
    text: "Every line in this book is paid. Open Activity to inspect the transfers.",
  };
}

function deskFacts(people: Person[]): HTMLElement {
  const facts = el("dl", "facts");
  const joined = people.filter((person) => person.account).length;
  const paid = people.filter((person) => person.paid).length;
  const total = people.reduce((sum, person) => sum + (isAmount(person.amount) ? Number(person.amount) : 0), 0);
  facts.append(
    fact("People", String(people.length)),
    fact("Joined", String(joined)),
    fact("Paid", String(paid)),
    fact("Total amount", String(total)),
  );
  return facts;
}

function fact(labelText: string, value: string): HTMLElement {
  const row = el("div", "fact");
  const label = el("dt");
  label.textContent = labelText;
  const amount = el("dd");
  amount.textContent = value;
  row.append(label, amount);
  return row;
}

function howPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "How a run works";
  const lede = el("p", "lede");
  lede.textContent =
    "The employer keeps the book. Each person keeps their own keys. Run payroll sends the testnet transfers.";
  intro.append(heading, lede);

  const panel = el("section", "surface");
  panel.append(
    howBlock(
      "Write the staff list",
      "On Book, add each person with a name, the work they do, and a whole amount. The list stays in this browser.",
    ),
    howBlock(
      "Join with your own keys",
      "On Book, copy an invite link. The person opens it on their own computer, creates their keys, and sends the join record back. The book keeps the public account.",
    ),
    howBlock(
      "Pay the unpaid lines",
      "On Run, press Run payroll. This page pays each unpaid line on Stellar testnet. If the run stops, press it again. Anyone already paid is skipped.",
    ),
    howBlock(
      "Read the payments",
      "After a run in this browser, Auditor opens every amount with the testnet demo auditor key. Payslip opens one person’s amount with that person’s key. Those amounts stay in this browser.",
    ),
  );
  layout.append(intro, panel);
  return layout;
}

function howBlock(title: string, body: string): HTMLElement {
  const block = el("section", "how-block");
  const heading = el("h2");
  heading.textContent = title;
  const text = el("p");
  text.textContent = body;
  block.append(heading, text);
  return block;
}

function limitsPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Limits of this testnet prototype";
  const lede = el("p", "lede");
  lede.textContent =
    "EriKan runs on Stellar testnet. These are the limits a judge or an employer should see before trusting a salary to it.";
  intro.append(heading, lede);

  const panel = el("section", "surface");
  panel.append(
    howBlock(
      "The employer still pays from a testnet account",
      "Run payroll creates a Friendbot-funded testnet employer in the browser that holds the book. It does not spend a Freighter wallet.",
    ),
    howBlock(
      "The proofs are not yet zero-knowledge",
      "On-chain proofs from the confidential-token library are not yet zero-knowledge. This project does not claim that salaries are private on-chain.",
    ),
    howBlock(
      "The auditor key is the published demo key",
      "Accounts are registered under auditor 0 on the shared testnet token. The employer does not hold a private auditor key.",
    ),
    howBlock(
      "The December amounts are not published",
      "The staff names in the December run are demo values. The amounts are not published on this site. The accounts, transfers, and contract marks are on Stellar testnet.",
    ),
  );
  const note = el("p", "quiet");
  const link = document.createElement("a");
  link.href = "https://developers.stellar.org/docs/build/apps/privacy";
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = "Read the Stellar privacy note";
  note.append(link, document.createTextNode("."));
  panel.append(note);
  layout.append(intro, panel);
  return layout;
}

function bookPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "The book";
  const lede = el("p", "lede");
  lede.append(
    document.createTextNode("Write who is to be paid, and how much. Each person joins with their own key. A line is "),
    tickPhrase("paid once"),
    document.createTextNode("."),
  );
  const note = el("div", "note");
  const noteText = el("p");
  noteText.textContent =
    "The list stays in this browser. Copy an invite link for each person, then paste the join record they send back.";
  note.append(noteText);
  intro.append(heading, lede, note);

  const panel = el("section", "surface");
  panel.setAttribute("aria-labelledby", "list-heading");
  const listHeading = el("h2");
  listHeading.id = "list-heading";
  listHeading.textContent = book.period;
  const people = filteredPeople();
  panel.append(periodField(), addForm(), deskFacts(markedPeople()), inviteBlock(), bookTools(), ledger(people, true));
  panel.insertBefore(listHeading, panel.firstChild);
  layout.append(intro, panel);
  return layout;
}

function inviteBlock(): HTMLElement {
  const block = el("div", "form");
  const waiting = book.people.filter((person) => !person.account);
  if (waiting.length > 0) {
    const heading = el("h2");
    heading.textContent = "Invite links";
    const note = el("p", "quiet");
    note.textContent = "Send each person their link. They join on their own computer and send a join record back.";
    const actions = el("div", "actions");
    for (const person of waiting) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `Copy ${person.name}’s invite`;
      button.addEventListener("click", async () => {
        const invite: JoinInvite = { v: 1, id: person.id, name: person.name, work: person.work, period: book.period };
        try {
          await navigator.clipboard.writeText(inviteUrl(invite));
          copyNote = `${person.name}’s invite is copied.`;
        } catch {
          copyNote = inviteUrl(invite);
        }
        render();
      });
      actions.append(button);
    }
    block.append(heading, note, actions);
    if (copyNote) {
      const copied = el("p", "quiet");
      copied.textContent = copyNote;
      block.append(copied);
    }
  }

  const importHeading = el("h2");
  importHeading.textContent = "Add a join record";
  const importNote = el("p", "quiet");
  importNote.textContent = "Paste the join record a person sends after they create their keys.";
  const field = el("div", "field");
  const label = document.createElement("label");
  label.htmlFor = "join-record";
  label.textContent = "Join record";
  const area = document.createElement("textarea");
  area.id = "join-record";
  area.name = "join-record";
  area.rows = 4;
  area.value = importText;
  area.disabled = importBusy;
  area.addEventListener("input", () => {
    importText = area.value;
  });
  field.append(label, area);
  const actions = el("div", "actions");
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  setBusy(button, importBusy, "Add the join record", "Checking the account…");
  button.addEventListener("click", () => {
    void importJoinRecord();
  });
  actions.append(button);
  block.append(importHeading, importNote, field, actions);
  if (importBusy) {
    const status = el("p", "run-status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Checking that account on the confidential token.";
    block.append(status);
  }
  if (importError) block.append(errorText(importError));
  return block;
}

async function importJoinRecord(): Promise<void> {
  if (importBusy) return;
  const record = parseJoinRecord(importText.trim());
  if (!record) {
    importError = "That join record is not complete.";
    render();
    return;
  }
  const person = book.people.find((item) => item.id === record.id);
  if (!person || person.name !== record.name) {
    importError = "That join record does not match a line in this book.";
    render();
    return;
  }
  importError = "";
  importBusy = true;
  render();
  try {
    const { readRegisteredViewingKey } = await import("./register-account");
    const onChain = await readRegisteredViewingKey(record.account);
    if (onChain.x !== record.pvk.x || onChain.y !== record.pvk.y) {
      throw new Error("The viewing key does not match the account on chain.");
    }
    book = {
      ...book,
      people: book.people.map((item) =>
        item.id === person.id ? { ...item, account: record.account, pvk: record.pvk } : item,
      ),
    };
    saveBook(book);
    importText = "";
    importError = "";
    copyNote = `${person.name} joined from their own computer.`;
  } catch (error) {
    const message = error instanceof Error ? error.message : "That join record could not be checked.";
    importError = message.includes("dynamically imported module")
      ? "This page is out of date. Reload it, then add the join record again."
      : message;
  } finally {
    importBusy = false;
    render();
  }
}

function bookTools(): HTMLElement {
  const tools = el("div", "tools");
  const search = el("div", "field");
  const label = el("label");
  label.htmlFor = "find";
  label.textContent = "Find a person";
  const input = document.createElement("input");
  input.id = "find";
  input.name = "find";
  input.type = "search";
  input.autocomplete = "off";
  input.placeholder = "Name or work";
  input.value = bookQuery;
  input.addEventListener("input", () => {
    bookQuery = input.value;
    render();
    const again = document.getElementById("find") as HTMLInputElement | null;
    if (again) {
      again.focus();
      again.setSelectionRange(bookQuery.length, bookQuery.length);
    }
  });
  search.append(label, input);

  const filters = el("div", "filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", "Show");
  const options: Array<[BookFilter, string]> = [
    ["all", "Everyone"],
    ["waiting", "Not joined"],
    ["unpaid", "Not paid"],
    ["paid", "Paid"],
  ];
  for (const [value, text] of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    if (bookFilter === value) button.setAttribute("aria-pressed", "true");
    else button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      bookFilter = value;
      render();
    });
    filters.append(button);
  }
  tools.append(search, filters);
  return tools;
}

function filteredPeople(): Person[] {
  const query = bookQuery.trim().toLowerCase();
  return markedPeople().filter((person) => {
    if (bookFilter === "waiting" && person.account) return false;
    if (bookFilter === "unpaid" && person.paid) return false;
    if (bookFilter === "paid" && !person.paid) return false;
    if (!query) return true;
    return person.name.toLowerCase().includes(query) || person.work.toLowerCase().includes(query);
  });
}

function periodField(): HTMLElement {
  const field = el("div", "period");
  const label = el("label");
  label.htmlFor = "period";
  label.textContent = "Period";
  const input = document.createElement("input");
  input.id = "period";
  input.name = "period";
  input.autocomplete = "off";
  input.value = book.period;
  input.addEventListener("blur", () => {
    const next = input.value.trim();
    if (!next) {
      periodError = "Name the period, for example December 2026.";
      input.value = book.period;
    } else {
      periodError = "";
      book = { ...book, period: next };
      saveBook(book);
    }
    render();
  });
  field.append(label, input);
  if (periodError) field.append(errorText(periodError));
  return field;
}

function addForm(): HTMLFormElement {
  const form = document.createElement("form");
  form.className = "form";
  form.noValidate = true;
  const fields = el("div", "fields");
  fields.append(
    textField("name", "Name", nameDraft.value, "Given name and family name", "name", (value) => {
      nameDraft.value = value;
      nameError = "";
    }),
    textField("work", "Work", workDraft.value, "What they do", "organization", (value) => {
      workDraft.value = value;
      workError = "";
    }),
    textField("amount", "Amount", amountDraft.value, "250", "off", (value) => {
      amountDraft.value = value;
      amountError = "";
    }),
  );
  const amountInput = fields.querySelector<HTMLInputElement>("#amount");
  if (amountInput) amountInput.inputMode = "numeric";
  const nameSlot = fields.children[0] as HTMLElement;
  const workSlot = fields.children[1] as HTMLElement;
  const amountSlot = fields.children[2] as HTMLElement;
  if (nameError) nameSlot.append(errorText(nameError));
  if (workError) workSlot.append(errorText(workError));
  if (amountError) amountSlot.append(errorText(amountError));

  const actions = el("div", "actions");
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "primary";
  submit.textContent = "Add to the book";
  actions.append(submit);
  form.append(fields, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const nameInput = form.querySelector<HTMLInputElement>("#name");
    const workInput = form.querySelector<HTMLInputElement>("#work");
    const amountField = form.querySelector<HTMLInputElement>("#amount");
    const name = (nameInput?.value ?? nameDraft.value).trim();
    const work = (workInput?.value ?? workDraft.value).trim();
    const amount = (amountField?.value ?? amountDraft.value).trim();
    nameDraft.value = name;
    workDraft.value = work;
    amountDraft.value = amount;
    nameError = name ? "" : "Write the person’s name.";
    workError = work ? "" : "Write what they do.";
    amountError = isAmount(amount) ? "" : "Write a whole amount, 1 or more.";
    const duplicate = book.people.some((person) => person.name.toLowerCase() === name.toLowerCase());
    if (name && duplicate) nameError = "That name is already in the book.";
    if (nameError || workError || amountError) {
      render();
      document.getElementById(nameError ? "name" : workError ? "work" : "amount")?.focus();
      return;
    }
    const person: Person = { id: newId(), name, work, amount, account: null, paid: false };
    book = { ...book, people: [...book.people, person] };
    saveBook(book);
    nameDraft.value = "";
    workDraft.value = "";
    amountDraft.value = "";
    freshId = person.id;
    render();
  });
  return form;
}

function textField(
  id: string,
  labelText: string,
  value: string,
  placeholder: string,
  autocomplete: AutoFill,
  onInput: (value: string) => void,
): HTMLElement {
  const field = el("div", "field");
  const label = el("label");
  label.htmlFor = id;
  label.textContent = labelText;
  const input = document.createElement("input");
  input.id = id;
  input.name = id;
  input.type = "text";
  input.autocomplete = autocomplete;
  input.placeholder = placeholder;
  input.value = value;
  input.addEventListener("input", () => onInput(input.value));
  field.append(label, input);
  return field;
}

function joinPage(): HTMLElement {
  const invite = invitePayload ? decodeInvite(invitePayload) : null;
  if (invitePayload && invite) return inviteJoinPage(invite);
  if (invitePayload) {
    const layout = el("div", "layout");
    const heading = el("h1");
    heading.textContent = "This invite is not usable";
    const lede = el("p", "lede");
    lede.textContent = "Ask the employer for a new invite link.";
    layout.append(heading, lede);
    return layout;
  }

  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Join with your own key";
  const lede = el("p", "lede");
  lede.textContent =
    "If you are on another computer, open the invite link the employer sent. If the book is on this computer, pick your line and create the keys you will hold. The book keeps the public account.";
  intro.append(heading, lede);

  const panel = el("section", "surface");
  const waiting = book.people.filter((person) => !person.account);
  if (waiting.length === 0) {
    const empty = el("p", "empty");
    empty.textContent = book.people.length
      ? "Everyone in the book has joined."
      : "The book is empty. Add a person on Book, then copy their invite link.";
    panel.append(empty);
  } else {
    const form = document.createElement("form");
    form.className = "form";
    form.noValidate = true;
    const picker = el("div", "field");
    const pickerLabel = el("label");
    pickerLabel.htmlFor = "who";
    pickerLabel.textContent = "Who is joining";
    const select = document.createElement("select");
    select.id = "who";
    select.name = "who";
    for (const person of waiting) {
      const option = document.createElement("option");
      option.value = person.id;
      option.textContent = `${person.name}, ${person.work}`;
      if (person.id === joinFor) option.selected = true;
      select.append(option);
    }
    if (!joinFor) joinFor = waiting[0].id;
    select.value = joinFor;
    select.addEventListener("change", () => {
      joinFor = select.value;
      joinError = "";
    });
    picker.append(pickerLabel, select);
    if (joinError) picker.append(errorText(joinError));

    const actions = el("div", "actions");
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "primary";
    submit.textContent = "Create my keys";
    actions.append(submit);
    form.append(picker, actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const person = book.people.find((item) => item.id === select.value);
      if (!person) {
        joinError = "Pick the line that is yours.";
        render();
        return;
      }
      const held = createHeldKey();
      const taken = book.people.some((item) => item.account === held.publicKey);
      if (taken) {
        joinError = "That account is already on another line. Create the keys again.";
        render();
        return;
      }
      saveKey(person.id, held);
      keys = loadKeys();
      book = {
        ...book,
        people: book.people.map((item) =>
          item.id === person.id ? { ...item, account: held.publicKey } : item,
        ),
      };
      saveBook(book);
      joinError = "";
      joinFor = "";
      render();
    });
    panel.append(form);
  }

  const heldPeople = book.people.filter((person) => keys[person.id]);
  if (heldPeople.length > 0) {
    const heldBlock = el("div", "form");
    const heldHeading = el("h2");
    heldHeading.textContent = "Keys held in this browser";
    const heldNote = el("p", "quiet");
    heldNote.textContent =
      "Download your key file and keep it. The staff list the employer uses does not include these secrets.";
    const downloads = el("div", "actions");
    for (const person of heldPeople) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `Download ${person.name}’s key file`;
      button.addEventListener("click", () => {
        const held = keys[person.id];
        if (!held) return;
        downloadJson(keyFileName(person.name), {
          name: person.name,
          publicKey: held.publicKey,
          secret: held.secret,
          sk: held.sk,
        });
      });
      downloads.append(button);
    }
    heldBlock.append(heldHeading, heldNote, downloads);
    panel.append(heldBlock);
  }

  panel.append(ledger(markedPeople(), false));
  layout.append(intro, panel);
  return layout;
}

function inviteJoinPage(invite: JoinInvite): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = invite.name;
  const lede = el("p", "lede");
  lede.textContent = `${invite.work}. ${invite.period}. Create the keys on this computer, then send the join record back to the employer.`;
  intro.append(heading, lede);
  const panel = el("section", "surface");
  const local = loadLocalInvite();
  const done = local?.id === invite.id ? local : null;
  if (!done) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary";
    setBusy(button, joinBusy, "Create my keys", "Registering…");
    button.addEventListener("click", () => {
      void finishInviteJoin(invite);
    });
    panel.append(button);
    if (joinStatus) {
      const status = el("p", "run-status");
      status.setAttribute("aria-live", "polite");
      status.textContent = joinStatus;
      panel.append(status);
    }
    if (joinError) panel.append(errorText(joinError));
  } else {
    const note = el("p");
    note.textContent = "Your keys stay on this computer. Send this join record to the employer.";
    const record = el("pre");
    record.textContent = JSON.stringify(
      { v: 1, id: done.id, name: done.name, account: done.account, pvk: done.pvk },
      null,
      2,
    );
    const actions = el("div", "actions");
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "primary";
    copy.textContent = "Copy the join record";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(record.textContent);
        copyNote = "The join record is copied.";
      } catch {
        copyNote = "Select the join record and copy it.";
      }
      render();
    });
    const download = document.createElement("button");
    download.type = "button";
    download.textContent = "Download the join record";
    download.addEventListener("click", () => {
      downloadJson(`${keyFileName(done.name).replace(/\.json$/, "")}-join.json`, {
        v: 1,
        id: done.id,
        name: done.name,
        account: done.account,
        pvk: done.pvk,
      });
    });
    const keyFile = document.createElement("button");
    keyFile.type = "button";
    keyFile.textContent = "Download the key file";
    keyFile.addEventListener("click", () => {
      const held = keys[done.id];
      if (!held) return;
      downloadJson(keyFileName(done.name), {
        name: done.name,
        publicKey: held.publicKey,
        secret: held.secret,
        sk: held.sk,
      });
    });
    actions.append(copy, download, keyFile);
    panel.append(note, record, actions);
    if (copyNote) {
      const copied = el("p", "quiet");
      copied.textContent = copyNote;
      panel.append(copied);
    }
    const payslip = document.createElement("a");
    payslip.className = "button";
    payslip.href = "#/payslip";
    payslip.textContent = "Open the payslip";
    panel.append(payslip);
  }
  layout.append(intro, panel);
  return layout;
}

async function finishInviteJoin(invite: JoinInvite): Promise<void> {
  if (joinBusy) return;
  joinBusy = true;
  joinError = "";
  joinStatus = "Creating keys.";
  render();
  try {
    const existing = loadKeys()[invite.id];
    const held = existing ?? createHeldKey();
    if (!existing) saveKey(invite.id, held);
    keys = loadKeys();
    const { registerHeldAccount } = await import("./register-account");
    const result = await registerHeldAccount(held, (text) => {
      joinStatus = text;
      render();
    });
    saveLocalInvite({
      v: 1,
      id: invite.id,
      name: invite.name,
      work: invite.work,
      period: invite.period,
      account: held.publicKey,
      pvk: result.pvk,
    });
    joinStatus = "";
    copyNote = "";
  } catch (error) {
    joinError = error instanceof Error ? error.message : "Join did not finish.";
  } finally {
    joinBusy = false;
    render();
  }
}

function runPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "This run";
  const lede = el("p", "lede");
  lede.textContent =
    book.people.length === 0
      ? "This page pays the staff list in this browser."
      : `${book.period} pays lines that have an amount and an account, and that are not yet marked paid. Pressing Run payroll again skips anyone already paid.`;
  intro.append(heading, lede);

  const panel = el("section", "surface");
  if (book.people.length === 0) {
    const empty = el("p", "empty");
    empty.textContent = "The book has no one in it yet. Add people on Book, then return here to run payroll.";
    const actions = el("div", "actions");
    const bookLink = document.createElement("a");
    bookLink.className = "button primary";
    bookLink.href = "#/book";
    bookLink.textContent = "Open the book";
    actions.append(bookLink);
    if (chainRun) {
      const activityLink = document.createElement("a");
      activityLink.className = "button";
      activityLink.href = "#/activity";
      activityLink.textContent = "Inspect run activity";
      actions.append(activityLink);
    }
    panel.append(empty, actions);
    layout.append(intro, panel);
    return layout;
  }

  const note = el("div", "note");
  const noteText = el("p");
  noteText.textContent =
    "Run payroll pays each unpaid line on Stellar testnet from this browser. Each person’s keys stay on the computer where they joined. A second press skips anyone already paid.";
  note.append(noteText);
  const demo = el("p", "quiet");
  demo.textContent =
    "Testnet prototype. The first proof can take a minute while the proving files load. Amounts from this run are not published on the site.";
  note.append(demo);
  intro.append(note);

  const actions = el("div", "actions");
  const runButton = document.createElement("button");
  runButton.type = "button";
  runButton.className = "primary";
  setBusy(runButton, payrollRunning, "Run payroll", "Paying…");
  runButton.addEventListener("click", () => {
    void startPayroll();
  });
  actions.append(runButton);

  const downloadStaff = document.createElement("button");
  downloadStaff.type = "button";
  downloadStaff.textContent = "Download the staff list";
  downloadStaff.disabled = payrollRunning;
  downloadStaff.addEventListener("click", () => {
    const ready = staffReady();
    if (ready.error) {
      staffError = ready.error;
      render();
      return;
    }
    staffError = "";
    downloadJson("erikan-staff.json", {
      period: book.period,
      people: ready.people,
    });
    render();
  });
  actions.append(downloadStaff);

  const heldPeople = book.people.filter((person) => keys[person.id]);
  if (heldPeople.length > 0) {
    const downloadKeys = document.createElement("button");
    downloadKeys.type = "button";
    downloadKeys.textContent = "Download key files held here";
    downloadKeys.disabled = payrollRunning;
    downloadKeys.addEventListener("click", () => {
      for (const person of heldPeople) {
        const held = keys[person.id];
        if (!held) continue;
        downloadJson(keyFileName(person.name), {
          name: person.name,
          publicKey: held.publicKey,
          secret: held.secret,
          sk: held.sk,
        });
      }
    });
    actions.append(downloadKeys);
  }
  panel.append(actions);
  if (staffError) panel.append(errorText(staffError));
  if (payrollError) panel.append(errorText(payrollError));
  if (payrollRunning || payrollNow) {
    const status = el("p", "run-status");
    status.setAttribute("aria-live", "polite");
    status.textContent = payrollNow || "Starting the pay run.";
    panel.append(status);
  }
  if (payrollDone) {
    const done = el("p", "quiet");
    done.textContent = payrollDone;
    panel.append(done);
  }

  if (chainRun?.contractId) {
    const contract = el("p", "quiet");
    const link = document.createElement("a");
    link.href = `https://lab.stellar.org/r/testnet/contract/${chainRun.contractId}`;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = chainRun.contractId;
    contract.append(document.createTextNode("Contract "), link);
    panel.append(contract);
  } else if (chainRun) {
    const chainNote = el("p", "quiet");
    const paid = chainRun.employees.filter((employee) => employee.transferTx).length;
    chainNote.textContent = `The latest testnet run paid ${paid} of ${chainRun.employees.length} people. Open Activity to inspect the transfers.`;
    panel.append(chainNote);
  }

  panel.append(ledger(markedPeople(), false));
  layout.append(intro, panel);
  return layout;
}

function explorerTxUrl(hash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${hash}`;
}

function handlePayrollEvent(event: {
  kind?: string;
  text?: string;
  name?: string;
  account?: string;
  state?: string;
  tx?: string;
  hash?: string;
  skippedAll?: boolean;
}): void {
  if (event.kind === "step" && event.text) {
    payrollNow = payrollHeadline(event.text);
    const paying = event.text.match(/^Paying (.+)\.$/);
    if (paying) {
      const person = book.people.find((item) => item.name === paying[1]);
      if (person?.account) payrollLive[person.account] = { state: "Paying" };
    }
    const registering = event.text.match(/^Registering (.+)\.$/);
    if (registering) {
      const person = book.people.find((item) => item.name === registering[1]);
      if (person?.account) payrollLive[person.account] = { state: "Registering" };
    }
  } else if (event.kind === "tx" && event.text) {
    payrollNow = payrollHeadline(event.text);
  } else if (event.kind === "line" && event.name && event.state && event.account) {
    if (event.state === "paid" || event.state === "skipped") payrollPaid.add(event.account);
    const labels: Record<string, string> = {
      registered: "Registered",
      checking: "Checking",
      paid: "Paid",
      skipped: "Skipped",
      marked: "Marked",
    };
    payrollLive[event.account] = { state: labels[event.state] ?? event.state, tx: event.tx };
    payrollNow = `${event.name}: ${labels[event.state] ?? event.state}.`;
  } else if (event.kind === "done" && event.text) {
    payrollDone = event.text;
    payrollNow = "";
  } else if (event.kind === "stopped" && event.text) {
    payrollDone = event.text;
    payrollNow = "";
  } else if (event.kind === "error" && event.text) {
    payrollError = event.text;
  }
  render();
}

async function startPayroll(): Promise<void> {
  if (payrollRunning) return;
  const ready = staffReady();
  if (ready.error) {
    staffError = ready.error;
    payrollError = "";
    render();
    return;
  }
  const missingKey = book.people.find((person) => {
    if (!person.account) return false;
    const held = keys[person.id];
    return (!held || held.publicKey !== person.account) && !person.pvk;
  });
  if (missingKey) {
    staffError = `${missingKey.name} joined, but this browser has neither their key nor their viewing key.`;
    render();
    return;
  }
  staffError = "";
  payrollError = "";
  payrollDone = "";
  payrollNow = "Starting the pay run.";
  payrollLive = {};
  payrollPaid.clear();
  payrollRunning = true;
  render();
  try {
    const { runPayroll } = await import("./payroll");
    await runPayroll(
      {
        period: book.period,
        employer: localStorage.getItem("paybook.wallet.v1") || "",
        people: book.people.map((person) => {
          if (!person.account) throw new Error(`${person.name} has not joined yet.`);
          const held = keys[person.id];
          const heldHere = held?.publicKey === person.account ? held : null;
          return {
            name: person.name,
            work: person.work,
            amount: person.amount,
            account: person.account,
            secret: heldHere?.secret,
            sk: heldHere?.sk,
            pvkX: person.pvk?.x,
            pvkY: person.pvk?.y,
          };
        }),
      },
      (event) => {
        handlePayrollEvent(event);
      },
    );
    if (!payrollError && !payrollDone) {
      payrollDone = "The pay run finished.";
    }
    await loadChainRun();
  } catch (error) {
    payrollError = error instanceof Error ? error.message : "The pay run failed.";
  } finally {
    payrollRunning = false;
    if (payrollError) payrollNow = "";
    render();
  }
}

function staffReady(): { people: Array<{ name: string; work: string; amount: string; account: string }>; error: string } {
  if (book.people.length === 0) {
    return { people: [], error: "Add people to the book before running payroll." };
  }
  const missingAmount = book.people.find((person) => !isAmount(person.amount));
  if (missingAmount) {
    return { people: [], error: `${missingAmount.name} needs a whole amount before payroll can run.` };
  }
  const missingAccount = book.people.find((person) => !person.account);
  if (missingAccount) {
    return { people: [], error: `${missingAccount.name} has not joined yet.` };
  }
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

function markedPeople(): Person[] {
  return book.people.map((person) => {
    const paidOnChain = chainRun?.employees.some(
      (employee) => employee.account === person.account && employee.transferTx,
    );
    const paidNow = Boolean(person.account && payrollPaid.has(person.account));
    return paidOnChain || paidNow ? { ...person, paid: true } : person;
  });
}

function activityPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Activity";
  const lede = el("p", "lede");
  lede.textContent = loadVisitorRun()
    ? "The run from this browser, with the transfer for each person who was paid."
    : "The December testnet run, with the transfer for each person who was paid.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  if (!chainRun) {
    const empty = el("p", "empty");
    empty.textContent = "No testnet run is in this browser yet. Open Run to pay the staff list.";
    const go = document.createElement("a");
    go.className = "button primary";
    go.href = "#/run";
    go.textContent = "Open this run";
    panel.append(empty, go);
  } else {
    const summary = el("p", "quiet");
    const paid = chainRun.employees.filter((employee) => employee.transferTx).length;
    summary.textContent = `${chainRun.period}. Paid ${paid} of ${chainRun.employees.length}. Amounts are not published on this site.`;
    panel.append(summary, chainRunRecord(chainRun));
    const unpaid = chainRun.employees.filter((employee) => !employee.transferTx);
    if (unpaid.length > 0) {
      const waiting = el("p", "quiet");
      waiting.textContent = `${unpaid.map((employee) => employee.name).join(", ")} ${unpaid.length === 1 ? "is" : "are"} still unpaid.`;
      panel.append(waiting);
    }
  }
  layout.append(intro, panel);
  return layout;
}

function settingsPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Settings";
  const lede = el("p", "lede");
  lede.textContent = "The period name, and the book kept in this browser.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  panel.append(periodField());
  if (chainRun) {
    const employer = el("p", "quiet settings-note");
    employer.append(document.createTextNode("The latest testnet employer is "), explorerAccount(chainRun.employer), document.createTextNode("."));
    panel.append(employer);
  }
  const clearHeading = el("h2");
  clearHeading.textContent = "Clear this browser";
  const clearNote = el("p", "quiet");
  clearNote.textContent =
    "This removes the staff list, the keys held here, and this browser’s run. It does not undo a payment already sent on testnet.";
  panel.append(clearHeading, clearNote);
  if (clearOpen) {
    const warn = el("p", "danger");
    warn.textContent = "Clear the book and the keys held in this browser?";
    const actions = el("div", "actions");
    const yes = document.createElement("button");
    yes.type = "button";
    yes.className = "danger";
    yes.textContent = "Clear the book";
    yes.addEventListener("click", () => {
      clearBook();
      clearVisitorRun();
      book = loadBook();
      keys = loadKeys();
      chainRun = null;
      auditorLines = [];
      payslipView = null;
      clearOpen = false;
      bookQuery = "";
      bookFilter = "all";
      render();
    });
    const no = document.createElement("button");
    no.type = "button";
    no.textContent = "Keep the book";
    no.addEventListener("click", () => {
      clearOpen = false;
      render();
    });
    actions.append(yes, no);
    panel.append(warn, actions);
  } else {
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "danger";
    clear.textContent = "Clear the book";
    clear.addEventListener("click", () => {
      clearOpen = true;
      render();
      document.querySelector<HTMLButtonElement>("button.danger")?.focus();
    });
    panel.append(clear);
  }
  layout.append(intro, panel);
  return layout;
}

function personPage(): HTMLElement {
  const person = markedPeople().find((item) => item.id === personId);
  if (!person) {
    const block = el("section", "missing");
    const heading = el("h1");
    heading.textContent = "This person is not in the book";
    const lede = el("p", "lede");
    lede.textContent = "The line may have been removed from this browser.";
    const back = document.createElement("a");
    back.className = "button primary";
    back.href = "#/book";
    back.textContent = "Back to the book";
    block.append(heading, lede, back);
    return block;
  }

  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = person.name;
  const lede = el("p", "lede");
  lede.textContent = `${person.work}. ${person.amount || "No amount"}. ${person.account ? "Joined." : "Not joined."} ${person.paid ? "Paid." : "Not paid."}`;
  intro.append(heading, lede);

  const panel = el("section", "surface");
  const facts = el("dl", "facts");
  facts.append(
    fact("Work", person.work),
    fact("Amount", person.amount || "No amount"),
    fact("Account", person.account ?? "Not joined"),
    fact("Payment", person.paid ? "Paid" : "Not paid"),
  );
  panel.append(facts);

  const actions = el("div", "actions");
  if (!person.account) {
    const join = document.createElement("a");
    join.className = "button primary";
    join.href = "#/join";
    join.textContent = "Open Join";
    actions.append(join);
  } else if (!person.paid) {
    const run = document.createElement("a");
    run.className = "button primary";
    run.href = "#/run";
    run.textContent = "Open this run";
    actions.append(run);
  } else {
    const slip = document.createElement("a");
    slip.className = "button primary";
    slip.href = "#/payslip";
    slip.textContent = "Open the payslip";
    actions.append(slip);
  }
  const back = document.createElement("a");
  back.href = "#/book";
  back.textContent = "Back to the book";
  actions.append(back);
  panel.append(actions);

  const chain = chainRun?.employees.find((employee) => employee.account === person.account);
  if (chain?.transferTx) {
    const tx = document.createElement("a");
    tx.href = `https://stellar.expert/explorer/testnet/tx/${chain.transferTx}`;
    tx.target = "_blank";
    tx.rel = "noreferrer";
    tx.textContent = "See the transfer";
    panel.append(tx);
  }
  layout.append(intro, panel);
  return layout;
}

function auditorPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "What the auditor can read";
  const lede = el("p", "lede");
  lede.textContent =
    "The auditor key opens every amount from the chain events. This site does not publish those amounts. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this view does not claim that salaries are private on-chain.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  const visitor = loadVisitorRun();
  if (!visitor) {
    const empty = el("p", "empty");
    empty.textContent =
      "Run payroll in this browser first. Auditor then opens the amounts from that run. The December amounts stay unpublished.";
    const run = document.createElement("a");
    run.className = "button primary";
    run.href = "#/run";
    run.textContent = "Open this run";
    panel.append(empty, run);
    layout.append(intro, panel);
    return layout;
  }
  const note = el("p", "quiet");
  note.textContent = "Auditor uses the published demo auditor key. The opened amounts stay in this browser.";
  const actions = el("div", "actions");
  const open = document.createElement("button");
  open.type = "button";
  open.className = "primary";
  setBusy(open, auditorBusy, "Open the amounts", "Opening…");
  open.addEventListener("click", () => {
    void showAuditor();
  });
  actions.append(open);
  panel.append(note, actions);
  if (auditorBusy) {
    const status = el("p", "run-status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Opening every amount from the chain events.";
    panel.append(status);
  }
  if (auditorError) panel.append(errorText(auditorError));
  if (auditorLines.length > 0) {
    const list = el("div", "ledger");
    for (const line of auditorLines) {
      const row = el("article", "chain-line");
      const name = el("p", "name");
      name.textContent = `${line.name}, ${line.work}`;
      const amount = el("p", "amount");
      amount.textContent = line.amount;
      const tx = el("p", "quiet");
      tx.append(document.createTextNode("Transfer "), explorerTx(line.transferTx, line.transferTx));
      row.append(name, amount, tx);
      list.append(row);
    }
    panel.append(list);
  }
  layout.append(intro, panel);
  return layout;
}

function payslipPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "One payslip";
  const lede = el("p", "lede");
  lede.textContent =
    "Each employee’s key opens that employee’s payment. The same key does not open the other person’s amount. This site does not publish those amounts.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  const visitor = loadVisitorRun();
  const local = loadLocalInvite();
  const holders = book.people.filter((person) => person.account && keys[person.id]?.publicKey === person.account);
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
  if (!visitor && holders.length === 0) {
    const empty = el("p", "empty");
    empty.textContent =
      "Create your keys on Join first. Payslip then opens a payment to the account held on this computer.";
    const join = document.createElement("a");
    join.className = "button primary";
    join.href = "#/join";
    join.textContent = "Open Join";
    panel.append(empty, join);
    layout.append(intro, panel);
    return layout;
  }
  if (holders.length === 0) {
    const empty = el("p", "empty");
    empty.textContent = "No key for this run is held in this browser. Create the keys on Join.";
    const join = document.createElement("a");
    join.className = "button primary";
    join.href = "#/join";
    join.textContent = "Open Join";
    panel.append(empty, join);
    layout.append(intro, panel);
    return layout;
  }
  if (!payslipAccount || !holders.some((person) => person.account === payslipAccount)) {
    payslipAccount = holders[0]?.account ?? "";
  }
  const field = el("div", "field");
  const label = document.createElement("label");
  label.htmlFor = "payslip-person";
  label.textContent = "Payslip for";
  const select = document.createElement("select");
  select.id = "payslip-person";
  for (const person of holders) {
    const option = document.createElement("option");
    option.value = person.account ?? "";
    option.textContent = person.name;
    option.selected = person.account === payslipAccount;
    select.append(option);
  }
  select.disabled = payslipBusy;
  select.addEventListener("change", () => {
    payslipAccount = select.value;
    payslipView = null;
    payslipError = "";
    render();
  });
  field.append(label, select);
  const actions = el("div", "actions");
  const open = document.createElement("button");
  open.type = "button";
  open.className = "primary";
  setBusy(open, payslipBusy, "Open this payslip", "Opening…");
  open.addEventListener("click", () => {
    void showPayslip();
  });
  actions.append(open);
  panel.append(field, actions);
  if (payslipBusy) {
    const status = el("p", "run-status");
    status.setAttribute("aria-live", "polite");
    status.textContent = "Opening this payment with the key held here.";
    panel.append(status);
  }
  if (payslipError) panel.append(errorText(payslipError));
  if (payslipView) {
    const facts = el("dl", "facts");
    facts.append(
      fact("Name", payslipView.name),
      fact("Work", payslipView.work),
      fact("Amount", payslipView.amount),
    );
    panel.append(facts);
    const tx = el("p", "quiet");
    tx.append(document.createTextNode("Transfer "), explorerTx(payslipView.transferTx, payslipView.transferTx));
    panel.append(tx);
    if (payslipView.otherName) {
      const other = el("p", "quiet");
      other.textContent = payslipView.otherKeyOpenedOtherAmount
        ? `${payslipView.name}’s key opened ${payslipView.otherName}’s amount.`
        : `${payslipView.name}’s key does not open ${payslipView.otherName}’s amount.`;
      panel.append(other);
    }
  }
  layout.append(intro, panel);
  return layout;
}

async function showAuditor(): Promise<void> {
  const visitor = loadVisitorRun();
  if (!visitor || auditorBusy) return;
  auditorBusy = true;
  auditorError = "";
  auditorLines = [];
  render();
  try {
    const { openAuditorView } = await import("./chain-views");
    auditorLines = await openAuditorView(visitor);
  } catch (error) {
    auditorError = error instanceof Error ? error.message : "The auditor view could not open this run.";
  } finally {
    auditorBusy = false;
    render();
  }
}

async function showPayslip(): Promise<void> {
  const visitor = loadVisitorRun();
  const local = loadLocalInvite();
  const person =
    book.people.find((item) => item.account === payslipAccount) ??
    (local?.account === payslipAccount
      ? { id: local.id, name: local.name, work: local.work, account: local.account }
      : undefined);
  const held = person ? keys[person.id] : undefined;
  if (!person?.account || !held || payslipBusy) return;
  payslipBusy = true;
  payslipError = "";
  payslipView = null;
  render();
  try {
    const views = await import("./chain-views");
    const onThisRun = visitor?.employees.some((employee) => employee.publicKey === person.account);
    payslipView = onThisRun && visitor
      ? await views.openPayslip(visitor, person.account, held.sk)
      : await views.openHeldPayslip(person.account, held.sk, person.name, person.work);
  } catch (error) {
    payslipError = error instanceof Error ? error.message : "This payslip could not be opened.";
  } finally {
    payslipBusy = false;
    render();
  }
}

function explorerTx(hash: string, label: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = `https://stellar.expert/explorer/testnet/tx/${hash}`;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = label;
  return link;
}

function explorerAccount(account: string): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = `https://stellar.expert/explorer/testnet/account/${account}`;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = account;
  return link;
}

function chainRunRecord(run: ChainRun): HTMLElement {
  const wrap = el("div", "chain-record");
  const facts = el("dl", "facts");
  facts.append(factNode("Employer", explorerAccount(run.employer)));
  if (run.contractId) {
    const contract = document.createElement("a");
    contract.href = `https://lab.stellar.org/r/testnet/contract/${run.contractId}`;
    contract.target = "_blank";
    contract.rel = "noreferrer";
    contract.textContent = run.contractId;
    facts.append(factNode("Contract", contract));
  }
  if (run.openRunTx) facts.append(factNode("Open run", explorerTx(run.openRunTx, run.openRunTx)));
  wrap.append(facts);

  for (const employee of run.employees) {
    const row = el("article", "chain-line");
    const name = el("p", "name");
    name.textContent = `${employee.name}, ${employee.work}`;
    const account = el("p", "account");
    account.append(explorerAccount(employee.account));
    row.append(name, account);
    if (employee.transferTx) {
      const transfer = el("p", "quiet");
      transfer.append(document.createTextNode("Transfer "), explorerTx(employee.transferTx, employee.transferTx));
      row.append(transfer);
    }
    if (employee.markPaidTx) {
      const mark = el("p", "quiet");
      mark.append(document.createTextNode("Marked paid "), explorerTx(employee.markPaidTx, employee.markPaidTx));
      row.append(mark);
    }
    wrap.append(row);
  }
  return wrap;
}

function factNode(labelText: string, value: HTMLElement): HTMLElement {
  const row = el("div", "fact");
  const label = el("dt");
  label.textContent = labelText;
  const amount = el("dd");
  amount.append(value);
  row.append(label, amount);
  return row;
}

function missingPage(): HTMLElement {
  const block = el("section", "missing");
  const heading = el("h1");
  heading.textContent = "This page is not in EriKan";
  const lede = el("p", "lede");
  lede.textContent =
    "The address does not match Home, Book, Join, Run, Auditor, Payslip, Activity, Settings, How a run works, or Limits.";
  const back = document.createElement("a");
  back.className = "button primary";
  back.href = "#/";
  back.textContent = "Back to Home";
  block.append(heading, lede, back);
  return block;
}

function ledger(people: Person[], editable: boolean): HTMLElement {
  const wrap = el("div", "ledger");
  if (people.length === 0) {
    const empty = el("p", "empty");
    empty.textContent =
      book.people.length === 0
        ? "The book has no one in it yet."
        : "No line matches that search.";
    wrap.append(empty);
    return wrap;
  }
  const head = el("div", "ledger-head");
  for (const label of ["Name", "Work", "Amount", "Account", "Payment", ""]) {
    const cell = el("span");
    cell.textContent = label;
    head.append(cell);
  }
  wrap.append(head);
  for (const person of people) wrap.append(personRow(person, editable));
  return wrap;
}

function personRow(person: Person, editable: boolean): HTMLElement {
  const row = el("article", "person");
  row.id = `person-${person.id}`;

  const name = el("p", "name");
  const nameLabel = el("span");
  nameLabel.dataset.label = "Name";
  nameLabel.textContent = "Name";
  const nameLink = document.createElement("a");
  nameLink.href = `#/person/${person.id}`;
  nameLink.textContent = person.name;
  name.append(nameLabel, nameLink);

  const work = el("p", "work");
  const workLabel = el("span");
  workLabel.dataset.label = "Work";
  workLabel.textContent = "Work";
  const workText = document.createElement("span");
  workText.textContent = person.work;
  work.append(workLabel, workText);

  const amount = el("p", "amount");
  const amountLabel = el("span");
  amountLabel.dataset.label = "Amount";
  amountLabel.textContent = "Amount";
  const amountText = document.createElement("span");
  amountText.textContent = person.amount || "No amount";
  amount.append(amountLabel, amountText);

  const account = el("p", "account");
  const accountLabel = el("span");
  accountLabel.dataset.label = "Account";
  accountLabel.textContent = "Account";
  const accountText = document.createElement("span");
  accountText.textContent = person.account ?? "Not joined";
  account.append(accountLabel, accountText);

  const status = el("p", person.paid ? "status status-paid" : "status");
  const statusLabel = el("span");
  statusLabel.dataset.label = "Payment";
  statusLabel.textContent = "Payment";
  const live = person.account ? payrollLive[person.account] : undefined;
  if (person.paid) {
    status.append(statusLabel, clerkMark(), document.createTextNode(live?.state === "Skipped" ? "Skipped" : "Paid"));
  } else if (live) {
    const statusText = document.createElement("span");
    statusText.textContent = live.state;
    status.append(statusLabel, statusText);
  } else {
    const statusText = document.createElement("span");
    statusText.textContent = "Not paid";
    status.append(statusLabel, statusText);
  }
  if (live?.tx) {
    const link = document.createElement("a");
    link.href = explorerTxUrl(live.tx);
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "Open";
    status.append(document.createTextNode(" "), link);
  }

  row.append(name, work, amount, account, status);
  if (editable) row.append(removeControl(person));
  else row.append(el("span"));
  return row;
}

function removeControl(person: Person): HTMLElement {
  const slot = el("div", removeId === person.id ? "confirm confirm-open" : "confirm");
  if (person.paid) return slot;
  if (removeId === person.id) {
    const warn = el("span", "danger");
    warn.textContent = `Remove ${person.name}? Only this browser loses the line.`;
    const yes = document.createElement("button");
    yes.type = "button";
    yes.className = "danger";
    yes.textContent = "Remove the line";
    yes.addEventListener("click", () => {
      book = { ...book, people: book.people.filter((item) => item.id !== person.id) };
      saveBook(book);
      dropKey(person.id);
      keys = loadKeys();
      removeId = "";
      render();
    });
    const no = document.createElement("button");
    no.type = "button";
    no.textContent = "Keep the line";
    no.addEventListener("click", () => {
      removeId = "";
      render();
    });
    slot.append(warn, yes, no);
    return slot;
  }
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Remove";
  button.addEventListener("click", () => {
    removeId = person.id;
    render();
    document.querySelector<HTMLButtonElement>("button.danger")?.focus();
  });
  slot.append(button);
  return slot;
}

function footer(): HTMLElement {
  const foot = el("footer", "foot");
  const grid = el("div", "foot-grid");

  const brandCol = el("div", "foot-brand");
  const word = el("p", "foot-word");
  word.textContent = "EriKan";
  const text = el("p", "foot-note");
  text.append(
    document.createTextNode(
      "EriKan is a testnet prototype for Stellar Hacks: Full Orbit. On-chain proofs from the confidential-token library are not yet zero-knowledge. ",
    ),
  );
  const link = document.createElement("a");
  link.href = "https://developers.stellar.org/docs/build/apps/privacy";
  link.textContent = "Read the privacy note";
  link.target = "_blank";
  link.rel = "noreferrer";
  text.append(link, document.createTextNode("."));
  brandCol.append(word, text);

  const navGroups = el("div", "foot-nav-groups");

  const workNav = el("nav", "foot-col");
  workNav.setAttribute("aria-label", "Workspace pages");
  const workHeading = el("p", "foot-col-title");
  workHeading.textContent = "Workspace";
  const workLinks = el("ul", "foot-list");
  workLinks.setAttribute("role", "list");
  for (const [href, label] of [
    ["#/", "Home"],
    ["#/book", "Book"],
    ["#/join", "Join"],
    ["#/run", "Run"],
    ["#/auditor", "Auditor"],
    ["#/payslip", "Payslip"],
  ]) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    li.append(a);
    workLinks.append(li);
  }
  workNav.append(workHeading, workLinks);

  const refNav = el("nav", "foot-col");
  refNav.setAttribute("aria-label", "Reference and settings");
  const refHeading = el("p", "foot-col-title");
  refHeading.textContent = "Records and reference";
  const refLinks = el("ul", "foot-list");
  refLinks.setAttribute("role", "list");
  for (const [href, label] of [
    ["#/activity", "Activity"],
    ["#/settings", "Settings"],
    ["#/how", "How a run works"],
    ["#/limits", "Limits"],
  ]) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = href;
    a.textContent = label;
    li.append(a);
    refLinks.append(li);
  }
  refNav.append(refHeading, refLinks);

  navGroups.append(workNav, refNav);
  grid.append(brandCol, navGroups);
  foot.append(grid);
  return foot;
}

function tickPhrase(words: string): HTMLElement {
  const span = el("span", "tick");
  span.append(document.createTextNode(words), clerkUnderline());
  return span;
}

function clerkUnderline(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 88 12");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M2 7c14-5 22 7 38-1 10-5 22 4 46-2");
  path.setAttribute("pathLength", "100");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2.4");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
}

function clerkMark(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 20 14");
  svg.setAttribute("class", "mark");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M2 8c3-1 4 3 7-4 2-4 4-5 9-2");
  path.setAttribute("pathLength", "100");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.7");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
}

function payrollHeadline(text: string): string {
  if (text.startsWith("Employer account ")) return "The employer account is ready.";
  if (text.startsWith("Opened contract run")) return "The contract run is open.";
  return text;
}

function setBusy(button: HTMLButtonElement, busy: boolean, idle: string, waiting: string): void {
  const measure = idle.length >= waiting.length ? idle : waiting;
  button.style.minWidth = `calc(${measure.length}ch + 2rem)`;
  button.disabled = busy;
  button.textContent = busy ? waiting : idle;
  button.classList.toggle("is-busy", busy);
  if (busy) button.setAttribute("aria-busy", "true");
  else button.removeAttribute("aria-busy");
}

function errorText(message: string): HTMLParagraphElement {
  const paragraph = document.createElement("p");
  paragraph.className = "error";
  paragraph.textContent = message;
  return paragraph;
}

function downloadJson(filename: string, data: unknown): void {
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

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

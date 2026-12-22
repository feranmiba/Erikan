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

type PaymentView = {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
};

type Views = {
  period: string;
  auditor: string;
  payments: PaymentView[];
  payslips: Array<PaymentView & { otherName: string; otherKeyOpenedOtherAmount: boolean }>;
};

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
    amount: string;
    transferTx: string | null;
    markPaidTx?: string | null;
  }>;
};

const app = document.querySelector<HTMLElement>("#app");
if (!app) throw new Error("Missing #app");

let book = loadBook();
let keys = loadKeys();
let route = readRoute();
let nameError = "";
let workError = "";
let amountError = "";
let periodError = "";
let joinError = "";
let joinFor = "";
let staffError = "";
let removeId = "";
let freshId = "";
let views: Views | null = null;
let viewsError = "";
let chainRun: ChainRun | null = null;
let payslipName = "";
let personId = "";
let bookQuery = "";
let bookFilter: BookFilter = "all";
let clearOpen = false;
let homePreviewTab = "auditor";

const nameDraft = { value: "" };
const workDraft = { value: "" };
const amountDraft = { value: "" };

window.addEventListener("hashchange", () => {
  route = readRoute();
  clearErrors();
  render();
  if (route === "home" || route === "run" || route === "activity" || route === "person") void loadChainRun();
  if (route === "home" || route === "auditor" || route === "payslip" || route === "person") void loadViews();
});

render();
void loadViews();
void loadChainRun();

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  if (hash === "" || hash === "home") return "home";
  if (hash === "book") return "book";
  if (hash === "join") return "join";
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
  document.title = titleFor(route);
  app.replaceChildren(skipLink(), shell());
  const fresh = freshId;
  freshId = "";
  if (fresh) {
    document.getElementById(`person-${fresh}`)?.classList.add("is-new");
  }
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

async function loadViews(): Promise<void> {
  try {
    const response = await fetch(publicFile("views.json"));
    if (!response.ok) throw new Error("missing");
    views = (await response.json()) as Views;
    viewsError = "";
  } catch {
    views = null;
    viewsError = "The payment views are not ready. Run the views script, then reload this page.";
  }
  render();
}

async function loadChainRun(): Promise<void> {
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
  header.append(home, nav);
  return header;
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
    chainRun,
    views,
    previewTab: homePreviewTab,
    onSelectPreviewTab: (tab) => {
      homePreviewTab = tab;
      render();
      document
        .querySelector<HTMLButtonElement>(`button[data-preview-tab="${CSS.escape(tab)}"]`)
        ?.focus();
    },
    onOpenPayslip: (name) => {
      payslipName = name;
    },
    renderLedger: ledger,
    renderFacts: homeFacts,
    tickPhrase,
    clerkMark,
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
      href: "#/join",
      label: "Open Join",
      text: `${waiting.name} has not joined yet. Each person creates their own keys.`,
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
    href: "#/auditor",
    label: "Open Auditor",
    text: "Every line in this book is paid. Open Auditor to read the amounts.",
  };
}

function homeFacts(people: Person[]): HTMLElement {
  if (people.length === 0 && chainRun) {
    const facts = el("dl", "facts");
    const paid = chainRun.employees.filter((employee) => employee.transferTx).length;
    facts.append(
      fact("People", String(chainRun.employees.length)),
      fact("Joined", String(chainRun.employees.filter((employee) => employee.account).length)),
      fact("Paid", String(paid)),
    );
    return facts;
  }
  return deskFacts(people);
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
    "The employer keeps the book. Each person keeps their own keys. The pay script sends the testnet transfers.";
  intro.append(heading, lede);

  const panel = el("section", "surface");
  panel.append(
    howBlock(
      "Write the staff list",
      "On Book, add each person with a name, the work they do, and a whole amount. The list stays in this browser.",
    ),
    howBlock(
      "Join with your own keys",
      "On Join, pick your line and create the keys you will hold. The book keeps the public account. Download the key file and keep it.",
    ),
    howBlock(
      "Pay the unpaid lines",
      "On Run, download the staff list. It has public accounts only. Save it with the key files, then run the pay script. If the run stops, start it again. Anyone already paid is skipped.",
    ),
    howBlock(
      "Read the payments",
      "Auditor opens every amount from the chain events with the testnet demo auditor key. Payslip opens one person’s amount with that person’s key.",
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
      "The browser does not send the payments",
      "Book, Join, and Run prepare the staff list and the keys. The pay script submits the confidential transfers.",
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
      "The December names and amounts are demo values",
      "The staff names and amounts in the December run are demo values. The accounts, transfers, and contract marks are on Stellar testnet.",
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
    "The list stays in this browser. The testnet payment starts from the staff list on the Run page.";
  note.append(noteText);
  intro.append(heading, lede, note);

  const panel = el("section", "surface");
  panel.setAttribute("aria-labelledby", "list-heading");
  const listHeading = el("h2");
  listHeading.id = "list-heading";
  listHeading.textContent = book.period;
  const people = filteredPeople();
  panel.append(periodField(), addForm(), deskFacts(markedPeople()), bookTools(), ledger(people, true));
  panel.insertBefore(listHeading, panel.firstChild);
  layout.append(intro, panel);
  return layout;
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
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Join with your own key";
  const lede = el("p", "lede");
  lede.textContent =
    "Pick your line and create the keys you will hold. The book keeps the public account. The secret stays with you, in this browser and in the key file you download.";
  intro.append(heading, lede);

  const panel = el("section", "surface");
  const waiting = book.people.filter((person) => !person.account);
  if (waiting.length === 0) {
    const empty = el("p", "empty");
    empty.textContent = book.people.length
      ? "Everyone in the book has joined on this computer."
      : "The book is empty. Add a person before anyone can join.";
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

function runPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "This run";
  const lede = el("p", "lede");
  lede.textContent =
    book.people.length === 0
      ? "This page prepares a pay run from the staff list in this browser."
      : `${book.period} pays lines that have an amount and an account, and that are not yet marked paid. Starting the script again skips anyone already paid.`;
  intro.append(heading, lede);

  const panel = el("section", "surface");
  if (book.people.length === 0) {
    const empty = el("p", "empty");
    empty.textContent = "The book has no one in it yet. Add people on Book, then return here to download the staff list.";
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
    "Download the staff list and save it as .pay-run/staff.json. Put each person’s key file in .pay-run/keys/. The staff list has public accounts only. Then run the pay script. A stopped run continues from the same files.";
  note.append(noteText);
  intro.append(note);

  const actions = el("div", "actions");
  const downloadStaff = document.createElement("button");
  downloadStaff.type = "button";
  downloadStaff.className = "primary";
  downloadStaff.textContent = "Download the staff list";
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

  if (chainRun) {
    const chainNote = el("p", "quiet");
    const paid = chainRun.employees.filter((employee) => employee.transferTx).length;
    chainNote.textContent = `The latest testnet run paid ${paid} of ${chainRun.employees.length} people. Open Activity to inspect the transfers.`;
    panel.append(chainNote);
  }

  panel.append(ledger(markedPeople(), false));
  layout.append(intro, panel);
  return layout;
}

function staffReady(): { people: Array<{ name: string; work: string; amount: string; account: string }>; error: string } {
  if (book.people.length === 0) {
    return { people: [], error: "Add people to the book before downloading the staff list." };
  }
  const missingAmount = book.people.find((person) => !isAmount(person.amount));
  if (missingAmount) {
    return { people: [], error: `${missingAmount.name} needs a whole amount before the staff list can be downloaded.` };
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
  if (!chainRun) return book.people;
  return book.people.map((person) => {
    const paid = chainRun?.employees.some(
      (employee) => employee.account === person.account && employee.transferTx,
    );
    return paid ? { ...person, paid: true } : person;
  });
}

function activityPage(): HTMLElement {
  const layout = el("div", "layout");
  const intro = el("div");
  const heading = el("h1");
  heading.textContent = "Activity";
  const lede = el("p", "lede");
  lede.textContent = "The latest testnet run, with the transfer for each person who was paid.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  if (!chainRun) {
    const empty = el("p", "empty");
    empty.textContent = "No testnet run is on this computer yet. Open Run to prepare the staff list.";
    const go = document.createElement("a");
    go.className = "button primary";
    go.href = "#/run";
    go.textContent = "Open this run";
    panel.append(empty, go);
  } else {
    const summary = el("p", "quiet");
    const paid = chainRun.employees.filter((employee) => employee.transferTx).length;
    summary.textContent = `${chainRun.period}. Paid ${paid} of ${chainRun.employees.length}. Names and amounts are the demo staff list.`;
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
    "This removes the staff list and any keys held here. It does not undo a payment already sent on testnet.";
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
      book = loadBook();
      keys = loadKeys();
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
    slip.addEventListener("click", () => {
      payslipName = person.name;
    });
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
    "Payments from the latest run, opened from the chain events with the testnet demo auditor key. Names and amounts are the demo staff list. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this view does not claim that salaries are private on-chain.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  if (!views) {
    const empty = el("p", "empty");
    empty.textContent = viewsError || "Reading the payments.";
    panel.append(empty);
  } else {
    panel.append(paymentList(views.payments, true));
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
    "Each employee’s key opens that employee’s payment. The same key does not open the other person’s amount. Names and amounts are the demo staff list; each transfer hash opens on Stellar testnet.";
  intro.append(heading, lede);
  const panel = el("section", "surface");
  if (!views) {
    const empty = el("p", "empty");
    empty.textContent = viewsError || "Reading the payments.";
    panel.append(empty);
  } else {
    if (!payslipName && views.payslips[0]) payslipName = views.payslips[0].name;
    const choices = el("div", "actions");
    for (const slip of views.payslips) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = slip.name;
      if (slip.name === payslipName) button.className = "primary";
      button.addEventListener("click", () => {
        payslipName = slip.name;
        render();
      });
      choices.append(button);
    }
    panel.append(choices);
    const slip = views.payslips.find((item) => item.name === payslipName) ?? views.payslips[0];
    if (slip) {
      payslipName = slip.name;
      const amount = el("p", "payslip-amount");
      amount.textContent = slip.amount;
      const detail = el("p", "quiet");
      const other =
        slip.otherName && !slip.otherKeyOpenedOtherAmount
          ? ` ${slip.otherName}’s key did not open this amount.`
          : "";
      detail.textContent = `${slip.name}, ${slip.work}. Opened with ${slip.name}’s key.${other}`;
      const tx = document.createElement("a");
      tx.href = `https://stellar.expert/explorer/testnet/tx/${slip.transferTx}`;
      tx.target = "_blank";
      tx.rel = "noreferrer";
      tx.textContent = "See the transfer";
      panel.append(amount, detail, tx);
    }
  }
  layout.append(intro, panel);
  return layout;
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
    const amount = el("p", "amount");
    amount.textContent = employee.amount;
    const account = el("p", "account");
    account.append(explorerAccount(employee.account));
    row.append(name, amount, account);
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

function paymentList(payments: PaymentView[], withLinks: boolean): HTMLElement {
  const list = el("div", "ledger");
  for (const payment of payments) {
    const row = el("article", "pay-row");
    const name = el("p", "name");
    name.textContent = payment.name;
    const work = el("p", "work");
    work.textContent = payment.work;
    const amount = el("p", "amount");
    amount.textContent = payment.amount;
    row.append(name, work, amount);
    if (withLinks) {
      const tx = document.createElement("a");
      tx.href = `https://stellar.expert/explorer/testnet/tx/${payment.transferTx}`;
      tx.target = "_blank";
      tx.rel = "noreferrer";
      tx.textContent = "Transfer";
      row.append(tx);
    }
    list.append(row);
  }
  return list;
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
  if (person.paid) {
    status.append(statusLabel, clerkMark(), document.createTextNode("Paid"));
  } else {
    const statusText = document.createElement("span");
    statusText.textContent = "Not paid";
    status.append(statusLabel, statusText);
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
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.7");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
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

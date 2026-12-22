import type { Person } from "./store";

export type HomeChainRun = {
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

export type HomeJob = {
  href: string;
  label: string;
  text: string;
};

export type HomePageProps = {
  period: string;
  people: Person[];
  job: HomeJob;
  chainRun: HomeChainRun | null;
  renderLedger: (people: Person[], editable: boolean) => HTMLElement;
  renderFacts: (people: Person[]) => HTMLElement;
  tickPhrase: (words: string) => HTMLElement;
  clerkMark: () => SVGSVGElement;
};

export function buildHomePage(props: HomePageProps): HTMLElement {
  const root = el("div", "home-page");
  root.append(
    heroSection(props),
    workflowSection(),
    visibilityShowcaseSection(props),
    guaranteesSection(),
    closingCtaSection(props),
  );
  return root;
}

function heroSection(props: HomePageProps): HTMLElement {
  const section = el("section", "home-hero");

  const copy = el("div", "home-hero-copy");
  const heading = el("h1", "home-title");
  heading.append(
    document.createTextNode("Pay your team on Stellar, "),
    props.tickPhrase("paid once"),
    document.createTextNode("."),
  );

  const lede = el("p", "lede home-lede");
  lede.textContent =
    props.people.length > 0
      ? props.job.text
      : "A testnet pay book. Each person keeps their own keys. A stopped run skips anyone already paid.";

  const actions = el("div", "actions home-actions");
  const primary = document.createElement("a");
  primary.className = "button primary";
  primary.href = props.people.length > 0 ? props.job.href : "#/book";
  primary.textContent = props.people.length > 0 ? props.job.label : "Open the book";

  const secondary = document.createElement("a");
  secondary.className = "button";
  secondary.href = "#/how";
  secondary.textContent = "How a run works";
  actions.append(primary, secondary);

  const deskMeta = el("div", "home-desk-meta");
  const periodLine = el("p", "home-period-caption");
  periodLine.textContent =
    props.people.length > 0
      ? props.period
      : props.chainRun
        ? `${props.chainRun.period} on testnet`
        : props.period;
  deskMeta.append(periodLine, props.renderFacts(props.people));

  copy.append(heading, lede, actions, deskMeta);

  const ledgerPanel = el("section", "surface home-ledger-panel");
  ledgerPanel.setAttribute("aria-labelledby", "desk-heading");

  const panelHead = el("div", "home-panel-head");
  const panelTitle = el("h2");
  panelTitle.id = "desk-heading";

  const panelCaption = el("p", "quiet");

  if (props.people.length > 0) {
    panelTitle.textContent = `Staff list for ${props.period}`;
    panelCaption.textContent = "Saved in this browser.";
    panelHead.append(panelTitle, panelCaption);
    ledgerPanel.append(panelHead, props.renderLedger(props.people, false));
  } else if (props.chainRun && props.chainRun.employees.length > 0) {
    panelTitle.textContent = `${props.chainRun.period} on Stellar testnet`;
    const paidCount = props.chainRun.employees.filter((emp) => emp.transferTx).length;
    panelCaption.textContent = `Paid ${paidCount} of ${props.chainRun.employees.length}. Amounts stay unpublished.`;
    panelHead.append(panelTitle, panelCaption);
    ledgerPanel.append(panelHead, specimenLedger(props.chainRun, props.clerkMark), chainProof(props.chainRun));

    const panelFoot = el("div", "home-panel-foot");
    const startLink = document.createElement("a");
    startLink.href = "#/book";
    startLink.textContent = "Start your own staff list";
    const activityLink = document.createElement("a");
    activityLink.href = "#/activity";
    activityLink.textContent = "Inspect run activity";
    panelFoot.append(startLink, activityLink);
    ledgerPanel.append(panelFoot);
  } else {
    panelTitle.textContent = `Staff list for ${props.period}`;
    panelCaption.textContent = "The book is empty.";
    panelHead.append(panelTitle, panelCaption);
    ledgerPanel.append(panelHead, props.renderLedger(props.people, false));
  }

  section.append(copy, ledgerPanel);
  return section;
}

function specimenLedger(run: HomeChainRun, clerkMark: () => SVGSVGElement): HTMLElement {
  const wrap = el("div", "ledger");
  const head = el("div", "ledger-head specimen-head");
  for (const label of ["Name", "Work", "Account", "Payment"]) {
    const cell = el("span");
    cell.textContent = label;
    head.append(cell);
  }
  wrap.append(head);

  for (const employee of run.employees) {
    const row = el("article", "specimen");

    const name = el("p", "name");
    const nameLabel = el("span");
    nameLabel.dataset.label = "Name";
    nameLabel.textContent = "Name";
    const nameText = el("span");
    nameText.textContent = employee.name;
    name.append(nameLabel, nameText);

    const work = el("p", "work");
    const workLabel = el("span");
    workLabel.dataset.label = "Work";
    workLabel.textContent = "Work";
    const workText = el("span");
    workText.textContent = employee.work;
    work.append(workLabel, workText);

    const account = el("p", "account");
    const accountLabel = el("span");
    accountLabel.dataset.label = "Account";
    accountLabel.textContent = "Account";
    const accountLink = document.createElement("a");
    accountLink.href = `https://stellar.expert/explorer/testnet/account/${employee.account}`;
    accountLink.target = "_blank";
    accountLink.rel = "noreferrer";
    accountLink.textContent = employee.account;
    account.append(accountLabel, accountLink);

    const status = el("p", employee.transferTx ? "status status-paid" : "status");
    const statusLabel = el("span");
    statusLabel.dataset.label = "Payment";
    statusLabel.textContent = "Payment";
    if (employee.transferTx) {
      const txLink = document.createElement("a");
      txLink.href = `https://stellar.expert/explorer/testnet/tx/${employee.transferTx}`;
      txLink.target = "_blank";
      txLink.rel = "noreferrer";
      txLink.textContent = "Paid";
      status.append(statusLabel, clerkMark(), txLink);
    } else {
      const statusText = el("span");
      statusText.textContent = "Not paid";
      status.append(statusLabel, statusText);
    }

    row.append(name, work, account, status);
    wrap.append(row);
  }

  return wrap;
}

function chainProof(run: HomeChainRun): HTMLElement {
  const proof = el("div", "home-chain-proof");
  const employer = el("p", "quiet");
  const employerLink = document.createElement("a");
  employerLink.href = `https://stellar.expert/explorer/testnet/account/${run.employer}`;
  employerLink.target = "_blank";
  employerLink.rel = "noreferrer";
  employerLink.textContent = run.employer;
  employer.append(document.createTextNode("Employer "), employerLink);
  proof.append(employer);

  if (run.contractId) {
    const contract = el("p", "quiet");
    const contractLink = document.createElement("a");
    contractLink.href = `https://lab.stellar.org/r/testnet/contract/${run.contractId}`;
    contractLink.target = "_blank";
    contractLink.rel = "noreferrer";
    contractLink.textContent = run.contractId;
    contract.append(document.createTextNode("Contract "), contractLink);
    proof.append(contract);
  }
  if (run.openRunTx) {
    const opened = el("p", "quiet");
    const openLink = document.createElement("a");
    openLink.href = `https://stellar.expert/explorer/testnet/tx/${run.openRunTx}`;
    openLink.target = "_blank";
    openLink.rel = "noreferrer";
    openLink.textContent = run.openRunTx;
    opened.append(document.createTextNode("Open run "), openLink);
    proof.append(opened);
  }
  return proof;
}

function workflowSection(): HTMLElement {
  const section = el("section", "home-section");

  const header = el("div", "home-section-head");
  const heading = el("h2");
  heading.textContent = "How a run works";
  header.append(heading);

  const steps: Array<{
    step: string;
    title: string;
    body: string;
    href: string;
    linkLabel: string;
  }> = [
    {
      step: "1",
      title: "Write the staff list",
      body: "Name the period, then add each person’s work and amount.",
      href: "#/book",
      linkLabel: "Open Book",
    },
    {
      step: "2",
      title: "Each person creates their own keys",
      body: "Send an invite. They create keys on their computer and send a join record back.",
      href: "#/book",
      linkLabel: "Open Book",
    },
    {
      step: "3",
      title: "Run payroll",
      body: "Press Run payroll. A second press skips anyone already paid.",
      href: "#/run",
      linkLabel: "Open Run",
    },
    {
      step: "4",
      title: "Read the payments two ways",
      body: "Auditor opens every amount. A payslip opens only one.",
      href: "#/auditor",
      linkLabel: "Open Auditor",
    },
  ];

  const list = el("ol", "home-steps");
  list.setAttribute("role", "list");

  for (const item of steps) {
    const li = el("li", "home-step surface");
    const marker = el("span", "home-step-num");
    marker.setAttribute("aria-hidden", "true");
    marker.textContent = item.step;

    const title = el("h3", "home-step-title");
    title.textContent = item.title;

    const body = el("p", "home-step-body");
    body.textContent = item.body;

    const link = document.createElement("a");
    link.className = "home-step-link";
    link.href = item.href;
    link.textContent = item.linkLabel;

    li.append(marker, title, body, link);
    list.append(li);
  }

  section.append(header, list);
  return section;
}

function visibilityShowcaseSection(props: HomePageProps): HTMLElement {
  const section = el("section", "home-section home-showcase");

  const left = el("div", "home-showcase-copy");
  const heading = el("h2");
  heading.textContent = "Two views of the same run";
  const body = el("p", "home-section-intro");
  body.textContent =
    "Auditor opens every amount. An employee’s key opens only theirs. Amounts stay off this site. On-chain proofs are not yet zero-knowledge.";

  const links = el("div", "actions home-inline-actions");
  const audLink = document.createElement("a");
  audLink.className = "button";
  audLink.href = "#/auditor";
  audLink.textContent = "Open Auditor";
  const slipLink = document.createElement("a");
  slipLink.className = "button";
  slipLink.href = "#/payslip";
  slipLink.textContent = "Open Payslip";
  links.append(audLink, slipLink);

  left.append(heading, body, links);

  const panel = el("div", "surface home-showcase-panel");
  const note = el("p", "quiet");
  note.textContent = "One person’s key does not open another person’s amount.";
  panel.append(note);

  if (props.chainRun) {
    const list = el("div", "ledger");
    for (const employee of props.chainRun.employees) {
      if (!employee.transferTx) continue;
      const row = el("article", "pay-row");
      const name = el("p", "name");
      name.textContent = employee.name;
      const work = el("p", "work");
      work.textContent = employee.work;
      const tx = document.createElement("a");
      tx.href = `https://stellar.expert/explorer/testnet/tx/${employee.transferTx}`;
      tx.target = "_blank";
      tx.rel = "noreferrer";
      tx.textContent = "Transfer";
      row.append(name, work, tx);
      list.append(row);
    }
    panel.append(list);
  }

  section.append(left, panel);
  return section;
}

function guaranteesSection(): HTMLElement {
  const section = el("section", "home-section home-split");

  const lead = el("div", "home-split-lead");
  const heading = el("h2");
  heading.textContent = "What the book keeps straight";
  lead.append(heading);

  const items: Array<{ title: string; body: string }> = [
    {
      title: "A stopped run does not pay twice",
      body: "If a transfer already settled, that line is skipped.",
    },
    {
      title: "Keys stay with each person",
      body: "The book keeps the public account. The join record has no secret.",
    },
    {
      title: "Each role reads its own view",
      body: "Auditor opens every amount. A payslip opens one.",
    },
    {
      title: "Every payment links to the chain",
      body: "Each paid line opens its transfer on Stellar testnet.",
    },
  ];

  const list = el("ul", "home-guarantees");
  list.setAttribute("role", "list");

  for (const item of items) {
    const li = el("li", "home-guarantee");
    const title = el("h3");
    title.textContent = item.title;
    const body = el("p");
    body.textContent = item.body;
    li.append(title, body);
    list.append(li);
  }

  section.append(lead, list);
  return section;
}

function closingCtaSection(props: HomePageProps): HTMLElement {
  const section = el("section", "home-cta");

  const copy = el("div", "home-cta-copy");
  const heading = el("h2");
  heading.textContent =
    props.people.length > 0 ? `Continue ${props.period}` : "Open the book for this period";
  const text = el("p");
  text.textContent =
    props.people.length > 0
      ? props.job.text
      : "Write the first line, send the invites, then press Run payroll.";
  copy.append(heading, text);

  const actions = el("div", "actions home-cta-actions");
  const primary = document.createElement("a");
  primary.className = "button primary";
  primary.href = props.people.length > 0 ? props.job.href : "#/book";
  primary.textContent = props.people.length > 0 ? props.job.label : "Add the first person";

  const secondary = document.createElement("a");
  secondary.className = "button home-cta-secondary";
  secondary.href = "#/settings";
  secondary.textContent = "Settings";

  actions.append(primary, secondary);
  section.append(copy, actions);
  return section;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

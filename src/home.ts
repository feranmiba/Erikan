import type { Person } from "./store";

export type HomePaymentView = {
  name: string;
  work: string;
  amount: string;
  transferTx: string;
};

export type HomeViews = {
  period: string;
  auditor: string;
  payments: HomePaymentView[];
  payslips: Array<HomePaymentView & { otherName: string; otherKeyOpenedOtherAmount: boolean }>;
};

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
    amount: string;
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
  views: HomeViews | null;
  previewTab: string;
  onSelectPreviewTab: (tab: string) => void;
  onOpenPayslip: (name: string) => void;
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
    scenariosSection(),
    limitsSection(),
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
      : "EriKan is a Stellar testnet pay book. Write the staff list in your browser, let each person generate their own keys, and resume a stopped run without sending a duplicate transfer.";

  const actions = el("div", "actions home-actions");
  const primary = document.createElement("a");
  primary.className = "button primary";
  primary.href = props.people.length > 0 ? props.job.href : "#/book";
  primary.textContent = props.people.length > 0 ? props.job.label : "Open the book";

  const secondary = document.createElement("a");
  secondary.className = "button";
  secondary.href = "#/how";
  secondary.textContent = "Read how a run works";
  actions.append(primary, secondary);

  const deskMeta = el("div", "home-desk-meta");
  const periodLine = el("p", "home-period-caption");
  periodLine.textContent =
    props.people.length > 0
      ? `Active period in this browser: ${props.period}`
      : props.chainRun
        ? `Verified testnet run: ${props.chainRun.period}`
        : `Current period: ${props.period}`;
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
    panelCaption.textContent = "Saved in this browser. Select any name to inspect their record.";
    panelHead.append(panelTitle, panelCaption);
    ledgerPanel.append(panelHead, props.renderLedger(props.people, false));
  } else if (props.chainRun && props.chainRun.employees.length > 0) {
    panelTitle.textContent = `${props.chainRun.period} on Stellar testnet`;
    const paidCount = props.chainRun.employees.filter((emp) => emp.transferTx).length;
    panelCaption.textContent = `Paid ${paidCount} of ${props.chainRun.employees.length} people. Names and amounts are the demo staff list. Each account and Paid link opens on testnet.`;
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
    panelCaption.textContent = "The book is empty. Add your first line to begin.";
    panelHead.append(panelTitle, panelCaption);
    ledgerPanel.append(panelHead, props.renderLedger(props.people, false));
  }

  section.append(copy, ledgerPanel);
  return section;
}

function specimenLedger(run: HomeChainRun, clerkMark: () => SVGSVGElement): HTMLElement {
  const wrap = el("div", "ledger");
  const head = el("div", "ledger-head specimen-head");
  for (const label of ["Name", "Work", "Amount", "Payment"]) {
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

    const amount = el("p", "amount");
    const amountLabel = el("span");
    amountLabel.dataset.label = "Amount";
    amountLabel.textContent = "Amount";
    const amountText = el("span");
    amountText.textContent = employee.amount;
    amount.append(amountLabel, amountText);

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

    row.append(name, work, amount, account, status);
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
  heading.textContent = "How a pay run moves from browser to testnet";
  const intro = el("p", "home-section-intro");
  intro.textContent =
    "Four plain steps keep the employer’s list, each person’s secret keys, and the testnet transfers cleanly separated.";
  header.append(heading, intro);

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
      body: "Name the pay period and enter each person’s name, work, and whole amount. The list is stored only in your browser.",
      href: "#/book",
      linkLabel: "Open Book",
    },
    {
      step: "2",
      title: "Each person creates their own keys",
      body: "On Join, each employee picks their line, generates a Stellar keypair and confidential scalar, and downloads their key file. Only the public account is saved in the book.",
      href: "#/join",
      linkLabel: "Open Join",
    },
    {
      step: "3",
      title: "Run the pay script",
      body: "Download the public staff file on Run and execute scripts/pay-run.ts. It funds, registers, and pays unpaid lines. If it stops partway, run it again to skip anyone already paid.",
      href: "#/run",
      linkLabel: "Open Run",
    },
    {
      step: "4",
      title: "Read the payments two ways",
      body: "Run scripts/views.ts to decode the chain events. Auditor opens every amount in the run; Payslip opens only one person’s amount with their own key.",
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
  heading.textContent = "One on-chain run, two different views";
  const body = el("p", "home-section-intro");
  body.textContent =
    "Switch between the auditor view and each employee’s payslip to see what each key opens in this testnet run. Names and amounts are the demo staff list. On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain.";

  const links = el("div", "actions home-inline-actions");
  const audLink = document.createElement("a");
  audLink.className = "button";
  audLink.href = "#/auditor";
  audLink.textContent = "Open full Auditor view";
  const slipLink = document.createElement("a");
  slipLink.className = "button";
  slipLink.href = "#/payslip";
  slipLink.textContent = "Open full Payslip view";
  links.append(audLink, slipLink);

  left.append(heading, body, links);

  const panel = el("div", "surface home-showcase-panel");

  if (!props.views || props.views.payments.length === 0) {
    const empty = el("p", "empty");
    empty.textContent =
      "Payment views are not loaded on this computer yet. Run scripts/views.ts after a pay run, then reload to inspect Auditor and Payslip outputs here.";
    panel.append(empty);
  } else {
    const activeTab =
      props.previewTab === "auditor" ||
      props.views.payslips.some((slip) => slip.name === props.previewTab)
        ? props.previewTab
        : "auditor";

    const switcher = el("div", "home-view-tabs");
    switcher.setAttribute("role", "group");
    switcher.setAttribute("aria-label", "Choose a payment view to inspect");

    const auditorBtn = document.createElement("button");
    auditorBtn.type = "button";
    auditorBtn.dataset.previewTab = "auditor";
    auditorBtn.textContent = "Auditor view";
    auditorBtn.setAttribute("aria-pressed", activeTab === "auditor" ? "true" : "false");
    if (activeTab === "auditor") auditorBtn.className = "primary";
    auditorBtn.addEventListener("click", () => props.onSelectPreviewTab("auditor"));
    switcher.append(auditorBtn);

    for (const slip of props.views.payslips) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.previewTab = slip.name;
      btn.textContent = `${slip.name}’s payslip`;
      btn.setAttribute("aria-pressed", activeTab === slip.name ? "true" : "false");
      if (activeTab === slip.name) btn.className = "primary";
      btn.addEventListener("click", () => props.onSelectPreviewTab(slip.name));
      switcher.append(btn);
    }

    const stage = el("div", "home-view-stage");

    if (activeTab === "auditor") {
      const caption = el("p", "quiet home-stage-note");
      caption.textContent = `${props.views.period}. Opened with ${props.views.auditor}. Every line in the run is readable.`;
      stage.append(caption);

      const list = el("div", "ledger");
      for (const payment of props.views.payments) {
        const row = el("article", "pay-row");
        const name = el("p", "name");
        name.textContent = payment.name;
        const work = el("p", "work");
        work.textContent = payment.work;
        const amount = el("p", "amount");
        amount.textContent = payment.amount;
        const tx = document.createElement("a");
        tx.href = `https://stellar.expert/explorer/testnet/tx/${payment.transferTx}`;
        tx.target = "_blank";
        tx.rel = "noreferrer";
        tx.textContent = "Transfer";
        row.append(name, work, amount, tx);
        list.append(row);
      }
      stage.append(list);
    } else {
      const slip =
        props.views.payslips.find((item) => item.name === activeTab) ?? props.views.payslips[0];
      if (slip) {
        const slipHead = el("div", "home-slip-head");
        const personTitle = el("h3", "home-slip-name");
        personTitle.textContent = `${slip.name}, ${slip.work}`;
        const amount = el("p", "payslip-amount home-slip-amount");
        amount.textContent = slip.amount;
        slipHead.append(personTitle, amount);

        const facts = el("dl", "facts home-slip-facts");
        facts.append(
          pairRow("Opened with", `${slip.name}’s key file`),
          pairRow(
            "Isolation check",
            slip.otherName && !slip.otherKeyOpenedOtherAmount
              ? `${slip.otherName}’s key did not open this amount.`
              : "Opened only with the employee’s own key.",
          ),
        );

        const slipLinks = el("div", "actions home-inline-actions");
        const tx = document.createElement("a");
        tx.href = `https://stellar.expert/explorer/testnet/tx/${slip.transferTx}`;
        tx.target = "_blank";
        tx.rel = "noreferrer";
        tx.textContent = "See the Stellar transfer";

        const openPage = document.createElement("a");
        openPage.href = "#/payslip";
        openPage.textContent = `Open ${slip.name}’s full payslip`;
        openPage.addEventListener("click", () => props.onOpenPayslip(slip.name));

        slipLinks.append(tx, openPage);
        stage.append(slipHead, facts, slipLinks);
      }
    }

    panel.append(switcher, stage);
  }

  section.append(left, panel);
  return section;
}

function guaranteesSection(): HTMLElement {
  const section = el("section", "home-section home-split");

  const lead = el("div", "home-split-lead");
  const heading = el("h2");
  heading.textContent = "Why employers use a book instead of a one-off transfer script";
  const text = el("p", "home-section-intro");
  text.textContent =
    "Paying a team across multiple accounts fails in predictable ways: a script crashes mid-run, someone’s secret key ends up in a shared spreadsheet, or nobody can verify who was already paid.";
  lead.append(heading, text);

  const items: Array<{ title: string; body: string }> = [
    {
      title: "A stopped run continues without paying anyone twice",
      body: "Before sending a transfer, scripts/pay-run.ts reads on-chain transfer events from the run’s starting ledger. If a payment already settled, that employee is skipped automatically.",
    },
    {
      title: "Secret keys never enter the employer’s staff list",
      body: "Each person generates their own Stellar secret and BN254 scalar on Join and downloads their key file. The exported erikan-staff.json contains public G addresses only.",
    },
    {
      title: "Role-separated reading of the same ledger",
      body: "The auditor view opens every payment in the run. In this demo, each employee’s key opens only that employee’s amount.",
    },
    {
      title: "Every payment links to the chain",
      body: "Activity, Auditor, Payslip, and individual person records link directly to each transfer hash on Stellar Expert testnet so any line can be checked independently.",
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

function scenariosSection(): HTMLElement {
  const section = el("section", "home-section");

  const header = el("div", "home-section-head");
  const heading = el("h2");
  heading.textContent = "Practical ways to try EriKan";
  const intro = el("p", "home-section-intro");
  intro.textContent =
    "Everything below works today on Stellar testnet using the browser book and the two scripts in this repository.";
  header.append(heading, intro);

  const cases: Array<{
    title: string;
    body: string;
    detail: string;
    href: string;
    action: string;
  }> = [
    {
      title: "Run a full period for a small team",
      body: "Add staff with their role and whole amount on Book, generate their keys on Join, download the public staff list on Run, and execute the pay script.",
      detail: "Ideal for testing an end-to-end monthly payroll cycle with multiple recipients.",
      href: "#/book",
      action: "Start on Book",
    },
    {
      title: "Test crash recovery with a deliberate pause",
      body: "Run scripts/pay-run.ts with --stop-after=1 to pay the first person and exit. Inspect the partial run in Activity, then run the script again to see the paid line skipped.",
      detail: "Proves idempotent resumption against live Stellar testnet events.",
      href: "#/activity",
      action: "View Activity",
    },
    {
      title: "Verify auditor and employee visibility",
      body: "Run scripts/views.ts after a pay run to verify that the auditor opens every line while one employee’s key cannot open another employee’s transfer amount.",
      detail: "Produces public/views.json with zero secrets exposed to the browser.",
      href: "#/payslip",
      action: "Inspect Payslip",
    },
  ];

  const grid = el("ul", "home-scenarios");
  grid.setAttribute("role", "list");

  for (const item of cases) {
    const li = el("li", "home-scenario surface");
    const title = el("h3");
    title.textContent = item.title;
    const body = el("p");
    body.textContent = item.body;
    const detail = el("p", "quiet home-scenario-detail");
    detail.textContent = item.detail;
    const link = document.createElement("a");
    link.className = "home-step-link";
    link.href = item.href;
    link.textContent = item.action;
    li.append(title, body, detail, link);
    grid.append(li);
  }

  section.append(header, grid);
  return section;
}

function limitsSection(): HTMLElement {
  const section = el("section", "home-section home-limits-band");

  const header = el("div", "home-limits-head");
  const heading = el("h2");
  heading.textContent = "Honest limits of this testnet prototype";
  const intro = el("p", "home-section-intro");
  intro.textContent =
    "EriKan was built for Stellar Hacks: Full Orbit. Before trusting any salary workflow to it, know what is not built yet.";
  header.append(heading, intro);

  const list = el("ul", "home-limits-list");
  list.setAttribute("role", "list");

  const points = [
    "The browser prepares the staff list and keys, while scripts/pay-run.ts submits the Stellar testnet transactions.",
    "On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim on-chain salary privacy.",
    "Accounts register under the published demo auditor key (auditor 0 on the shared testnet token), not a private employer auditor key.",
    "Staff names and amounts in the December run are demo values. The accounts, transfers, and contract marks are on Stellar testnet.",
  ];

  for (const point of points) {
    const li = el("li");
    li.textContent = point;
    list.append(li);
  }

  const foot = el("div", "actions home-inline-actions");
  const limitsLink = document.createElement("a");
  limitsLink.href = "#/limits";
  limitsLink.textContent = "Read the full Limits page";

  const privacyLink = document.createElement("a");
  privacyLink.href = "https://developers.stellar.org/docs/build/apps/privacy";
  privacyLink.target = "_blank";
  privacyLink.rel = "noreferrer";
  privacyLink.textContent = "Read Privacy on Stellar";

  foot.append(limitsLink, privacyLink);
  section.append(header, list, foot);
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
      : "Write your first staff line, generate keys locally on Join, and export a public-only staff list when you are ready to run the script.";
  copy.append(heading, text);

  const actions = el("div", "actions home-cta-actions");
  const primary = document.createElement("a");
  primary.className = "button primary";
  primary.href = props.people.length > 0 ? props.job.href : "#/book";
  primary.textContent = props.people.length > 0 ? props.job.label : "Add the first person";

  const secondary = document.createElement("a");
  secondary.className = "button home-cta-secondary";
  secondary.href = "#/settings";
  secondary.textContent = "Manage period and browser data";

  actions.append(primary, secondary);
  section.append(copy, actions);
  return section;
}

function pairRow(labelText: string, valueText: string): HTMLElement {
  const row = el("div", "fact");
  const dt = el("dt");
  dt.textContent = labelText;
  const dd = el("dd");
  dd.textContent = valueText;
  row.append(dt, dd);
  return row;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

# EriKan

A testnet pay book for Stellar. An employer writes a staff list. Each person joins with their own keys. A run that stops can continue, and a line already paid is skipped. EriKan is the name for that rule: each line is paid once.

Live app: [erikan.vercel.app](https://erikan.vercel.app/). Source: [github.com/feranmiba/Erikan](https://github.com/feranmiba/Erikan). Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit).

This is a **testnet prototype**. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this project does not claim that salaries are private on-chain. See [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy).

## What it does

EriKan keeps a recurring staff pay book and pays unpaid lines on Stellar testnet across one or more pay periods.

- The employer writes each person’s name, work, and amount, picks a **recurring cadence** (`Monthly`, `Bi-weekly`, `Weekly`, or `One-time`), and chooses **Fixed run** or **Streaming / Scheduled** accrual.
- Each person connects their Freighter wallet and joins **once**. The book keeps only the public account and public viewing key (`pvk`). The join record has no secret.
- On a fixed run, **Run payroll** asks the employer’s Freighter wallet to sign, pays each unpaid line, and marks the line paid on the EriKan Soroban run contract (`open_run` → confidential transfer → `mark_paid`).
- On a streaming run, **Pay accrued now** sends what has vested. **Run full payroll** then sends only what is still owed.
- A second press skips anyone already settled.
- Once a period settles, **Start next period** archives the completed run, advances the period name and schedule window, resets unpaid status, and **reuses every joined employee’s Freighter account and viewing key** so the next period opens a fresh Soroban `run_id` without re-onboarding or double-paying.
- After running one or more periods in that browser, **Activity**, **Auditor**, and **Payslip** let you switch between periods. **Auditor** opens every amount for the selected period; **Payslip** opens only the amount for a key held on that computer.

The staff list and viewing keys stay in the browser that holds them. Wallet secrets stay in Freighter. Amounts from a browser run are not published on the site.

## Who it is for

An employer who needs to pay several people, let each person hold their own keys, and resume a failed run without paying anyone twice.

A judge can try the whole path on the live site. Cloning the repo is optional.

## How to run

Judges can use the live app with Freighter. No clone or secret is required.

1. Open [erikan.vercel.app](https://erikan.vercel.app/) and click **Connect wallet** to connect Freighter on Stellar Testnet. (Book, Join, Run, Auditor, Payslip, Activity, and Settings stay hidden while no wallet is connected.) If this browser already has a book from an earlier visit, open **Settings** and clear it first.
2. On **Book**, name the period and add two people manually (or import a `name,work,amount` CSV). Use small whole amounts, such as `1` and `2`. Choose a recurring cadence (`Monthly`, `Bi-weekly`, `Weekly`, or `One-time`) and leave the mode on **Fixed run**, or switch to **Streaming / Scheduled** if you want to try accrual.
3. Join each person once. On one computer, open **Join**, pick the line, enter the wallet, connect Freighter, and press **Join with this wallet**. For a second computer, copy that person’s invite from **Book**, open it there, connect that person’s wallet, and paste the join record back into the employer’s book.
4. On **Run**, confirm the connected employer wallet is funded on Testnet (a one-click Friendbot helper is built into the page). On a fixed run, press **Run payroll**. On a streaming run, press **Pay accrued now**, then **Run full payroll** to send the remainder. Freighter asks the employer to sign. The page shows one live status sentence and progress bar. Each paid line updates in place and links to the transfer. The first run can take a few minutes while the browser builds proofs.
5. Press the same pay button again. Anyone already settled is skipped. After an accrued payment, **Run full payroll** pays only the unpaid remainder.
6. **Try a recurring second period:** Click **Start next period** (on **Run** or **Book**). EriKan archives Period 1, advances the period name (e.g., `December 2026` → `January 2027`) and schedule dates, and keeps every joined wallet and viewing key intact. Press **Run payroll** again—EriKan syncs the employer’s confidential balance from earlier chain history, opens a new Soroban `run_id` via `open_run`, pays Period 2 without re-joining anyone, and skips already-paid lines on a repeat press.
7. Open **Activity**, **Auditor**, and **Payslip**, and use the **Pay period** selector to inspect Period 1 and Period 2 separately (each period shows its own Soroban `run_id`, `open_run` tx, transfers, and decrypted amounts, with printable PDF receipts on **Payslip**).

If a line has not joined, the pay run stops and names that person.

The employer pays from the connected Freighter wallet. Each employee enters and connects their own wallet when they join. EriKan uses the Stellar SDK to read accounts and submit the signed transactions. Freighter keeps the secret and signs.

To run the same site locally, use Node 22:

```bash
npm install
npm run dev
```

Open http://localhost:5173. There are no environment variables and no secrets to set. `npm run dev` copies the browser proving files into `public/vendor/bb` before Vite starts.

To build and preview the production files:

```bash
npm run build
npm run preview
```

Open http://localhost:4173.

Home is the desk for the current period. An empty book stays empty until someone is added. Book, Join, Run, Auditor, and Payslip are the working pages. A fresh browser with no run of its own sees the December 2026 testnet run on Activity. After a run in that browser, Activity shows that run. Settings, How a run works, and Limits are linked in the footer.

## How to pay a period

1. Connect your Freighter wallet on Stellar Testnet to unlock the workspace.
2. On **Book**, name the period and add each person with a name, the work, and a whole amount (or import a `name,work,amount` CSV). The list stays in this browser. Keep **Fixed run**, or switch to **Streaming / Scheduled** and set the accrual window.
3. Join each person. Same-computer join is on **Join**. A person on another computer opens their invite, connects their Freighter wallet, generates their local viewing key, and sends the join record back. Paste that record into the book. The book keeps only the public account and public viewing key.
4. On **Run**, pay from the connected employer wallet. A fixed run uses **Run payroll**. A streaming run can use **Pay accrued now** for the vested whole amount, then **Run full payroll** for the remainder. Freighter signs, the run registers any account that is not registered yet, opens a contract run, and pays each unpaid line on Stellar testnet.
5. Watch the live status sentence and progress bar. Each paid line links to its transfer on Stellar testnet.
6. Press the same pay button again. Anyone already settled is skipped. After accrual, **Run full payroll** pays only what is still owed.
7. Open **Auditor** to read every amount from that run. Each person opens **Payslip** on the computer that holds their key and can print or save a PDF receipt.

## Finished vs. prototype / simulated

| Area | Status | Details |
| --- | --- | --- |
| Soroban run contract (`contracts/pay-run`) | Live on Testnet | Deployed at `CDIZ…NAG4`. Stores hashed line IDs, amount commitments, and idempotent `mark_paid` status. |
| Confidential transfers | Live on Testnet (prototype) | Uses shared Stellar Testnet confidential token `CCHX…JWD5`. Proofs are built with `{ zk: false }`, so salaries are **not** zero-knowledge on-chain. |
| Freighter wallet & access gating | Live | Employer and employees sign with Freighter; disconnecting hides Book, Join, Run, Auditor, Payslip, Activity, and Settings. |
| Recurring / Scheduled payroll | Live | Choose `Monthly`, `Bi-weekly`, `Weekly`, or `One-time` cadence on Book, paired with either Fixed or Streaming accrual. **Start next period** archives the settled run, advances the period/dates, reuses all joined wallets and viewing keys, and opens a fresh idempotent Soroban `run_id` while rebuilding the employer’s confidential balance from chain history. |
| Auditor & Payslip views + PDF receipt | Live | Period-scoped decryption locally in the browser using the demo auditor key (`auditor 0`) or the employee’s local viewing key, with a period switcher across recurring runs. |
| Homepage run preview & Privacy Lens | Simulated | Clearly labeled illustrative previews using fictional names (`Amina Bello`, `Kofi Mensah`, `Tunde Okafor`) and sample amounts. |

## Demo run

The December 2026 testnet run is recorded in this repo. A fresh browser with no run of its own also shows it on **Activity**. The staff names are demo values. The amounts are not published on the site. The accounts, transfers, and contract marks are on Stellar testnet and can be opened from the hashes below.

- `public/run.json` has the employer account, staff accounts, transfer hashes, and the contract marks.
- `deployments/paybook.json` has the EriKan run contract id.

Secrets from a browser run stay in that browser. The terminal scripts still write secrets to `.pay-run/`, which is not part of the repo.

## EriKan contract

This repo has its own Soroban contract in `contracts/pay-run`. It records a pay run. It does not move tokens.

- `open_run` stores the employer, the period, hashed line IDs, and amount commitments.
- `mark_paid` needs the employer signature and fails if that line is already paid.
- `status` returns the paid and unpaid line IDs.

The contract never stores a plain salary. It also cannot see whether a confidential transfer happened. The run checks the transfer event on chain, then calls `mark_paid`. A mark is a record of that check.

### How recurring multi-period runs work on-chain

1. **Period 1:** `open_run(employer, period_1, line_ids_1, commitments_1)` allocates `run_id = N`. Each employee receives a confidential transfer and `mark_paid(N, line_id, transfer_tx)`.
2. **Start next period:** EriKan archives Period 1 locally (recording its `settlementFromLedger` and `settledToLedger` bounds), advances the period label and schedule window, and resets `paid = false` while keeping each employee’s registered Freighter account and viewing key (`pvk`).
3. **Period 2:** `runPayroll` syncs the employer’s confidential token state from the earliest remembered `fromLedger` (preserving confidential balance continuity), starts payment counting from the new `settlementFromLedger` (so Period 1 transfers are never conflated with Period 2), and calls `open_run(employer, period_2, line_ids_2, commitments_2)` to allocate `run_id = N + 1` with fresh `lineSalt`s. Re-running Period 2 skips any line already marked paid under `run_id = N + 1`.

The confidential transfers still use the shared testnet token contracts from the OpenZeppelin demo. EriKan does not rewrite that token.

```bash
cargo test
stellar contract build
```

Testnet contract: [`CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4`](https://lab.stellar.org/r/testnet/contract/CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4)

Shared testnet token contracts used by the pay run:

| Contract | ID |
| --- | --- |
| Token | [`CCHXDQOS5ZULT56HBHTURBGBZEB32A47O25PCPVGWYLDH5RDC6OYJWD5`](https://lab.stellar.org/r/testnet/contract/CCHXDQOS5ZULT56HBHTURBGBZEB32A47O25PCPVGWYLDH5RDC6OYJWD5) |
| Verifier | [`CCKP6V2F4JAGQKWI6MR6VMD5Q724ZQR54XIF4PVDRQAYMQQ2F34TB2EF`](https://lab.stellar.org/r/testnet/contract/CCKP6V2F4JAGQKWI6MR6VMD5Q724ZQR54XIF4PVDRQAYMQQ2F34TB2EF) |
| Auditor | [`CA6MTNOC3NGLNYILFKTXLCRJACBENEMO2FF6BYRALJOYIVKV45IWWJYK`](https://lab.stellar.org/r/testnet/contract/CA6MTNOC3NGLNYILFKTXLCRJACBENEMO2FF6BYRALJOYIVKV45IWWJYK) |

| Step | Transaction |
| --- | --- |
| Upload wasm | [`dda06d262d07137690c2f684efb43063bfb4ef28e436352f318e7fdc40e15106`](https://stellar.expert/explorer/testnet/tx/dda06d262d07137690c2f684efb43063bfb4ef28e436352f318e7fdc40e15106) |
| Deploy | [`48807536ef780133d795a68e0ac76c3d74e750ecb9914c2c82df459310b4706a`](https://stellar.expert/explorer/testnet/tx/48807536ef780133d795a68e0ac76c3d74e750ecb9914c2c82df459310b4706a) |
| Open December 2026 run (Period 1 · Run `#1`) | [`10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461`](https://stellar.expert/explorer/testnet/tx/10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461) |
| Pay Chioma Eze (Period 1) | [`d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4`](https://stellar.expert/explorer/testnet/tx/d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4) |
| Mark Chioma Eze paid (Run `#1`) | [`10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2`](https://stellar.expert/explorer/testnet/tx/10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2) |
| Pay Ibrahim Musa (Period 1) | [`0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd`](https://stellar.expert/explorer/testnet/tx/0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd) |
| Mark Ibrahim Musa paid (Run `#1`) | [`bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30`](https://stellar.expert/explorer/testnet/tx/bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30) |
| Open January 2027 run (Period 2 · Run `#10`, same staff & keys) | [`bf18ba07951ad509602b656abf191d20f4002dcf6302ad32924d3ba4bfe4c5ab`](https://stellar.expert/explorer/testnet/tx/bf18ba07951ad509602b656abf191d20f4002dcf6302ad32924d3ba4bfe4c5ab) |
| Pay Chioma Eze (Period 2) | [`7ecb87c4b6de3c6ec42756e284a347333bb8d199546a478ba4474cf1d57dfdf5`](https://stellar.expert/explorer/testnet/tx/7ecb87c4b6de3c6ec42756e284a347333bb8d199546a478ba4474cf1d57dfdf5) |
| Mark Chioma Eze paid (Run `#10`) | [`c21ae3b80a89bd34666533d319969a814f4a5753cd9fcc14530f38ecd4143a26`](https://stellar.expert/explorer/testnet/tx/c21ae3b80a89bd34666533d319969a814f4a5753cd9fcc14530f38ecd4143a26) |
| Pay Ibrahim Musa (Period 2) | [`5d9430b69f91b110cb5a7985128097a573bada6806e44e0486e3b3e7f63a1043`](https://stellar.expert/explorer/testnet/tx/5d9430b69f91b110cb5a7985128097a573bada6806e44e0486e3b3e7f63a1043) |
| Mark Ibrahim Musa paid (Run `#10`) | [`19f9c42f19c070685024e2b6e17222c2d54f026d9dfe1c21c5f7c5984e7791f5`](https://stellar.expert/explorer/testnet/tx/19f9c42f19c070685024e2b6e17222c2d54f026d9dfe1c21c5f7c5984e7791f5) |

The contract tests cover a second mark, the wrong signer, a missing signature, an unknown line, a run that was never opened, duplicate line IDs, and storage lifetime after later ledgers.

## Command line

The live site is the demo. The terminal scripts are optional.

The confidential-token demo is not committed. Install it once if you want the terminal scripts:

```bash
git clone --depth 1 https://github.com/brozorec/stellar-confidential-token-demo.git spike/stellar-confidential-token-demo
cd spike/stellar-confidential-token-demo && pnpm install && cd ../..
```

The same pay run can still be started from the terminal:

```bash
mkdir -p .pay-run/keys
# save the downloaded staff list as .pay-run/staff.json
# save each key file in .pay-run/keys/
spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/pay-run.ts
```

`--stop-after=1` pays one person and exits, so a stopped run can be continued.

If a staff line has no account and no key file, the script creates a testnet key so the run can still finish. A line that already has an account needs that person’s key file.

Accounts, line salts, and secrets are written to `.pay-run/` and are not part of the repo.

## What works now

- Name a period and add people to the book with an amount. The book can stay on a fixed run or stream earned balances across a pay window.
- Each person can join from their own computer, or from the same computer as the book. The staff list keeps the public account only.
- A fixed run pays unpaid lines from the Run page, and a second press skips anyone already paid.
- A streaming run can pay the accrued whole amount first. **Run full payroll** then rebuilds the employer balance from earlier chain events and pays only the remainder.
- The EriKan contract records hashed line IDs and paid status for the run.
- After a run in the browser, Auditor opens the amounts. Each employee’s key opens only that employee’s payment. Those amounts are not published on the site.
- A fresh browser shows the December 2026 testnet run on Activity, with links to the transfers and contract marks. After a run in that browser, Activity shows that run.

## Limits

- This is a testnet prototype.
- On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain.
- The run contract cannot see a confidential transfer. It only stores the employer’s mark after the run has checked the chain.
- Staff names in the December run are demo values. The amounts are not published on the site. The accounts and transaction hashes are real testnet records.
- Each person joins by connecting their Freighter wallet, on the employer’s computer or from an invite on their own computer.
- The employer pays from the connected Freighter wallet. The book does not hold that wallet’s secret.
- The employer still uses the published demo auditor key, auditor 0 on the shared testnet token.
- There is no second approver. One employer browser holds the book and starts the run.

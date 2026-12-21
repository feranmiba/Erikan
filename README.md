# Paybook

A testnet pay book for Stellar. An employer writes a staff list. Each person joins with their own keys. A run that stops can continue, and a line already paid is skipped.

Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit). Testnet prototype. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this project does not claim that salaries are private on-chain. See [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy).

## Who it is for

An employer who needs to pay several people and resume a failed run without paying anyone twice.

## How to run

```bash
npm install
npm run dev
```

Open http://localhost:5173

Home is the desk for the current period. Book, Join, Run, Auditor, and Payslip are the working pages. A person’s name opens their record. Activity, Settings, How a run works, and Limits are linked in the footer.

## Demo run

This repo includes the public December 2026 testnet run:

- `public/run.json` has the employer account, staff accounts, amounts, and transfer hashes.
- `public/views.json` has the auditor lines and payslips opened from those transfers.

After `npm install` and `npm run dev`, open Auditor and Payslip. You do not need the pay scripts to read that demo. Secrets stay in `.pay-run/`, which is not part of the repo.

To pay a new period yourself, follow the steps below.

## Pay run

The script lives in this repo. It uses the confidential-token demo, which is not committed (it is installed under `spike/`).

```bash
git clone --depth 1 https://github.com/brozorec/stellar-confidential-token-demo.git spike/stellar-confidential-token-demo
cd spike/stellar-confidential-token-demo && pnpm install && cd ../..
```

In the book:

1. Add each person with a name, work, and amount.
2. On Join, each person creates their own keys and downloads the key file.
3. On Run, download the staff list. It has public accounts only.

Then:

```bash
mkdir -p .pay-run/keys
# save the downloaded staff list as .pay-run/staff.json
# save each key file in .pay-run/keys/
spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/pay-run.ts
```

The first run funds the accounts, registers them, and pays the amounts on the staff list. A later run reads the transfer events and does not pay anyone again. `--stop-after=1` pays one person and exits, so a stopped run can be continued.

If a staff line has no account and no key file, the script creates a testnet key so the run can still finish. A line that already has an account needs that person’s key file.

Accounts and secrets are written to `.pay-run/` and are not part of the repo. This is a testnet prototype. On-chain proofs from this library are not yet zero-knowledge.

## What works now

- Name a period and add people to the book with an amount.
- Each person creates their own keys. The staff list keeps the public account only.
- The pay script reads that staff list, pays unpaid lines, and skips anyone already paid.
- The auditor view opens the amounts. Each employee’s key opens only that employee’s payment.

```bash
spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/views.ts
```

Then open Auditor and Payslip in the book. That rewrites `public/views.json` from the latest run.

## What is not built yet

- The browser does not submit the Stellar transactions itself. The pay script does.
- The employer still uses the published demo auditor key, auditor 0 on the shared testnet token.

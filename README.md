# EriKan

A testnet pay book for Stellar. An employer writes a staff list. Each person joins with their own keys. A run that stops can continue, and a line already paid is skipped. EriKan is the name for that rule: each line is paid once.

Live app: [erikan.vercel.app](https://erikan.vercel.app/). Source: [github.com/feranmiba/Erikan](https://github.com/feranmiba/Erikan). Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit). Testnet prototype. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this project does not claim that salaries are private on-chain. See [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy).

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

The live app and this repo show the December 2026 testnet run. The staff names and amounts are demo values. The accounts, transfers, and contract marks are on Stellar testnet and can be opened from the hashes below.

- `public/run.json` has the employer account, staff accounts, amounts, transfer hashes, and the contract marks.
- `public/views.json` has the auditor lines and payslips opened from those transfers.
- `deployments/paybook.json` has the EriKan run contract id.

After `npm install` and `npm run dev`, open Auditor and Payslip. You do not need the pay scripts to read that run. Secrets stay in `.pay-run/`, which is not part of the repo.

To pay a new period yourself, follow the steps below.

## EriKan contract

This repo has its own Soroban contract in `contracts/pay-run`. It records a pay run. It does not move tokens.

- `open_run` stores the employer, the period, hashed line IDs, and amount commitments.
- `mark_paid` needs the employer signature and fails if that line is already paid.
- `status` returns the paid and unpaid line IDs.

The contract never stores a plain salary. It also cannot see whether a confidential transfer happened. The pay script checks the transfer event on chain, then calls `mark_paid`. A mark is a record of that check.

The confidential transfers still use the shared testnet token contracts from the OpenZeppelin demo. EriKan does not rewrite that token.

```bash
cargo test
stellar contract build
```

Testnet contract: [`CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4`](https://lab.stellar.org/r/testnet/contract/CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4)

| Step | Transaction |
| --- | --- |
| Upload wasm | [`dda06d262d07137690c2f684efb43063bfb4ef28e436352f318e7fdc40e15106`](https://stellar.expert/explorer/testnet/tx/dda06d262d07137690c2f684efb43063bfb4ef28e436352f318e7fdc40e15106) |
| Deploy | [`48807536ef780133d795a68e0ac76c3d74e750ecb9914c2c82df459310b4706a`](https://stellar.expert/explorer/testnet/tx/48807536ef780133d795a68e0ac76c3d74e750ecb9914c2c82df459310b4706a) |
| Open December run | [`10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461`](https://stellar.expert/explorer/testnet/tx/10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461) |
| Pay Chioma Eze | [`d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4`](https://stellar.expert/explorer/testnet/tx/d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4) |
| Mark Chioma Eze paid | [`10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2`](https://stellar.expert/explorer/testnet/tx/10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2) |
| Pay Ibrahim Musa | [`0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd`](https://stellar.expert/explorer/testnet/tx/0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd) |
| Mark Ibrahim Musa paid | [`bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30`](https://stellar.expert/explorer/testnet/tx/bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30) |

The contract tests cover a second mark, the wrong signer, a missing signature, an unknown line, a run that was never opened, duplicate line IDs, and storage lifetime after later ledgers.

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

The first run funds the accounts, registers them, opens a contract run, and pays the amounts on the staff list. After each transfer is on chain, the script marks that line paid. A later run reads the transfer events and does not pay anyone again. `--stop-after=1` pays one person and exits, so a stopped run can be continued.

If a staff line has no account and no key file, the script creates a testnet key so the run can still finish. A line that already has an account needs that person’s key file.

Accounts, line salts, and secrets are written to `.pay-run/` and are not part of the repo. This is a testnet prototype. On-chain proofs from this library are not yet zero-knowledge.

## What works now

- Name a period and add people to the book with an amount.
- Each person creates their own keys. The staff list keeps the public account only.
- The pay script reads that staff list, pays unpaid lines, and skips anyone already paid.
- The EriKan contract records hashed line IDs and paid status for the run.
- The auditor view opens the amounts. Each employee’s key opens only that employee’s payment.

```bash
spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/views.ts
```

Then open Auditor and Payslip in the book. That rewrites `public/views.json` from the latest run.

## Limits

- This is a testnet prototype.
- On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain.
- The run contract cannot see a confidential transfer. It only stores the employer’s mark after the script has checked the chain.
- Staff names and amounts in the December run are demo values. The accounts and transaction hashes are real testnet records.
- The browser does not submit the Stellar transactions itself. The pay script does.
- The employer still uses the published demo auditor key, auditor 0 on the shared testnet token.

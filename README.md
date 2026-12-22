# EriKan

A testnet pay book for Stellar. An employer writes a staff list. Each person joins with their own keys. A run that stops can continue, and a line already paid is skipped. EriKan is the name for that rule: each line is paid once.

Live app: [erikan.vercel.app](https://erikan.vercel.app/). Source: [github.com/feranmiba/Erikan](https://github.com/feranmiba/Erikan). Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit). Testnet prototype. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this project does not claim that salaries are private on-chain. See [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy).

## Who it is for

An employer who needs to pay several people and resume a failed run without paying anyone twice.

## How to run

The confidential-token demo is not committed. Install it once:

```bash
git clone --depth 1 https://github.com/brozorec/stellar-confidential-token-demo.git spike/stellar-confidential-token-demo
cd spike/stellar-confidential-token-demo && pnpm install && cd ../..
```

Then:

```bash
npm install
npm run dev
```

Open http://localhost:5173

`npm run dev` starts the site and the local pay server. Home is the desk for the current period. Book, Join, Run, Auditor, and Payslip are the working pages. A person’s name opens their record. Activity, Settings, How a run works, and Limits are linked in the footer.

The live Vercel site shows the book and the December record. A pay run needs `npm run dev` on a computer that has the confidential-token demo installed.

## How to pay a period

1. On **Book**, name the period and add each person with a name, the work, and a whole amount. The list stays in this browser.
2. On **Join**, each person picks their line and presses **Create my keys**. EriKan creates a Stellar account and the confidential key in that browser. The book keeps only the public `G…` account. Download the key file and keep it. Join does not take a Freighter address: registering on the confidential token needs those keys.
3. On **Run**, press **Run payroll**. The page sends the staff list and the keys held in this browser to the pay server on this computer.
4. Watch the progress list. Each register, payment, and contract mark links to Stellar testnet.
5. Press **Run payroll** again. Anyone already paid is skipped.

The first run creates a testnet employer account on this computer, funds it with Friendbot, registers the accounts, opens a contract run, and pays the unpaid lines. The employer secret stays in `.pay-run/`. It is not a Freighter wallet.

If a line has not joined, **Run payroll** stops and names that person. If the pay server is not running, the page says to start the app with `npm run dev`.

Join still happens on the same computer as the book. The staff list lives in that browser.

## Demo run

The live app and this repo show the December 2026 testnet run. The staff names are demo values. The amounts are not published on the site. The accounts, transfers, and contract marks are on Stellar testnet and can be opened from the hashes below.

- `public/run.json` has the employer account, staff accounts, transfer hashes, and the contract marks.
- `deployments/paybook.json` has the EriKan run contract id.

After `npm install` and `npm run dev`, open Activity to inspect that run. Secrets stay in `.pay-run/`, which is not part of the repo.

## EriKan contract

This repo has its own Soroban contract in `contracts/pay-run`. It records a pay run. It does not move tokens.

- `open_run` stores the employer, the period, hashed line IDs, and amount commitments.
- `mark_paid` needs the employer signature and fails if that line is already paid.
- `status` returns the paid and unpaid line IDs.

The contract never stores a plain salary. It also cannot see whether a confidential transfer happened. The pay server checks the transfer event on chain, then calls `mark_paid`. A mark is a record of that check.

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

## Command line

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

- Name a period and add people to the book with an amount.
- Each person creates their own keys. The staff list keeps the public account only.
- Run payroll pays unpaid lines from the Run page, and a second press skips anyone already paid.
- The EriKan contract records hashed line IDs and paid status for the run.
- The auditor view opens the amounts. Each employee’s key opens only that employee’s payment. Those amounts are not published on the site.

```bash
spike/stellar-confidential-token-demo/node_modules/.bin/tsx scripts/views.ts
```

That writes `.pay-run/views.json` from the latest run. The opened amounts stay off the site.

## Limits

- This is a testnet prototype.
- On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain.
- The run contract cannot see a confidential transfer. It only stores the employer’s mark after the pay server has checked the chain.
- Staff names in the December run are demo values. The amounts are not published on the site. The accounts and transaction hashes are real testnet records.
- The browser does not submit the Stellar transactions itself. The local pay server does.
- The public Vercel site cannot run payroll. A live pay run needs `npm run dev` on a computer that has the confidential-token demo installed.
- Join is still one computer: each person creates keys in the browser that holds the book.
- The employer payer is a testnet account created for the run, funded by Friendbot. It is not the employer’s Freighter wallet.
- The employer still uses the published demo auditor key, auditor 0 on the shared testnet token.

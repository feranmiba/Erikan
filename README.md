# EriKan

A testnet pay book for Stellar. An employer writes a staff list. Each person joins with their own keys. A run that stops can continue, and a line already paid is skipped. EriKan is the name for that rule: each line is paid once.

Live app: [erikan.vercel.app](https://erikan.vercel.app/). Source: [github.com/feranmiba/Erikan](https://github.com/feranmiba/Erikan). Built for [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit).

This is a **testnet prototype**. On-chain proofs from the confidential-token library are not yet zero-knowledge, so this project does not claim that salaries are private on-chain. See [Privacy on Stellar](https://developers.stellar.org/docs/build/apps/privacy).

## What it does

EriKan keeps a staff list for one pay period and pays the unpaid lines on Stellar testnet.

- The employer writes each person’s name, work, and amount.
- Each person connects their Freighter wallet and joins. The book keeps the public account. The join record has no secret.
- **Run payroll** asks the employer’s Freighter wallet to sign, pays each unpaid line, and marks the line paid on the EriKan run contract.
- A second press skips anyone already paid.
- After a run in that browser, **Auditor** opens every amount. **Payslip** opens only the amount for a key held on that computer.

The staff list and viewing keys stay in the browser that holds them. Wallet secrets stay in Freighter. Amounts from a browser run are not published on the site.

## Who it is for

An employer who needs to pay several people, let each person hold their own keys, and resume a failed run without paying anyone twice.

A judge can try the whole path on the live site. Cloning the repo is optional.

## How to run

Judges can use the live app with Freighter. No clone or secret is required.

1. Open [erikan.vercel.app](https://erikan.vercel.app/). If this browser already has a book from an earlier visit, open **Settings** and clear it first.
2. On **Book**, name the period and add two people. Use small whole amounts, such as `1` and `2`.
3. Join each person. On one computer, open **Join**, pick the line, enter the wallet, connect Freighter, and press **Join with this wallet**. For a second computer, copy that person’s invite from **Book**, open it there, connect that person’s wallet, and paste the join record back into the employer’s book.
4. On **Run**, connect the employer wallet and press **Run payroll**. Freighter asks the employer to sign. The page shows one live status sentence. Each paid line updates in place and links to the transfer. The first run can take a few minutes while the browser builds proofs.
5. Press **Run payroll** again. Anyone already paid is skipped.
6. Open **Auditor** to read every amount from that run. Open **Payslip** on a computer that holds a person’s key.

If a line has not joined, **Run payroll** stops and names that person.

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

1. On **Book**, name the period and add each person with a name, the work, and a whole amount. The list stays in this browser.
2. Join each person. Same-computer join is on **Join**. A person on another computer opens their invite, creates keys there, and sends the join record back. Paste that record into the book. The book keeps only the public account.
3. On **Run**, press **Run payroll**. This browser funds the employer, registers any account that is not registered yet, opens a contract run, and pays each unpaid line on Stellar testnet.
4. Watch the live status sentence. Each paid line links to its transfer on Stellar testnet.
5. Press **Run payroll** again. Anyone already paid is skipped.
6. Open **Auditor** to read every amount from that run. Each person opens **Payslip** on the computer that holds their key.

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
| Open December run | [`10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461`](https://stellar.expert/explorer/testnet/tx/10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461) |
| Pay Chioma Eze | [`d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4`](https://stellar.expert/explorer/testnet/tx/d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4) |
| Mark Chioma Eze paid | [`10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2`](https://stellar.expert/explorer/testnet/tx/10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2) |
| Pay Ibrahim Musa | [`0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd`](https://stellar.expert/explorer/testnet/tx/0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd) |
| Mark Ibrahim Musa paid | [`bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30`](https://stellar.expert/explorer/testnet/tx/bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30) |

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

- Name a period and add people to the book with an amount.
- Each person can join from their own computer, or from the same computer as the book. The staff list keeps the public account only.
- Run payroll pays unpaid lines from the Run page, and a second press skips anyone already paid.
- The EriKan contract records hashed line IDs and paid status for the run.
- After a run in the browser, Auditor opens the amounts. Each employee’s key opens only that employee’s payment. Those amounts are not published on the site.
- A fresh browser shows the December 2026 testnet run on Activity, with links to the transfers and contract marks. After a run in that browser, Activity shows that run.

## Limits

- This is a testnet prototype.
- On-chain proofs from the confidential-token library are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain.
- The run contract cannot see a confidential transfer. It only stores the employer’s mark after the run has checked the chain.
- Staff names in the December run are demo values. The amounts are not published on the site. The accounts and transaction hashes are real testnet records.
- Each person joins from their own computer by connecting their Freighter wallet.
- The employer pays from the connected Freighter wallet. The book does not hold that wallet’s secret.
- The employer still uses the published demo auditor key, auditor 0 on the shared testnet token.
- There is no second approver. One employer browser holds the book and starts the run.

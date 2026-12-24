# EriKan submission pack

Use this file to prepare the DoraHacks BUIDL. Do not paste secrets, seed phrases, or `.pay-run` files into the form.

Hackathon: [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit)
Deadline: 29 December 2026, 20:00 UTC. Submit on 28 December if you can.
Rules: [Official Rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules)

Judges score out of 100: working product 30, innovation 25, market fit 25, code quality 20. Ties go to the higher working-product score. Claims they cannot confirm count as not done.

## Already in place

- Public repo: https://github.com/feranmiba/Erikan
- Live app: https://erikan.vercel.app/
- README covers what it does, who it is for, and how to run it
- Testnet contract IDs and December 2026 transaction hashes are in the README
- Judges can try Book, Join, Run payroll, Auditor, and Payslip on the live site without cloning

## Still needed before you submit

1. Confirm the public repo README matches the live product after this push.
2. Decide whether `SUBMISSION.md` should stay private to you or go in the repo. Judges only need the README.
3. Add a GitHub repo description, for example: `Testnet pay book for Stellar. Each person keeps their own keys. A stopped run skips anyone already paid.`
4. Choose a license if you want the public repo to be open source in the usual sense. The repo currently has no license file.
5. Register on DoraHacks and open a BUIDL before the deadline.
6. Paste the fields below.
7. Optional: add screenshots and a short demo video. A video is not required.
8. After you submit, leave the repo public through judging. The repo as it stands at the deadline is what gets judged.

Do not put a Freighter secret, a generated employer secret, or an employee key in the form, the README, or a screenshot.

## Paste into DoraHacks

### Project name

EriKan

### Tagline

Pay your team on Stellar, paid once.

### Short description

EriKan is a testnet pay book. An employer writes a staff list, each person joins with their own keys, and a stopped run skips anyone already paid.

### Description

EriKan is a Stellar testnet prototype for recurring and scheduled confidential payroll.

The employer writes each person’s name, work, and amount (or imports a CSV), picks a recurring cadence (`Monthly`, `Bi-weekly`, `Weekly`, or `One-time`), and chooses **Fixed run** or **Streaming / Scheduled** accrual. Each person connects their Freighter wallet and generates their local viewing key **once**, either on the same computer or from an invite link on another computer. The book keeps only the public account and public viewing key. The join record has no secret.

A fixed run asks the employer’s connected Freighter wallet to sign, registers accounts that still need it, pays each unpaid line with the shared testnet confidential token, and marks that line paid on EriKan’s own Soroban run contract (`open_run` → confidential transfer → `mark_paid`). A streaming run can pay the accrued whole amount first; **Run full payroll** then pays only the remainder. A second press skips anyone already settled.

When a period settles, **Start next period** archives that run, advances the period label and schedule window, and reuses every joined employee’s wallet and viewing key on a fresh Soroban `run_id`—so Period 2 runs confidentially with zero re-onboarding and zero double-paying.

After running one or more periods, **Activity**, **Auditor**, and **Payslip** let you switch between periods. Auditor opens every amount for the selected period; Payslip opens only the payment for a key held on that computer and includes a printable PDF receipt. Amounts from a browser run are not published on the site. Disconnecting the wallet hides the book and all workspace views.

This is a testnet prototype. On-chain proofs from the confidential-token library are built with `zk: false` and are not yet zero-knowledge, so EriKan does not claim that salaries are private on-chain. The run uses the published demo auditor key, auditor 0. Homepage previews are labeled illustrative simulations.

Live app: https://erikan.vercel.app/
Source: https://github.com/feranmiba/Erikan
Run contract: CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4

### GitHub

https://github.com/feranmiba/Erikan

### Website / demo

https://erikan.vercel.app/

### How judges should try it

Open https://erikan.vercel.app/. Connect Freighter on Stellar Testnet. On Book, choose a recurring cadence (Monthly / Bi-weekly / Weekly) with Fixed or Streaming / Scheduled mode and add two people with small whole amounts. Join each person once, then press Run payroll (or Pay accrued now, then Run full payroll). Press it again to see already-paid lines skipped. Click **Start next period** to roll over to Period 2 reusing the same staff wallets and viewing keys, and run Period 2 on a new Soroban run ID. Switch between periods in Activity, Auditor, and Payslip. On a fresh browser, Activity shows the December 2026 testnet hashes. Full steps are in the README under How to run.

### Contract and transactions

EriKan run contract:

`CDIZS6SKLZR4QIX7JU2SNASTVUQUSUVHOZA6AEXOSBBX5PBPW7P7NAG4`

Shared testnet token:

`CCHXDQOS5ZULT56HBHTURBGBZEB32A47O25PCPVGWYLDH5RDC6OYJWD5`

Verifier:

`CCKP6V2F4JAGQKWI6MR6VMD5Q724ZQR54XIF4PVDRQAYMQQ2F34TB2EF`

Auditor:

`CA6MTNOC3NGLNYILFKTXLCRJACBENEMO2FF6BYRALJOYIVKV45IWWJYK`

December 2026 run (Period 1 · Soroban Run `#1`):

- Upload wasm: `dda06d262d07137690c2f684efb43063bfb4ef28e436352f318e7fdc40e15106`
- Deploy: `48807536ef780133d795a68e0ac76c3d74e750ecb9914c2c82df459310b4706a`
- Open run: `10951b240b45347f2eafdc7f7a803231cd24eb2856bd0bc57c64c63a603e1461`
- Pay Chioma Eze: `d158d1e8ff858106045c94b36aa6a89adfbb028399dae0bac0d33832d2628af4`
- Mark Chioma Eze paid: `10eddfddf9f2afe7a5290a7fa0383cab0e0c86f986a19b3b133abcca61413ca2`
- Pay Ibrahim Musa: `0b29e685decb143ca13d962e958f7d3ccabcd0b424c1b36a104b9aaf7cb138bd`
- Mark Ibrahim Musa paid: `bba186638f67bdf23078b80a6ba04477f56244d3d0b4cc6e313fab8c7f71bb30`

January 2027 recurring run (Period 2 · Soroban Run `#10`, reusing the same employer, staff accounts, and viewing keys):

- Open run: `bf18ba07951ad509602b656abf191d20f4002dcf6302ad32924d3ba4bfe4c5ab`
- Pay Chioma Eze: `7ecb87c4b6de3c6ec42756e284a347333bb8d199546a478ba4474cf1d57dfdf5`
- Mark Chioma Eze paid: `c21ae3b80a89bd34666533d319969a814f4a5753cd9fcc14530f38ecd4143a26`
- Pay Ibrahim Musa: `5d9430b69f91b110cb5a7985128097a573bada6806e44e0486e3b3e7f63a1043`
- Mark Ibrahim Musa paid: `19f9c42f19c070685024e2b6e17222c2d54f026d9dfe1c21c5f7c5984e7791f5`

### What is unfinished

Say this plainly if the form asks what is mocked or unfinished:

- Testnet only. No mainnet payroll.
- On-chain confidential-token proofs are built with `zk: false` and are not yet zero-knowledge.
- Auditor 0 is the published demo auditor key.
- Homepage live run preview and Privacy Lens use fictional names and sample amounts (labeled as simulations).
- December staff names are demo values. Those amounts stay unpublished.
- No second approver.

## Screenshots worth taking

Take these from https://erikan.vercel.app/ after a fresh run in that browser. Hide any secret if a key file download is on screen.

1. Home with an empty book, or Home after you have added staff.
2. Book with two people, one joined and one still waiting.
3. An invite join page on a second browser or computer.
4. Run while payroll is paying, with the live status sentence.
5. Run after a second press, showing already-paid lines skipped.
6. Auditor after Open the amounts.
7. Payslip for one person.
8. Activity with the December 2026 hashes.

## Optional demo video

Keep it under three minutes if you record one.

1. Say EriKan is a testnet prototype and that on-chain proofs are not yet zero-knowledge.
2. Add two people on Book.
3. Join both people. Show an invite if you have a second browser.
4. Press Run payroll and wait for the paid lines.
5. Press Run payroll again and show the skip.
6. Open Auditor, then one Payslip.
7. Open one transfer hash on Stellar testnet.
8. End on the live URL and the GitHub URL.

## Words to keep

- testnet prototype
- each person keeps their own keys
- a stopped run skips anyone already paid
- on-chain proofs are not yet zero-knowledge

## Words to leave out

- private salaries on-chain
- production payroll
- mainnet
- zero-knowledge salaries

## After you win, if you do

Prize payment needs identity checks. The payee must pass Didit verification, name a Stellar account they control, and finish tax forms within 14 days of notice. Do not send a secret key to anyone who messages you about the hackathon.

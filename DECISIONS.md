# Decision log

Track 1 — Policy administration. Written as the build progressed; times are UTC.

## 2026-12-08 — Scope and product

**Decision:** Build one product only, commercial general liability (CGL), with a small illustrative rating model rather than a full rating engine.

**Why:** The brief prioritizes the issue → endorse → correct → cancel → reconcile workflow. A single product keeps the money model legible and gives the reviewer enough time to trace a calculation. Claims, renewals, and commissions are explicitly deferred.

**Assumption:** Rates are illustrative, not actuarial or filed. Class base rates, a revenue-band factor, and a limit factor are enough to create a believable premium; the calculation is stored with the transaction so the number is never a mystery.

## 2026-12-08 — Day-count and rounding convention

**Decision:** Actual/365 with inclusive start and end dates. Premiums are rounded half-up to the nearest cent at each posted amount.

**Why:** The reviewer will change a date and expect a number they can reproduce. Inclusive dates make “coverage began a week earlier” mean exactly seven added days, and actual/365 is easy to explain in a debrief. Rounding each posted charge (rather than carrying fractions) makes the ledger auditable; a correction can differ by one cent from a simple daily-rate multiplication, and the stored calculation shows why.

**Assumption:** A 12-month policy that starts Aug 1 ends Jul 31 (the day before the anniversary), so the term is 365 days. Leap years are still prorated over 365 for this trial.

## 2026-12-08 — Append-only corrections

**Decision:** A correction creates a new transaction and charge linked to the original. It never edits or deletes the original charge. The correction amount is `revised total premium − amount already charged for that coverage`.

**Why:** The review scenario explicitly asks to keep the original charge and the correction visible. Append-only also survives repeated corrections: the next correction works from the cumulative billed amount, not just the first endorsement.

**Assumption:** A positive delta becomes an amount due. A negative delta becomes an account credit; it offsets open charges FIFO and can be refunded after cancellation. Payments already applied to the original charge are never reversed by a correction.

## 2026-12-08 — Pro-rata cancellation

**Decision:** Cancellation is pro-rata, with no short-rate penalty, cancellation fee, or broker fee. The cancellation effective date is the last covered day. Earned premium is calculated separately for the base policy and each add-on; the cancellation adjustment is `earned premium − total billed premium`. A refund is issued only after the broker confirms it, creating a separate refund record.

**Why:** This is the simplest rule that still produces a defensible statement and a clean audit trail. It also gives the statement a single, traceable cancellation line instead of silently rewriting earlier charges.

**Assumption:** If the customer has unpaid charges, the cancellation credit offsets them first; any remaining credit is refundable. A pending provider payment must be resolved before cancellation.

## 2026-12-08 — Two roles, one data model

**Decision:** Use a signed-cookie session with a broker role and a policyholder role. Policyholders can only see their own customer’s policies. The broker has a “Customer view” link that opens the exact portal experience, with a visible preview banner.

**Why:** The reviewer needs to try both roles quickly. A broker preview avoids logging in and out during the debrief while still keeping the customer UI free of broker controls.

**Assumption:** Demo portal accounts use the password `trial2026`; new customers created by the broker get an account with that password so the reviewer can log in as them. A production build would use magic-link invitations and per-user credentials.

## 2026-12-08 — Financial model

**Decision:** Build an append-only ledger of `charges`, `payments`, `refunds`, `allocations`, `transactions`, and provider events. Derive the balance on every read:

```text
balance = charges − succeeded payments + succeeded refunds
```

**Why:** The 30-point criterion is understanding the financial problem. Storing a mutable `balance_due` invites drift. Deriving it means a correction, failed payment, or refund cannot silently disagree with the statement. Provider references and stored calculation snapshots make each amount traceable.

**Assumption:** Payments are made against the net balance due, not individual invoices. Allocations are still recorded FIFO so a payment can be shown against the charges it settled. Pending payments are excluded from the balance but shown in the UI.

## 2026-12-08 — Sandbox strategy and the Nigeria constraint

**Decision:** Use **Flutterwave v3 test mode** for USD payments and refunds, and either **Resend** or **Ethereal Email** for customer email. Keep a first-class simulated fallback for local development and for reviewers who open the app before credentials are configured.

**Why:** The work trial must run in USD and cannot spend money. Stripe is not available for a Nigerian account. Paystack test mode was evaluated first but its USD currency was rejected for this merchant (“Currency not supported by merchant”); using NGN would have broken the USD ledger and the brief. PayPal was wired next, but its developer login was blocked by an OTP delivery error in this environment. The user selected Flutterwave as the fallback; its v3 test mode supports USD and hosted card checkout. The adapter accepts only `FLWSECK_TEST-` keys.

**Assumption:** Reviewer traffic is small, so a hosted Flutterwave redirect plus server-side verification on return is sufficient. A webhook with a user-chosen secret hash is verified when `FLUTTERWAVE_HASH` is configured; the return-page verification remains authoritative. The app refuses live keys by design.

## 2026-12-08 — Database and deployment

**Decision:** Use libSQL/SQLite with Drizzle. Local development points at a file; deployment points at Turso. Create the schema and seed idempotently at runtime rather than requiring a migration job for the trial.

**Why:** One code path works locally and on Vercel, and the reviewer can open the deployed app without waiting for a manual migration. The runtime bootstrap only creates tables if they are missing and only seeds when the user table is empty.

**Trade-off:** The bootstrap is convenient for a trial but not how I would run a production insurance system. A production build would use versioned migrations, a job runner, and a read replica/backup policy.

## 2026-12-09 — Review-state seed

**Decision:** Seed the scenario **after** the correction has been posted, leaving the original and correction both visible and $23.02 due.

**Why:** A reviewer opening the deployed app should immediately see the core scenario, not an empty policy. The broker can still correct the date again in the debrief; the app supports repeated corrections. The demo video also shows a live correction from a clean policy to prove the workflow.

## 2026-12-09 — What I left out

**Decision:** Do not build claims, renewals, commissions, tax/fee calculation, document generation/e-signature, partial payments, or multi-currency support.

**Why:** Each would add surface area without improving the scored workflow. I would build renewals next (they reuse the term and rating model), then document e-signature, then claims. The omission I would call out first in the debrief is **policy documents**: the app has no signed policy PDF; the effective-date correction currently relies on the broker’s entered reason rather than an evidence attachment.

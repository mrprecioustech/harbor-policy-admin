# Five-minute demo script

Target: 4–5 minutes. Use the seeded policy and the **broker** account, then switch to the **policyholder** account. If Flutterwave sandbox credentials are configured, show a real Flutterwave sandbox payment; otherwise the simulated checkout is clearly labeled.

## Before recording

- Open the deployed app at `/login`.
- Broker: `broker@harbor.test` / `trial2026`
- Policyholder: `maria@brightleaf.test` / `trial2026`
- Scenario: `HRB-2026-1042` (Brightleaf Coffee Co.).
- Optional: have the Flutterwave test card **4242 4242 4242 4242**, any future expiry, CVV **123** ready if you will show live sandbox checkout.

## 0:00–0:35 — Log in and orient

1. Sign in as the broker.
2. Show the dashboard: active policies, premium in force, outstanding balance, and the “Needs attention” list.
3. Open **Brightleaf Coffee Co. / HRB-2026-1042**.

Say:

> This is a commercial general liability policy. The customer has paid the base premium of $4,830 and a cyber liability endorsement of $844.93. The broker corrected the endorsement’s effective date, which added $23.02. The original charge and the correction are both visible.

## 0:35–1:45 — Trace the correction

1. Scroll to **Activity & calculations**.
2. Open the correction’s **How this amount was calculated**.
3. Point out:
   - Cyber annual rate $1,200.
   - Original effective date Nov 17 → 257 days → $844.93.
   - Corrected effective date Nov 10 → 264 days → $867.95.
   - Already charged $844.93 → correction **$23.02 due**.
4. Scroll to the **Financial statement** and point out the original charge, the original payment, the correction line, and the running balance `$23.02`.
5. Click the correction row to jump back to its transaction; click the payment row to show the provider record and FIFO application.

Say:

> The correction did not overwrite the original charge. It posted a new ledger line, linked to the endorsement, for exactly the difference. The statement reconciles: $5,697.95 charged, $5,674.93 paid, $23.02 due.

## 1:45–2:35 — Collect the correction

1. Click **Collect $23.02**.
2. If Flutterwave sandbox is live:
   - The app initializes a hosted Flutterwave payment and redirects to the test checkout.
   - Pay with the Flutterwave test card **4242 4242 4242 4242**, any future expiry, CVV **123**.
   - Return to Harbor. The payment page verifies the transaction by reference and shows **Succeeded**, the amount, the transaction ID, and “Applied to”.
3. If simulated:
   - Show the clearly labeled simulated checkout.
   - Use the test card to succeed (or “Simulate a declined card” first to show a failed attempt).
4. Return to the policy: balance is now **$0.00**; the payment is a new statement row; a receipt email was logged.

Say:

> The payment is pending until the provider confirms it. Only a succeeded payment reduces the balance. A failed attempt leaves the balance unchanged but stays in the history.

## 2:35–3:25 — Show the customer’s view

1. Click **Customer view** (opens the exact portal).
2. Point out the same coverage, the corrected effective date, the original charge, the correction, the statement, and payments.
3. Open **Messages** and show the correction email; it shows original/revised/delta and the same amount.
4. Sign in as Maria in a separate browser or use the preview:
   - The sidebar says “Policyholder”.
   - There are no broker controls.
   - **Pay** would be the customer action if there were a balance.

Say:

> The customer sees the same numbers, without the broker controls. The correction email explains why the amount changed.

## 3:25–4:20 — Cancel and refund (optional live)

1. Return to the broker workspace.
2. Open **Cancel policy**.
3. Choose a cancellation date inside the term (e.g. Dec 31, 2026) and enter a reason.
4. Show the live preview:
   - Base earned: 153 days = $2,024.63.
   - Cyber earned: 52 days = $170.96.
   - Total earned: $2,195.59.
   - Total billed: $5,697.95.
   - Cancellation adjustment: −$3,502.36.
   - Refund due: $3,502.36.
5. Confirm cancellation. The policy status becomes **Cancelled**; the cancellation line is on the statement; the broker sees **Refund $3,502.36**.
6. Click **Refund**, confirm, and show the refund record and updated balance ($0.00). If Flutterwave is live, show the Flutterwave sandbox refund ID.

Say:

> Cancellation is pro-rata with no fee. The cancellation adjustment is a ledger line; the refund is a separate record linked to the cancellation and the original payment.

## 4:20–4:50 — Integration evidence

1. Open **Integrations**.
2. Show the two provider cards: Flutterwave and Email, each labeled **Live sandbox** or **Simulated**.
3. Show the event log: Flutterwave payment/refund events and Resend/Ethereal email events, with external IDs and timestamps.
4. Click **Export event log**.

Say:

> The app records every provider call and every inbound webhook. Seeded demo history is labeled demo; new actions use the configured sandbox.

## 4:50–5:00 — Close

Say:

> I left out claims, renewals, broker commissions, tax/fee calculation, and policy-document e-signature. The next thing I would build is renewals, because it reuses the term and rating model; then document e-signature, because the correction currently relies on a broker-entered reason rather than an attached signed form.

---

## Debrief answers

### “Change the date and explain the amount”

For an add-on with annual rate `R` and policy end date `E`:

```text
covered days = E − effective date + 1
prorated premium = round(R × covered days / 365)
correction = revised total − already charged for that coverage
```

The app stores the original and revised day counts, both rounded totals, and the delta in `calculation_json`. The statement keeps the original charge and posts the delta as a new line.

Example: $1,200 cyber, end Jul 31, 2027.

- Effective Nov 17 → 257 days → $844.93.
- Effective Nov 10 → 264 days → $867.95.
- Delta **+$23.02**.

The seven incremental days at the daily rate are $23.01, but each total is rounded independently, so the posted delta is $23.02. The calculation panel shows both totals.

### “What does the customer see?”

The customer sees:

- The original endorsement charge (not deleted).
- The correction line and its effective date.
- The revised amount due and the running statement balance.
- A correction email with the original premium, revised premium, and delta.
- The same payment/refund history, without broker controls.

If the corrected amount is already paid, the app shows an account credit rather than a due amount; after cancellation, the broker can refund it.

### “What did you leave out?”

Claims, renewals, broker commissions, taxes/fees, document generation/e-signature, partial payments, and multi-currency. The most important omission is **policy documents/e-signature**: the correction currently relies on the broker’s reason, not an attached signed endorsement. I would add that before production because it is the evidence behind a correction.

# Sandbox integrations

The trial uses external sandboxes, plus a clearly labeled simulated fallback so the app always runs. The current build has **Flutterwave test mode live** (USD hosted checkout) and **Ethereal Email test SMTP live**; Resend is supported when configured. The Flutterwave test wallet has no refundable balance, so the app labels that specific refund fallback as simulated rather than pretending a bank refund occurred.

| Service | Workflow role | Mode when configured | Fallback |
| --- | --- | --- | --- |
| **Flutterwave Sandbox** | Collect premium; process cancellation refund; provider event log | `flutterwave` | Simulated checkout rendered by Harbor |
| **Email** | Policy issued, payment receipt, endorsement, correction, cancellation, refund emails | `resend` or `ethereal` test SMTP | Simulated email log with rendered HTML |

The app never accepts live keys. Flutterwave only accepts `FLWSECK_TEST-…` keys and validates the USD amount on verification. The integration page at **Broker → Integrations** shows the current mode and every provider event.

## Flutterwave Sandbox

### Why Flutterwave

Stripe is unavailable for the Nigerian account used for this trial. Paystack test mode was evaluated first, but the merchant account only supports NGN; the USD initialize call returned `Currency not supported by merchant`. PayPal was wired next but its developer login was blocked by an OTP delivery error in this environment. Flutterwave test mode was the selected fallback: it supports USD hosted checkout and test cards, and does not require a live business to test.

### Setup

1. Sign in to <https://dashboard.flutterwave.com/> and switch the dashboard to **Test Mode**.
2. Open **Settings → API Keys** and copy the **Test Secret Key** (`FLWSECK_TEST-…`).
3. Set:
   ```bash
   FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-...
   FLUTTERWAVE_HASH=your-random-webhook-secret
   FLUTTERWAVE_PUBLIC_KEY=FLWPUBK_TEST-...   # optional, not required for hosted checkout
   APP_URL=https://your-app.example
   ```
4. In **Settings → Webhooks**, set the URL to
   `https://your-app.example/api/webhooks/flutterwave` and use the same secret hash.
5. Pay with a Flutterwave test card: **4242 4242 4242 4242**, any future expiry, CVV **123**. Do not use real card details.

### Implemented flow

```text
create payment row (pending)
  -> POST /v3/payments (USD, tx_ref = payment id, redirect_url)
  -> redirect to Flutterwave hosted checkout
  -> return to /portal/payments/:id?status=success
  -> POST /api/payments/:id/sync
       -> GET /v3/transactions/verify_by_reference?tx_ref=...
       -> validate status == successful and amount/currency == USD
       -> mark payment succeeded; store Flutterwave transaction ID
       -> allocate payment to open charges FIFO
       -> send receipt email
  -> optional charge.completed webhook also completes idempotently
```

Refunds:

```text
broker clicks Refund $X after cancellation
  -> POST /api/policies/:id/refunds
  -> Flutterwave POST /v3/transactions/:transactionId/refund
  -> store Flutterwave refund ID + status
  -> refund row appears separately on the statement
```

The customer sees the provider status (`pending`, `succeeded`, `failed`); the policy statement updates only when the provider confirms.

### Evidence to capture

- **Broker → Integrations → Provider event log**: `payment.initialized`, `transaction.verified`, `payment.succeeded`, `refund.created`, plus inbound webhook events.
- **Flutterwave Dashboard → Transactions / Refunds** in Test Mode for the same transaction and refund IDs.
- Screenshots in `docs/evidence/screenshots/` and the exported JSON from **Integrations → Export event log**.

### Test path

1. Open the Brightleaf policy (`HRB-2026-1042`) as the broker.
2. Collect the $23.02 correction through Flutterwave.
3. Use the test card on the Flutterwave checkout page.
4. Return to Harbor; the payment page verifies the transaction and shows **succeeded** with the transaction ID.
5. As the broker, cancel the policy (e.g. Dec 31, 2026) and issue the refund.
6. Confirm the refund record and the Flutterwave sandbox activity.

> If Flutterwave credentials are absent, the same path uses Harbor’s simulated checkout. The integration page shows **Simulated**, and seeded events are labeled `demo`. In the current deployment the live checkout is enabled; the refund fallback is a Flutterwave test-wallet limitation.

## Email: Resend or Ethereal

### Resend setup

1. Create a Resend account and API key.
2. Set:
   ```bash
   RESEND_API_KEY=re_...
   EMAIL_FROM=Harbor Insurance <notifications@your-verified-domain>
   EMAIL_TO_OVERRIDE=you@example.com   # optional, useful for sandbox evidence
   ```

If `RESEND_API_KEY` is absent and `EMAIL_PROVIDER` is not `simulated`, the app uses **Ethereal Email**, a test SMTP service. It creates a disposable test account automatically, sends the rendered message, and stores the Ethereal preview URL on the email record. This is a real external sandbox; no message reaches a real recipient. The event log records `ethereal.email.sent` with the message ID and preview URL.

### Implemented templates

- Policy issued
- Payment receipt
- Endorsement added
- Effective-date correction (original, revised, and delta)
- Cancellation (earned premium and refund/balance)
- Refund issued

Each email row stores status (`sent`, `simulated`, `failed`), provider ID, recipient, timestamp, and the rendered HTML. Emails are retained in the app even when delivery fails.

## Sandbox vs simulated

A component is **live sandbox** only when the corresponding credentials are present:

- Flutterwave: `FLUTTERWAVE_SECRET_KEY` starts with `FLWSECK_TEST-` (configured in the current deployment)
- Email: `RESEND_API_KEY`, or the automatic Ethereal test SMTP fallback

The integration page derives the badges from these variables. Seeded demo transactions use `provider = demo` and are labeled **demo / simulated** in every statement and event row.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Payment page stays pending | The return URL may not have reached the app; open the payment page again to verify, or check the Flutterwave transaction status in the dashboard. |
| Verification fails | Confirm the Flutterwave test key, `tx_ref`, USD amount, and transaction status. The app rejects an amount/currency mismatch. |
| Webhook shows invalid signature | `FLUTTERWAVE_HASH` must exactly match the secret hash configured on the webhook. The app records unverified events for investigation. |
| Email failed | If using Resend, the shared sender only delivers to the account owner; set `EMAIL_TO_OVERRIDE` or verify a domain. If using Ethereal, check outbound SMTP access. |
| Flutterwave not live in UI | `FLUTTERWAVE_SECRET_KEY` is missing or not a `FLWSECK_TEST-` test key. The app deliberately refuses live mode. |

# Sandbox integrations

The trial uses external sandboxes, plus a clearly labeled simulated fallback so the app always runs. The current build uses **Ethereal Email test SMTP** for live email evidence; Resend is supported when a key is provided. PayPal is coded for sandbox use and is labeled simulated until its credentials are configured.

| Service | Workflow role | Mode when configured | Fallback |
| --- | --- | --- | --- |
| **PayPal Sandbox** | Collect premium; process cancellation refund; provider event log | `paypal` | Simulated checkout rendered by Harbor |
| **Email** | Policy issued, payment receipt, endorsement, correction, cancellation, refund emails | `resend` or `ethereal` test SMTP | Simulated email log with rendered HTML |

The app never accepts live keys. PayPal always uses `https://api-m.sandbox.paypal.com`; any `PAYPAL_ENVIRONMENT` other than `sandbox` is ignored and the app falls back to simulation. The integration page at **Broker → Integrations** shows the current mode and every provider event.

## PayPal Sandbox

### Why PayPal

The reviewer needs USD payments and refunds without spending money. Stripe is unavailable for the Nigerian account used for this trial. Paystack test mode was evaluated first, but the account only supports NGN; the USD initialize call returned `Currency not supported by merchant`. PayPal’s sandbox is USD-native, non-Nigerian, and supports sandbox buyer accounts, captures, and capture-based refunds.

### Setup

1. Sign in to <https://developer.paypal.com/dashboard/>.
2. Create a **Sandbox REST app** under **Apps & Credentials**. Copy the **Client ID** and **Secret**.
3. Set the environment variables:
   ```bash
   PAYPAL_CLIENT_ID=...
   PAYPAL_CLIENT_SECRET=...
   PAYPAL_WEBHOOK_ID=...
   PAYPAL_ENVIRONMENT=sandbox
   APP_URL=https://your-app.example
   ```
4. In the PayPal app, add a webhook:
   - URL: `https://your-app.example/api/webhooks/paypal`
   - Events: `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.DENIED`, `PAYMENT.CAPTURE.REFUNDED`
   - Copy the generated **Webhook ID** into `PAYPAL_WEBHOOK_ID`.
5. Create or use a **Personal** sandbox account (the buyer). Its email/password are used on the PayPal approval page. Do not use real PayPal credentials.

### Implemented flow

```text
create payment row (pending)
  -> PayPal Orders v2 create order (USD, capture intent)
  -> redirect to PayPal approval page (sandbox buyer)
  -> return to /portal/payments/:id?status=success
  -> POST /api/payments/:id/sync
       -> GET order; if APPROVED, POST /capture
       -> validate amount and currency == USD
       -> mark payment succeeded; store order ID + capture ID
       -> allocate payment to open charges FIFO
       -> send receipt email
  -> optional webhook PAYMENT.CAPTURE.COMPLETED also completes idempotently
```

Refunds:

```text
broker clicks Refund $X after cancellation
  -> POST /api/policies/:id/refunds
  -> PayPal POST /v2/payments/captures/:captureId/refund
  -> store PayPal refund ID + status
  -> refund row appears separately on the statement
```

The customer sees the provider status (`pending`, `succeeded`, `failed`) and the policy statement updates only when the provider confirms.

### Evidence to capture

- **Broker → Integrations → Provider event log**: `order.created`, `order.verified`, `payment.succeeded`, `refund.created`, plus inbound webhook events.
- **PayPal Developer Dashboard → Sandbox → Transactions** for the same order/capture/refund IDs.
- **Sandbox buyer account activity** showing the mock payment.
- Screenshots in `docs/evidence/screenshots/` and the exported JSON from **Integrations → Export event log**.

### Test path

1. Open the Brightleaf policy (`HRB-2026-1042`) as the broker.
2. Collect the $23.02 correction via PayPal.
3. On the PayPal sandbox page, sign in with the personal sandbox buyer account and approve.
4. Return to Harbor; the payment page captures the order and shows **succeeded** with the capture ID.
5. As the broker, cancel the policy (e.g. Dec 31, 2026) and issue the refund.
6. Confirm the refund record and the PayPal sandbox activity.

> If PayPal credentials are absent, the same path uses Harbor’s simulated checkout. The integration page shows **Simulated**, and seeded events are labeled `demo`.

## Email: Resend or Ethereal

### Resend setup

1. Create a Resend account and API key.
2. Set:
   ```bash
   RESEND_API_KEY=re_...
   EMAIL_FROM=Harbor Insurance <notifications@your-verified-domain>
   EMAIL_TO_OVERRIDE=you@example.com   # optional, useful for sandbox evidence
   ```

If `RESEND_API_KEY` is absent and `EMAIL_PROVIDER` is not `simulated`, the app uses **Ethereal Email**, a test SMTP service. It creates a disposable test account automatically, sends the rendered message, and stores the Ethereal preview URL on the email record. This is a real external sandbox; no message reaches a real recipient. The in-app event log records `ethereal.email.sent` with the message ID and preview URL.
3. `EMAIL_TO_OVERRIDE` sends every message to one inbox you control while the app retains the original recipient in its own record. This is useful when using Resend’s shared `onboarding@resend.dev` sender, which only delivers to the account owner.
4. Trigger a policy action (issue, endorsement, correction, payment, cancellation, refund) and open the message from the policy page or **Integrations → Recent messages**.

### Implemented templates

- Policy issued
- Payment receipt
- Endorsement added
- Effective-date correction (shows original, revised, and delta)
- Cancellation (earned premium and refund/balance)
- Refund issued

Each email row stores status (`sent`, `simulated`, `failed`), provider ID, recipient, timestamp, and the rendered HTML. Emails are retained in the app even when delivery fails, so the reviewer can inspect the customer-facing message.

## Sandbox vs simulated

A component is **live sandbox** only when the corresponding credentials are present:

- PayPal: `PAYPAL_CLIENT_ID` + `PAYPAL_CLIENT_SECRET`
- Email: `RESEND_API_KEY`, or the automatic Ethereal test SMTP fallback

The integration page derives the badges from these variables; it does not claim a service is live unless credentials are configured. Seeded demo transactions use `provider = demo` and are labeled **demo / simulated** in every statement and event row.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Payment page stays pending | The return URL may not have reached the app; press the sync/poller or open the payment page again. In sandbox, confirm the buyer approved the order. |
| PayPal capture fails | Confirm the order is in `APPROVED` state, the app credentials are sandbox, and the order amount/currency matches the stored payment. |
| Webhook shows `unverified` | `PAYPAL_WEBHOOK_ID` must be the ID of the webhook configured in the same PayPal app; the app records the event even when verification is unavailable so it can be investigated. |
| Email failed | If using Resend, the shared sender only delivers to the account owner; set `EMAIL_TO_OVERRIDE` or verify a sending domain. If using Ethereal, check outbound SMTP access. |
| PayPal not live in UI | Credentials are missing or `PAYPAL_ENVIRONMENT` is not `sandbox`. The app deliberately refuses live mode. |

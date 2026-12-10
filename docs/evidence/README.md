# Evidence index

## Screenshots

| File | What it shows |
| --- | --- |
| `screenshots/00-login.png` | Login with one-click broker and policyholder demo accounts |
| `screenshots/01-broker-dashboard.png` | Broker overview, policy book, outstanding balance, integration status |
| `screenshots/02-policy-overview.png` | Brightleaf scenario policy with base and cyber coverage |
| `screenshots/03-correction-calculation.png` | Stored correction calculation: 257 days vs 264 days, $844.93 → $867.95, +$23.02 |
| `screenshots/04-policy-statement.png` | Running statement with original charge, payment, correction, and balance |
| `screenshots/05-integrations.png` | Flutterwave and email integration status plus provider event log |
| `screenshots/06-policyholder-portal.png` | Policyholder view with coverage and amount due |
| `screenshots/07-email-preview.png` | Customer-facing email retained in the app |
| `screenshots/08-ethereal-inbox.png` | Ethereal Email test SMTP inbox receiving the same message |
| `screenshots/09-flutterwave-payment.png` | Live Flutterwave sandbox payment succeeded with the provider event log |
| `screenshots/10-cancellation-preview.png` | Pro-rata cancellation preview: $2,195.59 earned, $3,502.36 refund due |
| `screenshots/11-refund-record.png` | Refund record after cancellation |

## Provider event log

`flutterwave-live-events.json` is the exported event log from the live Flutterwave sandbox run (payment, webhook, cancellation, refund). `harbor-integration-events.json` is the clean seeded snapshot. They contain:

- environment/mode for Flutterwave and email
- outbound Payment/Email API events
- inbound webhook events (when configured)
- external provider IDs, timestamps, statuses, and redacted payloads
- seeded `demo` events clearly labeled

## Live vs simulated (current build)

- **Email:** live external sandbox via Ethereal Email test SMTP. The screenshot shows the message in the Ethereal inbox and the app stores the preview URL.
- **Payments:** live **Flutterwave sandbox** (USD). `flutterwave-live-events.json` and `screenshots/09-flutterwave-payment.png` show a real test-mode $23.02 payment and its `charge.completed` webhook. The Flutterwave test wallet had no balance, so the refund endpoint returned “Insufficient Wallet Balance”; the app records a clearly labeled simulated refund fallback (`refund.simulated`) and the demo remainder, completing the cancellation workflow without pretending a bank refund occurred.
- The final app state is reset to the seeded scenario: Brightleaf active with $23.02 due, Juniper active, Redwood pending, Atlas cancelled with a demo refund.

## Demo video

`harbor-demo.mp4` — screen recording of the broker and policyholder workflows. See `docs/DEMO_SCRIPT.md` for the spoken track.

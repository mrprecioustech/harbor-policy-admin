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

## Provider event log

`harbor-integration-events.json` is the exported **Broker → Integrations → Export event log** payload. It contains:

- environment/mode for Flutterwave and email
- outbound Payment/Email API events
- inbound webhook events (when configured)
- external provider IDs, timestamps, statuses, and redacted payloads
- seeded `demo` events clearly labeled

## Live vs simulated (current build)

- **Email:** live external sandbox via Ethereal Email test SMTP. The screenshot shows the message in the Ethereal inbox and the app stores the preview URL.
- **Payments:** simulated fallback until Flutterwave sandbox credentials are supplied. The integration page and exported JSON say `mode: simulated`; no row claims a live Flutterwave transaction.
- If Flutterwave credentials are added, the same event log will show `order.created`, `order.verified`, `payment.succeeded`, and `refund.created` with Flutterwave order/capture/refund IDs.

## Demo video

`harbor-demo.mp4` — screen recording of the broker and policyholder workflows. See `docs/DEMO_SCRIPT.md` for the spoken track.

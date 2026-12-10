# Submission checklist

**Track 1 — Policy administration**

## 1. Deployed app

- **URL:** https://harbor-policy-admin.vercel.app
- **Health check:** open `/login`; the demo accounts are visible.
- The app seeds itself on first request against the configured libSQL/Turso database.
- Flutterwave/email modes are shown on **Broker → Integrations**; anything not configured is clearly labeled simulated.

## 2. Demo credentials for both roles

| Role | Email | Password | What they can do |
| --- | --- | --- | --- |
| Broker | `broker@harbor.test` | `trial2026` | Issue, add coverage, correct dates, collect, cancel, refund, view integration evidence |
| Policyholder | `maria@brightleaf.test` | `trial2026` | View Brightleaf coverage/statement, pay, inspect calculations and messages |

Other seeded policyholders (all use `trial2026`):

- `noah@juniperdesign.test` — paid after a failed attempt
- `dana@redwoodlandscape.test` — open balance with a pending payment
- `priya@atlasmetalworks.test` — cancelled with a completed refund

The broker can also use **Customer view** on any policy to see the exact portal experience without logging out.

## 3. Repository

- **URL:** https://github.com/mrprecioustech/harbor-policy-admin
- Contains:
  - `README.md` — run/deploy instructions and live-vs-simulated status
  - `DECISIONS.md` — dated decision log
  - `docs/PRICING.md` — pricing, day-count, correction, cancellation rules
  - `docs/INTEGRATIONS.md` — Flutterwave/email sandbox setup and evidence
  - `docs/DEMO_SCRIPT.md` — five-minute demo and debrief answers
  - `docs/evidence/` — screenshots, event log exports, video

## 4. Video

- **URL:** https://github.com/mrprecioustech/harbor-policy-admin/blob/main/docs/evidence/harbor-demo.mp4
- **Local file:** `docs/evidence/harbor-demo.mp4` (4:11, narrated)
- Length target: 4–5 minutes.
- Script: `docs/DEMO_SCRIPT.md`.
- Shows: broker login, scenario policy, correction calculation, statement trace, payment, customer view, cancellation/refund, integration evidence.

## 5. Sandbox evidence

- In-app: **Broker → Integrations → Provider event log** and **Export event log**.
- Exported JSON: `docs/evidence/harbor-integration-events.json` (clean seeded snapshot) and `docs/evidence/flutterwave-live-events.json` (live payment/webhook/cancellation/refund run).
- Live email evidence: `docs/evidence/screenshots/08-ethereal-inbox.png` and the Ethereal preview link stored on the email row.
- Screenshots: `docs/evidence/screenshots/`.
- Flutterwave sandbox: live $23.02 test payment, `charge.completed` webhook, cancellation preview, and refund record in `screenshots/09`–`11`. The test wallet had no balance, so the refund fallback is explicitly labeled simulated; this is documented in `docs/INTEGRATIONS.md`.
- Email: message rows and provider IDs visible in the app; Ethereal previews or Resend dashboard show the sent messages.

## Final check

- [ ] Deployed URL opens without local setup
- [ ] Both roles sign in
- [ ] Scenario policy shows original $844.93 charge and +$23.02 correction
- [ ] Correction calculation opens and shows 257 vs 264 days
- [ ] Payment succeeds or fails with visible provider status
- [ ] Customer sees coverage, statement, and correction explanation
- [ ] Cancellation preview and refund work
- [ ] Integration page distinguishes live sandbox vs simulated
- [ ] Event log export includes external provider IDs
- [ ] Decision log and track are in the repository
- [ ] Video is under five minutes
- [ ] No real secrets are committed

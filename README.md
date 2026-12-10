# Harbor — commercial policy administration

**Corgi work trial · Track 1 · Policy administration**

Harbor is a two-role platform for issuing and servicing a commercial general liability (CGL) policy. A broker can issue a policy, add coverage mid-term, correct an effective date, cancel with a pro-rata refund, and trace every amount. A policyholder can see coverage, understand every charge, pay in a sandbox, and download a statement.

The repository includes the working app, a dated decision log (`DECISIONS.md`), pricing assumptions (`docs/PRICING.md`), integration evidence (`docs/INTEGRATIONS.md`), a five-minute demo script (`docs/DEMO_SCRIPT.md`), and test coverage for the money math.

## Demo

- **App:** https://harbor-policy-admin.vercel.app
- **Broker:** `broker@harbor.test` / `trial2026`
- **Policyholder:** `maria@brightleaf.test` / `trial2026`
- **Scenario policy:** `HRB-2026-1042` — Brightleaf Coffee Co.

Both accounts are fictional. Payments run against the **Flutterwave Sandbox** when credentials are configured, otherwise against a clearly labeled simulated checkout. Email runs through **Resend** when configured, otherwise through an **Ethereal Email test SMTP** inbox with preview URLs. A fully simulated mode is also available. The app never accepts live payment credentials.

## What the app does

1. **Issue** a CGL policy for a fictional customer with coverage, term, limits, deductible, and a priced premium. The calculation is stored with the transaction.
2. **Collect** the premium through Flutterwave v3 hosted checkout in test mode (or the simulated fallback), with **pending / succeeded / failed** states.
3. **Add coverage** mid-term. The add-on premium is prorated from the effective date through the policy expiration date.
4. **Correct** a coverage effective date. The original charge stays on the statement; the correction posts a separate, linked ledger line for the difference.
5. **Cancel** with a documented pro-rata rule. The earned premium is calculated from the cancellation date and any refundable credit can be refunded to the original sandbox payment.
6. **Reconcile** with a running statement for both roles. Every charge links to its action and stored calculation; every payment/refund links to a provider record.

### The review scenario, seeded

Brightleaf Coffee Co. has a 12-month CGL policy from **Aug 1, 2026 to Jul 31, 2027**.

- Base premium **$4,830.00** paid on Aug 1.
- Cyber liability endorsement recorded effective **Nov 17, 2026**, prorated for **257 days** = **$844.93**, paid Nov 17.
- On **Dec 8** the broker corrects the effective date to **Nov 10, 2026** (the signed form showed an earlier start). The revised 264-day premium is **$867.95**, so the correction adds **$23.02**.
- The original $844.93 line, the $23.02 correction line, and the payment records all remain visible. The customer sees the same explanation and owes the revised balance.

> The seeded history is marked **demo / simulated**. New actions use the configured sandbox provider.

## Demo assets

- **Video (4:11):** [docs/evidence/harbor-demo.mp4](docs/evidence/harbor-demo.mp4) — narrated broker + policyholder walkthrough. The video records the simulated fallback; live Flutterwave sandbox evidence is in screenshots 09–11.
- **Screenshots and event export:** [docs/evidence](docs/evidence/README.md)
- **Scenario calculation:** [docs/PRICING.md](docs/PRICING.md#3-the-review-scenario)
- **Sandbox setup and live/simulated status:** [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md)

## Architecture

- **Next.js 16** (App Router, React 19, TypeScript) with Tailwind CSS 4.
- **Server-rendered pages** for both roles and **route handlers** for money-moving actions.
- **SQLite/libSQL** through `@libsql/client` + Drizzle ORM. Local development uses `./data/harbor.db`; production uses **Turso** (`TURSO_DATABASE_URL`).
- **Signed HTTP-only cookie sessions** with `jose`; passwords hashed with bcrypt.
- **Append-only financial model:** charges, payments, refunds, allocations, transactions, and provider events. Balances are derived, never stored as a mutable number.
- **Flutterwave sandbox:** initialize hosted payment → verify by reference on return or webhook → refunds by transaction ID.
- **Email:** Resend when configured, with Ethereal Email test SMTP as the live sandbox fallback. Policy issued, payment, endorsement, correction, cancellation, and refund messages are retained with provider IDs and preview links.
- **No live charges:** the Flutterwave adapter only accepts `FLWSECK_TEST-` keys, validates the USD amount, and refuses live keys. The integration page shows exactly which services are live vs simulated.

### Money model

```text
balance = sum(charges) − sum(successful payments) + sum(successful refunds)
amount due = max(0, balance)
account credit = max(0, −balance)
```

- A **charge** is positive (amount due) or negative (credit). A correction is a new charge; it never edits the original.
- A **payment** is created as `pending`, then `succeeded` or `failed`. Only succeeded payments affect the balance.
- A **refund** is a separate record linked to the cancellation and to the original Flutterwave transaction. Succeeded refunds move a credit balance back to zero.
- Payments and credits are allocated to open charges FIFO for traceability. Unapplied amounts remain visible as account credit.
- Pending provider payments are shown separately and do not reduce the balance until confirmed.

## Run locally

```bash
npm install
cp .env.example .env.local
# fill in optional Flutterwave/Resend sandbox credentials; leave them blank to use simulation
npm run dev
```

Open `http://localhost:3000`. The database and demo data are created automatically in `./data/harbor.db` on the first request.

Useful commands:

```bash
npm test        # calculation tests (base, endorsement, correction, cancellation)
npm run lint
npm run build
npm run db:reset # remove the local database and reseed on next request
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Public origin used in payment return URLs and emails |
| `SESSION_SECRET` | Long random string for session cookies |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave test secret key (`FLWSECK_TEST-…`) |
| `FLUTTERWAVE_HASH` | Secret hash configured on the Flutterwave webhook |
| `FLUTTERWAVE_PUBLIC_KEY` | Optional test public key for future inline checkout |
| `RESEND_API_KEY` | Resend API key (optional if using Ethereal) |
| `EMAIL_PROVIDER` | `ethereal` (default) or `simulated` when Resend is absent |
| `EMAIL_FROM` | Verified Resend sender |
| `EMAIL_TO_OVERRIDE` | Optional single inbox for sandbox email delivery evidence |
| `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` | Hosted libSQL for deployment |

See `docs/INTEGRATIONS.md` for the exact sandbox setup and evidence steps.

## Deployment

The app is deployable to Vercel with Turso:

1. Create a Turso database and token.
2. Import this repository into Vercel.
3. Add the environment variables above (`APP_URL` = the Vercel URL).
4. Set the Flutterwave webhook to `https://<your-domain>/api/webhooks/flutterwave`, choose a secret hash, and save it as `FLUTTERWAVE_HASH`.
5. Run a test payment and refund; export the provider event log from **Integrations**.

The schema and demo seed are created automatically on first request, so no migration step is required for this trial.

## Scope and what I left out

Deliberately omitted: claims, renewals, policy documents/e-signature, broker commissions, taxes and policy fees, partial/multi-policy payments, endorsement approval workflows, and a real customer invitation flow. A production version would add magic-link invitations, role permissions and MFA, an immutable double-entry journal export, policy document generation/e-signature, renewal and claims modules, and a webhook retry/replay queue. See `DECISIONS.md` and `docs/PRICING.md` for the judgment calls behind the build.

## Repository map

```text
src/app/broker       broker workspace (overview, policies, customers, integrations)
src/app/portal       policyholder portal (coverage, statement, payments)
src/app/api          auth, policy actions, payments, refunds, webhooks, exports
src/lib/calc.ts      pure pricing/correction/cancellation math + tests
src/lib/policy-service.ts  financial workflow and ledger queries
src/lib/integrations.ts    Flutterwave sandbox + email adapters and event log
src/db               Drizzle schema, DDL, deterministic demo seed
docs                 pricing, integrations, demo script, evidence
```

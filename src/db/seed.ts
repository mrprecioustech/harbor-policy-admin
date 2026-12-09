import { hashSync } from "bcryptjs";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";
import {
  quoteCancellation,
  quoteCorrection,
  quoteEndorsement,
  quotePolicyBase,
} from "../lib/calc";
import { formatDate } from "../lib/dates";
import { formatMoney } from "../lib/money";

type SeedDb = LibSQLDatabase<typeof schema>;

const DEMO_PASSWORD = "trial2026";

function emailHtml(input: {
  eyebrow: string;
  title: string;
  body: string;
  rows?: Array<[string, string]>;
  footnote?: string;
}) {
  const rows = (input.rows ?? [])
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:8px 0;color:#68736d;font-size:13px;">${label}</td>
          <td style="padding:8px 0;color:#15221e;font-size:13px;text-align:right;font-weight:600;">${value}</td>
        </tr>`,
    )
    .join("");
  return `<!doctype html><html><body style="margin:0;background:#f3efe6;font-family:Inter,Arial,sans-serif;padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf9f4;border:1px solid #e1dccf;border-radius:18px;overflow:hidden;">
        <tr><td style="background:#0d3b31;padding:22px 28px;color:#fbf9f4;">
          <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#c9dbd3;">Harbor Insurance</div>
          <div style="font-family:Georgia,serif;font-size:26px;margin-top:8px;">${input.title}</div>
        </td></tr>
        <tr><td style="padding:28px;">
          <div style="font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:#c97c1e;font-weight:700;">${input.eyebrow}</div>
          <p style="font-size:15px;line-height:1.7;color:#3f4b45;margin:14px 0 22px;">${input.body}</p>
          <table role="presentation" width="100%" style="border-top:1px solid #e1dccf;border-bottom:1px solid #e1dccf;">${rows}</table>
          <p style="font-size:12px;line-height:1.6;color:#68736d;margin:22px 0 0;">${input.footnote ?? "This is a demo message generated with fictional customer data. No real policy is in force."}</p>
        </td></tr>
        <tr><td style="padding:16px 28px;background:#f3efe6;color:#68736d;font-size:11px;">Harbor Insurance · 400 Market Street, Portland, OR · USD</td></tr>
      </table>
    </td></tr></table>
  </body></html>`;
}

export async function seedDemoData(db: SeedDb): Promise<void> {
  const existing = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  if (existing.length > 0) return;

  const passwordHash = hashSync(DEMO_PASSWORD, 10);
  const now = "2026-12-08T15:00:00.000Z";

  await db.insert(schema.customers).values([
    {
      id: "cus_brightleaf",
      name: "Brightleaf Coffee Co.",
      contactName: "Maria Alvarez",
      email: "maria@brightleaf.test",
      phone: "(503) 555-0142",
      industryCode: "cafe",
      annualRevenueCents: 120_000_000,
      addressLine1: "814 SE Alder Street",
      city: "Portland",
      state: "OR",
      postalCode: "97214",
      createdAt: "2026-07-28T18:20:00.000Z",
    },
    {
      id: "cus_juniper",
      name: "Juniper Design Studio",
      contactName: "Noah Kim",
      email: "noah@juniperdesign.test",
      phone: "(415) 555-0188",
      industryCode: "consulting",
      annualRevenueCents: 85_000_000,
      addressLine1: "1201 Valencia Street, Suite 4",
      city: "San Francisco",
      state: "CA",
      postalCode: "94110",
      createdAt: "2026-02-20T17:10:00.000Z",
    },
    {
      id: "cus_redwood",
      name: "Redwood Landscape Co.",
      contactName: "Dana Whitfield",
      email: "dana@redwoodlandscape.test",
      phone: "(503) 555-0119",
      industryCode: "landscaping",
      annualRevenueCents: 240_000_000,
      addressLine1: "2205 Commercial Street SE",
      city: "Salem",
      state: "OR",
      postalCode: "97302",
      createdAt: "2026-08-21T16:40:00.000Z",
    },
    {
      id: "cus_atlas",
      name: "Atlas Metalworks LLC",
      contactName: "Priya Raman",
      email: "priya@atlasmetalworks.test",
      phone: "(206) 555-0164",
      industryCode: "manufacturing",
      annualRevenueCents: 320_000_000,
      addressLine1: "4410 1st Avenue South",
      city: "Seattle",
      state: "WA",
      postalCode: "98134",
      createdAt: "2025-12-18T19:00:00.000Z",
    },
  ]);

  await db.insert(schema.users).values([
    {
      id: "usr_broker",
      email: "broker@harbor.test",
      passwordHash,
      name: "Alex Morgan",
      role: "broker",
      customerId: null,
      createdAt: now,
    },
    {
      id: "usr_maria",
      email: "maria@brightleaf.test",
      passwordHash,
      name: "Maria Alvarez",
      role: "policyholder",
      customerId: "cus_brightleaf",
      createdAt: "2026-07-28T18:22:00.000Z",
    },
    {
      id: "usr_noah",
      email: "noah@juniperdesign.test",
      passwordHash,
      name: "Noah Kim",
      role: "policyholder",
      customerId: "cus_juniper",
      createdAt: "2026-02-20T17:12:00.000Z",
    },
    {
      id: "usr_dana",
      email: "dana@redwoodlandscape.test",
      passwordHash,
      name: "Dana Whitfield",
      role: "policyholder",
      customerId: "cus_redwood",
      createdAt: "2026-08-21T16:42:00.000Z",
    },
    {
      id: "usr_priya",
      email: "priya@atlasmetalworks.test",
      passwordHash,
      name: "Priya Raman",
      role: "policyholder",
      customerId: "cus_atlas",
      createdAt: "2025-12-18T19:02:00.000Z",
    },
  ]);

  // ---------------------------------------------------------------------------
  // Brightleaf Coffee Co. — the scenario policy
  // ---------------------------------------------------------------------------
  const brightStart = "2026-08-01";
  const brightEnd = "2027-07-31";
  const brightBase = quotePolicyBase({
    industryCode: "cafe",
    annualRevenueCents: 120_000_000,
    limitCode: "1m2m",
    startDate: brightStart,
    endDate: brightEnd,
  });
  const brightEndorsement = quoteEndorsement("cyber", "2026-11-17", brightStart, brightEnd);
  const brightCorrection = quoteCorrection({
    addOnCode: "cyber",
    originalEffectiveDate: "2026-11-17",
    correctedEffectiveDate: "2026-11-10",
    policyEndDate: brightEnd,
    alreadyChargedCents: brightEndorsement.premiumCents,
  });

  await db.insert(schema.policies).values({
    id: "pol_brightleaf",
    policyNumber: "HRB-2026-1042",
    customerId: "cus_brightleaf",
    productCode: "CGL",
    status: "active",
    startDate: brightStart,
    endDate: brightEnd,
    limitCode: "1m2m",
    deductibleCents: 100_000,
    baseAnnualPremiumCents: brightBase.baseAnnualPremiumCents,
    termPremiumCents: brightBase.termPremiumCents,
    ratingJson: JSON.stringify(brightBase.calculation),
    createdByUserId: "usr_broker",
    createdAt: "2026-08-01T15:55:00.000Z",
  });

  await db.insert(schema.transactions).values([
    {
      id: "txn_bright_issue",
      policyId: "pol_brightleaf",
      type: "issue",
      effectiveDate: brightStart,
      actorUserId: "usr_broker",
      summary: "Policy issued with $1M / $2M general liability limits.",
      calculationJson: JSON.stringify(brightBase.calculation),
      metadataJson: JSON.stringify({ limit: brightBase.limit.label }),
      createdAt: "2026-08-01T15:55:00.000Z",
    },
    {
      id: "txn_bright_endorse",
      policyId: "pol_brightleaf",
      type: "endorsement",
      effectiveDate: "2026-11-17",
      actorUserId: "usr_broker",
      summary: "Added cyber liability coverage for the remainder of the term.",
      calculationJson: JSON.stringify(brightEndorsement.calculation),
      metadataJson: JSON.stringify({
        coverageCode: "cyber",
        coverageName: "Cyber liability",
        coverageId: "cov_bright_cyber",
      }),
      createdAt: "2026-11-17T14:20:00.000Z",
    },
    {
      id: "txn_bright_correct",
      policyId: "pol_brightleaf",
      type: "correction",
      effectiveDate: "2026-11-10",
      actorUserId: "usr_broker",
      summary:
        "Corrected cyber liability effective date from Nov 17, 2026 to Nov 10, 2026.",
      calculationJson: JSON.stringify(brightCorrection.calculation),
      metadataJson: JSON.stringify({
        coverageCode: "cyber",
        coverageId: "cov_bright_cyber",
        originalEffectiveDate: "2026-11-17",
        correctedEffectiveDate: "2026-11-10",
        reason: "Signed endorsement form showed a Nov 10 effective date.",
      }),
      relatedTransactionId: "txn_bright_endorse",
      createdAt: "2026-12-08T09:40:00.000Z",
    },
  ]);

  await db.insert(schema.coverages).values({
    id: "cov_bright_cyber",
    policyId: "pol_brightleaf",
    code: "cyber",
    name: "Cyber liability",
    annualPremiumCents: 120_000,
    effectiveDate: "2026-11-10",
    originalEffectiveDate: "2026-11-17",
    status: "active",
    addedTransactionId: "txn_bright_endorse",
    createdAt: "2026-11-17T14:20:00.000Z",
  });

  await db.insert(schema.charges).values([
    {
      id: "chg_bright_base",
      policyId: "pol_brightleaf",
      transactionId: "txn_bright_issue",
      coverageId: null,
      kind: "premium",
      description: "General liability premium — Aug 1, 2026 to Jul 31, 2027",
      amountCents: brightBase.termPremiumCents,
      effectiveDate: brightStart,
      calculationJson: JSON.stringify(brightBase.calculation),
      createdAt: "2026-08-01T15:55:00.000Z",
    },
    {
      id: "chg_bright_cyber",
      policyId: "pol_brightleaf",
      transactionId: "txn_bright_endorse",
      coverageId: "cov_bright_cyber",
      kind: "endorsement",
      description: "Cyber liability — Nov 17, 2026 to Jul 31, 2027",
      amountCents: brightEndorsement.premiumCents,
      effectiveDate: "2026-11-17",
      calculationJson: JSON.stringify(brightEndorsement.calculation),
      createdAt: "2026-11-17T14:20:00.000Z",
    },
    {
      id: "chg_bright_cyber_corr",
      policyId: "pol_brightleaf",
      transactionId: "txn_bright_correct",
      coverageId: "cov_bright_cyber",
      kind: "correction",
      description: "Cyber liability effective-date correction (+7 days)",
      amountCents: brightCorrection.adjustmentCents,
      effectiveDate: "2026-11-10",
      calculationJson: JSON.stringify(brightCorrection.calculation),
      createdAt: "2026-12-08T09:40:00.000Z",
    },
  ]);

  await db.insert(schema.payments).values([
    {
      id: "pay_bright_base",
      policyId: "pol_brightleaf",
      amountCents: brightBase.termPremiumCents,
      status: "succeeded",
      provider: "demo",
      providerRef: "demo_ch_bf_base",
      providerPaymentIntent: "demo_pi_bf_base",
      checkoutUrl: null,
      description: "Policy premium — HRB-2026-1042",
      payerEmail: "maria@brightleaf.test",
      failureMessage: null,
      metadataJson: JSON.stringify({ seeded: true }),
      completedAt: "2026-08-01T16:04:00.000Z",
      createdAt: "2026-08-01T16:00:00.000Z",
    },
    {
      id: "pay_bright_cyber",
      policyId: "pol_brightleaf",
      amountCents: brightEndorsement.premiumCents,
      status: "succeeded",
      provider: "demo",
      providerRef: "demo_ch_bf_cyber",
      providerPaymentIntent: "demo_pi_bf_cyber",
      checkoutUrl: null,
      description: "Cyber liability endorsement — HRB-2026-1042",
      payerEmail: "maria@brightleaf.test",
      failureMessage: null,
      metadataJson: JSON.stringify({ seeded: true }),
      completedAt: "2026-11-17T14:27:00.000Z",
      createdAt: "2026-11-17T14:22:00.000Z",
    },
  ]);

  await db.insert(schema.allocations).values([
    {
      id: "alloc_bright_base",
      chargeId: "chg_bright_base",
      sourceType: "payment",
      sourceId: "pay_bright_base",
      amountCents: brightBase.termPremiumCents,
      createdAt: "2026-08-01T16:04:00.000Z",
    },
    {
      id: "alloc_bright_cyber",
      chargeId: "chg_bright_cyber",
      sourceType: "payment",
      sourceId: "pay_bright_cyber",
      amountCents: brightEndorsement.premiumCents,
      createdAt: "2026-11-17T14:27:00.000Z",
    },
  ]);

  // ---------------------------------------------------------------------------
  // Juniper Design Studio — paid after one failed test card
  // ---------------------------------------------------------------------------
  const juniperStart = "2026-03-01";
  const juniperEnd = "2027-02-28";
  const juniperBase = quotePolicyBase({
    industryCode: "consulting",
    annualRevenueCents: 85_000_000,
    limitCode: "1m2m",
    startDate: juniperStart,
    endDate: juniperEnd,
  });

  await db.insert(schema.policies).values({
    id: "pol_juniper",
    policyNumber: "HRB-2026-1038",
    customerId: "cus_juniper",
    productCode: "CGL",
    status: "active",
    startDate: juniperStart,
    endDate: juniperEnd,
    limitCode: "1m2m",
    deductibleCents: 50_000,
    baseAnnualPremiumCents: juniperBase.baseAnnualPremiumCents,
    termPremiumCents: juniperBase.termPremiumCents,
    ratingJson: JSON.stringify(juniperBase.calculation),
    createdByUserId: "usr_broker",
    createdAt: "2026-02-24T18:05:00.000Z",
  });
  await db.insert(schema.transactions).values({
    id: "txn_juniper_issue",
    policyId: "pol_juniper",
    type: "issue",
    effectiveDate: juniperStart,
    actorUserId: "usr_broker",
    summary: "Policy issued with $1M / $2M general liability limits.",
    calculationJson: JSON.stringify(juniperBase.calculation),
    metadataJson: null,
    createdAt: "2026-02-24T18:05:00.000Z",
  });
  await db.insert(schema.charges).values({
    id: "chg_juniper_base",
    policyId: "pol_juniper",
    transactionId: "txn_juniper_issue",
    coverageId: null,
    kind: "premium",
    description: "General liability premium — Mar 1, 2026 to Feb 28, 2027",
    amountCents: juniperBase.termPremiumCents,
    effectiveDate: juniperStart,
    calculationJson: JSON.stringify(juniperBase.calculation),
    createdAt: "2026-02-24T18:05:00.000Z",
  });
  await db.insert(schema.payments).values([
    {
      id: "pay_juniper_fail",
      policyId: "pol_juniper",
      amountCents: juniperBase.termPremiumCents,
      status: "failed",
      provider: "demo",
      providerRef: "demo_ch_jn_fail",
      providerPaymentIntent: null,
      checkoutUrl: null,
      description: "Policy premium — HRB-2026-1038",
      payerEmail: "noah@juniperdesign.test",
      failureMessage: "Card declined · test card 4000 0000 0000 0002",
      metadataJson: JSON.stringify({ seeded: true }),
      completedAt: "2026-03-01T17:02:00.000Z",
      createdAt: "2026-03-01T17:00:00.000Z",
    },
    {
      id: "pay_juniper_base",
      policyId: "pol_juniper",
      amountCents: juniperBase.termPremiumCents,
      status: "succeeded",
      provider: "demo",
      providerRef: "demo_ch_jn_base",
      providerPaymentIntent: "demo_pi_jn_base",
      checkoutUrl: null,
      description: "Policy premium — HRB-2026-1038",
      payerEmail: "noah@juniperdesign.test",
      failureMessage: null,
      metadataJson: JSON.stringify({ seeded: true }),
      completedAt: "2026-03-01T17:08:00.000Z",
      createdAt: "2026-03-01T17:06:00.000Z",
    },
  ]);
  await db.insert(schema.allocations).values({
    id: "alloc_juniper_base",
    chargeId: "chg_juniper_base",
    sourceType: "payment",
    sourceId: "pay_juniper_base",
    amountCents: juniperBase.termPremiumCents,
    createdAt: "2026-03-01T17:08:00.000Z",
  });

  // ---------------------------------------------------------------------------
  // Redwood Landscape Co. — open balance with a pending payment
  // ---------------------------------------------------------------------------
  const redwoodStart = "2026-09-01";
  const redwoodEnd = "2027-08-31";
  const redwoodBase = quotePolicyBase({
    industryCode: "landscaping",
    annualRevenueCents: 240_000_000,
    limitCode: "1m2m",
    startDate: redwoodStart,
    endDate: redwoodEnd,
  });

  await db.insert(schema.policies).values({
    id: "pol_redwood",
    policyNumber: "HRB-2026-1051",
    customerId: "cus_redwood",
    productCode: "CGL",
    status: "active",
    startDate: redwoodStart,
    endDate: redwoodEnd,
    limitCode: "1m2m",
    deductibleCents: 250_000,
    baseAnnualPremiumCents: redwoodBase.baseAnnualPremiumCents,
    termPremiumCents: redwoodBase.termPremiumCents,
    ratingJson: JSON.stringify(redwoodBase.calculation),
    createdByUserId: "usr_broker",
    createdAt: "2026-08-25T19:20:00.000Z",
  });
  await db.insert(schema.transactions).values({
    id: "txn_redwood_issue",
    policyId: "pol_redwood",
    type: "issue",
    effectiveDate: redwoodStart,
    actorUserId: "usr_broker",
    summary: "Policy issued with $1M / $2M general liability limits.",
    calculationJson: JSON.stringify(redwoodBase.calculation),
    metadataJson: null,
    createdAt: "2026-08-25T19:20:00.000Z",
  });
  await db.insert(schema.charges).values({
    id: "chg_redwood_base",
    policyId: "pol_redwood",
    transactionId: "txn_redwood_issue",
    coverageId: null,
    kind: "premium",
    description: "General liability premium — Sep 1, 2026 to Aug 31, 2027",
    amountCents: redwoodBase.termPremiumCents,
    effectiveDate: redwoodStart,
    calculationJson: JSON.stringify(redwoodBase.calculation),
    createdAt: "2026-08-25T19:20:00.000Z",
  });
  await db.insert(schema.payments).values({
    id: "pay_redwood_pending",
    policyId: "pol_redwood",
    amountCents: redwoodBase.termPremiumCents,
    status: "pending",
    provider: "demo",
    providerRef: "demo_ch_rw_pending",
    providerPaymentIntent: null,
    checkoutUrl: null,
    description: "Policy premium — HRB-2026-1051",
    payerEmail: "dana@redwoodlandscape.test",
    failureMessage: null,
    metadataJson: JSON.stringify({ seeded: true }),
    completedAt: null,
    createdAt: "2026-12-06T21:15:00.000Z",
  });

  // ---------------------------------------------------------------------------
  // Atlas Metalworks — cancelled mid-term with a refund
  // ---------------------------------------------------------------------------
  const atlasStart = "2026-01-01";
  const atlasEnd = "2026-12-31";
  const atlasBase = quotePolicyBase({
    industryCode: "manufacturing",
    annualRevenueCents: 320_000_000,
    limitCode: "1m2m",
    startDate: atlasStart,
    endDate: atlasEnd,
  });
  const atlasCancelDate = "2026-10-31";
  const atlasCancel = quoteCancellation({
    startDate: atlasStart,
    endDate: atlasEnd,
    termPremiumCents: atlasBase.termPremiumCents,
    cancellationDate: atlasCancelDate,
    coverages: [],
    charges: [{ kind: "premium", amountCents: atlasBase.termPremiumCents }],
    paymentsReceivedCents: atlasBase.termPremiumCents,
  });

  await db.insert(schema.policies).values({
    id: "pol_atlas",
    policyNumber: "HRB-2025-0987",
    customerId: "cus_atlas",
    productCode: "CGL",
    status: "cancelled",
    startDate: atlasStart,
    endDate: atlasEnd,
    limitCode: "1m2m",
    deductibleCents: 250_000,
    baseAnnualPremiumCents: atlasBase.baseAnnualPremiumCents,
    termPremiumCents: atlasBase.termPremiumCents,
    ratingJson: JSON.stringify(atlasBase.calculation),
    createdByUserId: "usr_broker",
    cancelledAt: "2026-11-02T16:30:00.000Z",
    cancellationDate: atlasCancelDate,
    cancellationReason: "Business sold its metalworks division.",
    createdAt: "2025-12-20T18:30:00.000Z",
  });
  await db.insert(schema.transactions).values([
    {
      id: "txn_atlas_issue",
      policyId: "pol_atlas",
      type: "issue",
      effectiveDate: atlasStart,
      actorUserId: "usr_broker",
      summary: "Policy issued with $1M / $2M general liability limits.",
      calculationJson: JSON.stringify(atlasBase.calculation),
      metadataJson: null,
      createdAt: "2025-12-20T18:30:00.000Z",
    },
    {
      id: "txn_atlas_cancel",
      policyId: "pol_atlas",
      type: "cancellation",
      effectiveDate: atlasCancelDate,
      actorUserId: "usr_broker",
      summary: "Policy cancelled effective Oct 31, 2026 — business sold its metalworks division.",
      calculationJson: JSON.stringify(atlasCancel.calculation),
      metadataJson: JSON.stringify({ reason: "Business sold its metalworks division." }),
      createdAt: "2026-11-02T16:30:00.000Z",
    },
  ]);
  await db.insert(schema.charges).values([
    {
      id: "chg_atlas_base",
      policyId: "pol_atlas",
      transactionId: "txn_atlas_issue",
      coverageId: null,
      kind: "premium",
      description: "General liability premium — Jan 1, 2026 to Dec 31, 2026",
      amountCents: atlasBase.termPremiumCents,
      effectiveDate: atlasStart,
      calculationJson: JSON.stringify(atlasBase.calculation),
      createdAt: "2025-12-20T18:30:00.000Z",
    },
    {
      id: "chg_atlas_cancel",
      policyId: "pol_atlas",
      transactionId: "txn_atlas_cancel",
      coverageId: null,
      kind: "cancellation",
      description: "Cancellation adjustment — pro-rata earned premium through Oct 31, 2026",
      amountCents: atlasCancel.adjustmentCents,
      effectiveDate: atlasCancelDate,
      calculationJson: JSON.stringify(atlasCancel.calculation),
      createdAt: "2026-11-02T16:30:00.000Z",
    },
  ]);
  await db.insert(schema.payments).values({
    id: "pay_atlas_base",
    policyId: "pol_atlas",
    amountCents: atlasBase.termPremiumCents,
    status: "succeeded",
    provider: "demo",
    providerRef: "demo_ch_at_base",
    providerPaymentIntent: "demo_pi_at_base",
    checkoutUrl: null,
    description: "Policy premium — HRB-2025-0987",
    payerEmail: "priya@atlasmetalworks.test",
    failureMessage: null,
    metadataJson: JSON.stringify({ seeded: true }),
    completedAt: "2025-12-22T17:15:00.000Z",
    createdAt: "2025-12-22T17:10:00.000Z",
  });
  await db.insert(schema.allocations).values({
    id: "alloc_atlas_base",
    chargeId: "chg_atlas_base",
    sourceType: "payment",
    sourceId: "pay_atlas_base",
    amountCents: atlasBase.termPremiumCents,
    createdAt: "2025-12-22T17:15:00.000Z",
  });
  await db.insert(schema.refunds).values({
    id: "ref_atlas_cancel",
    policyId: "pol_atlas",
    transactionId: "txn_atlas_cancel",
    amountCents: atlasCancel.refundDueCents,
    status: "succeeded",
    provider: "demo",
    providerRef: "demo_re_at_cancel",
    reason: "Pro-rata refund for cancellation effective Oct 31, 2026.",
    paymentIdsJson: JSON.stringify(["pay_atlas_base"]),
    completedAt: "2026-11-03T15:10:00.000Z",
    createdAt: "2026-11-02T16:32:00.000Z",
  });

  // ---------------------------------------------------------------------------
  // Email history (simulated in the seeded ledger)
  // ---------------------------------------------------------------------------
  const emailRows: Array<typeof schema.emails.$inferInsert> = [
    {
      id: "eml_bright_issue",
      policyId: "pol_brightleaf",
      customerId: "cus_brightleaf",
      toEmail: "maria@brightleaf.test",
      subject: "Your general liability policy is active",
      template: "policy_issued",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Policy issued",
        title: "You're covered, Maria.",
        body: "Your general liability policy is active. Here are the details we have on file.",
        rows: [
          ["Policy", "HRB-2026-1042"],
          ["Term", "Aug 1, 2026 – Jul 31, 2027"],
          ["Premium", formatMoney(brightBase.termPremiumCents)],
        ],
      }),
      error: null,
      sentAt: "2026-08-01T16:06:00.000Z",
      createdAt: "2026-08-01T16:06:00.000Z",
    },
    {
      id: "eml_bright_cyber",
      policyId: "pol_brightleaf",
      customerId: "cus_brightleaf",
      toEmail: "maria@brightleaf.test",
      subject: "Cyber liability coverage added to HRB-2026-1042",
      template: "endorsement_added",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Coverage added",
        title: "Cyber liability is now in force.",
        body: "We added cyber liability coverage to your policy. The prorated premium is shown below.",
        rows: [
          ["Effective", "Nov 17, 2026"],
          ["Coverage through", "Jul 31, 2027"],
          ["Additional premium", formatMoney(brightEndorsement.premiumCents)],
        ],
      }),
      error: null,
      sentAt: "2026-11-17T14:28:00.000Z",
      createdAt: "2026-11-17T14:28:00.000Z",
    },
    {
      id: "eml_bright_correct",
      policyId: "pol_brightleaf",
      customerId: "cus_brightleaf",
      toEmail: "maria@brightleaf.test",
      subject: "A correction was made to your cyber liability coverage",
      template: "correction",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Statement correction",
        title: "Your endorsement date was corrected.",
        body: "The cyber liability effective date on HRB-2026-1042 was corrected from Nov 17, 2026 to Nov 10, 2026. The original charge remains on your statement, and the additional premium is shown separately.",
        rows: [
          ["Original premium", formatMoney(brightEndorsement.premiumCents)],
          ["Revised premium", formatMoney(brightCorrection.revisedPremiumCents)],
          ["Additional amount due", formatMoney(brightCorrection.adjustmentCents)],
        ],
        footnote:
          "This was a broker correction, not a new coverage purchase. The revised amount is due on your next statement.",
      }),
      error: null,
      sentAt: "2026-12-08T09:41:00.000Z",
      createdAt: "2026-12-08T09:41:00.000Z",
    },
    {
      id: "eml_juniper_issue",
      policyId: "pol_juniper",
      customerId: "cus_juniper",
      toEmail: "noah@juniperdesign.test",
      subject: "Your general liability policy is active",
      template: "policy_issued",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Policy issued",
        title: "You're covered, Noah.",
        body: "Your general liability policy is active. Your first card attempt was declined, then a second test payment succeeded.",
        rows: [
          ["Policy", "HRB-2026-1038"],
          ["Term", "Mar 1, 2026 – Feb 28, 2027"],
          ["Premium paid", formatMoney(juniperBase.termPremiumCents)],
        ],
      }),
      error: null,
      sentAt: "2026-03-01T17:09:00.000Z",
      createdAt: "2026-03-01T17:09:00.000Z",
    },
    {
      id: "eml_redwood_request",
      policyId: "pol_redwood",
      customerId: "cus_redwood",
      toEmail: "dana@redwoodlandscape.test",
      subject: "Payment due for policy HRB-2026-1051",
      template: "payment_request",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Payment requested",
        title: "Your policy premium is ready to pay.",
        body: "A payment request was started for your general liability policy. It is currently pending.",
        rows: [
          ["Policy", "HRB-2026-1051"],
          ["Amount", formatMoney(redwoodBase.termPremiumCents)],
          ["Status", "Pending"],
        ],
      }),
      error: null,
      sentAt: "2026-12-06T21:16:00.000Z",
      createdAt: "2026-12-06T21:16:00.000Z",
    },
    {
      id: "eml_atlas_cancel",
      policyId: "pol_atlas",
      customerId: "cus_atlas",
      toEmail: "priya@atlasmetalworks.test",
      subject: "Policy HRB-2025-0987 cancelled — refund issued",
      template: "cancellation_refund",
      status: "simulated",
      provider: "demo",
      providerRef: null,
      html: emailHtml({
        eyebrow: "Cancellation complete",
        title: "Your policy is cancelled.",
        body: "We processed your pro-rata cancellation and issued the refund shown below.",
        rows: [
          ["Cancellation effective", formatDate(atlasCancelDate)],
          ["Earned premium", formatMoney(atlasCancel.totalEarnedCents)],
          ["Refund issued", formatMoney(atlasCancel.refundDueCents)],
        ],
      }),
      error: null,
      sentAt: "2026-11-03T15:11:00.000Z",
      createdAt: "2026-11-03T15:11:00.000Z",
    },
  ];
  await db.insert(schema.emails).values(emailRows);

  await db.insert(schema.integrationEvents).values([
    {
      id: "evt_seed_demo_base",
      provider: "demo",
      eventType: "payment.succeeded",
      direction: "outbound",
      status: "simulated",
      externalId: "demo_pi_bf_base",
      summary: `Seeded payment ${formatMoney(brightBase.termPremiumCents)} for HRB-2026-1042`,
      payloadJson: JSON.stringify({ seeded: true, policyNumber: "HRB-2026-1042" }),
      policyId: "pol_brightleaf",
      paymentId: "pay_bright_base",
      createdAt: "2026-08-01T16:04:00.000Z",
    },
    {
      id: "evt_seed_demo_cyber",
      provider: "demo",
      eventType: "payment.succeeded",
      direction: "outbound",
      status: "simulated",
      externalId: "demo_pi_bf_cyber",
      summary: `Seeded payment ${formatMoney(brightEndorsement.premiumCents)} for HRB-2026-1042`,
      payloadJson: JSON.stringify({ seeded: true, policyNumber: "HRB-2026-1042" }),
      policyId: "pol_brightleaf",
      paymentId: "pay_bright_cyber",
      createdAt: "2026-11-17T14:27:00.000Z",
    },
    {
      id: "evt_seed_resend_correct",
      provider: "demo",
      eventType: "email.simulated",
      direction: "outbound",
      status: "simulated",
      externalId: "eml_bright_correct",
      summary: "Seeded correction email for maria@brightleaf.test",
      payloadJson: JSON.stringify({ seeded: true, template: "correction" }),
      policyId: "pol_brightleaf",
      paymentId: null,
      createdAt: "2026-12-08T09:41:00.000Z",
    },
  ]);

  await db.insert(schema.appMeta).values({ key: "seed_version", value: "1" });
}

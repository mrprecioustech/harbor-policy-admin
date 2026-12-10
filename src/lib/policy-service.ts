import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { hashSync } from "bcryptjs";
import {
  getDb,
  allocations,
  charges,
  coverages,
  customers,
  emails,
  integrationEvents,
  payments,
  policies,
  refunds,
  transactions,
  users,
} from "@/db";
import type { CurrentUser } from "./auth";
import {
  quoteCancellation,
  quoteCorrection,
  quoteEndorsement,
  quotePolicyBase,
  type Calculation,
} from "./calc";
import { formatDate, isDateWithin, todayISO } from "./dates";
import { formatMoney } from "./money";
import { newId, nowISO } from "./ids";
import { sendPolicyEmail } from "./email";
import {
  createFlutterwaveCheckout,
  createFlutterwaveRefund,
  getFlutterwaveStatus,
  logIntegrationEvent,
  verifyFlutterwaveTransaction,
} from "./integrations";

type PolicyRow = typeof policies.$inferSelect;
type CustomerRow = typeof customers.$inferSelect;
type CoverageRow = typeof coverages.$inferSelect;
type TransactionRow = typeof transactions.$inferSelect;
type ChargeRow = typeof charges.$inferSelect;
type PaymentRow = typeof payments.$inferSelect;
type RefundRow = typeof refunds.$inferSelect;
export type EmailRow = typeof emails.$inferSelect;
type AllocationRow = typeof allocations.$inferSelect;
type IntegrationEventRow = typeof integrationEvents.$inferSelect;

function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export type ChargeView = ChargeRow & {
  calculation: Calculation | null;
  allocatedCents: number;
  openCents: number;
  isCredit: boolean;
};

export type PaymentView = PaymentRow & {
  appliedTo: Array<{ chargeId: string; description: string; amountCents: number }>;
  isFlutterwave: boolean;
};

export type RefundView = RefundRow & {
  paymentIds: string[];
};

export type TransactionView = TransactionRow & {
  calculation: Calculation | null;
  actorName: string | null;
  charges: ChargeView[];
};

export type CoverageView = CoverageRow & {
  billedCents: number;
  openCents: number;
  charges: ChargeView[];
};

export type StatementRow = {
  id: string;
  at: string;
  type: "charge" | "credit" | "payment" | "refund";
  description: string;
  detail: string;
  chargeCents: number | null;
  paymentCents: number | null;
  refundCents: number | null;
  balanceCents: number;
  transactionId: string | null;
  paymentId: string | null;
  refundId: string | null;
  calculation: Calculation | null;
  status: string;
};

export type Statement = {
  rows: StatementRow[];
  balanceCents: number;
  balanceDueCents: number;
  creditCents: number;
  totalChargesCents: number;
  totalPaymentsCents: number;
  totalRefundsCents: number;
  pendingPaymentsCents: number;
};

export type PolicyDetail = {
  policy: PolicyRow;
  customer: CustomerRow;
  rating: Calculation | null;
  coverages: CoverageView[];
  transactions: TransactionView[];
  charges: ChargeView[];
  payments: PaymentView[];
  refunds: RefundView[];
  emails: EmailRow[];
  events: IntegrationEventRow[];
  statement: Statement;
};

export type PolicySummary = {
  policy: PolicyRow;
  customer: CustomerRow;
  balanceCents: number;
  balanceDueCents: number;
  creditCents: number;
  pendingCents: number;
  lastActivityAt: string;
};

export type DashboardData = {
  summaries: PolicySummary[];
  activePolicies: number;
  cancelledPolicies: number;
  premiumInForceCents: number;
  outstandingCents: number;
  pendingPaymentCount: number;
  recentTransactions: Array<{
    transaction: TransactionRow;
    policy: PolicyRow;
    customer: CustomerRow;
    calculation: Calculation | null;
  }>;
  needsAttention: PolicySummary[];
};

function sumOrZero(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0);
}

export async function getPolicyDetail(policyId: string): Promise<PolicyDetail | null> {
  const db = await getDb();
  const [joined] = await db
    .select({ policy: policies, customer: customers })
    .from(policies)
    .innerJoin(customers, eq(policies.customerId, customers.id))
    .where(eq(policies.id, policyId))
    .limit(1);
  if (!joined) return null;

  const [
    coverageRows,
    transactionRows,
    chargeRows,
    paymentRows,
    refundRows,
    emailRows,
    eventRows,
  ] = await Promise.all([
    db.select().from(coverages).where(eq(coverages.policyId, policyId)).orderBy(asc(coverages.createdAt)),
    db
      .select({ transaction: transactions, actorName: users.name })
      .from(transactions)
      .leftJoin(users, eq(transactions.actorUserId, users.id))
      .where(eq(transactions.policyId, policyId))
      .orderBy(desc(transactions.createdAt)),
    db.select().from(charges).where(eq(charges.policyId, policyId)).orderBy(asc(charges.createdAt)),
    db.select().from(payments).where(eq(payments.policyId, policyId)).orderBy(desc(payments.createdAt)),
    db.select().from(refunds).where(eq(refunds.policyId, policyId)).orderBy(desc(refunds.createdAt)),
    db.select().from(emails).where(eq(emails.policyId, policyId)).orderBy(desc(emails.createdAt)),
    db
      .select()
      .from(integrationEvents)
      .where(eq(integrationEvents.policyId, policyId))
      .orderBy(desc(integrationEvents.createdAt))
      .limit(25),
  ]);

  const chargeIds = chargeRows.map((charge) => charge.id);
  const paymentIds = paymentRows.map((payment) => payment.id);

  const [chargeAllocations, paymentAllocations] = await Promise.all([
    chargeIds.length
      ? db.select().from(allocations).where(inArray(allocations.chargeId, chargeIds))
      : Promise.resolve([] as AllocationRow[]),
    paymentIds.length
      ? db
          .select()
          .from(allocations)
          .where(
            and(eq(allocations.sourceType, "payment"), inArray(allocations.sourceId, paymentIds)),
          )
      : Promise.resolve([] as AllocationRow[]),
  ]);

  const allocatedByCharge = new Map<string, number>();
  for (const allocation of chargeAllocations) {
    allocatedByCharge.set(
      allocation.chargeId,
      (allocatedByCharge.get(allocation.chargeId) ?? 0) + allocation.amountCents,
    );
  }

  const chargesById = new Map(chargeRows.map((charge) => [charge.id, charge]));
  const appliedByPayment = new Map<
    string,
    Array<{ chargeId: string; description: string; amountCents: number }>
  >();
  for (const allocation of paymentAllocations) {
    const charge = chargesById.get(allocation.chargeId);
    const list = appliedByPayment.get(allocation.sourceId) ?? [];
    list.push({
      chargeId: allocation.chargeId,
      description: charge?.description ?? "Policy charge",
      amountCents: allocation.amountCents,
    });
    appliedByPayment.set(allocation.sourceId, list);
  }

  const chargeViews: ChargeView[] = chargeRows.map((charge) => {
    const allocated = allocatedByCharge.get(charge.id) ?? 0;
    return {
      ...charge,
      calculation: parseJson<Calculation>(charge.calculationJson),
      allocatedCents: allocated,
      openCents: Math.max(0, charge.amountCents - allocated),
      isCredit: charge.amountCents < 0,
    };
  });

  const transactionViews: TransactionView[] = transactionRows.map(({ transaction, actorName }) => ({
    ...transaction,
    calculation: parseJson<Calculation>(transaction.calculationJson),
    actorName,
    charges: chargeViews.filter((charge) => charge.transactionId === transaction.id),
  }));

  const coverageViews: CoverageView[] = coverageRows.map((coverage) => {
    const coverageCharges = chargeViews.filter((charge) => charge.coverageId === coverage.id);
    return {
      ...coverage,
      billedCents: sumOrZero(coverageCharges.map((charge) => charge.amountCents)),
      openCents: sumOrZero(coverageCharges.map((charge) => charge.openCents)),
      charges: coverageCharges,
    };
  });

  const paymentViews: PaymentView[] = paymentRows.map((payment) => ({
    ...payment,
    appliedTo: appliedByPayment.get(payment.id) ?? [],
    isFlutterwave: payment.provider === "flutterwave",
  }));

  const refundViews: RefundView[] = refundRows.map((refund) => ({
    ...refund,
    paymentIds: parseJson<string[]>(refund.paymentIdsJson) ?? [],
  }));

  const statement = buildStatement(chargeViews, paymentViews, refundViews);

  return {
    policy: joined.policy,
    customer: joined.customer,
    rating: parseJson<Calculation>(joined.policy.ratingJson),
    coverages: coverageViews,
    transactions: transactionViews,
    charges: chargeViews,
    payments: paymentViews,
    refunds: refundViews,
    emails: emailRows,
    events: eventRows,
    statement,
  };
}

export function buildStatement(
  chargeRows: ChargeView[],
  paymentRows: PaymentView[],
  refundRows: RefundView[],
): Statement {
  const entries: Array<Omit<StatementRow, "balanceCents"> & { sortOrder: number }> = [];

  for (const charge of chargeRows) {
    entries.push({
      id: `charge-${charge.id}`,
      at: charge.createdAt,
      type: charge.amountCents < 0 ? "credit" : "charge",
      description: charge.description,
      detail: "Premium ledger",
      chargeCents: charge.amountCents,
      paymentCents: null,
      refundCents: null,
      transactionId: charge.transactionId,
      paymentId: null,
      refundId: null,
      calculation: charge.calculation,
      status: "posted",
      sortOrder: 0,
    });
  }

  for (const payment of paymentRows) {
    if (payment.status !== "succeeded") continue;
    entries.push({
      id: `payment-${payment.id}`,
      at: payment.completedAt ?? payment.createdAt,
      type: "payment",
      description: payment.description,
      detail: payment.provider === "flutterwave" ? "Flutterwave sandbox payment" : "Demo payment",
      chargeCents: null,
      paymentCents: payment.amountCents,
      refundCents: null,
      transactionId: null,
      paymentId: payment.id,
      refundId: null,
      calculation: null,
      status: "succeeded",
      sortOrder: 1,
    });
  }

  for (const refund of refundRows) {
    if (refund.status !== "succeeded") continue;
    entries.push({
      id: `refund-${refund.id}`,
      at: refund.completedAt ?? refund.createdAt,
      type: "refund",
      description: `Refund — ${refund.reason}`,
      detail: refund.provider === "flutterwave" ? "Flutterwave sandbox refund" : "Demo refund",
      chargeCents: null,
      paymentCents: null,
      refundCents: refund.amountCents,
      transactionId: refund.transactionId,
      paymentId: null,
      refundId: refund.id,
      calculation: null,
      status: "succeeded",
      sortOrder: 2,
    });
  }

  entries.sort((a, b) => {
    if (a.at === b.at) return a.sortOrder - b.sortOrder;
    return a.at.localeCompare(b.at);
  });

  let running = 0;
  const rows: StatementRow[] = entries.map((entry) => {
    if (entry.chargeCents !== null) running += entry.chargeCents;
    if (entry.paymentCents !== null) running -= entry.paymentCents;
    if (entry.refundCents !== null) running += entry.refundCents;
    return {
      id: entry.id,
      at: entry.at,
      type: entry.type,
      description: entry.description,
      detail: entry.detail,
      chargeCents: entry.chargeCents,
      paymentCents: entry.paymentCents,
      refundCents: entry.refundCents,
      balanceCents: running,
      transactionId: entry.transactionId,
      paymentId: entry.paymentId,
      refundId: entry.refundId,
      calculation: entry.calculation,
      status: entry.status,
    };
  });

  const totalChargesCents = sumOrZero(chargeRows.map((charge) => charge.amountCents));
  const totalPaymentsCents = sumOrZero(
    paymentRows.filter((payment) => payment.status === "succeeded").map((payment) => payment.amountCents),
  );
  const totalRefundsCents = sumOrZero(
    refundRows.filter((refund) => refund.status === "succeeded").map((refund) => refund.amountCents),
  );
  const pendingPaymentsCents = sumOrZero(
    paymentRows.filter((payment) => payment.status === "pending").map((payment) => payment.amountCents),
  );

  return {
    rows,
    balanceCents: running,
    balanceDueCents: Math.max(0, running),
    creditCents: Math.max(0, -running),
    totalChargesCents,
    totalPaymentsCents,
    totalRefundsCents,
    pendingPaymentsCents,
  };
}

export async function getPolicySummaries(): Promise<PolicySummary[]> {
  const db = await getDb();
  const rows = await db
    .select({ policy: policies, customer: customers })
    .from(policies)
    .innerJoin(customers, eq(policies.customerId, customers.id))
    .orderBy(desc(policies.createdAt));

  if (rows.length === 0) return [];

  const policyIds = rows.map((row) => row.policy.id);
  const [chargeRows, paymentRows, refundRows, txnRows] = await Promise.all([
    db.select().from(charges).where(inArray(charges.policyId, policyIds)),
    db.select().from(payments).where(inArray(payments.policyId, policyIds)),
    db.select().from(refunds).where(inArray(refunds.policyId, policyIds)),
    db.select().from(transactions).where(inArray(transactions.policyId, policyIds)),
  ]);

  return rows.map(({ policy, customer }) => {
    const policyCharges = chargeRows.filter((charge) => charge.policyId === policy.id);
    const policyPayments = paymentRows.filter((payment) => payment.policyId === policy.id);
    const policyRefunds = refundRows.filter((refund) => refund.policyId === policy.id);
    const balance =
      sumOrZero(policyCharges.map((charge) => charge.amountCents)) -
      sumOrZero(
        policyPayments.filter((payment) => payment.status === "succeeded").map((payment) => payment.amountCents),
      ) +
      sumOrZero(
        policyRefunds.filter((refund) => refund.status === "succeeded").map((refund) => refund.amountCents),
      );
    const policyTransactions = txnRows.filter((txn) => txn.policyId === policy.id);
    const lastActivityAt =
      [
        ...policyCharges.map((charge) => charge.createdAt),
        ...policyPayments.map((payment) => payment.createdAt),
        ...policyTransactions.map((txn) => txn.createdAt),
      ].sort((a, b) => b.localeCompare(a))[0] ?? policy.createdAt;

    return {
      policy,
      customer,
      balanceCents: balance,
      balanceDueCents: Math.max(0, balance),
      creditCents: Math.max(0, -balance),
      pendingCents: sumOrZero(
        policyPayments.filter((payment) => payment.status === "pending").map((payment) => payment.amountCents),
      ),
      lastActivityAt,
    };
  });
}

export async function getDashboardData(): Promise<DashboardData> {
  const db = await getDb();
  const summaries = await getPolicySummaries();
  const recentRows = await db
    .select({ transaction: transactions, policy: policies, customer: customers })
    .from(transactions)
    .innerJoin(policies, eq(transactions.policyId, policies.id))
    .innerJoin(customers, eq(policies.customerId, customers.id))
    .orderBy(desc(transactions.createdAt))
    .limit(7);

  return {
    summaries,
    activePolicies: summaries.filter((summary) => summary.policy.status === "active").length,
    cancelledPolicies: summaries.filter((summary) => summary.policy.status === "cancelled").length,
    premiumInForceCents: sumOrZero(
      summaries
        .filter((summary) => summary.policy.status === "active")
        .map((summary) => summary.policy.termPremiumCents),
    ),
    outstandingCents: sumOrZero(summaries.map((summary) => summary.balanceDueCents)),
    pendingPaymentCount: summaries.filter((summary) => summary.pendingCents > 0).length,
    recentTransactions: recentRows.map((row) => ({
      ...row,
      calculation: parseJson<Calculation>(row.transaction.calculationJson),
    })),
    needsAttention: summaries
      .filter((summary) => summary.balanceDueCents > 0 || summary.pendingCents > 0)
      .sort((a, b) => {
        if (a.pendingCents > 0 && b.pendingCents === 0) return -1;
        if (b.pendingCents > 0 && a.pendingCents === 0) return 1;
        return b.balanceDueCents - a.balanceDueCents;
      })
      .slice(0, 5),
  };
}

export async function getCustomersWithPolicies(): Promise<
  Array<{
    customer: CustomerRow;
    policies: PolicySummary[];
    balanceDueCents: number;
    annualRevenueCents: number;
  }>
> {
  const db = await getDb();
  const summaries = await getPolicySummaries();
  const customerRows = await db.select().from(customers).orderBy(asc(customers.name));
  return customerRows.map((customer) => {
    const customerPolicies = summaries.filter((summary) => summary.customer.id === customer.id);
    return {
      customer,
      policies: customerPolicies,
      balanceDueCents: sumOrZero(customerPolicies.map((summary) => summary.balanceDueCents)),
      annualRevenueCents: customer.annualRevenueCents,
    };
  });
}

export async function getCustomerDetail(customerId: string) {
  const db = await getDb();
  const [customer] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
  if (!customer) return null;
  const summaries = await getPolicySummaries();
  return {
    customer,
    policies: summaries.filter((summary) => summary.customer.id === customerId),
  };
}

export function canAccessPolicy(
  user: Pick<CurrentUser, "role" | "customerId">,
  policyCustomerId: string,
): boolean {
  if (user.role === "broker") return true;
  return Boolean(user.customerId && user.customerId === policyCustomerId);
}

export async function getAuthorizedPolicy(
  policyId: string,
  user: Pick<CurrentUser, "role" | "customerId">,
): Promise<PolicyDetail | null> {
  const detail = await getPolicyDetail(policyId);
  if (!detail) return null;
  if (!canAccessPolicy(user, detail.customer.id)) return null;
  return detail;
}

async function nextPolicyNumber(): Promise<string> {
  const db = await getDb();
  const rows = await db.select({ policyNumber: policies.policyNumber }).from(policies);
  const max = rows.reduce((current, row) => {
    const match = /(\d+)$/.exec(row.policyNumber);
    return Math.max(current, match ? Number(match[1]) : 0);
  }, 1041);
  const year = todayISO().slice(0, 4);
  return `HRB-${year}-${String(max + 1).padStart(4, "0")}`;
}

export async function createCustomer(input: {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  industryCode: string;
  annualRevenueCents: number;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
}): Promise<CustomerRow> {
  const db = await getDb();
  const id = newId("cus");
  const createdAt = nowISO();
  await db.insert(customers).values({
    id,
    ...input,
    createdAt,
  });

  const [existingUser] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email.toLowerCase()))
    .limit(1);
  if (!existingUser) {
    await db.insert(users).values({
      id: newId("usr"),
      email: input.email.toLowerCase(),
      passwordHash: hashSync("trial2026", 10),
      name: input.contactName,
      role: "policyholder",
      customerId: id,
      createdAt,
    });
  }

  const [customer] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return customer;
}

export async function issuePolicy(input: {
  customerId: string;
  startDate: string;
  endDate: string;
  limitCode: string;
  deductibleCents: number;
  actorUserId: string;
}): Promise<PolicyDetail> {
  const db = await getDb();
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, input.customerId))
    .limit(1);
  if (!customer) throw new Error("Customer not found.");
  if (input.endDate < input.startDate) throw new Error("Policy end date must be after the start date.");

  const quote = quotePolicyBase({
    industryCode: customer.industryCode,
    annualRevenueCents: customer.annualRevenueCents,
    limitCode: input.limitCode,
    startDate: input.startDate,
    endDate: input.endDate,
  });

  const id = newId("pol");
  const policyNumber = await nextPolicyNumber();
  const createdAt = nowISO();
  const txnId = newId("txn");
  const chargeId = newId("chg");

  await db.insert(policies).values({
    id,
    policyNumber,
    customerId: customer.id,
    productCode: "CGL",
    status: "active",
    startDate: input.startDate,
    endDate: input.endDate,
    limitCode: input.limitCode,
    deductibleCents: input.deductibleCents,
    baseAnnualPremiumCents: quote.baseAnnualPremiumCents,
    termPremiumCents: quote.termPremiumCents,
    ratingJson: JSON.stringify(quote.calculation),
    createdByUserId: input.actorUserId,
    createdAt,
  });

  await db.insert(transactions).values({
    id: txnId,
    policyId: id,
    type: "issue",
    effectiveDate: input.startDate,
    actorUserId: input.actorUserId,
    summary: `Policy issued with ${quote.limit.label} general liability limits.`,
    calculationJson: JSON.stringify(quote.calculation),
    metadataJson: JSON.stringify({ limit: quote.limit.label, revenueBand: quote.revenueBand.label }),
    createdAt,
  });

  await db.insert(charges).values({
    id: chargeId,
    policyId: id,
    transactionId: txnId,
    coverageId: null,
    kind: "premium",
    description: `General liability premium — ${formatDate(input.startDate)} to ${formatDate(
      input.endDate,
    )}`,
    amountCents: quote.termPremiumCents,
    effectiveDate: input.startDate,
    calculationJson: JSON.stringify(quote.calculation),
    createdAt,
  });

  await safeSendPolicyEmail({
    template: "policy_issued",
    policyId: id,
    policyNumber,
    customerId: customer.id,
    customerName: customer.contactName,
    customerEmail: customer.email,
    amountCents: quote.termPremiumCents,
    rows: [
      ["Policy", policyNumber],
      ["Term", `${formatDate(input.startDate)} – ${formatDate(input.endDate)}`],
      ["Coverage", quote.limit.label],
      ["Amount due", formatMoney(quote.termPremiumCents)],
    ],
  });

  const detail = await getPolicyDetail(id);
  if (!detail) throw new Error("Policy was created but could not be loaded.");
  return detail;
}

export async function addCoverage(input: {
  policyId: string;
  addOnCode: string;
  effectiveDate: string;
  actorUserId: string;
}): Promise<PolicyDetail> {
  const db = await getDb();
  const detail = await getPolicyDetail(input.policyId);
  if (!detail) throw new Error("Policy not found.");
  if (detail.policy.status !== "active") throw new Error("Coverage cannot be added to a cancelled policy.");
  if (!isDateWithin(input.effectiveDate, detail.policy.startDate, detail.policy.endDate)) {
    throw new Error("Coverage effective date must fall inside the policy term.");
  }
  if (detail.coverages.some((coverage) => coverage.code === input.addOnCode)) {
    throw new Error("That coverage is already on this policy.");
  }

  const quote = quoteEndorsement(
    input.addOnCode,
    input.effectiveDate,
    detail.policy.startDate,
    detail.policy.endDate,
  );
  const coverageId = newId("cov");
  const txnId = newId("txn");
  const createdAt = nowISO();

  await db.insert(coverages).values({
    id: coverageId,
    policyId: detail.policy.id,
    code: quote.addOn.code,
    name: quote.addOn.name,
    annualPremiumCents: quote.addOn.annualPremiumCents,
    effectiveDate: input.effectiveDate,
    originalEffectiveDate: input.effectiveDate,
    status: "active",
    addedTransactionId: txnId,
    createdAt,
  });

  await db.insert(transactions).values({
    id: txnId,
    policyId: detail.policy.id,
    type: "endorsement",
    effectiveDate: input.effectiveDate,
    actorUserId: input.actorUserId,
    summary: `Added ${quote.addOn.name} coverage for the remainder of the term.`,
    calculationJson: JSON.stringify(quote.calculation),
    metadataJson: JSON.stringify({
      coverageCode: quote.addOn.code,
      coverageName: quote.addOn.name,
      coverageId,
    }),
    createdAt,
  });

  await db.insert(charges).values({
    id: newId("chg"),
    policyId: detail.policy.id,
    transactionId: txnId,
    coverageId,
    kind: "endorsement",
    description: `${quote.addOn.name} — ${formatDate(input.effectiveDate)} to ${formatDate(
      detail.policy.endDate,
    )}`,
    amountCents: quote.premiumCents,
    effectiveDate: input.effectiveDate,
    calculationJson: JSON.stringify(quote.calculation),
    createdAt,
  });

  await safeSendPolicyEmail({
    template: "endorsement_added",
    policyId: detail.policy.id,
    policyNumber: detail.policy.policyNumber,
    customerId: detail.customer.id,
    customerName: detail.customer.contactName,
    customerEmail: detail.customer.email,
    amountCents: quote.premiumCents,
    rows: [
      ["Coverage added", quote.addOn.name],
      ["Effective", formatDate(input.effectiveDate)],
      ["Coverage through", formatDate(detail.policy.endDate)],
      ["Additional premium", formatMoney(quote.premiumCents)],
    ],
  });

  const updated = await getPolicyDetail(detail.policy.id);
  if (!updated) throw new Error("Coverage was added but the policy could not be loaded.");
  return updated;
}

export async function correctCoverageDate(input: {
  policyId: string;
  coverageId: string;
  correctedEffectiveDate: string;
  reason: string;
  actorUserId: string;
}): Promise<PolicyDetail> {
  const db = await getDb();
  const detail = await getPolicyDetail(input.policyId);
  if (!detail) throw new Error("Policy not found.");
  if (detail.policy.status !== "active") throw new Error("A cancelled policy cannot be corrected.");
  const coverage = detail.coverages.find((item) => item.id === input.coverageId);
  if (!coverage) throw new Error("Coverage not found on this policy.");
  if (!isDateWithin(input.correctedEffectiveDate, detail.policy.startDate, detail.policy.endDate)) {
    throw new Error("Corrected effective date must fall inside the policy term.");
  }
  if (input.correctedEffectiveDate === coverage.effectiveDate) {
    throw new Error("That is already the recorded effective date.");
  }

  const alreadyChargedCents = coverage.charges.reduce((sum, charge) => sum + charge.amountCents, 0);
  const quote = quoteCorrection({
    addOnCode: coverage.code,
    originalEffectiveDate: coverage.effectiveDate,
    correctedEffectiveDate: input.correctedEffectiveDate,
    policyEndDate: detail.policy.endDate,
    alreadyChargedCents,
  });

  const txnId = newId("txn");
  const chargeId = newId("chg");
  const createdAt = nowISO();

  await db
    .update(coverages)
    .set({ effectiveDate: input.correctedEffectiveDate })
    .where(eq(coverages.id, coverage.id));

  await db.insert(transactions).values({
    id: txnId,
    policyId: detail.policy.id,
    type: "correction",
    effectiveDate: input.correctedEffectiveDate,
    actorUserId: input.actorUserId,
    summary: `Corrected ${coverage.name} effective date from ${formatDate(
      coverage.effectiveDate,
    )} to ${formatDate(input.correctedEffectiveDate)}.`,
    calculationJson: JSON.stringify(quote.calculation),
    metadataJson: JSON.stringify({
      coverageCode: coverage.code,
      coverageId: coverage.id,
      originalEffectiveDate: coverage.effectiveDate,
      correctedEffectiveDate: input.correctedEffectiveDate,
      reason: input.reason,
    }),
    relatedTransactionId: coverage.addedTransactionId,
    createdAt,
  });

  await db.insert(charges).values({
    id: chargeId,
    policyId: detail.policy.id,
    transactionId: txnId,
    coverageId: coverage.id,
    kind: "correction",
    description:
      quote.adjustmentCents >= 0
        ? `${coverage.name} effective-date correction (+${quote.extraDays} days)`
        : `${coverage.name} effective-date correction (${quote.extraDays} days)`,
    amountCents: quote.adjustmentCents,
    effectiveDate: input.correctedEffectiveDate,
    calculationJson: JSON.stringify(quote.calculation),
    createdAt,
  });

  if (quote.adjustmentCents < 0) {
    await applyCreditToOpenCharges(
      detail.policy.id,
      chargeId,
      Math.abs(quote.adjustmentCents),
    );
  }

  await safeSendPolicyEmail({
    template: "correction",
    policyId: detail.policy.id,
    policyNumber: detail.policy.policyNumber,
    customerId: detail.customer.id,
    customerName: detail.customer.contactName,
    customerEmail: detail.customer.email,
    amountCents: Math.abs(quote.adjustmentCents),
    rows: [
      ["Original effective date", formatDate(coverage.effectiveDate)],
      ["Corrected effective date", formatDate(input.correctedEffectiveDate)],
      ["Original premium", formatMoney(alreadyChargedCents)],
      ["Revised premium", formatMoney(quote.revisedPremiumCents)],
      [
        quote.adjustmentCents >= 0 ? "Additional amount due" : "Account credit",
        formatMoney(Math.abs(quote.adjustmentCents)),
      ],
    ],
    body: `The ${coverage.name.toLowerCase()} effective date on ${detail.policy.policyNumber} was corrected from ${formatDate(
      coverage.effectiveDate,
    )} to ${formatDate(
      input.correctedEffectiveDate,
    )}. The original charge stays on your statement; the correction is posted separately.`,
  });

  const updated = await getPolicyDetail(detail.policy.id);
  if (!updated) throw new Error("Correction posted but the policy could not be loaded.");
  return updated;
}

export async function cancelPolicy(input: {
  policyId: string;
  cancellationDate: string;
  reason: string;
  actorUserId: string;
}): Promise<PolicyDetail> {
  const db = await getDb();
  const detail = await getPolicyDetail(input.policyId);
  if (!detail) throw new Error("Policy not found.");
  if (detail.policy.status !== "active") throw new Error("This policy is already cancelled.");
  if (!isDateWithin(input.cancellationDate, detail.policy.startDate, detail.policy.endDate)) {
    throw new Error("Cancellation date must fall inside the policy term.");
  }
  if (detail.statement.pendingPaymentsCents > 0) {
    throw new Error("Resolve the pending payment before cancelling the policy.");
  }

  const paymentsReceivedCents =
    detail.statement.totalPaymentsCents - detail.statement.totalRefundsCents;
  const quote = quoteCancellation({
    startDate: detail.policy.startDate,
    endDate: detail.policy.endDate,
    termPremiumCents: detail.policy.termPremiumCents,
    cancellationDate: input.cancellationDate,
    coverages: detail.coverages.map((coverage) => ({
      name: coverage.name,
      annualPremiumCents: coverage.annualPremiumCents,
      effectiveDate: coverage.effectiveDate,
    })),
    charges: detail.charges.map((charge) => ({ kind: charge.kind, amountCents: charge.amountCents })),
    paymentsReceivedCents,
  });

  const txnId = newId("txn");
  const chargeId = newId("chg");
  const createdAt = nowISO();

  await db.insert(transactions).values({
    id: txnId,
    policyId: detail.policy.id,
    type: "cancellation",
    effectiveDate: input.cancellationDate,
    actorUserId: input.actorUserId,
    summary: `Policy cancelled effective ${formatDate(input.cancellationDate)} — ${input.reason}`,
    calculationJson: JSON.stringify(quote.calculation),
    metadataJson: JSON.stringify({ reason: input.reason }),
    createdAt,
  });

  await db.insert(charges).values({
    id: chargeId,
    policyId: detail.policy.id,
    transactionId: txnId,
    coverageId: null,
    kind: "cancellation",
    description: `Cancellation adjustment — pro-rata earned premium through ${formatDate(
      input.cancellationDate,
    )}`,
    amountCents: quote.adjustmentCents,
    effectiveDate: input.cancellationDate,
    calculationJson: JSON.stringify(quote.calculation),
    createdAt,
  });

  await db
    .update(policies)
    .set({
      status: "cancelled",
      cancelledAt: createdAt,
      cancellationDate: input.cancellationDate,
      cancellationReason: input.reason,
    })
    .where(eq(policies.id, detail.policy.id));

  if (quote.adjustmentCents < 0) {
    await applyCreditToOpenCharges(detail.policy.id, chargeId, Math.abs(quote.adjustmentCents));
  }

  await safeSendPolicyEmail({
    template: "cancellation",
    policyId: detail.policy.id,
    policyNumber: detail.policy.policyNumber,
    customerId: detail.customer.id,
    customerName: detail.customer.contactName,
    customerEmail: detail.customer.email,
    amountCents: quote.refundDueCents > 0 ? quote.refundDueCents : quote.balanceDueCents,
    rows: [
      ["Cancellation effective", formatDate(input.cancellationDate)],
      ["Total earned premium", formatMoney(quote.totalEarnedCents)],
      ["Total billed premium", formatMoney(quote.totalBilledCents)],
      [
        quote.refundDueCents > 0 ? "Refund due" : "Balance due",
        formatMoney(quote.refundDueCents > 0 ? quote.refundDueCents : quote.balanceDueCents),
      ],
    ],
    body: `Your policy was cancelled effective ${formatDate(
      input.cancellationDate,
    )}. The pro-rata cancellation calculation is shown below. ${
      quote.refundDueCents > 0
        ? "Your broker will process the refund to the original payment method."
        : "Any remaining balance is shown in your statement."
    }`,
  });

  const updated = await getPolicyDetail(detail.policy.id);
  if (!updated) throw new Error("Policy cancelled but could not be loaded.");
  return updated;
}

async function applyPaymentToCharges(
  policyId: string,
  paymentId: string,
  amountCents: number,
): Promise<void> {
  const db = await getDb();
  const chargeRows = await db
    .select()
    .from(charges)
    .where(eq(charges.policyId, policyId))
    .orderBy(asc(charges.createdAt));
  if (chargeRows.length === 0) return;
  const allocationRows = await db
    .select()
    .from(allocations)
    .where(inArray(allocations.chargeId, chargeRows.map((charge) => charge.id)));
  const allocated = new Map<string, number>();
  for (const allocation of allocationRows) {
    allocated.set(
      allocation.chargeId,
      (allocated.get(allocation.chargeId) ?? 0) + allocation.amountCents,
    );
  }

  let remaining = amountCents;
  const createdAt = nowISO();
  const newAllocations: Array<typeof allocations.$inferInsert> = [];
  for (const charge of chargeRows) {
    if (remaining <= 0) break;
    if (charge.amountCents <= 0) continue;
    const open = charge.amountCents - (allocated.get(charge.id) ?? 0);
    if (open <= 0) continue;
    const applied = Math.min(open, remaining);
    newAllocations.push({
      id: newId("alloc"),
      chargeId: charge.id,
      sourceType: "payment",
      sourceId: paymentId,
      amountCents: applied,
      createdAt,
    });
    remaining -= applied;
  }
  if (newAllocations.length > 0) {
    await db.insert(allocations).values(newAllocations);
  }
}

async function applyCreditToOpenCharges(
  policyId: string,
  creditChargeId: string,
  amountCents: number,
): Promise<void> {
  const db = await getDb();
  const chargeRows = await db
    .select()
    .from(charges)
    .where(eq(charges.policyId, policyId))
    .orderBy(asc(charges.createdAt));
  if (chargeRows.length === 0) return;
  const allocationRows = await db
    .select()
    .from(allocations)
    .where(inArray(allocations.chargeId, chargeRows.map((charge) => charge.id)));
  const allocated = new Map<string, number>();
  for (const allocation of allocationRows) {
    allocated.set(
      allocation.chargeId,
      (allocated.get(allocation.chargeId) ?? 0) + allocation.amountCents,
    );
  }

  let remaining = amountCents;
  const createdAt = nowISO();
  const newAllocations: Array<typeof allocations.$inferInsert> = [];
  for (const charge of chargeRows) {
    if (remaining <= 0) break;
    if (charge.id === creditChargeId) continue;
    if (charge.amountCents <= 0) continue;
    const open = charge.amountCents - (allocated.get(charge.id) ?? 0);
    if (open <= 0) continue;
    const applied = Math.min(open, remaining);
    newAllocations.push({
      id: newId("alloc"),
      chargeId: charge.id,
      sourceType: "credit",
      sourceId: creditChargeId,
      amountCents: applied,
      createdAt,
    });
    remaining -= applied;
  }
  if (newAllocations.length > 0) {
    await db.insert(allocations).values(newAllocations);
  }
}

export async function createPayment(input: {
  policyId: string;
  origin: string;
  actorEmail: string;
}): Promise<PaymentRow> {
  const db = await getDb();
  const detail = await getPolicyDetail(input.policyId);
  if (!detail) throw new Error("Policy not found.");
  if (detail.statement.pendingPaymentsCents > 0) {
    throw new Error("A payment is already pending for this policy. Sync or cancel it first.");
  }
  if (detail.statement.balanceDueCents <= 0) {
    throw new Error("There is no amount due on this policy.");
  }

  const status = getFlutterwaveStatus();
  const paymentId = newId("pay");
  const createdAt = nowISO();
  const amountCents = detail.statement.balanceDueCents;
  const description = `Policy payment — ${detail.policy.policyNumber}`;

  await db.insert(payments).values({
    id: paymentId,
    policyId: detail.policy.id,
    amountCents,
    status: "pending",
    provider: status.mode === "flutterwave" ? "flutterwave" : "demo",
    providerRef: null,
    providerPaymentIntent: null,
    checkoutUrl: null,
    description,
    payerEmail: input.actorEmail,
    failureMessage: null,
    metadataJson: JSON.stringify({ balanceAtCreation: amountCents }),
    completedAt: null,
    createdAt,
  });

  if (status.mode === "flutterwave") {
    try {
      const session = await createFlutterwaveCheckout({
        paymentId,
        policyId: detail.policy.id,
        policyNumber: detail.policy.policyNumber,
        amountCents,
        description: `General liability premium — ${detail.policy.policyNumber}`,
        customerEmail: detail.customer.email,
        customerName: detail.customer.contactName,
        origin: input.origin,
      });
      await db
        .update(payments)
        .set({ providerRef: session.reference, checkoutUrl: session.url })
        .where(eq(payments.id, paymentId));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Flutterwave Checkout failed.";
      await db
        .update(payments)
        .set({ status: "failed", failureMessage: message, completedAt: nowISO() })
        .where(eq(payments.id, paymentId));
      throw new Error(message);
    }
  } else {
    await logIntegrationEvent({
      provider: "demo",
      eventType: "checkout.simulated.created",
      direction: "outbound",
      status: "simulated",
      externalId: paymentId,
      summary: `Started simulated checkout for ${formatMoney(amountCents)}`,
      payload: { paymentId, amountCents, mode: "simulated" },
      policyId: detail.policy.id,
      paymentId,
    });
  }

  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  return payment;
}

async function completePayment(
  paymentId: string,
  details: { providerRef?: string | null; paymentIntent?: string | null; source: string },
): Promise<void> {
  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === "succeeded") return;
  const completedAt = nowISO();

  await db
    .update(payments)
    .set({
      status: "succeeded",
      completedAt,
      providerRef: details.providerRef ?? payment.providerRef,
      providerPaymentIntent: details.paymentIntent ?? payment.providerPaymentIntent,
      failureMessage: null,
    })
    .where(eq(payments.id, paymentId));

  await applyPaymentToCharges(payment.policyId, payment.id, payment.amountCents);

  await logIntegrationEvent({
    provider: payment.provider === "flutterwave" ? "flutterwave" : "demo",
    eventType: "payment.succeeded",
    direction: "outbound",
    status: payment.provider === "flutterwave" ? "succeeded" : "simulated",
    externalId: details.paymentIntent ?? payment.providerRef ?? payment.id,
    summary: `Payment of ${formatMoney(payment.amountCents)} succeeded via ${details.source}`,
    payload: {
      paymentId,
      amountCents: payment.amountCents,
      source: details.source,
    },
    policyId: payment.policyId,
    paymentId: payment.id,
  });

  const detail = await getPolicyDetail(payment.policyId);
  if (detail) {
    await safeSendPolicyEmail({
      template: "payment_received",
      policyId: detail.policy.id,
      policyNumber: detail.policy.policyNumber,
      customerId: detail.customer.id,
      customerName: detail.customer.contactName,
      customerEmail: detail.customer.email,
      amountCents: payment.amountCents,
      rows: [
        ["Payment", formatMoney(payment.amountCents)],
        ["Date", formatDate(completedAt.slice(0, 10))],
        ["Method", payment.provider === "flutterwave" ? "Flutterwave sandbox card" : "Simulated test card"],
        ["Reference", payment.id],
      ],
    });
  }
}

export async function simulatePayment(
  paymentId: string,
  outcome: "succeeded" | "failed",
): Promise<void> {
  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!payment) throw new Error("Payment not found.");
  if (payment.provider !== "demo") throw new Error("This payment is not simulated.");
  if (payment.status !== "pending") throw new Error("This payment is no longer pending.");

  if (outcome === "succeeded") {
    await completePayment(payment.id, {
      providerRef: `demo_pi_${payment.id}`,
      paymentIntent: `demo_pi_${payment.id}`,
      source: "simulated checkout",
    });
    return;
  }

  const completedAt = nowISO();
  await db
    .update(payments)
    .set({
      status: "failed",
      failureMessage: "Card declined · test card 4000 0000 0000 0002",
      completedAt,
    })
    .where(eq(payments.id, payment.id));
  await logIntegrationEvent({
    provider: "demo",
    eventType: "payment.failed",
    direction: "outbound",
    status: "simulated",
    externalId: `demo_fail_${payment.id}`,
    summary: `Simulated card decline for ${formatMoney(payment.amountCents)}`,
    payload: { paymentId: payment.id, amountCents: payment.amountCents, outcome: "failed" },
    policyId: payment.policyId,
    paymentId: payment.id,
  });
}

export async function syncPayment(paymentId: string): Promise<PaymentRow | null> {
  const db = await getDb();
  const [payment] = await db.select().from(payments).where(eq(payments.id, paymentId)).limit(1);
  if (!payment) return null;
  if (
    payment.provider !== "flutterwave" ||
    payment.status !== "pending" ||
    !payment.providerRef
  ) {
    return payment;
  }

  const transaction = await verifyFlutterwaveTransaction(payment.providerRef);
  await logIntegrationEvent({
    provider: "flutterwave",
    eventType: "transaction.verified",
    direction: "inbound",
    status: transaction.status,
    externalId: transaction.transactionId ?? transaction.reference,
    summary: `Verified Flutterwave transaction ${transaction.reference} (${transaction.status})`,
    payload: {
      txRef: transaction.reference,
      status: transaction.status,
      amountCents: transaction.amountCents,
      currency: transaction.currency,
      transactionId: transaction.transactionId,
      flwRef: transaction.flwRef,
    },
    policyId: payment.policyId,
    paymentId: payment.id,
  });

  if (transaction.status === "successful" || transaction.status === "success") {
    if (transaction.amountCents !== payment.amountCents || transaction.currency !== "USD") {
      await db
        .update(payments)
        .set({
          status: "failed",
          failureMessage: `Flutterwave returned ${transaction.amountCents} ${transaction.currency}; expected ${payment.amountCents} USD.`,
          completedAt: nowISO(),
        })
        .where(eq(payments.id, payment.id));
    } else {
      await completePayment(payment.id, {
        providerRef: transaction.reference,
        paymentIntent: transaction.transactionId,
        source: "Flutterwave verify",
      });
    }
  } else if (["failed", "cancelled", "canceled"].includes(transaction.status)) {
    await db
      .update(payments)
      .set({
        status: "failed",
        failureMessage: `Flutterwave transaction ${transaction.status}.`,
        completedAt: nowISO(),
      })
      .where(eq(payments.id, payment.id));
  }

  const [updated] = await db.select().from(payments).where(eq(payments.id, payment.id)).limit(1);
  return updated;
}

export async function completeFlutterwavePaymentFromWebhook(input: {
  paymentId?: string | null;
  txRef: string;
  transactionId?: string | null;
  amountCents?: number | null;
  currency?: string | null;
  eventType: string;
}): Promise<void> {
  const db = await getDb();
  let payment: PaymentRow | undefined;
  if (input.paymentId) {
    [payment] = await db.select().from(payments).where(eq(payments.id, input.paymentId)).limit(1);
  }
  if (!payment) {
    [payment] = await db
      .select()
      .from(payments)
      .where(eq(payments.providerRef, input.txRef))
      .limit(1);
  }
  if (!payment) return;
  if (
    input.amountCents != null &&
    (input.amountCents !== payment.amountCents || (input.currency ?? "USD") !== "USD")
  ) {
    await db
      .update(payments)
      .set({
        status: "failed",
        failureMessage: `Flutterwave returned ${input.amountCents} ${input.currency ?? "unknown"}; expected ${payment.amountCents} USD.`,
        completedAt: nowISO(),
      })
      .where(eq(payments.id, payment.id));
    return;
  }
  await completePayment(payment.id, {
    providerRef: input.txRef,
    paymentIntent: input.transactionId ?? null,
    source: `Flutterwave webhook ${input.eventType}`,
  });
}

export async function createRefundForPolicy(input: {
  policyId: string;
  actorUserId: string;
}): Promise<RefundRow> {
  const db = await getDb();
  const detail = await getPolicyDetail(input.policyId);
  if (!detail) throw new Error("Policy not found.");
  if (detail.policy.status !== "cancelled") {
    throw new Error("Refunds are only issued after cancellation in this workflow.");
  }
  if (detail.statement.pendingPaymentsCents > 0) {
    throw new Error("Resolve the pending payment before issuing a refund.");
  }
  if (detail.statement.creditCents <= 0) throw new Error("There is no refundable credit on this policy.");
  if (detail.refunds.some((refund) => refund.status === "pending")) {
    throw new Error("A refund is already pending.");
  }

  const refundId = newId("ref");
  const amountCents = detail.statement.creditCents;
  const cancellationTxn = detail.transactions.find((txn) => txn.type === "cancellation");
  const createdAt = nowISO();
  const flutterwaveStatus = getFlutterwaveStatus();
  const successfulPayments = detail.payments.filter(
    (payment) => payment.status === "succeeded" && payment.amountCents > 0,
  );
  const flutterwavePayments = successfulPayments.filter(
    (payment) => payment.provider === "flutterwave" && payment.providerPaymentIntent,
  );
  const liveCapacity = flutterwaveStatus.mode === "flutterwave"
    ? flutterwavePayments.reduce((sum, payment) => sum + payment.amountCents, 0)
    : 0;
  const liveRefundTarget = Math.min(amountCents, liveCapacity);
  const demoRefundTarget = amountCents - liveRefundTarget;
  const refundProvider =
    liveRefundTarget > 0 && demoRefundTarget > 0
      ? "flutterwave+demo"
      : liveRefundTarget > 0
        ? "flutterwave"
        : "demo";

  await db.insert(refunds).values({
    id: refundId,
    policyId: detail.policy.id,
    transactionId: cancellationTxn?.id ?? null,
    amountCents,
    status: "pending",
    provider: refundProvider,
    providerRef: null,
    reason: `Pro-rata refund for cancellation effective ${formatDate(
      detail.policy.cancellationDate ?? todayISO(),
    )}.`,
    paymentIdsJson: JSON.stringify(successfulPayments.map((payment) => payment.id)),
    completedAt: null,
    createdAt,
  });

  if (liveRefundTarget > 0 && flutterwavePayments.length > 0) {
    let remaining = liveRefundTarget;
    const providerRefs: string[] = [];
    const statuses: Array<"pending" | "succeeded" | "failed"> = [];
    try {
      for (const payment of flutterwavePayments) {
        if (remaining <= 0) break;
        const refundable = Math.min(remaining, payment.amountCents);
        const result = await createFlutterwaveRefund({
          transactionId: payment.providerPaymentIntent!,
          amountCents: refundable,
          policyId: detail.policy.id,
          paymentId: payment.id,
          refundId,
          reason: "Pro-rata cancellation refund",
        });
        providerRefs.push(result.id);
        statuses.push(result.status);
        remaining -= refundable;
        if (result.status === "failed") {
          throw new Error(`Flutterwave refund ${result.id} returned ${result.rawStatus}.`);
        }
      }
      if (remaining > 0) throw new Error("Flutterwave refund did not cover the live portion.");
      if (demoRefundTarget > 0) {
        const demoRef = `demo_re_${refundId}`;
        providerRefs.push(demoRef);
        statuses.push("succeeded");
        await logIntegrationEvent({
          provider: "demo",
          eventType: "refund.succeeded",
          direction: "outbound",
          status: "simulated",
          externalId: demoRef,
          summary: `Simulated portion of refund: ${formatMoney(demoRefundTarget)}`,
          payload: { refundId, amountCents: demoRefundTarget, portion: "seeded demo history" },
          policyId: detail.policy.id,
          paymentId: null,
        });
      }
      const hasPending = statuses.includes("pending");
      await db
        .update(refunds)
        .set({
          status: hasPending ? "pending" : "succeeded",
          providerRef: providerRefs.join(","),
          completedAt: hasPending ? null : nowISO(),
        })
        .where(eq(refunds.id, refundId));
      if (hasPending) {
        const [pendingRefund] = await db
          .select()
          .from(refunds)
          .where(eq(refunds.id, refundId))
          .limit(1);
        return pendingRefund;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Flutterwave refund failed.";
      await db
        .update(refunds)
        .set({
          status: "failed",
          providerRef: providerRefs.join(",") || null,
          reason: `${detail.policy.cancellationReason ?? "Cancellation"} · ${message}`,
          completedAt: nowISO(),
        })
        .where(eq(refunds.id, refundId));
      throw new Error(message);
    }
  } else {
    await db
      .update(refunds)
      .set({
        status: "succeeded",
        providerRef: `demo_re_${refundId}`,
        completedAt: nowISO(),
      })
      .where(eq(refunds.id, refundId));
    await logIntegrationEvent({
      provider: "demo",
      eventType: "refund.succeeded",
      direction: "outbound",
      status: "simulated",
      externalId: `demo_re_${refundId}`,
      summary: `Simulated refund of ${formatMoney(amountCents)}`,
      payload: { refundId, amountCents },
      policyId: detail.policy.id,
      paymentId: null,
    });
  }

  await safeSendPolicyEmail({
    template: "refund",
    policyId: detail.policy.id,
    policyNumber: detail.policy.policyNumber,
    customerId: detail.customer.id,
    customerName: detail.customer.contactName,
    customerEmail: detail.customer.email,
    amountCents,
    rows: [
      ["Refund", formatMoney(amountCents)],
      ["Policy", detail.policy.policyNumber],
      ["Method", refundProvider === "flutterwave" ? "Flutterwave sandbox card" : refundProvider === "flutterwave+demo" ? "Flutterwave sandbox + seeded demo payments" : "Simulated original payment"],
      ["Reference", refundId],
    ],
  });

  const [refund] = await db.select().from(refunds).where(eq(refunds.id, refundId)).limit(1);
  return refund;
}

export async function safeSendPolicyEmail(
  input: Parameters<typeof sendPolicyEmail>[0],
): Promise<void> {
  try {
    await sendPolicyEmail(input);
  } catch (error) {
    console.error("Email delivery failed", error);
  }
}

export async function getStatementCsv(policyId: string): Promise<string | null> {
  const detail = await getPolicyDetail(policyId);
  if (!detail) return null;
  const header = "date,type,description,charge,payment,refund,balance,reference";
  const lines = detail.statement.rows.map((row) => {
    const charge = row.chargeCents === null ? "" : (row.chargeCents / 100).toFixed(2);
    const payment = row.paymentCents === null ? "" : (row.paymentCents / 100).toFixed(2);
    const refund = row.refundCents === null ? "" : (row.refundCents / 100).toFixed(2);
    const reference = row.transactionId ?? row.paymentId ?? row.refundId ?? "";
    return [
      row.at.slice(0, 10),
      row.type,
      `"${row.description.replaceAll('"', '""')}"`,
      charge,
      payment,
      refund,
      (row.balanceCents / 100).toFixed(2),
      reference,
    ].join(",");
  });
  return [header, ...lines].join("\n");
}

export async function getIntegrationLog() {
  const db = await getDb();
  const [events, recentEmails] = await Promise.all([
    db
      .select()
      .from(integrationEvents)
      .orderBy(desc(integrationEvents.createdAt))
      .limit(80),
    db.select().from(emails).orderBy(desc(emails.createdAt)).limit(20),
  ]);
  return { events, recentEmails };
}

import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const timestamps = {
  createdAt: text("created_at").notNull(),
};

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    name: text("name").notNull(),
    role: text("role", { enum: ["broker", "policyholder"] }).notNull(),
    customerId: text("customer_id"),
    ...timestamps,
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const customers = sqliteTable("customers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  industryCode: text("industry_code").notNull(),
  annualRevenueCents: integer("annual_revenue_cents").notNull(),
  addressLine1: text("address_line1").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  postalCode: text("postal_code").notNull(),
  ...timestamps,
});

export const policies = sqliteTable(
  "policies",
  {
    id: text("id").primaryKey(),
    policyNumber: text("policy_number").notNull(),
    customerId: text("customer_id").notNull(),
    productCode: text("product_code").notNull().default("CGL"),
    status: text("status", { enum: ["active", "cancelled"] }).notNull(),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    limitCode: text("limit_code").notNull(),
    deductibleCents: integer("deductible_cents").notNull().default(0),
    baseAnnualPremiumCents: integer("base_annual_premium_cents").notNull(),
    termPremiumCents: integer("term_premium_cents").notNull(),
    ratingJson: text("rating_json").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    cancelledAt: text("cancelled_at"),
    cancellationDate: text("cancellation_date"),
    cancellationReason: text("cancellation_reason"),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("policies_number_idx").on(table.policyNumber),
    index("policies_customer_idx").on(table.customerId),
  ],
);

export const coverages = sqliteTable(
  "coverages",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id").notNull(),
    code: text("code").notNull(),
    name: text("name").notNull(),
    annualPremiumCents: integer("annual_premium_cents").notNull(),
    effectiveDate: text("effective_date").notNull(),
    originalEffectiveDate: text("original_effective_date").notNull(),
    status: text("status", { enum: ["active", "cancelled"] }).notNull(),
    addedTransactionId: text("added_transaction_id").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("coverages_policy_code_idx").on(table.policyId, table.code),
  ],
);

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id").notNull(),
    type: text("type", {
      enum: ["issue", "endorsement", "correction", "cancellation"],
    }).notNull(),
    effectiveDate: text("effective_date").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    summary: text("summary").notNull(),
    calculationJson: text("calculation_json").notNull(),
    metadataJson: text("metadata_json"),
    relatedTransactionId: text("related_transaction_id"),
    ...timestamps,
  },
  (table) => [index("transactions_policy_idx").on(table.policyId)],
);

export const charges = sqliteTable(
  "charges",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id").notNull(),
    transactionId: text("transaction_id").notNull(),
    coverageId: text("coverage_id"),
    kind: text("kind", {
      enum: ["premium", "endorsement", "correction", "cancellation"],
    }).notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    effectiveDate: text("effective_date").notNull(),
    calculationJson: text("calculation_json").notNull(),
    ...timestamps,
  },
  (table) => [
    index("charges_policy_idx").on(table.policyId),
    index("charges_transaction_idx").on(table.transactionId),
  ],
);

export const payments = sqliteTable(
  "payments",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id").notNull(),
    amountCents: integer("amount_cents").notNull(),
    status: text("status", {
      enum: ["pending", "succeeded", "failed"],
    }).notNull(),
    provider: text("provider").notNull(),
    providerRef: text("provider_ref"),
    providerPaymentIntent: text("provider_payment_intent"),
    checkoutUrl: text("checkout_url"),
    description: text("description").notNull(),
    payerEmail: text("payer_email"),
    failureMessage: text("failure_message"),
    metadataJson: text("metadata_json"),
    completedAt: text("completed_at"),
    ...timestamps,
  },
  (table) => [index("payments_policy_idx").on(table.policyId)],
);

export const refunds = sqliteTable(
  "refunds",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id").notNull(),
    transactionId: text("transaction_id"),
    amountCents: integer("amount_cents").notNull(),
    status: text("status", {
      enum: ["pending", "succeeded", "failed"],
    }).notNull(),
    provider: text("provider").notNull(),
    providerRef: text("provider_ref"),
    reason: text("reason").notNull(),
    paymentIdsJson: text("payment_ids_json"),
    completedAt: text("completed_at"),
    ...timestamps,
  },
  (table) => [index("refunds_policy_idx").on(table.policyId)],
);

export const allocations = sqliteTable(
  "allocations",
  {
    id: text("id").primaryKey(),
    chargeId: text("charge_id").notNull(),
    sourceType: text("source_type", { enum: ["payment", "credit"] }).notNull(),
    sourceId: text("source_id").notNull(),
    amountCents: integer("amount_cents").notNull(),
    ...timestamps,
  },
  (table) => [
    index("allocations_charge_idx").on(table.chargeId),
    index("allocations_source_idx").on(table.sourceType, table.sourceId),
  ],
);

export const integrationEvents = sqliteTable(
  "integration_events",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull(),
    eventType: text("event_type").notNull(),
    direction: text("direction", { enum: ["outbound", "inbound"] }).notNull(),
    status: text("status").notNull(),
    externalId: text("external_id"),
    summary: text("summary").notNull(),
    payloadJson: text("payload_json"),
    policyId: text("policy_id"),
    paymentId: text("payment_id"),
    ...timestamps,
  },
  (table) => [index("integration_events_created_idx").on(table.createdAt)],
);

export const emails = sqliteTable(
  "emails",
  {
    id: text("id").primaryKey(),
    policyId: text("policy_id"),
    customerId: text("customer_id"),
    toEmail: text("to_email").notNull(),
    subject: text("subject").notNull(),
    template: text("template").notNull(),
    status: text("status", {
      enum: ["sent", "simulated", "failed"],
    }).notNull(),
    provider: text("provider").notNull(),
    providerRef: text("provider_ref"),
    html: text("html").notNull(),
    error: text("error"),
    sentAt: text("sent_at"),
    ...timestamps,
  },
  (table) => [index("emails_policy_idx").on(table.policyId)],
);

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

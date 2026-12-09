export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  customer_id TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  industry_code TEXT NOT NULL,
  annual_revenue_cents INTEGER NOT NULL,
  address_line1 TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  postal_code TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS policies (
  id TEXT PRIMARY KEY,
  policy_number TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  product_code TEXT NOT NULL DEFAULT 'CGL',
  status TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  limit_code TEXT NOT NULL,
  deductible_cents INTEGER NOT NULL DEFAULT 0,
  base_annual_premium_cents INTEGER NOT NULL,
  term_premium_cents INTEGER NOT NULL,
  rating_json TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  cancelled_at TEXT,
  cancellation_date TEXT,
  cancellation_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS policies_number_idx ON policies (policy_number);
CREATE INDEX IF NOT EXISTS policies_customer_idx ON policies (customer_id);

CREATE TABLE IF NOT EXISTS coverages (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  annual_premium_cents INTEGER NOT NULL,
  effective_date TEXT NOT NULL,
  original_effective_date TEXT NOT NULL,
  status TEXT NOT NULL,
  added_transaction_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS coverages_policy_code_idx ON coverages (policy_id, code);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL,
  type TEXT NOT NULL,
  effective_date TEXT NOT NULL,
  actor_user_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  calculation_json TEXT NOT NULL,
  metadata_json TEXT,
  related_transaction_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS transactions_policy_idx ON transactions (policy_id);

CREATE TABLE IF NOT EXISTS charges (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  coverage_id TEXT,
  kind TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  effective_date TEXT NOT NULL,
  calculation_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS charges_policy_idx ON charges (policy_id);
CREATE INDEX IF NOT EXISTS charges_transaction_idx ON charges (transaction_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  provider_payment_intent TEXT,
  checkout_url TEXT,
  description TEXT NOT NULL,
  payer_email TEXT,
  failure_message TEXT,
  metadata_json TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS payments_policy_idx ON payments (policy_id);

CREATE TABLE IF NOT EXISTS refunds (
  id TEXT PRIMARY KEY,
  policy_id TEXT NOT NULL,
  transaction_id TEXT,
  amount_cents INTEGER NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  reason TEXT NOT NULL,
  payment_ids_json TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS refunds_policy_idx ON refunds (policy_id);

CREATE TABLE IF NOT EXISTS allocations (
  id TEXT PRIMARY KEY,
  charge_id TEXT NOT NULL,
  source_type TEXT NOT NULL,
  source_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS allocations_charge_idx ON allocations (charge_id);
CREATE INDEX IF NOT EXISTS allocations_source_idx ON allocations (source_type, source_id);

CREATE TABLE IF NOT EXISTS integration_events (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  event_type TEXT NOT NULL,
  direction TEXT NOT NULL,
  status TEXT NOT NULL,
  external_id TEXT,
  summary TEXT NOT NULL,
  payload_json TEXT,
  policy_id TEXT,
  payment_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS integration_events_created_idx ON integration_events (created_at);

CREATE TABLE IF NOT EXISTS emails (
  id TEXT PRIMARY KEY,
  policy_id TEXT,
  customer_id TEXT,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  template TEXT NOT NULL,
  status TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  html TEXT NOT NULL,
  error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS emails_policy_idx ON emails (policy_id);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

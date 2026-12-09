"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Loader2, Sparkles } from "lucide-react";
import {
  INDUSTRIES,
  LIMITS,
  quotePolicyBase,
  type BaseQuote,
} from "@/lib/calc";
import { defaultEndDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn, Field } from "./ui";
import Link from "next/link";

type CustomerOption = {
  id: string;
  name: string;
  contactName: string;
  email: string;
  industryCode: string;
  annualRevenueCents: number;
  city: string;
  state: string;
};

type Mode = "existing" | "new";

export function NewPolicyForm({
  customers,
  today,
}: {
  customers: CustomerOption[];
  today: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(customers.length > 0 ? "existing" : "new");
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newCustomer, setNewCustomer] = useState({
    name: "",
    contactName: "",
    email: "",
    phone: "",
    industryCode: "cafe",
    annualRevenue: "1200000",
    addressLine1: "",
    city: "",
    state: "OR",
    postalCode: "",
  });

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(defaultEndDate(today));
  const [limitCode, setLimitCode] = useState("1m2m");
  const [deductible, setDeductible] = useState("1000");

  const selectedCustomer = customers.find((customer) => customer.id === customerId);
  const industryCode = mode === "existing" ? selectedCustomer?.industryCode ?? "cafe" : newCustomer.industryCode;
  const revenueCents =
    mode === "existing"
      ? selectedCustomer?.annualRevenueCents ?? 100_000_000
      : Math.round((Number(newCustomer.annualRevenue.replace(/[,$\s]/g, "")) || 0) * 100);

  let quote: BaseQuote | null = null;
  try {
    if (endDate >= startDate) {
      quote = quotePolicyBase({
        industryCode,
        annualRevenueCents: revenueCents,
        limitCode,
        startDate,
        endDate,
      });
    }
  } catch {
    quote = null;
  }

  const deductibleCents = Math.round((Number(deductible.replace(/[,$\s]/g, "")) || 0) * 100);
  const canSubmit = Boolean(quote && deductibleCents >= 0 && !busy);

  async function submit() {
    if (!quote) return;
    setBusy(true);
    setError(null);
    try {
      let resolvedCustomerId = customerId;
      if (mode === "new") {
        const customerResponse = await fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newCustomer.name,
            contactName: newCustomer.contactName,
            email: newCustomer.email,
            phone: newCustomer.phone,
            industryCode: newCustomer.industryCode,
            annualRevenueCents: revenueCents,
            addressLine1: newCustomer.addressLine1,
            city: newCustomer.city,
            state: newCustomer.state,
            postalCode: newCustomer.postalCode,
          }),
        });
        const customerData = (await customerResponse.json().catch(() => ({}))) as {
          error?: string;
          customerId?: string;
        };
        if (!customerResponse.ok || !customerData.customerId) {
          setError(customerData.error ?? "Could not create the customer.");
          return;
        }
        resolvedCustomerId = customerData.customerId;
      }

      const policyResponse = await fetch("/api/policies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: resolvedCustomerId,
          startDate,
          endDate,
          limitCode,
          deductibleCents,
        }),
      });
      const policyData = (await policyResponse.json().catch(() => ({}))) as {
        error?: string;
        policyId?: string;
      };
      if (!policyResponse.ok || !policyData.policyId) {
        setError(policyData.error ?? "Could not issue the policy.");
        return;
      }
      router.push(`/broker/policies/${policyData.policyId}?issued=1`);
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,0.8fr)]">
      <div className="space-y-5">
        <div className="card p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-600">Step 1</div>
              <h2 className="mt-1 text-[19px] font-semibold text-ink">Who is the policy for?</h2>
            </div>
            <div className="flex rounded-xl border border-line bg-paper p-0.5">
              <button
                type="button"
                onClick={() => setMode("existing")}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11px] font-semibold",
                  mode === "existing" ? "bg-white text-pine shadow-sm" : "text-muted",
                )}
              >
                Existing
              </button>
              <button
                type="button"
                onClick={() => setMode("new")}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 text-[11px] font-semibold",
                  mode === "new" ? "bg-white text-pine shadow-sm" : "text-muted",
                )}
              >
                New customer
              </button>
            </div>
          </div>

          {mode === "existing" ? (
            <div className="mt-4">
              <label className="block">
                <span className="label">Customer</span>
                <select className="input" value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.name} — {customer.email}
                    </option>
                  ))}
                </select>
              </label>
              {selectedCustomer && (
                <div className="mt-3 grid gap-2 rounded-xl border border-line bg-paper px-3.5 py-3 text-[11.5px] sm:grid-cols-2">
                  <div>
                    <span className="text-muted">Contact</span>
                    <div className="mt-0.5 font-medium text-ink">{selectedCustomer.contactName}</div>
                  </div>
                  <div>
                    <span className="text-muted">Location</span>
                    <div className="mt-0.5 font-medium text-ink">
                      {selectedCustomer.city}, {selectedCustomer.state}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted">Industry</span>
                    <div className="mt-0.5 font-medium text-ink">
                      {INDUSTRIES.find((industry) => industry.code === selectedCustomer.industryCode)?.label}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted">Annual revenue</span>
                    <div className="mt-0.5 font-medium text-ink">{formatMoney(selectedCustomer.annualRevenueCents)}</div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Business name" className="sm:col-span-2">
                <input
                  className="input"
                  value={newCustomer.name}
                  onChange={(event) => setNewCustomer({ ...newCustomer, name: event.target.value })}
                  placeholder="Northstar Coffee Co."
                />
              </Field>
              <Field label="Primary contact">
                <input
                  className="input"
                  value={newCustomer.contactName}
                  onChange={(event) => setNewCustomer({ ...newCustomer, contactName: event.target.value })}
                  placeholder="Jordan Lee"
                />
              </Field>
              <Field label="Email">
                <input
                  className="input"
                  type="email"
                  value={newCustomer.email}
                  onChange={(event) => setNewCustomer({ ...newCustomer, email: event.target.value })}
                  placeholder="jordan@northstar.test"
                />
              </Field>
              <Field label="Phone">
                <input
                  className="input"
                  value={newCustomer.phone}
                  onChange={(event) => setNewCustomer({ ...newCustomer, phone: event.target.value })}
                  placeholder="(503) 555-0100"
                />
              </Field>
              <Field label="Industry">
                <select
                  className="input"
                  value={newCustomer.industryCode}
                  onChange={(event) => setNewCustomer({ ...newCustomer, industryCode: event.target.value })}
                >
                  {INDUSTRIES.map((industry) => (
                    <option key={industry.code} value={industry.code}>
                      {industry.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Annual revenue (USD)" hint="Used for the revenue-band factor.">
                <input
                  className="input"
                  inputMode="numeric"
                  value={newCustomer.annualRevenue}
                  onChange={(event) => setNewCustomer({ ...newCustomer, annualRevenue: event.target.value })}
                  placeholder="1,200,000"
                />
              </Field>
              <Field label="Address">
                <input
                  className="input"
                  value={newCustomer.addressLine1}
                  onChange={(event) => setNewCustomer({ ...newCustomer, addressLine1: event.target.value })}
                  placeholder="814 SE Alder Street"
                />
              </Field>
              <div className="grid grid-cols-[1fr_70px_90px] gap-2">
                <Field label="City">
                  <input
                    className="input"
                    value={newCustomer.city}
                    onChange={(event) => setNewCustomer({ ...newCustomer, city: event.target.value })}
                    placeholder="Portland"
                  />
                </Field>
                <Field label="State">
                  <input
                    className="input"
                    value={newCustomer.state}
                    onChange={(event) => setNewCustomer({ ...newCustomer, state: event.target.value })}
                  />
                </Field>
                <Field label="ZIP">
                  <input
                    className="input"
                    value={newCustomer.postalCode}
                    onChange={(event) => setNewCustomer({ ...newCustomer, postalCode: event.target.value })}
                    placeholder="97214"
                  />
                </Field>
              </div>
              <div className="rounded-xl border border-line bg-paper px-3 py-2 text-[10.5px] leading-4 text-muted sm:col-span-2">
                Demo portal access is created automatically with password{" "}
                <code className="rounded bg-white px-1 font-mono text-pine">trial2026</code>. A production
                flow would send a magic link instead.
              </div>
            </div>
          )}
        </div>

        <div className="card p-5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-amber-600">Step 2</div>
          <h2 className="mt-1 text-[19px] font-semibold text-ink">Coverage and term</h2>
          <p className="mt-1 text-[12px] leading-5 text-muted">
            One product: commercial general liability. Premium is annualized by class, revenue band, and
            limit, then prorated over the policy term.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Field label="Policy start">
              <input
                type="date"
                className="input"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setEndDate(defaultEndDate(event.target.value));
                }}
              />
            </Field>
            <Field label="Policy end" hint="Inclusive. Defaults to the day before the 12-month anniversary.">
              <input
                type="date"
                className="input"
                value={endDate}
                min={startDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
            </Field>
            <Field label="Liability limits">
              <select className="input" value={limitCode} onChange={(event) => setLimitCode(event.target.value)}>
                {LIMITS.map((limit) => (
                  <option key={limit.code} value={limit.code}>
                    {limit.label} — factor {limit.factor.toFixed(2)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Deductible (USD)">
              <input
                className="input"
                inputMode="numeric"
                value={deductible}
                onChange={(event) => setDeductible(event.target.value)}
              />
            </Field>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-danger/20 bg-danger-100 px-4 py-3 text-[12px] text-danger">
            {error}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="card sticky top-4 overflow-hidden">
          <div className="border-b border-line bg-pine px-5 py-4 text-paper">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-pine-100/60">
              <Sparkles size={12} className="text-amber" /> Live rating preview
            </div>
            <div className="mt-2 font-serif text-[38px] font-semibold leading-none">
              {quote ? formatMoney(quote.termPremiumCents) : "—"}
            </div>
            <div className="mt-1 text-[11px] text-pine-100/60">
              {quote ? `${quote.termDays}-day term premium` : "Check dates and revenue"}
            </div>
          </div>
          {quote ? (
            <div className="px-5 py-4">
              <div className="space-y-1.5 text-[11.5px]">
                {quote.calculation.lines
                  .filter((line) => ["Annual premium", "Term factor", "Term premium"].includes(line.label))
                  .map((line) => (
                    <div key={line.label} className="flex items-center justify-between border-b border-line py-1.5 last:border-0">
                      <span className="text-muted">{line.label}</span>
                      <span className={cn("mono", line.emphasis && "font-semibold text-pine")}>{line.value}</span>
                    </div>
                  ))}
              </div>
              <div className="mt-3 rounded-xl bg-paper px-3 py-2.5 text-[10.5px] leading-4 text-muted">
                Revenue band: <span className="font-medium text-ink">{quote.revenueBand.label}</span> ·
                class base {formatMoney(quote.industry.baseAnnualPremiumCents)}. No taxes, fees, or
                commissions in this trial.
              </div>
              <button type="button" className="btn-primary mt-4 w-full" onClick={() => void submit()} disabled={!canSubmit}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
                Issue policy · {formatMoney(quote.termPremiumCents)} due
              </button>
              <Link href="/broker/policies" className="btn-ghost mt-2 w-full">
                <ArrowLeft size={14} /> Back to policy book
              </Link>
            </div>
          ) : (
            <div className="px-5 py-6 text-[12px] text-muted">
              Enter a valid term and revenue to see the premium.
            </div>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-paper-2 p-4 text-[10.5px] leading-5 text-muted">
          <div className="mb-1 font-semibold uppercase tracking-[0.08em] text-ink">Rating assumptions</div>
          Class base rates by industry; revenue-band factor 0.85–1.60; limit factor 1.00–1.65;
          actual/365 day basis; both start and end dates are covered; minimum term premium $500.
        </div>
      </div>
    </div>
  );
}

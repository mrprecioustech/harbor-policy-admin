import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Building2, KeyRound, Mail, MapPin, Plus } from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getCustomerDetail } from "@/lib/policy-service";
import { getIndustry, getRevenueBand } from "@/lib/calc";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { Badge, ButtonLink, EmptyState, InfoRow, PageHeader, SectionHeading } from "@/components/ui";
import { PolicyTable } from "@/components/policy-table";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireBroker();
  const { id } = await params;
  const detail = await getCustomerDetail(id);
  if (!detail) notFound();
  const { customer, policies } = detail;
  const industry = getIndustry(customer.industryCode);
  const band = getRevenueBand(customer.annualRevenueCents);
  const firstPolicy = policies[0];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-[11px] text-muted">
        <Link href="/broker/customers" className="inline-flex items-center gap-1 hover:text-pine">
          <ArrowLeft size={12} /> Customers
        </Link>
        <span className="text-line-strong">/</span>
        <span>{customer.name}</span>
      </div>

      <PageHeader
        eyebrow={`${industry.label} · ${customer.city}, ${customer.state}`}
        title={customer.name}
        subtitle={`${customer.contactName} · ${customer.email} · ${customer.phone}`}
        actions={
          <>
            {firstPolicy && (
              <ButtonLink href={`/portal/policies/${firstPolicy.policy.id}`} variant="secondary" target="_blank">
                <ArrowUpRight size={14} /> Preview portal
              </ButtonLink>
            )}
            <ButtonLink href="/broker/policies/new">
              <Plus size={15} /> New policy
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
        <div className="space-y-5">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <SectionHeading title="Policies" subtitle={`${policies.length} policy record${policies.length === 1 ? "" : "s"}`} />
            </div>
            {policies.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title="No policies"
                  body="This customer does not have a policy yet. Issue one to start the workflow."
                  action={<ButtonLink href="/broker/policies/new">Issue policy</ButtonLink>}
                />
              </div>
            ) : (
              <PolicyTable summaries={policies} showCustomer={false} />
            )}
          </div>

          <div className="card p-5">
            <SectionHeading title="Account profile" subtitle="Inputs used by the rating model" />
            <dl className="mt-3">
              <InfoRow label="Legal name" value={customer.name} />
              <InfoRow label="Primary contact" value={customer.contactName} />
              <InfoRow label="Email" value={customer.email} />
              <InfoRow label="Phone" value={customer.phone} />
              <InfoRow label="Industry class" value={industry.label} />
              <InfoRow
                label="Annual revenue"
                value={`${formatMoney(customer.annualRevenueCents)} · ${band.label} band (×${band.factor.toFixed(2)})`}
              />
              <InfoRow label="Address" value={`${customer.addressLine1}, ${customer.city}, ${customer.state} ${customer.postalCode}`} />
              <InfoRow label="Customer since" value={formatDate(customer.createdAt.slice(0, 10))} />
            </dl>
          </div>
        </div>

        <aside className="space-y-5">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
              <KeyRound size={13} /> Portal access
            </div>
            <div className="mt-3 rounded-xl border border-line bg-paper px-3.5 py-3">
              <div className="text-[10px] uppercase tracking-[0.08em] text-muted">Email</div>
              <div className="mt-0.5 text-[12px] font-semibold text-ink">{customer.email}</div>
              <div className="mt-2 text-[10px] uppercase tracking-[0.08em] text-muted">Demo password</div>
              <div className="mt-0.5 font-mono text-[12px] font-semibold text-pine">trial2026</div>
            </div>
            <p className="mt-3 text-[10.5px] leading-4 text-muted">
              The policyholder sees their own coverage and statement only. Broker controls are not
              available in the portal.
            </p>
            <div className="mt-3 flex items-center gap-2 text-[10px] text-muted/70">
              <Mail size={11} /> All messages use fictional addresses
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-muted">
              <Building2 size={13} /> Business details
            </div>
            <div className="mt-3 space-y-2 text-[11.5px] leading-5 text-muted">
              <div className="flex items-start gap-2">
                <MapPin size={13} className="mt-1 shrink-0 text-pine" />
                <span>
                  {customer.addressLine1}
                  <br />
                  {customer.city}, {customer.state} {customer.postalCode}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="sand">{industry.label}</Badge>
              </div>
            </div>
          </div>

          {policies.length > 0 && (
            <div className="rounded-2xl border border-line bg-paper-2 p-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">Open balances</div>
              <div className="mt-2 font-serif text-[30px] font-semibold text-ink">
                {formatMoney(policies.reduce((sum, policy) => sum + policy.balanceDueCents, 0))}
              </div>
              <div className="mt-1 text-[10.5px] text-muted">
                {policies.filter((policy) => policy.pendingCents > 0).length > 0
                  ? "One or more payments pending"
                  : "No pending provider payments"}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

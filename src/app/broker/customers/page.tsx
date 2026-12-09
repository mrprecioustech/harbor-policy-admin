import Link from "next/link";
import { ArrowUpRight, Building2, Plus, Users } from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getCustomersWithPolicies } from "@/lib/policy-service";
import { getIndustry } from "@/lib/calc";
import { formatMoney } from "@/lib/money";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export default async function CustomersPage() {
  await requireBroker();
  const rows = await getCustomersWithPolicies();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Accounts"
        title="Customers"
        subtitle="Fictional commercial insureds. Each policyholder can sign in with their email and the demo password to view coverage and pay."
        actions={<ButtonLink href="/broker/policies/new"><Plus size={15} /> New policy</ButtonLink>}
      />

      {rows.length === 0 ? (
        <EmptyState
          title="No customers yet"
          body="Issue the first policy to create a customer and portal account."
          action={<ButtonLink href="/broker/policies/new">New policy</ButtonLink>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ customer, policies, balanceDueCents }) => {
            const industry = getIndustry(customer.industryCode);
            return (
              <div key={customer.id} className="card flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pine-100 text-pine">
                    <Building2 size={18} />
                  </div>
                  <Badge tone={balanceDueCents > 0 ? "amber" : "green"}>
                    {balanceDueCents > 0 ? `${formatMoney(balanceDueCents)} due` : "Balance clear"}
                  </Badge>
                </div>
                <Link href={`/broker/customers/${customer.id}`} className="mt-3 block">
                  <h2 className="text-[17px] font-semibold leading-tight text-ink hover:text-pine">
                    {customer.name}
                  </h2>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {customer.city}, {customer.state} · {industry.label}
                  </div>
                </Link>
                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-paper px-3 py-2.5 text-[11px]">
                  <div>
                    <div className="text-muted">Contact</div>
                    <div className="mt-0.5 font-medium text-ink">{customer.contactName}</div>
                  </div>
                  <div>
                    <div className="text-muted">Annual revenue</div>
                    <div className="mt-0.5 font-medium text-ink">{formatMoney(customer.annualRevenueCents)}</div>
                  </div>
                  <div>
                    <div className="text-muted">Policies</div>
                    <div className="mt-0.5 font-medium text-ink">{policies.length}</div>
                  </div>
                  <div>
                    <div className="text-muted">Portal</div>
                    <div className="mt-0.5 truncate font-medium text-pine">{customer.email}</div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                  <span className="text-[10px] text-muted">Password: trial2026</span>
                  <Link
                    href={`/broker/customers/${customer.id}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pine hover:underline"
                  >
                    Open <ArrowUpRight size={12} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-line bg-paper-2 px-4 py-3 text-[11px] text-muted">
        <Users size={14} className="text-pine" />
        All portal accounts use fictional credentials. Customer-created accounts get the same demo
        password in this work trial; production would use magic links.
      </div>
    </div>
  );
}

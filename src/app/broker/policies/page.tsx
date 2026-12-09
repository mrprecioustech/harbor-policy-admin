import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { requireBroker } from "@/lib/auth";
import { getPolicySummaries } from "@/lib/policy-service";
import { formatMoney } from "@/lib/money";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { PolicyTable } from "@/components/policy-table";
import { cn } from "@/components/ui";

export default async function PoliciesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireBroker();
  const params = await searchParams;
  const status = params.status === "active" || params.status === "cancelled" ? params.status : "all";
  const query = (params.q ?? "").trim().toLowerCase();
  const all = await getPolicySummaries();
  const filtered = all.filter((summary) => {
    if (status !== "all" && summary.policy.status !== status) return false;
    if (!query) return true;
    return [
      summary.policy.policyNumber,
      summary.customer.name,
      summary.customer.contactName,
      summary.customer.email,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query);
  });

  const totalDue = filtered.reduce((sum, summary) => sum + summary.balanceDueCents, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Policy administration"
        title="Policy book"
        subtitle="Issue, service, and reconcile every commercial policy. Filters and search operate on live ledger data."
        actions={<ButtonLink href="/broker/policies/new"><Plus size={15} /> New policy</ButtonLink>}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Policies in view</div>
          <div className="mt-2 font-serif text-[28px] font-semibold text-ink">{filtered.length}</div>
          <div className="mt-1 text-[11px] text-muted">{all.length} total in the book</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Active premium</div>
          <div className="mt-2 font-serif text-[28px] font-semibold text-ink">
            {formatMoney(
              filtered
                .filter((summary) => summary.policy.status === "active")
                .reduce((sum, summary) => sum + summary.policy.termPremiumCents, 0),
            )}
          </div>
          <div className="mt-1 text-[11px] text-muted">Term premium, not annualized</div>
        </div>
        <div className="card px-5 py-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted">Outstanding in view</div>
          <div className="mt-2 font-serif text-[28px] font-semibold text-ink">{formatMoney(totalDue)}</div>
          <div className="mt-1 text-[11px] text-muted">Excludes pending provider payments</div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { key: "all", label: "All", count: all.length },
              { key: "active", label: "Active", count: all.filter((summary) => summary.policy.status === "active").length },
              {
                key: "cancelled",
                label: "Cancelled",
                count: all.filter((summary) => summary.policy.status === "cancelled").length,
              },
            ].map((tab) => (
              <Link
                key={tab.key}
                href={`/broker/policies${tab.key === "all" ? "" : `?status=${tab.key}`}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors",
                  status === tab.key ? "bg-pine text-white" : "text-muted hover:bg-paper hover:text-ink",
                )}
              >
                {tab.label}
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[9px]",
                    status === tab.key ? "bg-white/15" : "bg-paper text-muted",
                  )}
                >
                  {tab.count}
                </span>
              </Link>
            ))}
          </div>
          <form action="/broker/policies" className="relative">
            {status !== "all" && <input type="hidden" name="status" value={status} />}
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Search policy, insured, email…"
              className="input h-9 w-full pl-8 text-[12px] sm:w-64"
            />
          </form>
        </div>
        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No policies found"
              body="Try a different search or status filter, or issue a new policy to start the workflow."
              action={<ButtonLink href="/broker/policies/new"><Plus size={15} /> New policy</ButtonLink>}
            />
          </div>
        ) : (
          <PolicyTable summaries={filtered} />
        )}
        <div className="flex items-center justify-between border-t border-line bg-paper/40 px-4 py-2.5 text-[10.5px] text-muted">
          <span>
            {filtered.length} of {all.length} policies
          </span>
          <Badge tone="green">USD · fictional data</Badge>
        </div>
      </div>
    </div>
  );
}

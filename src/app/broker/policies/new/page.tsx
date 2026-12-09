import { desc } from "drizzle-orm";
import { requireBroker } from "@/lib/auth";
import { getDb, customers } from "@/db";
import { PageHeader } from "@/components/ui";
import { NewPolicyForm } from "@/components/new-policy-form";
import { todayISO } from "@/lib/dates";

export default async function NewPolicyPage() {
  await requireBroker();
  const db = await getDb();
  const rows = await db.select().from(customers).orderBy(desc(customers.createdAt));
  const options = rows.map((customer) => ({
    id: customer.id,
    name: customer.name,
    contactName: customer.contactName,
    email: customer.email,
    industryCode: customer.industryCode,
    annualRevenueCents: customer.annualRevenueCents,
    city: customer.city,
    state: customer.state,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="New business"
        title="Issue a policy"
        subtitle="Create a fictional customer and issue a general liability policy. The premium is calculated live, stored with the transaction, and collected through the sandbox payment flow."
      />
      <NewPolicyForm customers={options} today={todayISO()} />
    </div>
  );
}

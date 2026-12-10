import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { AppShell, type NavItem } from "@/components/app-shell";
import { formatDate, todayISO } from "@/lib/dates";
import { getFlutterwaveStatus } from "@/lib/integrations";
import { customers, getDb } from "@/db";

const nav: NavItem[] = [
  { href: "/portal", label: "My coverage", icon: "coverage" },
  { href: "/portal/payments", label: "Payments", icon: "payments" },
];

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const preview = user.role === "broker";

  let orgLabel = "Broker preview";
  if (!preview) {
    const db = await getDb();
    const [customer] = user.customerId
      ? await db.select().from(customers).where(eq(customers.id, user.customerId)).limit(1)
      : [];
    if (!customer) redirect("/login");
    orgLabel = `${customer.name} · ${customer.city}, ${customer.state}`;
  }

  const flutterwave = getFlutterwaveStatus();
  return (
    <AppShell
      user={{ name: user.name, email: user.email, role: user.role }}
      nav={nav}
      variant="portal"
      preview={preview}
      today={formatDate(todayISO(), { weekday: "short", year: undefined })}
      modeLabel={flutterwave.label}
      orgLabel={orgLabel}
    >
      {children}
    </AppShell>
  );
}

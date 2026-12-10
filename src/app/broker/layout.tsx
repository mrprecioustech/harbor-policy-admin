import type { ReactNode } from "react";
import { requireBroker } from "@/lib/auth";
import { AppShell, type NavItem } from "@/components/app-shell";
import { formatDate, todayISO } from "@/lib/dates";
import { getFlutterwaveStatus } from "@/lib/integrations";

const nav: NavItem[] = [
  { href: "/broker", label: "Overview", icon: "dashboard" },
  { href: "/broker/policies", label: "Policies", icon: "policies" },
  { href: "/broker/customers", label: "Customers", icon: "customers" },
  { href: "/broker/integrations", label: "Integrations", icon: "integrations" },
];

export default async function BrokerLayout({ children }: { children: ReactNode }) {
  const user = await requireBroker();
  const flutterwave = getFlutterwaveStatus();
  return (
    <AppShell
      user={{ name: user.name, email: user.email, role: user.role }}
      nav={nav}
      variant="broker"
      today={formatDate(todayISO(), { weekday: "short", year: undefined })}
      modeLabel={flutterwave.label}
      orgLabel="Harbor Brokerage · Portland, OR"
    >
      {children}
    </AppShell>
  );
}

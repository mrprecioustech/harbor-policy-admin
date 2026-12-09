"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  ArrowUpRight,
  BadgeDollarSign,
  Building2,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  PlugZap,
  ShieldCheck,
} from "lucide-react";
import { cn, Logo } from "./ui";

type NavIcon =
  | "dashboard"
  | "policies"
  | "customers"
  | "integrations"
  | "coverage"
  | "payments";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
};

const iconMap = {
  dashboard: LayoutDashboard,
  policies: FileText,
  customers: Building2,
  integrations: PlugZap,
  coverage: ShieldCheck,
  payments: CreditCard,
} as const;

export function AppShell({
  user,
  nav,
  children,
  variant,
  preview = false,
  today,
  modeLabel,
  orgLabel,
}: {
  user: { name: string; email: string; role: string };
  nav: NavItem[];
  children: ReactNode;
  variant: "broker" | "portal";
  preview?: boolean;
  today: string;
  modeLabel: string;
  orgLabel: string;
}) {
  const pathname = usePathname();
  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const isActive = (href: string) => {
    if (href === "/broker" || href === "/portal") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-paper lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col overflow-hidden bg-pine text-paper lg:flex">
        <div className="grain absolute inset-0 opacity-60" />
        <div className="relative flex h-full flex-col">
          <div className="px-6 pb-7 pt-6">
            <Link href={variant === "broker" ? "/broker" : "/portal"} className="inline-block">
              <Logo light />
            </Link>
            <div className="mt-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-pine-100/60">
              {variant === "broker" ? "Broker workspace" : "Policyholder portal"}
            </div>
          </div>

          <div className="mx-6 h-px bg-white/10" />

          <nav className="relative mt-6 flex flex-1 flex-col gap-1 px-3">
            {nav.map((item) => {
              const Icon = iconMap[item.icon];
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                    active
                      ? "bg-white/[0.11] text-white"
                      : "text-pine-100/70 hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  {active && (
                    <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-amber" />
                  )}
                  <Icon
                    size={17}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={active ? "text-amber" : "text-pine-100/50 group-hover:text-pine-100"}
                  />
                  {item.label}
                </Link>
              );
            })}

            <div className="mt-auto mb-4 rounded-xl border border-white/10 bg-white/[0.04] p-3.5">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-pine-100/60">
                <span className="h-1.5 w-1.5 rounded-full bg-amber" />
                Sandbox
              </div>
              <p className="mt-2 text-[11px] leading-4 text-pine-100/55">
                {modeLabel}. Fictional customers and USD only.
              </p>
            </div>
          </nav>

          <div className="relative border-t border-white/10 p-4">
            <div className="flex items-center gap-3 rounded-xl px-2 py-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber/90 text-[12px] font-bold text-pine">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-paper">{user.name}</div>
                <div className="truncate text-[11px] text-pine-100/50">
                  {variant === "broker"
                    ? "Broker"
                    : user.role === "broker"
                      ? "Broker preview"
                      : "Policyholder"}{" "}
                  · {user.email}
                </div>
              </div>
              <form action="/api/auth/logout" method="post">
                <button
                  type="submit"
                  aria-label="Sign out"
                  className="rounded-lg p-2 text-pine-100/50 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <LogOut size={15} />
                </button>
              </form>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href={variant === "broker" ? "/broker" : "/portal"}>
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <span className="chip bg-pine-100 text-pine">
                {variant === "broker" ? "Broker" : user.role === "broker" ? "Broker preview" : "Policyholder"}
              </span>
              <form action="/api/auth/logout" method="post">
                <button className="rounded-lg border border-line p-2 text-muted" aria-label="Sign out">
                  <LogOut size={15} />
                </button>
              </form>
            </div>
          </div>
          <nav className="scrollbar-thin flex gap-1 overflow-x-auto px-3 pb-2">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-lg px-3 py-1.5 text-[12px] font-semibold",
                  isActive(item.href) ? "bg-pine text-white" : "text-muted",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {preview && (
          <div className="border-b border-amber/30 bg-amber-100/70 px-4 py-2.5 text-center text-[12px] font-medium text-amber-600">
            Broker preview — you are seeing exactly what the policyholder sees.{" "}
            <Link href={`/broker/policies`} className="underline underline-offset-2">
              Exit preview
            </Link>
          </div>
        )}

        <header className="hidden items-center justify-between border-b border-line px-8 py-3 lg:flex">
          <div className="flex items-center gap-2 text-[12px] text-muted">
            <span className="inline-flex h-2 w-2 rounded-full bg-success" />
            {modeLabel}
            <span className="text-line-strong">/</span>
            {today}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[12px] font-medium text-muted">{orgLabel}</span>
            {variant === "broker" && (
              <Link
                href="/broker/policies/new"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[11px] font-semibold text-pine hover:bg-white"
              >
                New policy <ArrowUpRight size={12} />
              </Link>
            )}
            {variant === "portal" && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[11px] font-semibold text-pine">
                <BadgeDollarSign size={12} /> USD
              </span>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

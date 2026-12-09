import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatMoney } from "@/lib/money";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function Logo({
  compact = false,
  light = false,
}: {
  compact?: boolean;
  light?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className={cn("h-9 w-9 shrink-0", light ? "text-paper" : "text-pine")}
      >
        <path
          d="M18 2.8 32 10v8.2c0 7.2-5.4 11.9-14 14.9C9.4 30.1 4 25.4 4 18.2V10L18 2.8Z"
          fill="currentColor"
        />
        <path
          d="M11 17.2c2.9-4.1 11.1-4.1 14 0M12.6 21.4c2.4-2.8 8.4-2.8 10.8 0"
          fill="none"
          stroke={light ? "#0d3b31" : "#f3efe6"}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span
          className={cn(
            "font-serif text-[24px] font-semibold leading-none tracking-[-0.04em]",
            light ? "text-paper" : "text-ink",
          )}
        >
          Harbor
        </span>
      )}
    </span>
  );
}

export function Money({
  cents,
  className,
  showSign = false,
  muted = false,
}: {
  cents: number;
  className?: string;
  showSign?: boolean;
  muted?: boolean;
}) {
  return (
    <span className={cn("mono", muted && "text-muted", className)}>
      {formatMoney(cents, { showSign })}
    </span>
  );
}

type Tone = "green" | "amber" | "red" | "gray" | "blue" | "sand";

const toneClasses: Record<Tone, string> = {
  green: "bg-success-100 text-success",
  amber: "bg-amber-100 text-amber-600",
  red: "bg-danger-100 text-danger",
  gray: "bg-paper text-muted",
  blue: "bg-blue-100 text-blue",
  sand: "bg-sand text-ink",
};

export function Badge({
  children,
  tone = "gray",
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span className={cn("chip", toneClasses[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    active: { tone: "green", label: "Active" },
    cancelled: { tone: "gray", label: "Cancelled" },
    pending: { tone: "amber", label: "Pending" },
    succeeded: { tone: "green", label: "Succeeded" },
    failed: { tone: "red", label: "Failed" },
    sent: { tone: "green", label: "Sent" },
    simulated: { tone: "blue", label: "Simulated" },
    posted: { tone: "blue", label: "Posted" },
    open: { tone: "amber", label: "Open" },
  };
  const item = map[status] ?? { tone: "gray" as Tone, label: status };
  return (
    <Badge tone={item.tone} dot>
      {item.label}
    </Badge>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-600">
            {eyebrow}
          </div>
        )}
        <h1 className="text-[34px] font-semibold leading-[1.05] text-ink sm:text-[40px]">{title}</h1>
        {subtitle && <div className="mt-2 max-w-2xl text-[15px] leading-6 text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className,
  as: Component = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
}) {
  return <Component className={cn("card", className)}>{children}</Component>;
}

export function StatCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  tone?: "default" | "accent" | "warn";
}) {
  return (
    <div
      className={cn(
        "card relative overflow-hidden p-5",
        tone === "accent" && "border-pine/20 bg-pine text-paper",
        tone === "warn" && "border-amber/30 bg-[#fdf6e8]",
      )}
    >
      <div
        className={cn(
          "text-[11px] font-semibold uppercase tracking-[0.1em]",
          tone === "accent" ? "text-pine-100" : "text-muted",
          tone === "warn" && "text-amber-600",
        )}
      >
        {label}
      </div>
      <div
        className={cn(
          "mt-3 font-serif text-[30px] font-semibold leading-none tracking-[-0.03em]",
          tone === "accent" ? "text-paper" : "text-ink",
        )}
      >
        {value}
      </div>
      {detail && (
        <div
          className={cn(
            "mt-2 text-[12px] leading-5",
            tone === "accent" ? "text-pine-100/80" : "text-muted",
          )}
        >
          {detail}
        </div>
      )}
    </div>
  );
}

export function SectionHeading({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div>
        <h2 className="text-[20px] font-semibold leading-tight text-ink">{title}</h2>
        {subtitle && <p className="mt-1 text-[13px] leading-5 text-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function InfoRow({
  label,
  value,
  className,
}: {
  label: string;
  value: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-start justify-between gap-5 border-b border-line py-2.5 last:border-0", className)}>
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="text-right text-[13px] font-medium text-ink">{value}</dd>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-paper-2 px-6 py-14 text-center">
      <div className="font-serif text-[22px] font-semibold text-ink">{title}</div>
      <p className="mt-2 max-w-md text-[13px] leading-5 text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
  className,
  ...rest
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "amber" | "ghost" | "danger";
  className?: string;
} & Omit<ComponentProps<typeof Link>, "href" | "className" | "children">) {
  const classes = {
    primary: "btn-primary",
    secondary: "btn-secondary",
    amber: "btn-amber",
    ghost: "btn-ghost",
    danger: "btn-danger",
  };
  return (
    <Link href={href} className={cn(classes[variant], className)} {...rest}>
      {children}
    </Link>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-line", className)} />;
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-[11px] leading-4 text-muted">{hint}</span>}
    </label>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, Loader2, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    role: "Broker",
    name: "Alex Morgan",
    email: "broker@harbor.test",
    description: "Issue, endorse, correct, cancel",
    icon: Building2,
  },
  {
    role: "Policyholder",
    name: "Maria Alvarez",
    email: "maria@brightleaf.test",
    description: "View coverage, pay, check statement",
    icon: ShieldCheck,
  },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  async function signIn(nextEmail: string, nextPassword: string, key: string) {
    setError(null);
    setPending(key);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: nextEmail, password: nextPassword }),
      });
      const data = (await response.json()) as { redirect?: string; error?: string };
      if (!response.ok || !data.redirect) {
        setError(data.error ?? "Could not sign in.");
        setPending(null);
        return;
      }
      router.push(data.redirect);
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
      setPending(null);
    }
  }

  return (
    <div className="w-full max-w-[440px]">
      <div className="mb-8">
        <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-600">
          Welcome back
        </div>
        <h1 className="mt-2 text-[36px] font-semibold leading-[1.05] text-ink">Sign in to Harbor</h1>
        <p className="mt-2 text-[14px] leading-6 text-muted">
          One workspace for brokers and policyholders. Use a demo account below or enter credentials.
        </p>
      </div>

      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void signIn(email, password, "form");
        }}
      >
        <label className="block">
          <span className="label">Email</span>
          <input
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
            required
          />
        </label>
        <label className="block">
          <span className="label">Password</span>
          <input
            className="input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            required
          />
        </label>
        {error && (
          <div className="rounded-xl border border-danger/20 bg-danger-100 px-3.5 py-2.5 text-[13px] text-danger">
            {error}
          </div>
        )}
        <button type="submit" className="btn-primary w-full" disabled={pending !== null}>
          {pending === "form" ? <Loader2 size={16} className="animate-spin" /> : null}
          Sign in
          {pending !== "form" && <ArrowRight size={15} />}
        </button>
      </form>

      <div className="my-7 flex items-center gap-3">
        <div className="h-px flex-1 bg-line" />
        <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
          One-click demo accounts
        </span>
        <div className="h-px flex-1 bg-line" />
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {DEMO_ACCOUNTS.map((account) => {
          const Icon = account.icon;
          const loading = pending === account.role;
          return (
            <button
              key={account.role}
              type="button"
              disabled={pending !== null}
              onClick={() => {
                setEmail(account.email);
                setPassword("trial2026");
                void signIn(account.email, "trial2026", account.role);
              }}
              className="group rounded-xl border border-line bg-white p-3.5 text-left transition-colors hover:border-pine/40 hover:bg-pine-50 disabled:opacity-60"
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-pine">
                <Icon size={13} />
                {account.role}
                {loading && <Loader2 size={12} className="animate-spin" />}
              </div>
              <div className="mt-2 text-[13px] font-semibold text-ink">{account.name}</div>
              <div className="mt-0.5 text-[11px] leading-4 text-muted">{account.description}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 rounded-xl border border-line bg-paper px-3.5 py-3 text-[11px] leading-5 text-muted">
        <span className="font-semibold text-ink">Demo password:</span>{" "}
        <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-pine">trial2026</code>
        <span className="mx-2 text-line-strong">·</span>
        All data is fictional. Payments run in Flutterwave sandbox mode or a clearly labeled simulation.
      </div>
    </div>
  );
}

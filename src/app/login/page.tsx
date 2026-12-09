import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { Logo } from "@/components/ui";
import { CheckCircle2, FileText, RefreshCcw, ShieldCheck } from "lucide-react";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "broker" ? "/broker" : "/portal");

  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-pine px-12 py-10 text-paper lg:flex lg:flex-col">
        <div className="grain absolute inset-0 opacity-70" />
        <div className="absolute -right-40 top-20 h-[520px] w-[520px] rounded-full border border-white/[0.06]" />
        <div className="absolute -right-24 top-36 h-[380px] w-[380px] rounded-full border border-white/[0.05]" />
        <div className="absolute bottom-[-120px] left-[-80px] h-[420px] w-[420px] rounded-full bg-pine-600/40 blur-3xl" />

        <div className="relative flex flex-1 flex-col">
          <Logo light />
          <div className="mt-20 max-w-[540px]">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-pine-100/80">
              <span className="h-1.5 w-1.5 rounded-full bg-amber" />
              Track 1 · Policy administration
            </div>
            <h2 className="font-serif text-[56px] font-medium leading-[0.98] tracking-[-0.04em] text-paper">
              Every dollar,
              <br />
              accounted for.
            </h2>
            <p className="mt-6 max-w-[460px] text-[15px] leading-7 text-pine-100/70">
              Issue a commercial policy, add coverage mid-term, correct a broker mistake, and
              cancel with a pro-rata refund — with a statement that reconciles at every step.
            </p>
          </div>

          <div className="mt-14 max-w-[500px] rounded-2xl border border-white/12 bg-white/[0.055] p-5 backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-pine-100/50">
                  Statement preview
                </div>
                <div className="mt-1 font-serif text-[19px] text-paper">Brightleaf Coffee Co.</div>
              </div>
              <span className="chip bg-amber/20 text-amber">HRB-2026-1042</span>
            </div>
            <div className="mt-5 space-y-2.5 text-[12px]">
              {[
                ["Policy premium", "$4,830.00", "Paid"],
                ["Cyber liability", "$844.93", "Paid"],
                ["Effective-date correction", "+$23.02", "Due"],
              ].map(([label, amount, status]) => (
                <div key={label} className="flex items-center justify-between border-b border-white/8 pb-2.5">
                  <span className="text-pine-100/65">{label}</span>
                  <span className="flex items-center gap-3">
                    <span className="mono text-paper">{amount}</span>
                    <span className="w-10 text-right text-[10px] uppercase tracking-wide text-pine-100/40">
                      {status}
                    </span>
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] uppercase tracking-[0.1em] text-pine-100/45">Balance due</span>
                <span className="mono text-[18px] font-semibold text-amber">$23.02</span>
              </div>
            </div>
          </div>

          <div className="mt-auto grid max-w-[520px] grid-cols-3 gap-3 pt-10">
            {[
              { icon: FileText, label: "Immutable ledger" },
              { icon: RefreshCcw, label: "Visible corrections" },
              { icon: ShieldCheck, label: "Two role views" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 text-[11px] text-pine-100/55">
                <item.icon size={13} className="text-amber/80" />
                {item.label}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-6 py-5 lg:px-10">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto flex items-center gap-2 text-[11px] font-medium text-muted">
            <CheckCircle2 size={13} className="text-success" />
            USD · fictional data · no real charges
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-16 pt-4 sm:px-8">
          <LoginForm />
        </div>
        <div className="px-6 pb-6 text-center text-[10px] uppercase tracking-[0.1em] text-muted/70">
          Harbor work trial · Track 1 · Policy administration
        </div>
      </section>
    </div>
  );
}

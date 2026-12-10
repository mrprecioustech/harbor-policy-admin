"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { Logo } from "./ui";

export function SimulatedCheckout({
  paymentId,
  amountCents,
  policyNumber,
  customerName,
  description,
}: {
  paymentId: string;
  amountCents: number;
  policyNumber: string;
  customerName: string;
  description: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"succeeded" | "failed" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [card, setCard] = useState("4242 4242 4242 4242");
  const [expiry, setExpiry] = useState("12 / 30");
  const [cvc, setCvc] = useState("123");
  const [zip, setZip] = useState("97214");

  async function submit(outcome: "succeeded" | "failed") {
    setBusy(outcome);
    setError(null);
    try {
      const response = await fetch(`/api/payments/${paymentId}/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcome }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "The simulated payment failed.");
        return;
      }
      router.push(`/portal/payments/${paymentId}`);
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#e9e5dc]">
      <div className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Logo />
          <span className="chip bg-amber-100 text-amber-600">Simulated checkout · no real charge</span>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 px-5 py-8 lg:grid-cols-[1fr_1.05fr] lg:py-14">
        <div className="order-2 lg:order-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-600">
            Harbor Insurance
          </div>
          <h1 className="mt-2 font-serif text-[34px] font-semibold leading-tight text-ink">
            Pay {formatMoney(amountCents)}
          </h1>
          <p className="mt-2 text-[13px] leading-5 text-muted">{description}</p>
          <div className="mt-6 rounded-2xl border border-line bg-paper-2 p-4">
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-muted">Policy</span>
              <span className="mono font-semibold text-ink">{policyNumber}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[12px]">
              <span className="text-muted">Customer</span>
              <span className="font-medium text-ink">{customerName}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-[12px]">
              <span className="text-muted">Amount</span>
              <span className="mono font-semibold text-ink">{formatMoney(amountCents)}</span>
            </div>
            <div className="mt-3 border-t border-line pt-3 text-[10.5px] leading-4 text-muted">
              This page stands in for Flutterwave Checkout when Flutterwave sandbox credentials are not configured. Add
              <code className="mx-1 rounded bg-white px-1 py-0.5 font-mono text-[10px]">FLUTTERWAVE_SECRET_KEY=FLWSECK_TEST-…</code>
              to use the real Flutterwave sandbox.
            </div>
          </div>
          <ul className="mt-6 space-y-2 text-[11px] text-muted">
            <li className="flex items-center gap-2">
              <ShieldCheck size={13} className="text-success" /> Test credentials only — no card data is stored.
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 size={13} className="text-success" /> Successful and failed outcomes are both recorded.
            </li>
          </ul>
        </div>

        <div className="order-1 lg:order-2">
          <div className="rounded-2xl border border-line bg-paper-2 p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between">
              <div className="text-[14px] font-semibold text-ink">Card details</div>
              <div className="flex gap-1">
                <span className="h-5 w-8 rounded bg-[#1a1f71]" />
                <span className="h-5 w-8 rounded bg-[#eb001b]" />
                <span className="h-5 w-8 rounded bg-[#016fd0]" />
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="label">Card number</span>
                <div className="relative">
                  <CreditCard size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <input className="input pl-9 font-mono" value={card} onChange={(event) => setCard(event.target.value)} />
                </div>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-1 block">
                  <span className="label">Expiry</span>
                  <input className="input font-mono" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
                </label>
                <label className="block">
                  <span className="label">CVC</span>
                  <input className="input font-mono" value={cvc} onChange={(event) => setCvc(event.target.value)} />
                </label>
                <label className="block">
                  <span className="label">ZIP</span>
                  <input className="input font-mono" value={zip} onChange={(event) => setZip(event.target.value)} />
                </label>
              </div>
              <div className="rounded-xl bg-paper px-3 py-2 text-[10.5px] leading-4 text-muted">
                Test card <span className="font-mono text-ink">4242 4242 4242 4242</span>. Any future
                expiry and any CVC work. This form does not call a real processor.
              </div>
              {error && <div className="rounded-xl bg-danger-100 px-3 py-2 text-[12px] text-danger">{error}</div>}
              <button
                type="button"
                className="btn-primary w-full"
                onClick={() => void submit("succeeded")}
                disabled={busy !== null}
              >
                {busy === "succeeded" ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={15} />}
                Pay {formatMoney(amountCents)}
              </button>
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() => void submit("failed")}
                disabled={busy !== null}
              >
                {busy === "failed" ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={15} />}
                Simulate a declined card
              </button>
            </div>
            <div className="mt-4 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-muted/70">
              <ShieldCheck size={11} /> Simulated · USD · test data
            </div>
          </div>
          <div className="mt-3 text-center text-[10px] text-muted/70">
            Harbor work trial · Track 1 · no real money can move
          </div>
        </div>
      </div>
    </div>
  );
}

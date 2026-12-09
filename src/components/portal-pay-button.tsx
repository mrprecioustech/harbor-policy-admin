"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { formatMoney } from "@/lib/money";

export function PortalPayButton({
  policyId,
  amountCents,
  pendingPaymentId,
}: {
  policyId: string;
  amountCents: number;
  pendingPaymentId: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (pendingPaymentId) {
    return (
      <Link href={`/portal/payments/${pendingPaymentId}`} className="btn-secondary w-full">
        Payment pending · view status
        <ArrowRight size={15} />
      </Link>
    );
  }

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/policies/${policyId}/payments`, { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectUrl?: string;
      };
      if (!response.ok || !data.redirectUrl) {
        setError(data.error ?? "Could not start the payment.");
        return;
      }
      window.location.assign(data.redirectUrl);
    } catch {
      setError("Could not reach the payment provider.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="btn-amber w-full" onClick={() => void pay()} disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={15} />}
        Pay {formatMoney(amountCents)}
      </button>
      {error && <div className="mt-2 text-[11px] leading-4 text-danger">{error}</div>}
    </div>
  );
}

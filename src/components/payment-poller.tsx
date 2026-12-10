"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

export function PaymentPoller({
  paymentId,
  initialStatus,
  isFlutterwave,
}: {
  paymentId: string;
  initialStatus: string;
  isFlutterwave: boolean;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isFlutterwave || status !== "pending") return;
    let cancelled = false;
    let attempts = 0;
    const run = async () => {
      if (cancelled) return;
      attempts += 1;
      setChecking(true);
      try {
        const response = await fetch(`/api/payments/${paymentId}/sync`, { method: "POST" });
        const data = (await response.json().catch(() => ({}))) as { status?: string; error?: string };
        if (data.status && data.status !== status) {
          setStatus(data.status);
          router.refresh();
        }
        if (data.error) setMessage(data.error);
      } catch {
        setMessage("Waiting for the payment provider…");
      } finally {
        if (!cancelled) setChecking(false);
      }
      if (attempts >= 20) cancelled = true;
    };
    void run();
    const timer = setInterval(() => void run(), 4500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isFlutterwave, paymentId, router, status]);

  if (!isFlutterwave || status !== "pending") return null;

  return (
    <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-[11.5px] text-muted">
      {checking ? <Loader2 size={14} className="animate-spin text-pine" /> : <RefreshCw size={14} />}
      Checking Flutterwave sandbox for the payment result…
      {message && <span className="text-danger"> {message}</span>}
    </div>
  );
}

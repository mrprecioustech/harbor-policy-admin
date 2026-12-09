"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CalendarClock,
  CircleDollarSign,
  Loader2,
  RotateCcw,
  ShieldPlus,
} from "lucide-react";
import {
  ADDONS,
  quoteCancellation,
  quoteCorrection,
  quoteEndorsement,
  type Calculation,
} from "@/lib/calc";
import { addDaysISO, formatDate, todayISO } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "./ui";
import { Modal } from "./modal";

type CoverageInput = {
  id: string;
  code: string;
  name: string;
  effectiveDate: string;
  annualPremiumCents: number;
  charges: Array<{ amountCents: number }>;
};

type ChargeInput = { kind: string; amountCents: number };

export function BrokerPolicyActions({
  policyId,
  policyNumber,
  status,
  startDate,
  endDate,
  balanceDueCents,
  creditCents,
  pendingCents,
  paymentsReceivedCents,
  coverages,
  charges,
  cancellationDate,
}: {
  policyId: string;
  policyNumber: string;
  status: "active" | "cancelled";
  startDate: string;
  endDate: string;
  balanceDueCents: number;
  creditCents: number;
  pendingCents: number;
  paymentsReceivedCents: number;
  coverages: CoverageInput[];
  charges: ChargeInput[];
  cancellationDate: string | null;
}) {
  const router = useRouter();
  const [modal, setModal] = useState<"add" | "correct" | "cancel" | "refund" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = todayISO();
  const clamp = (value: string) => (value < startDate ? startDate : value > endDate ? endDate : value);
  const availableAddOns = useMemo(
    () => ADDONS.filter((addOn) => !coverages.some((coverage) => coverage.code === addOn.code)),
    [coverages],
  );

  const [addCode, setAddCode] = useState(availableAddOns[0]?.code ?? "cyber");
  const [addDate, setAddDate] = useState(clamp(today));
  const [correctCoverageId, setCorrectCoverageId] = useState(coverages[0]?.id ?? "");
  const [correctDate, setCorrectDate] = useState(coverages[0]?.effectiveDate ?? startDate);
  const [correctionReason, setCorrectionReason] = useState(
    "Signed endorsement form shows a different effective date.",
  );
  const [cancelDate, setCancelDate] = useState(cancellationDate ?? clamp(today));
  const [cancelReason, setCancelReason] = useState("Insured requested cancellation.");

  const selectedCoverage = coverages.find((coverage) => coverage.id === correctCoverageId);
  const correctionChanged = Boolean(
    selectedCoverage && correctDate !== selectedCoverage.effectiveDate,
  );
  const addQuote = useMemo(() => {
    try {
      return quoteEndorsement(addCode, addDate, startDate, endDate);
    } catch {
      return null;
    }
  }, [addCode, addDate, startDate, endDate]);

  const correctionQuote = useMemo(() => {
    if (!selectedCoverage) return null;
    const already = selectedCoverage.charges.reduce((sum, charge) => sum + charge.amountCents, 0);
    try {
      return quoteCorrection({
        addOnCode: selectedCoverage.code,
        originalEffectiveDate: selectedCoverage.effectiveDate,
        correctedEffectiveDate: correctDate,
        policyEndDate: endDate,
        alreadyChargedCents: already,
      });
    } catch {
      return null;
    }
  }, [selectedCoverage, correctDate, endDate]);

  const cancelQuote = useMemo(() => {
    try {
      return quoteCancellation({
        startDate,
        endDate,
        termPremiumCents: charges.find((charge) => charge.kind === "premium")?.amountCents ?? 0,
        cancellationDate: cancelDate,
        coverages: coverages.map((coverage) => ({
          name: coverage.name,
          annualPremiumCents: coverage.annualPremiumCents,
          effectiveDate: coverage.effectiveDate,
        })),
        charges,
        paymentsReceivedCents,
      });
    } catch {
      return null;
    }
  }, [startDate, endDate, charges, cancelDate, coverages, paymentsReceivedCents]);

  function open(next: typeof modal) {
    setError(null);
    setModal(next);
    if (next === "correct" && coverages[0]) {
      setCorrectCoverageId(coverages[0].id);
      setCorrectDate(coverages[0].effectiveDate);
    }
  }

  async function callApi(path: string, body?: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectUrl?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Something went wrong.");
        return null;
      }
      return data;
    } catch {
      setError("Could not reach the server.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function collectPayment() {
    const result = await callApi(`/api/policies/${policyId}/payments`);
    if (!result) return;
    if (result.redirectUrl) {
      window.location.assign(result.redirectUrl);
      return;
    }
    setError("Payment could not be started.");
  }

  async function submitAdd() {
    const result = await callApi(`/api/policies/${policyId}/coverages`, {
      addOnCode: addCode,
      effectiveDate: addDate,
    });
    if (!result) return;
    setModal(null);
    router.refresh();
  }

  async function submitCorrection() {
    const result = await callApi(`/api/policies/${policyId}/corrections`, {
      coverageId: correctCoverageId,
      correctedEffectiveDate: correctDate,
      reason: correctionReason,
    });
    if (!result) return;
    setModal(null);
    router.refresh();
  }

  async function submitCancel() {
    const result = await callApi(`/api/policies/${policyId}/cancel`, {
      cancellationDate: cancelDate,
      reason: cancelReason,
    });
    if (!result) return;
    setModal(null);
    router.refresh();
  }

  async function submitRefund() {
    const result = await callApi(`/api/policies/${policyId}/refunds`);
    if (!result) return;
    setModal(null);
    router.refresh();
  }

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      {status === "active" && availableAddOns.length > 0 && (
        <button type="button" className="btn-secondary" onClick={() => open("add")}>
          <ShieldPlus size={15} /> Add coverage
        </button>
      )}
      {status === "active" && coverages.length > 0 && (
        <button type="button" className="btn-secondary" onClick={() => open("correct")}>
          <CalendarClock size={15} /> Correct date
        </button>
      )}
      {balanceDueCents > 0 && pendingCents === 0 && (
        <button type="button" className="btn-amber" onClick={() => void collectPayment()} disabled={busy}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <CircleDollarSign size={15} />}
          Collect {formatMoney(balanceDueCents)}
        </button>
      )}
      {pendingCents > 0 && (
        <span className="chip bg-amber-100 text-amber-600">
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {formatMoney(pendingCents)} pending
        </span>
      )}
      {status === "cancelled" && creditCents > 0 && (
        <button type="button" className="btn-primary" onClick={() => open("refund")}>
          <RotateCcw size={15} /> Refund {formatMoney(creditCents)}
        </button>
      )}
      {status === "active" && (
        <button type="button" className="btn-ghost text-danger hover:bg-danger-100" onClick={() => open("cancel")}>
          <Ban size={15} /> Cancel policy
        </button>
      )}
    </div>
  );

  return (
    <>
      {toolbar}

      <Modal
        open={modal === "add"}
        onClose={() => setModal(null)}
        title="Add coverage"
        subtitle={`${policyNumber} · the premium is prorated from the effective date to the end of the term.`}
        wide
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={() => void submitAdd()} disabled={busy || !addQuote}>
              {busy && <Loader2 size={15} className="animate-spin" />}
              Add coverage {addQuote ? `· ${formatMoney(addQuote.premiumCents)}` : ""}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="label">Coverage</span>
            <select className="input" value={addCode} onChange={(event) => setAddCode(event.target.value)}>
              {availableAddOns.map((addOn) => (
                <option key={addOn.code} value={addOn.code}>
                  {addOn.name} — {formatMoney(addOn.annualPremiumCents)}/yr
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">Effective date</span>
            <input
              type="date"
              className="input"
              min={startDate}
              max={endDate}
              value={addDate}
              onChange={(event) => setAddDate(event.target.value)}
            />
            <span className="mt-1.5 block text-[11px] text-muted">
              Policy ends {formatDate(endDate)}. Coverage starts on the selected date.
            </span>
          </label>
          {addQuote ? (
            <QuotePreview calculation={addQuote.calculation} />
          ) : (
            <div className="rounded-xl bg-danger-100 px-3 py-2 text-[12px] text-danger">
              Choose a date inside the policy term.
            </div>
          )}
          {error && <ErrorBox message={error} />}
        </div>
      </Modal>

      <Modal
        open={modal === "correct"}
        onClose={() => setModal(null)}
        title="Correct coverage effective date"
        subtitle="The original charge is never edited. A separate correction line is posted and linked to the endorsement."
        wide
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              onClick={() => void submitCorrection()}
              disabled={busy || !correctionQuote || !correctionChanged}
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {!correctionChanged
                ? "Choose a new date"
                : `Post correction ${
                    correctionQuote
                      ? `· ${formatMoney(correctionQuote.adjustmentCents, { showSign: true })}`
                      : ""
                  }`}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <label className="block">
            <span className="label">Coverage</span>
            <select
              className="input"
              value={correctCoverageId}
              onChange={(event) => {
                const next = coverages.find((coverage) => coverage.id === event.target.value);
                setCorrectCoverageId(event.target.value);
                if (next) setCorrectDate(next.effectiveDate);
              }}
            >
              {coverages.map((coverage) => (
                <option key={coverage.id} value={coverage.id}>
                  {coverage.name} — currently effective {formatDate(coverage.effectiveDate)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <span className="label">Corrected effective date</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                className="input flex-1"
                min={startDate}
                max={endDate}
                value={correctDate}
                onChange={(event) => setCorrectDate(event.target.value)}
              />
              <button
                type="button"
                className="btn-secondary whitespace-nowrap px-3 py-2 text-[12px]"
                onClick={() => setCorrectDate(clamp(addDaysISO(correctDate, -7)))}
              >
                1 week earlier
              </button>
            </div>
            <span className="mt-1.5 block text-[11px] text-muted">
              This mirrors the review scenario: moving the start one week earlier adds seven days of
              premium.
            </span>
          </div>
          <label className="block">
            <span className="label">Reason for correction</span>
            <input
              className="input"
              value={correctionReason}
              onChange={(event) => setCorrectionReason(event.target.value)}
              placeholder="What evidence supports the correction?"
            />
          </label>
          {!correctionChanged && selectedCoverage && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber/25 bg-amber-100/40 px-3.5 py-3 text-[11.5px] leading-5 text-amber-600">
              <span>
                This coverage is already effective {formatDate(selectedCoverage.effectiveDate)}. Pick a
                different date to see the correction.
              </span>
              <button
                type="button"
                className="rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-600"
                onClick={() => setCorrectDate(clamp(addDaysISO(correctDate, -7)))}
              >
                Use 1 week earlier
              </button>
            </div>
          )}
          {correctionQuote && selectedCoverage && correctionChanged ? (
            <>
              <QuotePreview calculation={correctionQuote.calculation} />
              <div className="rounded-xl border border-amber/25 bg-amber-100/40 px-3.5 py-3 text-[11.5px] leading-5 text-amber-600">
                The original endorsement charge of{" "}
                {formatMoney(
                  selectedCoverage.charges.reduce((sum, charge) => sum + charge.amountCents, 0),
                )}{" "}
                stays on the statement. The correction posts{" "}
                <strong>{formatMoney(correctionQuote.adjustmentCents, { showSign: true })}</strong>{" "}
                as a new line.
              </div>
            </>
          ) : correctionChanged ? (
            <div className="rounded-xl bg-danger-100 px-3 py-2 text-[12px] text-danger">
              This date cannot be corrected.
            </div>
          ) : null}
          {error && <ErrorBox message={error} />}
        </div>
      </Modal>

      <Modal
        open={modal === "cancel"}
        onClose={() => setModal(null)}
        title="Cancel policy"
        subtitle="Pro-rata cancellation. The cancellation date is the last covered day; no short-rate penalty or fee is applied."
        wide
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Keep policy
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => void submitCancel()}
              disabled={busy || !cancelQuote || pendingCents > 0}
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              Cancel policy
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {pendingCents > 0 && (
            <div className="rounded-xl bg-danger-100 px-3 py-2 text-[12px] text-danger">
              A payment of {formatMoney(pendingCents)} is pending. The server will block cancellation
              until it is resolved.
            </div>
          )}
          <label className="block">
            <span className="label">Cancellation effective date</span>
            <input
              type="date"
              className="input"
              min={startDate}
              max={endDate}
              value={cancelDate}
              onChange={(event) => setCancelDate(event.target.value)}
            />
          </label>
          <label className="block">
            <span className="label">Reason</span>
            <input
              className="input"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
            />
          </label>
          {cancelQuote ? (
            <>
              <QuotePreview calculation={cancelQuote.calculation} />
              <div
                className={cn(
                  "rounded-xl border px-3.5 py-3 text-[12px] leading-5",
                  cancelQuote.refundDueCents > 0
                    ? "border-blue/20 bg-blue-100/50 text-blue"
                    : "border-amber/25 bg-amber-100/40 text-amber-600",
                )}
              >
                {cancelQuote.refundDueCents > 0
                  ? `A refund of ${formatMoney(cancelQuote.refundDueCents)} will be available to process after cancellation.`
                  : `The customer will owe ${formatMoney(cancelQuote.balanceDueCents)} after cancellation.`}
              </div>
            </>
          ) : (
            <div className="rounded-xl bg-danger-100 px-3 py-2 text-[12px] text-danger">
              Cancellation date must be inside the policy term.
            </div>
          )}
          {error && <ErrorBox message={error} />}
        </div>
      </Modal>

      <Modal
        open={modal === "refund"}
        onClose={() => setModal(null)}
        title="Issue refund"
        subtitle="Refund the account credit to the original payment method. This creates a separate refund record."
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setModal(null)}>
              Not now
            </button>
            <button type="button" className="btn-primary" onClick={() => void submitRefund()} disabled={busy}>
              {busy && <Loader2 size={15} className="animate-spin" />}
              Refund {formatMoney(creditCents)}
            </button>
          </>
        }
      >
        <div className="rounded-2xl bg-pine p-5 text-paper">
          <div className="text-[10px] uppercase tracking-[0.12em] text-pine-100/60">Refund amount</div>
          <div className="mt-2 font-serif text-[38px] font-semibold">{formatMoney(creditCents)}</div>
          <div className="mt-2 text-[12px] text-pine-100/70">
            Policy {policyNumber} is cancelled and has an unapplied account credit. The refund will
            be linked to the cancellation transaction.
          </div>
        </div>
        {error && <div className="mt-4"><ErrorBox message={error} /></div>}
      </Modal>
    </>
  );
}

function QuotePreview({ calculation }: { calculation: Calculation }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <div className="border-b border-line bg-paper/70 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">
        Live preview · server recalculates on submit
      </div>
      <div className="px-3.5 py-3">
        <div className="font-mono text-[10.5px] leading-5 text-muted">{calculation.formula}</div>
        <div className="mt-2 divide-y divide-line">
          {calculation.lines.map((line, index) => (
            <div
              key={`${line.label}-${index}`}
              className={cn(
                "flex items-start justify-between gap-4 py-1.5 text-[11.5px]",
                line.emphasis && "font-semibold text-pine",
              )}
            >
              <span className="text-muted">{line.label}</span>
              <span className="mono whitespace-nowrap text-right">{line.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-danger/20 bg-danger-100 px-3.5 py-2.5 text-[12px] text-danger">
      {message}
    </div>
  );
}

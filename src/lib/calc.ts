import { daysInclusive, formatDate, addDaysISO } from "./dates";
import { formatMoney } from "./money";

export const CURRENCY = "USD";
export const DAY_BASIS = 365;
export const MIN_TERM_PREMIUM_CENTS = 50_000;
export const MIN_ENDORSEMENT_PREMIUM_CENTS = 2_500;

export type Industry = {
  code: string;
  label: string;
  baseAnnualPremiumCents: number;
  blurb: string;
};

export const INDUSTRIES: Industry[] = [
  {
    code: "cafe",
    label: "Café & food service",
    baseAnnualPremiumCents: 420_000,
    blurb: "Counter-service cafés, coffee shops, and small restaurants.",
  },
  {
    code: "retail",
    label: "Retail storefront",
    baseAnnualPremiumCents: 280_000,
    blurb: "Brick-and-mortar retail with moderate foot traffic.",
  },
  {
    code: "consulting",
    label: "Consulting & professional services",
    baseAnnualPremiumCents: 180_000,
    blurb: "Office-based advisory and professional service firms.",
  },
  {
    code: "technology",
    label: "Technology & software",
    baseAnnualPremiumCents: 240_000,
    blurb: "Software and IT services with limited physical exposure.",
  },
  {
    code: "landscaping",
    label: "Landscaping & grounds care",
    baseAnnualPremiumCents: 650_000,
    blurb: "Commercial grounds maintenance and outdoor services.",
  },
  {
    code: "construction",
    label: "Light construction",
    baseAnnualPremiumCents: 950_000,
    blurb: "Small residential and commercial contractors.",
  },
  {
    code: "manufacturing",
    label: "Light manufacturing",
    baseAnnualPremiumCents: 780_000,
    blurb: "Low-hazard assembly and light fabrication.",
  },
  {
    code: "hospitality",
    label: "Hospitality & events",
    baseAnnualPremiumCents: 510_000,
    blurb: "Small venues, event spaces, and lodging.",
  },
];

export type Limit = {
  code: string;
  label: string;
  factor: number;
};

export const LIMITS: Limit[] = [
  {
    code: "1m2m",
    label: "$1M per occurrence / $2M aggregate",
    factor: 1,
  },
  {
    code: "2m4m",
    label: "$2M per occurrence / $4M aggregate",
    factor: 1.3,
  },
  {
    code: "5m10m",
    label: "$5M per occurrence / $10M aggregate",
    factor: 1.65,
  },
];

export type AddOn = {
  code: string;
  name: string;
  annualPremiumCents: number;
  blurb: string;
};

export const ADDONS: AddOn[] = [
  {
    code: "cyber",
    name: "Cyber liability",
    annualPremiumCents: 120_000,
    blurb: "Data breach response, privacy liability, and network interruption.",
  },
  {
    code: "liquor",
    name: "Liquor liability",
    annualPremiumCents: 240_000,
    blurb: "Alcohol-related bodily injury and property damage exposure.",
  },
  {
    code: "equipment",
    name: "Equipment breakdown",
    annualPremiumCents: 75_000,
    blurb: "Accidental breakdown of boilers, HVAC, and business equipment.",
  },
  {
    code: "auto",
    name: "Hired & non-owned auto",
    annualPremiumCents: 60_000,
    blurb: "Liability while employees drive for business in rented or personal vehicles.",
  },
];

export type RevenueBand = {
  code: string;
  label: string;
  factor: number;
  minCents: number;
  maxCents: number | null;
};

export const REVENUE_BANDS: RevenueBand[] = [
  {
    code: "under_500k",
    label: "Under $500k",
    factor: 0.85,
    minCents: 0,
    maxCents: 50_000_000,
  },
  {
    code: "500k_1m",
    label: "$500k – $1M",
    factor: 1,
    minCents: 50_000_000,
    maxCents: 100_000_000,
  },
  {
    code: "1m_2m",
    label: "$1M – $2M",
    factor: 1.15,
    minCents: 100_000_000,
    maxCents: 200_000_000,
  },
  {
    code: "2m_5m",
    label: "$2M – $5M",
    factor: 1.35,
    minCents: 200_000_000,
    maxCents: 500_000_000,
  },
  {
    code: "over_5m",
    label: "Over $5M",
    factor: 1.6,
    minCents: 500_000_000,
    maxCents: null,
  },
];

export type CalculationLine = {
  label: string;
  value: string;
  emphasis?: boolean;
  note?: string;
};

export type Calculation = {
  version: 1;
  kind: "base" | "endorsement" | "correction" | "cancellation";
  title: string;
  subtitle?: string;
  formula: string;
  lines: CalculationLine[];
  inputs: Record<string, string | number>;
  resultCents: number;
  notes: string[];
};

export function getIndustry(code: string): Industry {
  const industry = INDUSTRIES.find((item) => item.code === code);
  if (!industry) throw new Error(`Unknown industry: ${code}`);
  return industry;
}

export function getLimit(code: string): Limit {
  const limit = LIMITS.find((item) => item.code === code);
  if (!limit) throw new Error(`Unknown limit: ${code}`);
  return limit;
}

export function getAddOn(code: string): AddOn {
  const addOn = ADDONS.find((item) => item.code === code);
  if (!addOn) throw new Error(`Unknown coverage: ${code}`);
  return addOn;
}

export function getRevenueBand(annualRevenueCents: number): RevenueBand {
  return (
    REVENUE_BANDS.find(
      (band) =>
        annualRevenueCents >= band.minCents &&
        (band.maxCents === null || annualRevenueCents < band.maxCents),
    ) ?? REVENUE_BANDS[REVENUE_BANDS.length - 1]
  );
}

export function calculateBaseAnnualPremiumCents(
  industryCode: string,
  annualRevenueCents: number,
  limitCode: string,
): number {
  const industry = getIndustry(industryCode);
  const limit = getLimit(limitCode);
  const band = getRevenueBand(annualRevenueCents);
  return Math.max(
    MIN_TERM_PREMIUM_CENTS,
    Math.round(industry.baseAnnualPremiumCents * band.factor * limit.factor),
  );
}

export function calculateTermPremiumCents(
  baseAnnualPremiumCents: number,
  startDate: string,
  endDate: string,
): number {
  const termDays = daysInclusive(startDate, endDate);
  return Math.max(
    MIN_TERM_PREMIUM_CENTS,
    Math.round((baseAnnualPremiumCents * termDays) / DAY_BASIS),
  );
}

export function calculateEndorsementPremiumCents(
  annualPremiumCents: number,
  effectiveDate: string,
  policyEndDate: string,
): number {
  const coveredDays = daysInclusive(effectiveDate, policyEndDate);
  if (coveredDays <= 0) throw new Error("Coverage must start on or before the policy end date.");
  return Math.max(
    MIN_ENDORSEMENT_PREMIUM_CENTS,
    Math.round((annualPremiumCents * coveredDays) / DAY_BASIS),
  );
}

export function calculateEarnedEndorsementPremiumCents(
  annualPremiumCents: number,
  effectiveDate: string,
  cancellationDate: string,
): number {
  if (cancellationDate < effectiveDate) return 0;
  const coveredDays = daysInclusive(effectiveDate, cancellationDate);
  return Math.min(
    annualPremiumCents,
    Math.max(0, Math.round((annualPremiumCents * coveredDays) / DAY_BASIS)),
  );
}

export type BaseQuoteInput = {
  industryCode: string;
  annualRevenueCents: number;
  limitCode: string;
  startDate: string;
  endDate: string;
};

export type BaseQuote = {
  industry: Industry;
  limit: Limit;
  revenueBand: RevenueBand;
  baseAnnualPremiumCents: number;
  termDays: number;
  termPremiumCents: number;
  calculation: Calculation;
};

export function quotePolicyBase(input: BaseQuoteInput): BaseQuote {
  const industry = getIndustry(input.industryCode);
  const limit = getLimit(input.limitCode);
  const revenueBand = getRevenueBand(input.annualRevenueCents);
  const baseAnnualPremiumCents = calculateBaseAnnualPremiumCents(
    input.industryCode,
    input.annualRevenueCents,
    input.limitCode,
  );
  const termDays = daysInclusive(input.startDate, input.endDate);
  const termPremiumCents = calculateTermPremiumCents(
    baseAnnualPremiumCents,
    input.startDate,
    input.endDate,
  );
  const termFactor = termDays / DAY_BASIS;

  return {
    industry,
    limit,
    revenueBand,
    baseAnnualPremiumCents,
    termDays,
    termPremiumCents,
    calculation: {
      version: 1,
      kind: "base",
      title: "Policy premium",
      subtitle: `${industry.label} · ${limit.label}`,
      formula: `${formatMoney(industry.baseAnnualPremiumCents)} class base × ${revenueBand.factor.toFixed(
        2,
      )} revenue factor × ${limit.factor.toFixed(2)} limit factor × ${termDays}/${DAY_BASIS} term factor`,
      inputs: {
        industry: industry.label,
        annualRevenue: formatMoney(input.annualRevenueCents),
        revenueBand: revenueBand.label,
        limit: limit.label,
        startDate: input.startDate,
        endDate: input.endDate,
        termDays,
        dayBasis: DAY_BASIS,
      },
      lines: [
        {
          label: `${industry.label} class base`,
          value: formatMoney(industry.baseAnnualPremiumCents),
          note: "Illustrative annual rate before account factors.",
        },
        {
          label: `Revenue factor · ${revenueBand.label}`,
          value: `× ${revenueBand.factor.toFixed(2)}`,
        },
        {
          label: "Limit factor",
          value: `× ${limit.factor.toFixed(2)}`,
        },
        {
          label: "Annual premium",
          value: formatMoney(baseAnnualPremiumCents),
          note: "Rounded to the nearest cent.",
        },
        {
          label: "Policy term",
          value: `${termDays} days · ${formatDate(input.startDate)} – ${formatDate(
            input.endDate,
          )}`,
          note: "Both start and end dates are covered days.",
        },
        {
          label: "Term factor",
          value: `${termDays} / ${DAY_BASIS} = ${termFactor.toFixed(4)}`,
        },
        {
          label: "Term premium",
          value: formatMoney(termPremiumCents),
          emphasis: true,
        },
      ],
      resultCents: termPremiumCents,
      notes: [
        "This is an illustrative rate, not an actuarial filing.",
        `Minimum term premium is ${formatMoney(MIN_TERM_PREMIUM_CENTS)}.`,
        "No taxes, policy fees, or broker commissions are included.",
      ],
    },
  };
}

export type EndorsementQuote = {
  addOn: AddOn;
  coveredDays: number;
  premiumCents: number;
  calculation: Calculation;
};

export function quoteEndorsement(
  addOnCode: string,
  effectiveDate: string,
  policyStartDate: string,
  policyEndDate: string,
): EndorsementQuote {
  const addOn = getAddOn(addOnCode);
  if (effectiveDate < policyStartDate || effectiveDate > policyEndDate) {
    throw new Error("Coverage effective date must fall inside the policy term.");
  }
  const coveredDays = daysInclusive(effectiveDate, policyEndDate);
  const premiumCents = calculateEndorsementPremiumCents(
    addOn.annualPremiumCents,
    effectiveDate,
    policyEndDate,
  );

  return {
    addOn,
    coveredDays,
    premiumCents,
    calculation: {
      version: 1,
      kind: "endorsement",
      title: `${addOn.name} endorsement`,
      subtitle: `Effective ${formatDate(effectiveDate)}`,
      formula: `${formatMoney(addOn.annualPremiumCents)} annual × ${coveredDays}/${DAY_BASIS} days remaining`,
      inputs: {
        annualPremium: formatMoney(addOn.annualPremiumCents),
        effectiveDate,
        policyEndDate,
        coveredDays,
        dayBasis: DAY_BASIS,
      },
      lines: [
        {
          label: `${addOn.name} annual premium`,
          value: formatMoney(addOn.annualPremiumCents),
          note: "Fixed illustrative rate for this add-on.",
        },
        {
          label: "Coverage window",
          value: `${formatDate(effectiveDate)} – ${formatDate(policyEndDate)}`,
        },
        {
          label: "Covered days",
          value: `${coveredDays} days`,
          note: "Effective date and policy end date are both included.",
        },
        {
          label: "Day basis",
          value: `${DAY_BASIS} days`,
        },
        {
          label: "Prorated premium",
          value: formatMoney(premiumCents),
          emphasis: true,
          note: `Rounded to the nearest cent; minimum ${formatMoney(
            MIN_ENDORSEMENT_PREMIUM_CENTS,
          )}.`,
        },
      ],
      resultCents: premiumCents,
      notes: [
        "Premium is charged for the days remaining in the existing policy term.",
        "Adding coverage does not extend the policy expiration date.",
      ],
    },
  };
}

export type CorrectionQuote = {
  revisedPremiumCents: number;
  alreadyChargedCents: number;
  adjustmentCents: number;
  extraDays: number;
  calculation: Calculation;
};

export function quoteCorrection(input: {
  addOnCode: string;
  originalEffectiveDate: string;
  correctedEffectiveDate: string;
  policyEndDate: string;
  alreadyChargedCents: number;
}): CorrectionQuote {
  const addOn = getAddOn(input.addOnCode);
  const revisedPremiumCents = calculateEndorsementPremiumCents(
    addOn.annualPremiumCents,
    input.correctedEffectiveDate,
    input.policyEndDate,
  );
  const adjustmentCents = revisedPremiumCents - input.alreadyChargedCents;
  const originalDays = daysInclusive(input.originalEffectiveDate, input.policyEndDate);
  const revisedDays = daysInclusive(input.correctedEffectiveDate, input.policyEndDate);
  const extraDays = revisedDays - originalDays;

  return {
    revisedPremiumCents,
    alreadyChargedCents: input.alreadyChargedCents,
    adjustmentCents,
    extraDays,
    calculation: {
      version: 1,
      kind: "correction",
      title: `${addOn.name} effective-date correction`,
      subtitle: `${formatDate(input.originalEffectiveDate)} → ${formatDate(
        input.correctedEffectiveDate,
      )}`,
      formula: `${formatMoney(revisedPremiumCents)} revised total − ${formatMoney(
        input.alreadyChargedCents,
      )} already charged = ${formatMoney(adjustmentCents, { showSign: true })}`,
      inputs: {
        annualPremium: formatMoney(addOn.annualPremiumCents),
        originalEffectiveDate: input.originalEffectiveDate,
        correctedEffectiveDate: input.correctedEffectiveDate,
        policyEndDate: input.policyEndDate,
        originalDays,
        revisedDays,
        alreadyCharged: formatMoney(input.alreadyChargedCents),
      },
      lines: [
        {
          label: "Annual add-on premium",
          value: formatMoney(addOn.annualPremiumCents),
        },
        {
          label: "Originally recorded effective date",
          value: `${formatDate(input.originalEffectiveDate)} · ${originalDays} days`,
        },
        {
          label: "Corrected effective date",
          value: `${formatDate(input.correctedEffectiveDate)} · ${revisedDays} days`,
        },
        {
          label: "Additional days of coverage",
          value: `${extraDays > 0 ? "+" : ""}${extraDays} days`,
          note:
            extraDays > 0
              ? "Coverage began earlier than originally recorded."
              : "Coverage began later than originally recorded.",
        },
        {
          label: "Premium already charged for this coverage",
          value: formatMoney(input.alreadyChargedCents),
          note: "The original charge remains on the statement and is never deleted.",
        },
        {
          label: "Revised total premium for this coverage",
          value: formatMoney(revisedPremiumCents),
        },
        {
          label: adjustmentCents >= 0 ? "Additional premium due" : "Premium credit",
          value: formatMoney(adjustmentCents, { showSign: true }),
          emphasis: true,
        },
      ],
      resultCents: adjustmentCents,
      notes: [
        "The correction is posted as a new ledger line linked to the original endorsement.",
        "A positive adjustment becomes an amount due; a negative adjustment becomes an account credit.",
        "Payments already applied to the original charge are not reversed.",
      ],
    },
  };
}

export type CancellationCoverageInput = {
  name: string;
  annualPremiumCents: number;
  effectiveDate: string;
};

export type CancellationChargeInput = {
  kind: string;
  amountCents: number;
};

export type CancellationQuote = {
  baseEarnedCents: number;
  endorsementEarnedCents: number;
  totalEarnedCents: number;
  totalBilledCents: number;
  adjustmentCents: number;
  paymentsReceivedCents: number;
  refundDueCents: number;
  balanceDueCents: number;
  calculation: Calculation;
};

export function quoteCancellation(input: {
  startDate: string;
  endDate: string;
  termPremiumCents: number;
  cancellationDate: string;
  coverages: CancellationCoverageInput[];
  charges: CancellationChargeInput[];
  paymentsReceivedCents: number;
}): CancellationQuote {
  if (input.cancellationDate < input.startDate || input.cancellationDate > input.endDate) {
    throw new Error("Cancellation date must fall inside the policy term.");
  }

  const termDays = daysInclusive(input.startDate, input.endDate);
  const earnedDays = daysInclusive(input.startDate, input.cancellationDate);
  const baseEarnedCents = Math.min(
    input.termPremiumCents,
    Math.round((input.termPremiumCents * earnedDays) / termDays),
  );

  const coverageLines = input.coverages.map((coverage) => {
    const earned = calculateEarnedEndorsementPremiumCents(
      coverage.annualPremiumCents,
      coverage.effectiveDate,
      input.cancellationDate,
    );
    const days =
      input.cancellationDate >= coverage.effectiveDate
        ? daysInclusive(coverage.effectiveDate, input.cancellationDate)
        : 0;
    return { ...coverage, earned, days };
  });

  const endorsementEarnedCents = coverageLines.reduce((sum, item) => sum + item.earned, 0);
  const totalEarnedCents = baseEarnedCents + endorsementEarnedCents;
  const totalBilledCents = input.charges
    .filter((charge) => charge.kind !== "cancellation")
    .reduce((sum, charge) => sum + charge.amountCents, 0);
  const adjustmentCents = totalEarnedCents - totalBilledCents;
  const balanceAfterCancellation = totalEarnedCents - input.paymentsReceivedCents;
  const refundDueCents = Math.max(0, -balanceAfterCancellation);
  const balanceDueCents = Math.max(0, balanceAfterCancellation);

  return {
    baseEarnedCents,
    endorsementEarnedCents,
    totalEarnedCents,
    totalBilledCents,
    adjustmentCents,
    paymentsReceivedCents: input.paymentsReceivedCents,
    refundDueCents,
    balanceDueCents,
    calculation: {
      version: 1,
      kind: "cancellation",
      title: "Pro-rata cancellation",
      subtitle: `Coverage ends ${formatDate(input.cancellationDate)}`,
      formula: `${formatMoney(totalEarnedCents)} earned − ${formatMoney(
        input.paymentsReceivedCents,
      )} received = ${formatMoney(balanceAfterCancellation, { showSign: true })}`,
      inputs: {
        startDate: input.startDate,
        endDate: input.endDate,
        policyDays: termDays,
        earnedDays,
        cancellationDate: input.cancellationDate,
        totalBilled: formatMoney(totalBilledCents),
        paymentsReceived: formatMoney(input.paymentsReceivedCents),
      },
      lines: [
        {
          label: "Policy term",
          value: `${termDays} days · ${formatDate(input.startDate)} – ${formatDate(
            input.endDate,
          )}`,
        },
        {
          label: "Earned period",
          value: `${earnedDays} days · through ${formatDate(input.cancellationDate)}`,
          note: "The cancellation effective date is the last covered day.",
        },
        {
          label: "Earned base premium",
          value: formatMoney(baseEarnedCents),
          note: `${formatMoney(input.termPremiumCents)} term premium × ${earnedDays}/${termDays}`,
        },
        ...coverageLines.map((coverage) => ({
          label: `Earned ${coverage.name}`,
          value: formatMoney(coverage.earned),
          note:
            coverage.days > 0
              ? `${formatMoney(coverage.annualPremiumCents)} annual × ${
                  coverage.days
                }/${DAY_BASIS} days`
              : "Coverage had not started before cancellation.",
        })),
        {
          label: "Total earned premium",
          value: formatMoney(totalEarnedCents),
          emphasis: true,
        },
        {
          label: "Total premium billed",
          value: formatMoney(totalBilledCents),
          note: "Includes base premium, endorsements, and prior corrections.",
        },
        {
          label: "Cancellation adjustment",
          value: formatMoney(adjustmentCents, { showSign: true }),
          note: "Posted as a single ledger line so the earned premium is traceable.",
        },
        {
          label: "Payments received (net of refunds)",
          value: formatMoney(input.paymentsReceivedCents),
        },
        {
          label: refundDueCents > 0 ? "Refund due to policyholder" : "Balance due from policyholder",
          value: formatMoney(
            refundDueCents > 0 ? refundDueCents : balanceDueCents,
          ),
          emphasis: true,
        },
      ],
      resultCents: adjustmentCents,
      notes: [
        "Cancellation is pro-rata. There is no short-rate penalty, cancellation fee, or broker fee in this trial.",
        "The refund is processed only after the broker confirms it, creating a separate refund record.",
        "If the policy is cancelled before an add-on starts, that add-on earns no premium.",
      ],
    },
  };
}

export function defaultPolicyDates(startDate: string): { endDate: string } {
  return { endDate: addDaysISO(startDate, 364) };
}

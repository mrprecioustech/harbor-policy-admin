import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateBaseAnnualPremiumCents,
  calculateEndorsementPremiumCents,
  quoteCancellation,
  quoteCorrection,
  quoteEndorsement,
  quotePolicyBase,
} from "./calc";
import { daysInclusive, defaultEndDate } from "./dates";

test("base rating uses revenue band and limit factor", () => {
  const quote = quotePolicyBase({
    industryCode: "cafe",
    annualRevenueCents: 120_000_000,
    limitCode: "1m2m",
    startDate: "2026-08-01",
    endDate: "2027-07-31",
  });
  assert.equal(quote.baseAnnualPremiumCents, 483_000);
  assert.equal(quote.termDays, 365);
  assert.equal(quote.termPremiumCents, 483_000);
});

test("revenue band boundaries are deterministic", () => {
  assert.equal(calculateBaseAnnualPremiumCents("consulting", 49_999_999, "1m2m"), 153_000);
  assert.equal(calculateBaseAnnualPremiumCents("consulting", 50_000_000, "1m2m"), 180_000);
  assert.equal(calculateBaseAnnualPremiumCents("consulting", 100_000_000, "1m2m"), 207_000);
  assert.equal(calculateBaseAnnualPremiumCents("consulting", 200_000_000, "1m2m"), 243_000);
  assert.equal(calculateBaseAnnualPremiumCents("consulting", 500_000_000, "1m2m"), 288_000);
});

test("limit factor applies before term proration", () => {
  const standard = calculateBaseAnnualPremiumCents("cafe", 120_000_000, "1m2m");
  const elevated = calculateBaseAnnualPremiumCents("cafe", 120_000_000, "2m4m");
  assert.equal(elevated, Math.round(standard * 1.3));
});

test("policy dates are inclusive and anniversary is the day before", () => {
  assert.equal(daysInclusive("2026-08-01", "2027-07-31"), 365);
  assert.equal(daysInclusive("2026-08-01", "2026-08-01"), 1);
  assert.equal(defaultEndDate("2026-12-08"), "2027-12-07");
});

test("endorsement prorates from effective date through policy end", () => {
  const quote = quoteEndorsement("cyber", "2026-11-17", "2026-08-01", "2027-07-31");
  assert.equal(quote.coveredDays, 257);
  assert.equal(quote.premiumCents, 84_493);
  assert.equal(
    calculateEndorsementPremiumCents(120_000, "2026-11-17", "2027-07-31"),
    84_493,
  );
});

test("correction keeps the original and posts only the delta", () => {
  const original = quoteEndorsement("cyber", "2026-11-17", "2026-08-01", "2027-07-31");
  const correction = quoteCorrection({
    addOnCode: "cyber",
    originalEffectiveDate: "2026-11-17",
    correctedEffectiveDate: "2026-11-10",
    policyEndDate: "2027-07-31",
    alreadyChargedCents: original.premiumCents,
  });
  assert.equal(correction.revisedPremiumCents, 86_795);
  assert.equal(correction.adjustmentCents, 2_302);
  assert.equal(correction.extraDays, 7);
  assert.equal(original.premiumCents + correction.adjustmentCents, correction.revisedPremiumCents);
});

test("a later effective date creates a credit delta", () => {
  const original = quoteEndorsement("cyber", "2026-11-10", "2026-08-01", "2027-07-31");
  const correction = quoteCorrection({
    addOnCode: "cyber",
    originalEffectiveDate: "2026-11-10",
    correctedEffectiveDate: "2026-11-17",
    policyEndDate: "2027-07-31",
    alreadyChargedCents: original.premiumCents,
  });
  assert.ok(correction.adjustmentCents < 0);
  assert.equal(original.premiumCents + correction.adjustmentCents, correction.revisedPremiumCents);
});

test("pro-rata cancellation earns through the cancellation date", () => {
  const base = quotePolicyBase({
    industryCode: "cafe",
    annualRevenueCents: 120_000_000,
    limitCode: "1m2m",
    startDate: "2026-08-01",
    endDate: "2027-07-31",
  });
  const originalEndorsement = quoteEndorsement(
    "cyber",
    "2026-11-17",
    "2026-08-01",
    "2027-07-31",
  );
  const correction = quoteCorrection({
    addOnCode: "cyber",
    originalEffectiveDate: "2026-11-17",
    correctedEffectiveDate: "2026-11-10",
    policyEndDate: "2027-07-31",
    alreadyChargedCents: originalEndorsement.premiumCents,
  });
  const quote = quoteCancellation({
    startDate: "2026-08-01",
    endDate: "2027-07-31",
    termPremiumCents: base.termPremiumCents,
    cancellationDate: "2026-12-31",
    coverages: [
      { name: "Cyber liability", annualPremiumCents: 120_000, effectiveDate: "2026-11-10" },
    ],
    charges: [
      { kind: "premium", amountCents: base.termPremiumCents },
      { kind: "endorsement", amountCents: originalEndorsement.premiumCents },
      { kind: "correction", amountCents: correction.adjustmentCents },
    ],
    paymentsReceivedCents:
      base.termPremiumCents + originalEndorsement.premiumCents + correction.adjustmentCents,
  });

  assert.equal(quote.baseEarnedCents, 202_463);
  assert.equal(quote.endorsementEarnedCents, 17_096);
  assert.equal(quote.totalEarnedCents, 219_559);
  assert.equal(quote.totalBilledCents, 569_795);
  assert.equal(quote.adjustmentCents, -350_236);
  assert.equal(quote.balanceDueCents, 0);
  assert.equal(quote.refundDueCents, 350_236);
});

test("cancellation before an add-on starts earns zero add-on premium", () => {
  const quote = quoteCancellation({
    startDate: "2026-08-01",
    endDate: "2027-07-31",
    termPremiumCents: 483_000,
    cancellationDate: "2026-10-31",
    coverages: [
      { name: "Cyber liability", annualPremiumCents: 120_000, effectiveDate: "2026-11-10" },
    ],
    charges: [{ kind: "premium", amountCents: 483_000 }],
    paymentsReceivedCents: 483_000,
  });
  assert.equal(quote.endorsementEarnedCents, 0);
  assert.equal(quote.refundDueCents, 483_000 - quote.totalEarnedCents);
});

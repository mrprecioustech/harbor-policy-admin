# Pricing and money rules

This is an illustrative commercial general liability (CGL) model for the work trial. It is not an actuarial filing and does not include taxes, policy fees, or broker commissions. All amounts are USD.

## 1. Base policy premium

```text
annual premium = class base × revenue-band factor × limit factor
term premium   = max($500, round(annual premium × term days / 365))
```

### Class base (annual)

| Industry | Base |
| --- | ---: |
| Consulting & professional services | $1,800 |
| Technology & software | $2,400 |
| Retail storefront | $2,800 |
| Café & food service | $4,200 |
| Hospitality & events | $5,100 |
| Landscaping & grounds care | $6,500 |
| Light manufacturing | $7,800 |
| Light construction | $9,500 |

### Revenue-band factor

| Annual revenue | Factor |
| --- | ---: |
| Under $500k | 0.85 |
| $500k – $1M | 1.00 |
| $1M – $2M | 1.15 |
| $2M – $5M | 1.35 |
| Over $5M | 1.60 |

Band boundaries are half-open: `$500,000` belongs to the `$500k–$1M` band; `$1,000,000` belongs to `$1M–$2M`.

### Limit factor

| Limit | Factor |
| --- | ---: |
| $1M per occurrence / $2M aggregate | 1.00 |
| $2M per occurrence / $4M aggregate | 1.30 |
| $5M per occurrence / $10M aggregate | 1.65 |

### Term

- Actual/365 day count.
- Coverage is inclusive of both start and end dates.
- A 12-month term starting Aug 1 ends Jul 31 (the day before the anniversary).
- Minimum term premium: **$500**.
- Example: a café with $1.2M revenue and $1M/$2M limits has annual premium `$4,200 × 1.15 × 1.00 = $4,830`; a 365-day term costs **$4,830**.

## 2. Add-on coverage

Add-ons are fixed annual rates, prorated from the effective date through the policy end date:

```text
add-on premium = max($25, round(annual add-on rate × covered days / 365))
```

| Add-on | Annual rate |
| --- | ---: |
| Hired & non-owned auto | $600 |
| Equipment breakdown | $750 |
| Cyber liability | $1,200 |
| Liquor liability | $2,400 |

The policy expiration date does not change when coverage is added.

## 3. The review scenario

Brightleaf Coffee Co.:

- Class base $4,200; revenue $1.2M → factor 1.15; $1M/$2M limit factor 1.00.
- Annual premium **$4,830.00**; 365-day term premium **$4,830.00**.
- Cyber liability annual rate **$1,200.00**.

### Original endorsement

Effective **Nov 17, 2026**, policy ends **Jul 31, 2027**:

```text
covered days = Nov 17 through Jul 31 inclusive = 257
premium = round($1,200 × 257 / 365) = round($844.9315) = $844.93
```

### Correction to Nov 10, 2026

```text
covered days = Nov 10 through Jul 31 inclusive = 264
revised premium = round($1,200 × 264 / 365) = round($867.9452) = $867.95
already charged = $844.93
correction = $867.95 − $844.93 = $23.02 due
```

The original $844.93 charge is not edited. The statement shows:

| Date | Item | Charge | Balance |
| --- | --- | ---: | ---: |
| Nov 17 | Cyber liability — Nov 17 to Jul 31 | $844.93 | $844.93 |
| Nov 17 | Payment succeeded | −$844.93 | $0.00 |
| Dec 8 | Cyber liability effective-date correction (+7 days) | $23.02 | $23.02 |

The seven extra days at the daily rate are `7 × $1,200 / 365 = $23.01`. The posted difference is **$23.02** because each total is rounded independently. The calculation panel stores both day counts and both rounded totals so the one-cent difference is explainable.

## 4. Correction of a correction

The correction formula is cumulative:

```text
new total = prorated premium at the corrected date
already charged = sum of all charges linked to that coverage (original + prior corrections)
adjustment = new total − already charged
```

A positive adjustment is an amount due; a negative adjustment is a credit. If the policy is active and the credit exceeds open charges, it remains an account credit and offsets future charges. After cancellation, any remaining credit can be refunded.

## 5. Cancellation

Rule: **pro-rata, no short-rate penalty, no cancellation fee, no broker fee**. The cancellation effective date is the last covered day.

```text
base earned = round(term premium × earned days / term days)
add-on earned = round(annual add-on rate × covered days to cancellation / 365)
total earned = base earned + add-on earned
total billed = sum of base/endorsement/correction charges (excludes the cancellation line)
cancellation adjustment = total earned − total billed
refund/credit = max(0, payments received − total earned)
balance due = max(0, total earned − payments received)
```

The cancellation adjustment is posted as a single ledger line, and the refund is a separate record linked to the cancellation. If the policy is cancelled before an add-on starts, that add-on earns $0.

### Worked cancellation

Brightleaf cancelled **Dec 31, 2026** after paying base + cyber + the $23.02 correction:

- Base earned: Aug 1–Dec 31 inclusive = 153 days → `round($4,830 × 153/365) = $2,024.63`.
- Cyber earned: Nov 10–Dec 31 inclusive = 52 days → `round($1,200 × 52/365) = $170.96`.
- Total earned: **$2,195.59**.
- Total billed: $4,830 + $844.93 + $23.02 = **$5,697.95**.
- Cancellation adjustment: **−$3,502.36**.
- Payments received: **$5,697.95**.
- Refund due: **$3,502.36**.

## 6. Rounding and limitations

- All calculations are in integer cents; USD only.
- Amounts are rounded half-up at each posted charge.
- Payments are collected against the net statement balance; partial payments are not supported in this trial.
- No tax, fee, commission, or premium-tax calculation exists.
- No claims, renewals, audits, or return-premium endorsements exist.
- Rates and factors are illustrative and fictional.

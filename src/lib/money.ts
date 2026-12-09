const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatMoney(cents: number, options?: { showSign?: boolean }): string {
  const sign = options?.showSign && cents > 0 ? "+" : "";
  return sign + usd.format(cents / 100);
}

export function formatMoneyWhole(cents: number): string {
  return usdWhole.format(cents / 100);
}

export function formatMoneyCompact(cents: number): string {
  if (Math.abs(cents) >= 1_000_000_00) {
    return `$${(cents / 100 / 1_000_000).toFixed(1)}m`;
  }
  if (Math.abs(cents) >= 1_000_00) {
    return `$${(cents / 100 / 1_000).toFixed(0)}k`;
  }
  return usdWhole.format(cents / 100);
}

export function dollarsToCents(value: string | number): number {
  const n = typeof value === "number" ? value : Number(String(value).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) throw new Error("Enter a valid dollar amount.");
  return Math.round(n * 100);
}

export function centsToDollarInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function roundCents(value: number): number {
  return Math.round(value);
}

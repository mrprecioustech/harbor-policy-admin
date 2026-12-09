const DAY_MS = 86_400_000;

export function parseISODate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`Invalid date: ${value}`);
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  if (
    date.getUTCFullYear() !== Number(y) ||
    date.getUTCMonth() !== Number(m) - 1 ||
    date.getUTCDate() !== Number(d)
  ) {
    throw new Error(`Invalid date: ${value}`);
  }
  return date;
}

export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(value: string, days: number): string {
  const date = parseISODate(value);
  return toISODate(new Date(date.getTime() + days * DAY_MS));
}

export function addYearsISO(value: string, years: number): string {
  const date = parseISODate(value);
  const next = new Date(date.getTime());
  next.setUTCFullYear(next.getUTCFullYear() + years);
  return toISODate(next);
}

/** Default 12-month term: coverage runs through the day before the anniversary. */
export function defaultEndDate(startISO: string): string {
  return addDaysISO(addYearsISO(startISO, 1), -1);
}

/** Inclusive day count: Jan 1 through Jan 1 is one covered day. */
export function daysInclusive(startISO: string, endISO: string): number {
  return Math.round(
    (parseISODate(endISO).getTime() - parseISODate(startISO).getTime()) / DAY_MS,
  ) + 1;
}

export function isDateWithin(value: string, startISO: string, endISO: string): boolean {
  return value >= startISO && value <= endISO;
}

export function formatDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date = typeof value === "string" ? parseISODate(value) : value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
    ...options,
  }).format(date);
}

export function formatDateLong(value: string | Date): string {
  return formatDate(value, { month: "long" });
}

export function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(value));
}

export function relativeDays(fromISO: string, toISO: string): number {
  return Math.round(
    (parseISODate(toISO).getTime() - parseISODate(fromISO).getTime()) / DAY_MS,
  );
}

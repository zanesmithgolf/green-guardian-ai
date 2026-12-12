/** Local calendar date as YYYY-MM-DD (not UTC). */
export function isoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function isoOffset(days: number, base = new Date()): string {
  return isoDate(addDays(base, days));
}

/** Monday-start week. `offsetWeeks` moves forward or back from the week containing `base`. */
export function startOfWeek(offsetWeeks = 0, base = new Date()): Date {
  const date = new Date(base);
  date.setHours(12, 0, 0, 0);
  const mondayOffset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - mondayOffset + offsetWeeks * 7);
  return date;
}

export function formatWeekRange(start: Date): string {
  const end = addDays(start, 6);
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    const month = start.toLocaleDateString("en-US", { month: "long" });
    return `${month} ${start.getDate()}–${end.getDate()}, ${end.getFullYear()}`;
  }
  const startLabel = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const endLabel = end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return `${startLabel} – ${endLabel}`;
}

export function formatLongDate(date = new Date()): string {
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

/** Whole days from today (local) until an ISO date. Negative if the date is in the past. */
export function daysUntil(iso: string, base = new Date()): number {
  const target = new Date(`${iso}T12:00:00`);
  const today = new Date(base);
  today.setHours(12, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

/**
 * The demo seed was written as if June 23, 2026 were "today".
 * Shift those dates so the same offsets land on the real current date.
 */
export function demoDate(iso: string, today = new Date()): string {
  const anchor = Date.parse("2026-06-23T12:00:00");
  const target = Date.parse(`${iso}T12:00:00`);
  const diff = Math.round((target - anchor) / 86400000);
  return isoOffset(diff, today);
}

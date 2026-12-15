/**
 * KAN-1127: internal due dates on the tech status screens.
 *
 * The API (get-status-orders) puts `due_date` (YYYY-MM-DD or null) and `due_lane`
 * ("bulk" | "trade_in" | "arc" | null) on every row. Bulk and partner trade-in
 * orders get Delivered + 5 business days (Adam, KAN-1127); ARC rows carry the
 * job's existing internal due date (KAN-440). Undated work is never hidden: it
 * sorts after dated work, keeping its original order.
 */

export type DueState = "overdue" | "today" | "scheduled" | null;

export type DueRow = { due_date?: string | null; due_lane?: string | null };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date (YYYY-MM-DD) in the shop's timezone, so the badge flips at local midnight. */
export function shopToday(now: Date = new Date(), timeZone = "America/New_York"): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function validDate(value: unknown): string | null {
  return typeof value === "string" && DATE.test(value.slice(0, 10)) ? value.slice(0, 10) : null;
}

export function dueState(date: string | null | undefined, today: string): DueState {
  const d = validDate(date);
  if (!d) return null;
  if (d < today) return "overdue";
  if (d === today) return "today";
  return "scheduled";
}

/** The earliest due date among a group's rows (one order or lot), or null. */
export function groupDueDate(rows: DueRow[] | undefined | null): string | null {
  let best: string | null = null;
  for (const row of rows || []) {
    const d = validDate(row?.due_date);
    if (d && (best === null || d < best)) best = d;
  }
  return best;
}

/**
 * Dated groups first, earliest due first; undated groups after them in their
 * original order. Stable, never drops a group.
 */
export function sortByDue<T>(groups: T[], dateOf: (group: T) => string | null): T[] {
  return groups
    .map((group, index) => ({ group, index, date: dateOf(group) }))
    .sort((a, b) => {
      if (a.date && b.date) return a.date < b.date ? -1 : a.date > b.date ? 1 : a.index - b.index;
      if (a.date) return -1;
      if (b.date) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.group);
}

/** "Mon 21 Dec" for a YYYY-MM-DD date (no timezone shift). */
export function shortDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(day);
}

/** Badge text and Tailwind classes, or null when there is no date. */
export function dueBadge(date: string | null | undefined, today: string): { text: string; className: string; state: DueState } | null {
  const d = validDate(date);
  const state = dueState(d, today);
  if (!d || !state) return null;
  if (state === "overdue") return { text: `Overdue · ${shortDate(d)}`, className: "bg-red-600 text-white", state };
  if (state === "today") return { text: "Due today", className: "bg-amber-400 text-gr-black", state };
  return { text: `Due ${shortDate(d)}`, className: "bg-gray-100 text-gray-800", state };
}

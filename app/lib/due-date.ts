/**
 * KAN-1127: internal due dates on the tech status screens.
 *
 * The API (get-status-orders) puts on every row: `due_date` (YYYY-MM-DD or null),
 * `due_lane` ("bulk" | "trade_in" | "arc" | null), and (Jon c18812) `due_state`
 * ("upcoming" | "due_today" | "overdue" | "needs_deadline" | null), `due_label`
 * (the one text every view shows) and `due_flag` ("count_unknown" | null).
 * Bulk and partner trade-ins get a quantity tier on receipt; 31+ devices and ARC
 * jobs get a manual date ("Needs deadline" until then). Undated work is never
 * hidden: it sorts after dated work, keeping its original order. With an older
 * API (no due_state) the badge falls back to the date alone.
 */

export type DueState = "overdue" | "today" | "scheduled" | "needs" | null;

export type DueRow = {
  due_date?: string | null;
  due_lane?: string | null;
  due_state?: string | null;
  due_label?: string | null;
  due_flag?: string | null;
};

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

const CLASSES: Record<Exclude<DueState, null>, string> = {
  overdue: "bg-red-600 text-white",
  today: "bg-amber-400 text-gr-black",
  scheduled: "bg-gray-100 text-gray-800",
  needs: "bg-indigo-100 text-indigo-900 border border-indigo-400",
};

const API_STATES: Record<string, Exclude<DueState, null>> = {
  overdue: "overdue",
  due_today: "today",
  upcoming: "scheduled",
  needs_deadline: "needs",
};

/** Badge text and Tailwind classes, or null when there is no date. */
export function dueBadge(date: string | null | undefined, today: string): { text: string; className: string; state: DueState } | null {
  const d = validDate(date);
  const state = dueState(d, today);
  if (!d || !state) return null;
  if (state === "overdue") return { text: `Overdue · ${shortDate(d)}`, className: CLASSES.overdue, state };
  if (state === "today") return { text: "Due today", className: CLASSES.today, state };
  return { text: `Due ${shortDate(d)}`, className: CLASSES.scheduled, state };
}

/**
 * The badge for a row (or a group's representative row): the API's own state and
 * label when present, so the wall, list and iPad read the same; else the date alone.
 */
export function rowBadge(row: DueRow | null | undefined, today: string): { text: string; className: string; state: DueState; flag: string | null } | null {
  if (!row) return null;
  const flag = row.due_flag === "count_unknown" ? "Count unknown" : null;
  const apiState = row.due_state ? API_STATES[row.due_state] : undefined;
  if (apiState && row.due_label) return { text: row.due_label, className: CLASSES[apiState], state: apiState, flag };
  const badge = dueBadge(row.due_date, today);
  return badge ? { ...badge, flag } : null;
}

/** A group's representative row: its earliest-dated row, else a row awaiting a deadline, else null. */
export function groupDueRow(rows: DueRow[] | undefined | null): DueRow | null {
  let best: DueRow | null = null;
  for (const row of rows || []) {
    const d = validDate(row?.due_date);
    if (d && (!best || !validDate(best.due_date) || d < (validDate(best.due_date) as string))) best = row;
  }
  if (best) return best;
  return (rows || []).find((row) => row?.due_state === "needs_deadline") || null;
}

type BoardRow = DueRow & { bulk_order?: unknown; custom?: unknown };

/** The wall's existing type groups: 0 Bulk, 1 custom (and ARC), 2 regular orders. */
function typeRank(row: BoardRow): number {
  if (row.bulk_order != null) return 0;
  if (row.custom != null) return 1;
  return 2;
}

/**
 * KAN-1127 (Jon c18812): the order of single cards in a section (In Progress, Out
 * for Delivery...). The existing type groups stay (Bulk, then custom, then
 * regular); within a group dated cards come first, earliest due first, then
 * undated cards in their original (newest-first) order. The old comparator kept
 * same-type cards in API order, so they read undated, Dec 18, Dec 16, Dec 14.
 */
export function sortSectionRows<T extends BoardRow>(rows: T[]): T[] {
  return rows
    .map((row, index) => ({ row, index, rank: typeRank(row), date: validDate(row?.due_date) }))
    .sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (a.date && !b.date) return -1;
      if (!a.date && b.date) return 1;
      return a.index - b.index;
    })
    .map((entry) => entry.row);
}

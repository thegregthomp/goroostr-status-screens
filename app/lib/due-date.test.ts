// Run: npm run test:unit
import assert from "assert";
// See combine-shipment.test.ts: @types/node 14 has no node:test declaration.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { test } = require("node:test") as { test: (name: string, fn: () => void) => void };
import { dueBadge, dueState, groupDueDate, groupDueRow, rowBadge, shopToday, sortByDue, sortSectionRows } from "./due-date";

test("today is the shop's date, not UTC (KAN-1127)", () => {
  // 03:30 UTC on Dec 17 is still Dec 16 in New York.
  assert.strictEqual(shopToday(new Date("2026-12-17T03:30:00Z")), "2026-12-16");
});

test("due states: overdue, today, scheduled, and no date", () => {
  assert.strictEqual(dueState("2026-12-15", "2026-12-16"), "overdue");
  assert.strictEqual(dueState("2026-12-16", "2026-12-16"), "today");
  assert.strictEqual(dueState("2026-12-23", "2026-12-16"), "scheduled");
  assert.strictEqual(dueState(null, "2026-12-16"), null);
  assert.strictEqual(dueState("soon", "2026-12-16"), null);
});

test("badges read Overdue / Due today / Due <date>", () => {
  assert.ok(dueBadge("2026-12-14", "2026-12-16")!.text.startsWith("Overdue · "));
  assert.ok(dueBadge("2026-12-14", "2026-12-16")!.text.includes("14"));
  assert.strictEqual(dueBadge("2026-12-16", "2026-12-16")?.text, "Due today");
  assert.ok(dueBadge("2026-12-23", "2026-12-16")!.text.startsWith("Due "));
  assert.ok(dueBadge("2026-12-23", "2026-12-16")!.text.includes("23"));
  assert.strictEqual(dueBadge(null, "2026-12-16"), null);
});

test("a group's due date is its earliest row date", () => {
  assert.strictEqual(groupDueDate([{ due_date: null }, { due_date: "2026-12-23" }, { due_date: "2026-12-18" }]), "2026-12-18");
  assert.strictEqual(groupDueDate([{ due_date: null }]), null);
  assert.strictEqual(groupDueDate(undefined), null);
});

test("sort: dated first by date, undated last in original order, nothing dropped", () => {
  const groups = [
    { id: "a", date: null },
    { id: "b", date: "2026-12-23" },
    { id: "c", date: null },
    { id: "d", date: "2026-12-15" },
    { id: "e", date: "2026-12-23" },
  ];
  const sorted = sortByDue(groups, (g) => g.date);
  assert.deepStrictEqual(sorted.map((g) => g.id), ["d", "b", "e", "a", "c"]);
  assert.strictEqual(sorted.length, groups.length);
});

// KAN-1127 (Jon c18812) regression: same-type cards in In Progress / Out for Delivery came out of the
// old comparator in API (newest-first) order: undated, Dec 18, Dec 16, Dec 14.
test("section sort: same-type cards read Dec 14, 16, 18, then undated", () => {
  const bulk = { id: 1 };
  const rows = [
    { id: "undated", bulk_order: bulk, due_date: null },
    { id: "dec18", bulk_order: bulk, due_date: "2026-12-18" },
    { id: "dec16", bulk_order: bulk, due_date: "2026-12-16" },
    { id: "dec14", bulk_order: bulk, due_date: "2026-12-14" },
  ];
  assert.deepStrictEqual(sortSectionRows(rows).map((r) => r.id), ["dec14", "dec16", "dec18", "undated"]);

  const arc = [
    { id: "a-undated", itad_lot_id: 4, due_date: null },
    { id: "a-dec18", itad_lot_id: 4, due_date: "2026-12-18" },
    { id: "a-dec14", itad_lot_id: 5, due_date: "2026-12-14" },
  ];
  assert.deepStrictEqual(sortSectionRows(arc).map((r) => r.id), ["a-dec14", "a-dec18", "a-undated"]);
});

test("section sort keeps the type groups (Bulk, custom, regular) and undated order", () => {
  const rows = [
    { id: "regular", due_date: null },
    { id: "custom", custom: { id: 9 }, due_date: null },
    { id: "bulk-undated-new", bulk_order: { id: 2 }, due_date: null },
    { id: "bulk-undated-old", bulk_order: { id: 3 }, due_date: null },
    { id: "bulk-dec16", bulk_order: { id: 1 }, due_date: "2026-12-16" },
  ];
  assert.deepStrictEqual(sortSectionRows(rows).map((r) => r.id), ["bulk-dec16", "bulk-undated-new", "bulk-undated-old", "custom", "regular"]);
  assert.strictEqual(sortSectionRows(rows).length, rows.length);
});

test("badges use the API's state and label so every view reads the same", () => {
  const today = "2026-12-16";
  assert.deepStrictEqual(
    [rowBadge({ due_date: "2026-12-14", due_state: "overdue", due_label: "Overdue · Mon, Dec 14" }, today)?.text,
     rowBadge({ due_date: "2026-12-14", due_state: "overdue", due_label: "Overdue · Mon, Dec 14" }, today)?.state],
    ["Overdue · Mon, Dec 14", "overdue"]);
  assert.strictEqual(rowBadge({ due_date: "2026-12-16", due_state: "due_today", due_label: "Due today" }, today)?.state, "today");
  assert.strictEqual(rowBadge({ due_date: "2026-12-18", due_state: "upcoming", due_label: "Due Fri, Dec 18" }, today)?.text, "Due Fri, Dec 18");
  const needs = rowBadge({ due_date: null, due_state: "needs_deadline", due_label: "Needs deadline", due_flag: "count_unknown" }, today);
  assert.deepStrictEqual([needs?.text, needs?.state, needs?.flag], ["Needs deadline", "needs", "Count unknown"]);
  assert.ok(rowBadge({ due_date: "2026-12-14" }, today)!.text.startsWith("Overdue"), "older API: date only");
  assert.strictEqual(rowBadge({ due_date: null }, today), null);
});

test("a group's badge row is its earliest-dated row, else one awaiting a deadline", () => {
  assert.strictEqual(groupDueRow([{ due_date: null }, { due_date: "2026-12-18" }, { due_date: "2026-12-14" }])?.due_date, "2026-12-14");
  assert.strictEqual(groupDueRow([{ due_date: null }, { due_date: null, due_state: "needs_deadline" }])?.due_state, "needs_deadline");
  assert.strictEqual(groupDueRow([{ due_date: null }]), null);
});

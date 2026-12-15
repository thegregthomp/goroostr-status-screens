// Run: npm run test:unit
import assert from "assert";
// See combine-shipment.test.ts: @types/node 14 has no node:test declaration.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { test } = require("node:test") as { test: (name: string, fn: () => void) => void };
import { dueBadge, dueState, groupDueDate, shopToday, sortByDue } from "./due-date";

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

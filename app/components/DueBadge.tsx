import { rowBadge, shopToday, type DueRow } from "~/lib/due-date";

/**
 * KAN-1127: the internal deadline of a Bulk / trade-in order or an ARC job, with
 * the same text as the API (Jon c18812): Overdue (red), Due today (amber), Due
 * <date> (gray) or Needs deadline (indigo), plus "Count unknown" for review.
 * Pass the row (or a group's representative row) as `row`; `date` alone still
 * works with an older API. Undated work renders nothing (the card stays).
 */
export function DueBadge({
  row,
  date,
  today,
  className = "",
}: {
  row?: DueRow | null;
  date?: string | null;
  today?: string;
  className?: string;
}): JSX.Element | null {
  const badge = rowBadge(row ?? (date ? { due_date: date } : null), today || shopToday());
  if (!badge) return null;

  return (
    <>
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${badge.className} ${className}`}
        title={row?.due_date || date ? `Internal deadline ${row?.due_date || date}` : "Received: a manager must set the deadline"}
      >
        {badge.text}
      </span>
      {badge.flag && (
        <span className="ml-1 inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap bg-amber-100 text-amber-900 border border-amber-400">
          {badge.flag}
        </span>
      )}
    </>
  );
}

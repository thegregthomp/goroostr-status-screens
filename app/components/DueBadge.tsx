import { dueBadge, shopToday } from "~/lib/due-date";

/**
 * KAN-1127: the internal due date of a Bulk / trade-in order or an ARC job.
 * Overdue is red, Due today amber, a later date gray. No date renders nothing
 * (the card itself always stays on the board).
 */
export function DueBadge({
  date,
  today,
  className = "",
}: {
  date?: string | null;
  today?: string;
  className?: string;
}): JSX.Element | null {
  const badge = dueBadge(date, today || shopToday());
  if (!badge) return null;

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${badge.className} ${className}`}
      title={`Internal due date ${date}`}
    >
      {badge.text}
    </span>
  );
}

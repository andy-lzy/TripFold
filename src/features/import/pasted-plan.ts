import { bookingCostChanges } from '@/features/bookings/booking-costs';
import type { TripDay } from '@/services/days';
import type { PastedPlanLine, PastedTicket } from '@/services/plan-import';

const DATE_HEADING = /^(?:#{1,6}\s+)?(\d{4}-\d{2}-\d{2})\s*:?$/;
const SECTION_HEADING = /^(?:#{1,6}\s+|\d{4}-\d{2}-\d{2}\b|day\s+\d+\b)/i;
const LIST_PREFIX = /^(?:[-*+•]|\d+[.)])\s+/;

export function pastedSourceLines(text: string): string[] {
  return text.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean);
}

function calendarDays(days: TripDay[]) {
  return new Map(days.flatMap(({ id, date }) => date ? [[date, { id, date }] as const] : []));
}

/** Dates already in the trip give activity lines a destination. Other lines become notes. */
export function previewPastedPlan(text: string, days: TripDay[]): PastedPlanLine[] {
  const dates = calendarDays(days);
  const entries: PastedPlanLine[] = [];
  let day: PastedPlanLine['day'] = null;
  let unusedHeading: string | null = null;

  for (const line of pastedSourceLines(text)) {
    if (SECTION_HEADING.test(line)) {
      if (unusedHeading) entries.push({ title: unusedHeading, day: null });
      const date = DATE_HEADING.exec(line)?.[1];
      day = date ? dates.get(date) ?? null : null;
      unusedHeading = day ? line : null;
      if (!day) entries.push({ title: line, day: null });
      continue;
    }

    const title = day ? line.replace(LIST_PREFIX, '') || line : line;
    entries.push({ title, day });
    unusedHeading = null;
  }

  if (unusedHeading) entries.push({ title: unusedHeading, day: null });
  return entries;
}

function ticketFromLine(source: string, candidate: unknown): PastedTicket | undefined {
  const { title, confirmation, amount, currency } = (candidate ?? {}) as {
    title?: unknown;
    confirmation?: unknown;
    amount?: unknown;
    currency?: unknown;
  };
  if (typeof title !== 'string' || typeof confirmation !== 'string') return;
  const activity = title.trim();
  const code = confirmation.trim();
  if (!activity || !code || activity.includes(code) || !source.includes(activity)) return;
  const parts = source.split(code);
  if (!parts.slice(0, -1).some((before, index) =>
    !/[\p{L}\p{N}_-]$/u.test(before) && !/^[\p{L}\p{N}_-]/u.test(parts[index + 1]))) return;

  // Only a literal amount/currency pair can be copied into the booking total.
  const money = /\b(?:([A-Z]{3})\s+(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s+([A-Z]{3}))\b/g;
  const hasPrice = typeof amount === 'string' && typeof currency === 'string'
    && Array.from(source.matchAll(money)).some((match) => {
      const [price, codeBefore, amountAfter, amountBefore, codeAfter] = match;
      if ((codeBefore ?? codeAfter) !== currency || (amountAfter ?? amountBefore) !== amount) return false;
      const start = match.index;
      return codeBefore
        ? !/^(?:[.,]\d|\s+\d)/.test(source.slice(start + price.length))
        : !/(?:[\w.,+-]|\d\s+)$/u.test(source.slice(0, start));
    });
  const cost = hasPrice ? bookingCostChanges(amount, currency).patch : undefined;
  return { title: activity, confirmation: code, cost_amount: cost?.cost_amount ?? null, cost_currency: cost?.cost_currency ?? null };
}

/** Keep every original line visible while previewing dates and optional ticket details. */
export function previewAssignedPlan(lines: string[], days: TripDay[], assignments: unknown[]): PastedPlanLine[] {
  const dates = calendarDays(days);
  const suggestions = new Map<number, { date: string | null; ticket?: PastedTicket }>();
  for (const entry of assignments) {
    const { line, date, ticket } = (entry ?? {}) as { line?: unknown; date?: unknown; ticket?: unknown };
    if (typeof line !== 'number' || !Number.isInteger(line) || line < 1 || line > lines.length || typeof date !== 'string' || !dates.has(date)) continue;
    const previous = suggestions.get(line);
    suggestions.set(line, previous
      ? { date: previous.date === date ? date : null }
      : { date, ticket: ticketFromLine(lines[line - 1], ticket) });
  }
  return lines.map((source, index) => {
    const suggestion = suggestions.get(index + 1);
    const day = dates.get(suggestion?.date ?? '') ?? null;
    return day && suggestion?.ticket ? { title: source, day, ticket: suggestion.ticket } : { title: source, day };
  });
}

import { FunctionsHttpError } from '@supabase/supabase-js';
import { generateKeyBetween } from 'fractional-indexing';

import type { TripDay } from '@/services/days';
import type { BookingCost, Item } from '@/services/items';
import { supabase } from '@/services/supabase';

export type PastedTicket = BookingCost & { title: string; confirmation: string };

export type PastedPlanLine = {
  title: string;
  day: { id: string; date: string } | null;
  ticket?: PastedTicket;
};
export type PastedPlanEntry = PastedPlanLine & { id: string; saveTicket?: boolean };

export async function extractPlanAssignments(tripId: string, lines: string[]): Promise<unknown[]> {
  const { data, error } = await supabase.functions.invoke<{ assignments: unknown[] }>('preview-plan', { body: { tripId, lines } });
  if (error instanceof FunctionsHttpError) {
    if (error.context.status === 400) throw new Error('AI preview supports up to 120 lines and 12,000 characters. Shorten the text or use Preview.');
    if (error.context.status === 403) throw new Error('You need edit access to this trip for AI preview.');
  }
  if (error || !Array.isArray(data?.assignments)) throw new Error('AI preview is unavailable. You can still use Preview with date headings.');
  return data.assignments;
}

export async function transcribePlanScreenshot(tripId: string, image: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke<{ text: string }>('preview-plan', { body: { tripId, image } });
  if (error instanceof FunctionsHttpError) {
    const status = error.context.status;
    if (status === 400 || status === 413 || status === 415) throw new Error('Choose a PNG or JPEG screenshot up to 4 MiB.');
    if (status === 403) throw new Error('You need edit access to this trip to read a screenshot.');
    if (status === 422) throw new Error('No readable text was found. Try a clearer screenshot.');
  }
  if (error || typeof data?.text !== 'string' || !data.text.trim()) {
    throw new Error('Screenshot reading is unavailable. You can retry or paste text.');
  }
  return data.text;
}

export async function savePastedPlan(tripId: string, entries: PastedPlanEntry[], days: TripDay[], items: Item[]): Promise<void> {
  const existingIds = new Set(items.map((item) => item.id));
  const pending = entries.filter((entry) => !existingIds.has(entry.id));
  if (!pending.length) return;

  const currentDates = new Map(days.map((day) => [day.id, day.date]));
  if (pending.some(({ day }) => day && currentDates.get(day.id) !== day.date)) {
    throw new Error('Trip dates changed. Go back to the text and preview it again.');
  }

  const lastKeys = new Map<string | null, string>();
  for (const item of items) {
    const lastKey = lastKeys.get(item.day_id);
    if (lastKey === undefined || item.order_key > lastKey) lastKeys.set(item.day_id, item.order_key);
  }

  const rows = pending.map(({ id, title, day, ticket, saveTicket }) => {
    const dayId = day?.id ?? null;
    const baseKey = generateKeyBetween(lastKeys.get(dayId) ?? null, null);
    // A UUID tail keeps fractional keys distinct if two imports append to the same day.
    const key = `${baseKey}${id.replaceAll('-', '')}V`;
    lastKeys.set(dayId, key);
    const booked = day && saveTicket ? ticket : undefined;
    return {
      id,
      title: ticket?.title ?? title,
      trip_id: tripId,
      day_id: dayId,
      order_key: key,
      source: 'paste_import',
      type: day ? 'activity' : 'note',
      booking_state: booked ? 'booked' : 'n/a',
      reservation_date: booked ? day?.date : null,
      booking: booked ? { confirmation: booked.confirmation } : null,
      cost_amount: booked?.cost_amount ?? null,
      cost_currency: booked?.cost_currency ?? null,
    };
  });

  // One write for the whole preview. Stable IDs let a retry skip an already committed row.
  const { error } = await supabase.from('itinerary_items').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
}

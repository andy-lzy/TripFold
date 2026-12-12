/**
 * Itinerary item access. created_by defaults to auth.uid() in the DB, so
 * inserts don't pass it. order_key is a fractional index for conflict-free
 * ordering (used heavily once reordering lands in step 5).
 */
import { generateKeyBetween } from 'fractional-indexing';

import { supabase } from '@/services/supabase';
import type { TransitLeg } from '@/services/trips';

export type ItemType =
  | 'place'
  | 'food'
  | 'activity'
  | 'lodging'
  | 'flight'
  | 'transport'
  | 'car_rental'
  | 'note';

export type Bucket = 'morning' | 'afternoon' | 'evening';
export type BookingState = 'n/a' | 'needed' | 'optional' | 'skipped' | 'booked' | 'confirmed';
export type BookingCost = { cost_amount: string | null; cost_currency: string | null };

export type Item = BookingCost & {
  id: string;
  trip_id: string;
  day_id: string | null; // null = Ideas bucket (step 6)
  type: ItemType;
  title: string;
  description: string | null;
  time_bucket: Bucket | null; // null = "Anytime"
  start_time: string | null; // 'HH:MM:SS'
  order_key: string;
  created_at: string;
  reservation_date: string | null;
  transit_leg: TransitLeg | null;
  booking_state: BookingState;
  stay_check_in: string | null;
  stay_check_out: string | null;
  location_text: string | null;
  end_location_text: string | null;
  end_time: string | null; // 'HH:MM:SS', local to the second endpoint
  arrival_date: string | null; // Arrival for transit, drop-off for rentals
  departure_timezone: string | null;
  arrival_timezone: string | null;
  booking: { provider?: string; confirmation?: string; driver?: string; [key: string]: unknown } | null;
};

const COLUMNS =
  'id,trip_id,day_id,type,title,description,time_bucket,start_time,order_key,created_at,reservation_date,transit_leg,booking_state,stay_check_in,stay_check_out,location_text,end_location_text,end_time,arrival_date,departure_timezone,arrival_timezone,booking,cost_amount::text,cost_currency';

export type StayInput = Pick<Item, 'title' | 'description' | 'stay_check_in' | 'stay_check_out' | 'location_text'>
  & Partial<BookingCost & Pick<Item, 'booking_state'>>;
export type TransportDetails = Pick<Item, 'location_text' | 'end_location_text' | 'end_time' | 'arrival_date' | 'departure_timezone' | 'arrival_timezone'>;
export type BookingProofPatch = { provider?: string | null; confirmation?: string | null; driver?: string | null };

export async function saveStay(tripId: string, input: StayInput, item?: Item, proof?: BookingProofPatch): Promise<Item> {
  // Calendar dates, not day_id, determine the stay's placement in the itinerary.
  if (item) return updateItem(item.id, { ...input, type: 'lodging' }, proof);
  const { data, error } = await supabase.from('itinerary_items').insert({
    ...input, trip_id: tripId, type: 'lodging', day_id: null, booking: proof ?? null,
    order_key: generateKeyBetween(null, null),
  }).select(COLUMNS).single();
  if (error) throw error;
  return data as Item;
}

export async function listItems(tripId: string): Promise<Item[]> {
  const { data, error } = await supabase
    .from('itinerary_items')
    .select(COLUMNS)
    .eq('trip_id', tripId)
    .order('order_key', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Item[];
}

/** Order key that appends after the given (order-sorted) list. */
export function appendOrderKey(items: Item[]): string {
  const last = items.length ? items[items.length - 1].order_key : null;
  return generateKeyBetween(last, null);
}

/** Which part-of-day bucket an exact time falls in. Boundaries: noon, 18:00. */
export function bucketForTime(time: string): Bucket {
  const hh = parseInt(time.slice(0, 2), 10);
  if (hh < 12) return 'morning';
  if (hh < 18) return 'afternoon';
  return 'evening';
}

/**
 * One-shot chronological placement for an item saved with an exact time: derive
 * its bucket from the time, then slot it just before the first later-timed item
 * in that day+bucket. Only this item's bucket/order_key change — every other
 * item keeps its position (untimed siblings are never used as anchors).
 */
export function placeByTime(
  allItems: Item[],
  opts: { id: string; dayId: string; startTime: string },
): { time_bucket: Bucket; order_key: string } {
  const bucket = bucketForTime(opts.startTime);
  const t = opts.startTime.slice(0, 5);
  const siblings = allItems
    .filter((it) => it.day_id === opts.dayId && it.time_bucket === bucket && it.id !== opts.id)
    .sort((a, b) => (a.order_key < b.order_key ? -1 : a.order_key > b.order_key ? 1 : 0));
  // Anchor = first sibling whose exact time is strictly later; insert before it.
  const idx = siblings.findIndex((it) => it.start_time != null && it.start_time.slice(0, 5) > t);
  const before = idx === -1 ? siblings[siblings.length - 1] ?? null : siblings[idx - 1] ?? null;
  const after = idx === -1 ? null : siblings[idx];
  return {
    time_bucket: bucket,
    order_key: generateKeyBetween(before?.order_key ?? null, after?.order_key ?? null),
  };
}

export async function createItem(input: {
  trip_id: string;
  day_id: string | null;
  title: string;
  type: ItemType;
  time_bucket: Bucket | null;
  order_key: string;
}): Promise<Item> {
  const { data, error } = await supabase
    .from('itinerary_items')
    .insert(input)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data as Item;
}

export async function updateItem(
  id: string,
  patch: Partial<
    Pick<Item, 'title' | 'type' | 'description' | 'time_bucket' | 'start_time' | 'day_id' | 'order_key' | 'reservation_date' | keyof StayInput | keyof TransportDetails>
  >,
  proof?: BookingProofPatch,
): Promise<Item> {
  let changes: typeof patch & Partial<Pick<Item, 'booking' | 'transit_leg'>> = patch.type && patch.type !== 'flight' && patch.type !== 'transport'
    ? { ...patch, transit_leg: null }
    : patch;
  let previousBooking: Item['booking'] | undefined;
  if (proof) {
    const current = await supabase.from('itinerary_items').select('booking').eq('id', id).single();
    if (current.error) throw current.error;
    previousBooking = current.data.booking;
    const booking = { ...previousBooking };
    for (const field of ['provider', 'confirmation', 'driver'] as const) {
      const value = proof[field];
      if (value === null) delete booking[field];
      else if (value !== undefined) booking[field] = value;
    }
    changes = { ...changes, booking: Object.keys(booking).length ? booking : null };
  }
  let update = supabase.from('itinerary_items').update(changes).eq('id', id);
  // Merge proof into the current JSON and keep the form save atomic if it changes again.
  if (previousBooking === null) update = update.is('booking', null);
  else if (previousBooking !== undefined) update = update.eq('booking', JSON.stringify(previousBooking));
  const { data, error } = await update.select(COLUMNS).single();
  if (error) throw error;
  return data as Item;
}

export async function setItemTransitLeg(item: Pick<Item, 'id' | 'trip_id' | 'transit_leg'>, leg: TransitLeg | null): Promise<void> {
  const update = supabase.from('itinerary_items')
    .update({ transit_leg: leg })
    .eq('id', item.id)
    .eq('trip_id', item.trip_id)
    .in('type', ['flight', 'transport']);
  const matching = item.transit_leg === null
    ? update.is('transit_leg', null)
    : update.eq('transit_leg', item.transit_leg);
  const { error } = await matching.select('id').single();
  if (error) throw error;
}

/** Reorder by exchanging two items' order keys (adjacent swap). */
export async function swapItemOrder(a: Item, b: Item): Promise<void> {
  await updateItem(a.id, { order_key: b.order_key });
  await updateItem(b.id, { order_key: a.order_key });
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('itinerary_items').delete().eq('id', id);
  if (error) throw error;
}

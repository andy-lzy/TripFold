/**
 * Itinerary item access. created_by defaults to auth.uid() in the DB, so
 * inserts don't pass it. order_key is a fractional index for conflict-free
 * ordering (used heavily once reordering lands in step 5).
 */
import { generateKeyBetween } from 'fractional-indexing';

import { supabase } from '@/services/supabase';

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

export type Item = {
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
};

const COLUMNS =
  'id,trip_id,day_id,type,title,description,time_bucket,start_time,order_key,created_at';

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
    Pick<Item, 'title' | 'type' | 'description' | 'time_bucket' | 'start_time' | 'day_id' | 'order_key'>
  >,
): Promise<Item> {
  const { data, error } = await supabase
    .from('itinerary_items')
    .update(patch)
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw error;
  return data as Item;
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

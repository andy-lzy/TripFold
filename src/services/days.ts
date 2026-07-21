/**
 * Trip-day access. Days are materialized from the trip's dates by the
 * ensure_trip_days RPC (idempotent) so items always have a day to attach to.
 */
import { supabase } from '@/services/supabase';

export type TripDay = {
  id: string;
  trip_id: string;
  day_number: number;
  date: string | null; // 'YYYY-MM-DD'
  title: string | null;
  notes: string | null;
};

export async function listDays(tripId: string): Promise<TripDay[]> {
  const { data, error } = await supabase.rpc('ensure_trip_days', { p_trip_id: tripId });
  if (error) throw error;
  return (data ?? []) as TripDay[];
}

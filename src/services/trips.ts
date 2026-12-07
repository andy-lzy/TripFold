/**
 * Trip data access — all trip CRUD goes through here (adapter-seam rule D19).
 * RLS enforces membership; the owner row is created by a DB trigger on insert.
 */
import { supabase } from '@/services/supabase';

export type Trip = {
  id: string;
  name: string;
  destination: string | null;
  start_date: string | null; // 'YYYY-MM-DD'
  end_date: string | null;
  outbound_not_needed?: boolean;
  return_not_needed?: boolean;
  cover_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

export type TransitLeg = 'outbound' | 'return';

export type NewTrip = {
  name: string;
  destination?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

export async function listTrips(): Promise<Trip[]> {
  const { data, error } = await supabase
    .from('trips')
    .select('*')
    .order('start_date', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return data ?? [];
}

export async function createTrip(input: NewTrip): Promise<Trip> {
  // RPC (not a plain insert): atomically creates the trip + owner membership
  // so the row is readable at return time under membership-based RLS.
  const { data, error } = await supabase.rpc('create_trip', {
    p_name: input.name,
    p_destination: input.destination ?? null,
    p_start_date: input.start_date ?? null,
    p_end_date: input.end_date ?? null,
  });
  if (error) throw error;
  return data as Trip;
}

export async function getTrip(id: string): Promise<Trip | null> {
  const { data, error } = await supabase.from('trips').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateTrip(
  id: string,
  patch: Partial<NewTrip & Pick<Trip, 'outbound_not_needed' | 'return_not_needed'>>,
): Promise<Trip> {
  const { data, error } = await supabase
    .from('trips')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteTrip(id: string): Promise<void> {
  const { error } = await supabase.from('trips').delete().eq('id', id);
  if (error) throw error;
}

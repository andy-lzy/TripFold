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
  cover_url: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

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
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error('Not signed in');

  const { data, error } = await supabase
    .from('trips')
    .insert({
      name: input.name,
      destination: input.destination ?? null,
      start_date: input.start_date ?? null,
      end_date: input.end_date ?? null,
      created_by: userId,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function getTrip(id: string): Promise<Trip | null> {
  const { data, error } = await supabase.from('trips').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateTrip(id: string, patch: Partial<NewTrip>): Promise<Trip> {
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

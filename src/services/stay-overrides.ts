import { supabase } from '@/services/supabase';

export type StayOverride = { trip_id: string; night: string; reason: string };

export async function listStayOverrides(tripId: string): Promise<StayOverride[]> {
  const { data, error } = await supabase.from('stay_night_overrides').select('trip_id,night,reason').eq('trip_id', tripId);
  if (error) throw error;
  return data ?? [];
}

export async function setStayOverride(tripId: string, night: string, reason: string | null) {
  const result = reason === null
    ? await supabase.from('stay_night_overrides').delete().eq('trip_id', tripId).eq('night', night)
    : await supabase.from('stay_night_overrides').upsert({ trip_id: tripId, night, reason });
  if (result.error) throw result.error;
}

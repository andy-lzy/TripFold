import type { TransitDetails } from '@/services/items';
import { validDate } from './stay-coverage';

export const LOCAL_TIME_PATTERN = /^([01]?\d|2[0-3]):[0-5]\d$/;

export type TransitDetailsDraft = { [Field in keyof TransitDetails]: string } & { confirmation: string };

export function normalizeTransitDetails(draft: TransitDetailsDraft): TransitDetails {
  return {
    location_text: draft.location_text.trim() || null,
    end_location_text: draft.end_location_text.trim() || null,
    end_time: draft.end_time.trim() || null,
    arrival_date: draft.arrival_date || null,
    departure_timezone: draft.departure_timezone.trim() || null,
    arrival_timezone: draft.arrival_timezone.trim() || null,
  };
}

export function changedTransitDetails(details: TransitDetails, original: TransitDetails): Partial<TransitDetails> {
  const previous = { ...original, end_time: original.end_time?.slice(0, 5) ?? null };
  const changes: Partial<TransitDetails> = {};
  for (const field of Object.keys(details) as (keyof TransitDetails)[]) {
    if (details[field] !== (previous[field]?.trim() || null)) changes[field] = details[field];
  }
  return changes;
}

function validTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function transitDetailsError(details: TransitDetails): string | null {
  if (details.arrival_date && !validDate(details.arrival_date)) return 'Choose a valid arrival date.';
  if (details.end_time && !LOCAL_TIME_PATTERN.test(details.end_time)) return 'Use 24-hour HH:MM for arrival (e.g. 14:05).';
  if (details.departure_timezone && !validTimeZone(details.departure_timezone)) return 'Enter a valid departure time zone, such as America/Chicago.';
  if (details.arrival_timezone && !validTimeZone(details.arrival_timezone)) return 'Enter a valid arrival time zone, such as Europe/Paris.';
  return null;
}

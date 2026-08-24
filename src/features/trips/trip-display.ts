/**
 * Derived, display-only trip logic. Status comes from dates, never stored
 * (product_design.md §3.1). Cover gradients are the offline/no-photo fallback
 * described in ui_design.md §2 — deterministic per trip so a trip keeps its look.
 */
import type { Trip } from '@/services/trips';

export type TripStatus = 'ongoing' | 'upcoming' | 'past' | 'undated';

export function tripStatus(trip: Trip, now = new Date()): TripStatus {
  if (!trip.start_date) return 'undated';
  const start = new Date(trip.start_date + 'T00:00:00');
  const end = new Date((trip.end_date ?? trip.start_date) + 'T23:59:59');
  if (now < start) return 'upcoming';
  if (now > end) return 'past';
  return 'ongoing';
}

/** Curated gradient stops; index chosen by hashing the trip so it stays stable. */
const COVER_GRADIENTS: [string, string, string][] = [
  ['#2E7EA3', '#57B3C4', '#D97B52'], // lisbon-ish
  ['#06101F', '#0A2233', '#2FBF9B'], // iceland-ish
  ['#33265C', '#7A3B78', '#F2A35E'], // tokyo-ish
  ['#8C2F3F', '#C04A3E', '#F3C078'], // kyoto-ish
  ['#1B4965', '#5FA8D3', '#CAE9FF'], // coastal
  ['#3D2C5F', '#9D4EDD', '#E0AAFF'], // dusk
  ['#0B3D2E', '#1B7A4B', '#A7E8BD'], // forest
];

export function coverGradient(trip: Trip): [string, string, string] {
  const key = (trip.destination || trip.name || trip.id) + trip.id.slice(0, 4);
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return COVER_GRADIENTS[Math.abs(hash) % COVER_GRADIENTS.length];
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

/** "WED · SEP 16" for a day header; null date → null (undated trip). */
export function formatDayDate(date: string | null): string | null {
  if (!date) return null;
  const d = new Date(date + 'T00:00:00');
  return `${WEEKDAYS[d.getDay()]} · ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "SEP 12 – 20" / "SEP 28 – OCT 3" / "OCT 2026" / "DATES TBD". */
export function formatDateRange(trip: Trip): string {
  if (!trip.start_date) return 'DATES TBD';
  const s = new Date(trip.start_date + 'T00:00:00');
  if (!trip.end_date || trip.end_date === trip.start_date) {
    return `${MONTHS[s.getMonth()]} ${s.getDate()}`;
  }
  const e = new Date(trip.end_date + 'T00:00:00');
  if (s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear()) {
    return `${MONTHS[s.getMonth()]} ${s.getDate()} – ${e.getDate()}`;
  }
  return `${MONTHS[s.getMonth()]} ${s.getDate()} – ${MONTHS[e.getMonth()]} ${e.getDate()}`;
}

export function dayCount(trip: Trip): number | null {
  if (!trip.start_date) return null;
  const s = new Date(trip.start_date + 'T00:00:00');
  const e = new Date((trip.end_date ?? trip.start_date) + 'T00:00:00');
  return Math.round((e.getTime() - s.getTime()) / 86_400_000) + 1;
}

/** "IN 3 WEEKS" / "IN 5 DAYS" / "TInY" etc. Upcoming only. */
export function countdownLabel(trip: Trip, now = new Date()): string | null {
  if (!trip.start_date) return null;
  const start = new Date(trip.start_date + 'T00:00:00');
  const days = Math.ceil((start.getTime() - now.getTime()) / 86_400_000);
  if (days <= 0) return null;
  if (days === 1) return 'TOMORROW';
  if (days < 7) return `IN ${days} DAYS`;
  if (days < 30) return `IN ${Math.round(days / 7)} WEEKS`;
  if (days < 365) return `IN ${Math.round(days / 30)} MONTHS`;
  return `IN ${Math.round(days / 365)} YEAR${days >= 550 ? 'S' : ''}`;
}

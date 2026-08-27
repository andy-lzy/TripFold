import type { Bucket, ItemType } from '@/services/items';
import { categoryHues, palette } from '@/theme/tokens';

// Defined in the leaf module buckets.ts so pure domain code (drag-model.ts) can
// use it without importing the theme; re-exported here for existing importers.
export { BUCKETS } from '@/features/itinerary/buckets';

export function bucketLabel(b: Bucket | null): string {
  switch (b) {
    case 'morning':
      return 'Morning';
    case 'afternoon':
      return 'Afternoon';
    case 'evening':
      return 'Evening';
    default:
      return 'Anytime';
  }
}

/** '14:05:00' → '14:05'; null → null. */
export function formatTime(t: string | null): string | null {
  return t ? t.slice(0, 5) : null;
}

/** All item types, in picker order. */
export const ITEM_TYPES: ItemType[] = [
  'place',
  'food',
  'activity',
  'lodging',
  'flight',
  'transport',
  'car_rental',
  'note',
];

const LABELS: Record<ItemType, string> = {
  place: 'Place',
  food: 'Food',
  activity: 'Activity',
  lodging: 'Stay',
  flight: 'Flight',
  transport: 'Transit',
  car_rental: 'Car',
  note: 'Note',
};

export function typeLabel(type: ItemType): string {
  return LABELS[type];
}

/** Category dot color per item type (data color; not the semantic accent). */
export function typeHue(type: ItemType): string {
  switch (type) {
    case 'food':
      return categoryHues.eat;
    case 'place':
      return categoryHues.see;
    case 'activity':
      return categoryHues.evt;
    case 'lodging':
      return categoryHues.sty;
    case 'flight':
      return categoryHues.flt;
    case 'transport':
      return categoryHues.trn;
    case 'car_rental':
      return categoryHues.car;
    case 'note':
      return palette.muted;
  }
}

import type { ItemType } from '@/services/items';
import { categoryHues, palette } from '@/theme/tokens';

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

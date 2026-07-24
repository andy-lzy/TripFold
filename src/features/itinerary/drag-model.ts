/**
 * Shared, dependency-free helpers for the drag board. A "container" is one
 * droppable list: the Ideas bucket, an unbucketed day, or one part-of-day group
 * within a bucketed day. Container id encodes the destination so the drop
 * handler can recover day + bucket without extra lookups.
 */
import type { TripDay } from '@/services/days';
import { BUCKETS } from '@/features/itinerary/item-display';
import type { Bucket, Item, ItemType } from '@/services/items';

export type ItemMovePatch = {
  day_id: string | null;
  time_bucket: Bucket | null;
  start_time: string | null;
  order_key: string;
};

/** Props shared by both ItineraryBoard variants (native arrows / web drag). */
export type ItineraryBoardProps = {
  days: TripDay[];
  /** All items across the trip (Ideas + every day); the board splits them. */
  items: Item[];
  onAddItem: (
    dayId: string | null,
    title: string,
    type: ItemType,
    bucket: Bucket | null,
    orderKey: string,
  ) => void;
  onEditItem: (item: Item) => void;
  onDeleteItem: (item: Item) => void;
  /** Native only: adjacent swap via ↑/↓. */
  onReorder: (a: Item, b: Item) => void;
  /** Web only: a drag drop resolved to a concrete destination + order key. */
  onMoveItem: (item: Item, patch: ItemMovePatch) => void;
};

export type Group = { id: string; bucket: Bucket | null; items: Item[] };

/** `${dayId|'ideas'}::${bucket|'none'}` */
export function containerId(dayId: string | null, bucket: Bucket | null): string {
  return `${dayId ?? 'ideas'}::${bucket ?? 'none'}`;
}

export function parseContainerId(id: string): { dayId: string | null; bucket: Bucket | null } {
  const [d, b] = id.split('::');
  return {
    dayId: d === 'ideas' ? null : d,
    bucket: b === 'morning' || b === 'afternoon' || b === 'evening' ? b : null,
  };
}

/** A day is bucketed once any of its items has a part-of-day set. */
export function isBucketed(items: Item[]): boolean {
  return items.some((i) => i.time_bucket);
}

/**
 * The droppable groups for one day (or Ideas). Unbucketed → a single group.
 * Bucketed → Morning/Afternoon/Evening/Anytime, empty ones dropped unless
 * `includeEmpty` (used while dragging so empty buckets are still targets).
 */
export function buildDayGroups(
  dayId: string | null,
  items: Item[],
  includeEmpty = false,
): Group[] {
  if (!isBucketed(items)) {
    return [{ id: containerId(dayId, null), bucket: null, items }];
  }
  return [...BUCKETS, null]
    .map((b) => ({
      id: containerId(dayId, b),
      bucket: b,
      items: items.filter((i) => i.time_bucket === b),
    }))
    .filter((g) => includeEmpty || g.items.length > 0);
}

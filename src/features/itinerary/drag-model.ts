import { hasFixedSchedule } from '@/features/bookings/fixed-reservation';
/**
 * Shared, dependency-free helpers for the drag board. A "container" is one
 * droppable list: the Ideas bucket, an unbucketed day, or one part-of-day group
 * within a bucketed day. Container id encodes the destination so the drop
 * handler can recover day + bucket without extra lookups.
 */
import { generateKeyBetween } from 'fractional-indexing';

import type { TripDay } from '@/services/days';
import { BUCKETS } from '@/features/itinerary/buckets';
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

/**
 * Resolve a drag drop to a concrete move, or null when nothing should change.
 *
 * Extracted from the web board's `onDragEnd` so the index math, order-key
 * generation, and the cross-bucket time rule are testable without a browser.
 * dnd-kit gives us: the dragged item's id, the id it was dropped over (either
 * a container or another item), and — when over an item — that item's index
 * within its sortable container.
 *
 * D21: a cross-bucket drop clears the exact time (direct manipulation wins over
 * time-driven auto-placement); a within-bucket drop keeps it.
 */
export function resolveDrop(args: {
  days: TripDay[];
  items: Item[];
  activeId: string;
  /** Container id or item id the drag ended over; null when dropped outside. */
  overId: string | null;
  /** Index of the hovered item in its container; null when over a container. */
  overIndex: number | null;
}): { item: Item; patch: ItemMovePatch } | null {
  const { days, items, activeId, overId, overIndex } = args;
  if (!overId) return null;

  const item = items.find((i) => i.id === activeId);
  if (!item || hasFixedSchedule(item)) return null;

  // Mirrors the board's own group construction exactly: Ideas is a single
  // unbucketed list (includeEmpty false), while each day keeps its empty
  // buckets so they can still receive a drop.
  const groups: Group[] = [
    ...buildDayGroups(null, items.filter((it) => !hasFixedSchedule(it) && it.day_id === null), false),
    ...days.flatMap((d) =>
      buildDayGroups(d.id, items.filter((it) => !hasFixedSchedule(it) && it.day_id === d.id), true),
    ),
  ];

  const containerOfItem = (id: string) => groups.find((g) => g.items.some((i) => i.id === id))?.id;
  const isContainer = (id: string) => groups.some((g) => g.id === id);
  const groupItems = (id: string) => groups.find((g) => g.id === id)?.items ?? [];

  const fromContainer = containerOfItem(activeId);
  if (!fromContainer) return null;

  const toContainer = isContainer(overId) ? overId : containerOfItem(overId) ?? fromContainer;
  const index = isContainer(overId) ? null : overIndex;

  const target = groupItems(toContainer);
  let reordered: Item[];
  if (fromContainer === toContainer) {
    const oldIndex = target.findIndex((i) => i.id === activeId);
    const newIndex = index == null ? target.length - 1 : index;
    if (oldIndex === -1 || oldIndex === newIndex) return null; // no-op drop
    reordered = arrayMoveLocal(target, oldIndex, newIndex);
  } else {
    const insertAt = index == null ? target.length : index;
    reordered = [...target.slice(0, insertAt), item, ...target.slice(insertAt)];
  }

  const idx = reordered.findIndex((i) => i.id === activeId);
  const prev = reordered[idx - 1] ?? null;
  const next = reordered[idx + 1] ?? null;
  const order_key = generateKeyBetween(prev?.order_key ?? null, next?.order_key ?? null);

  const { dayId, bucket } = parseContainerId(toContainer);
  const clearTime = item.time_bucket !== bucket; // D21: cross-bucket drops the exact time

  return {
    item,
    patch: {
      day_id: dayId,
      time_bucket: bucket,
      start_time: clearTime ? null : item.start_time,
      order_key,
    },
  };
}

/** Local copy of dnd-kit's arrayMove so this module stays dependency-light. */
function arrayMoveLocal<T>(arr: T[], from: number, to: number): T[] {
  const out = arr.slice();
  out.splice(to < 0 ? out.length + to : to, 0, out.splice(from, 1)[0]);
  return out;
}

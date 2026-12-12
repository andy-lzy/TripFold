/**
 * P5 drag-and-drop drop-resolution tests.
 *
 * The web board was shipped in 9abef1b typechecking and bundling cleanly but
 * never interactively verified. These cover the parts a browser test asserts
 * badly: fractional order-key placement, index math, and the D21 rule that a
 * cross-bucket drag clears the exact time.
 *
 * Container ids are `${dayId|'ideas'}::${bucket|'none'}` (see containerId).
 */
import {
  buildDayGroups,
  containerId,
  isBucketed,
  parseContainerId,
  resolveDrop,
} from '@/features/itinerary/drag-model';
import type { TripDay } from '@/services/days';
import type { Bucket, Item } from '@/services/items';

const DAY1 = 'day-1';
const DAY2 = 'day-2';

const days: TripDay[] = [
  { id: DAY1, trip_id: 't', day_number: 1, date: '2026-09-12', title: null, notes: null },
  { id: DAY2, trip_id: 't', day_number: 2, date: '2026-09-13', title: null, notes: null },
];

function item(over: Partial<Item> & { id: string; order_key: string }): Item {
  return {
    trip_id: 't',
    day_id: DAY1,
    type: 'place',
    title: over.id,
    description: null,
    time_bucket: null,
    start_time: null,
    created_at: '2026-09-01T00:00:00Z',
    reservation_date: null, transit_leg: null, booking_state: 'n/a', stay_check_in: null, stay_check_out: null, location_text: null, booking: null,
    end_location_text: null, end_time: null, arrival_date: null, departure_timezone: null, arrival_timezone: null,
    cost_amount: null, cost_currency: null,
    ...over,
  };
}

/** Order keys 'a0' < 'a1' < 'a2' sort lexicographically, as the real ones do. */
const a = item({ id: 'a', order_key: 'a0' });
const b = item({ id: 'b', order_key: 'a1' });
const c = item({ id: 'c', order_key: 'a2' });

describe('containerId / parseContainerId', () => {
  it('round-trips a day + bucket', () => {
    expect(parseContainerId(containerId(DAY1, 'morning'))).toEqual({
      dayId: DAY1,
      bucket: 'morning',
    });
  });

  it('maps the Ideas bucket to a null day', () => {
    expect(parseContainerId(containerId(null, null))).toEqual({ dayId: null, bucket: null });
  });

  it('treats an unknown bucket segment as Anytime', () => {
    expect(parseContainerId(`${DAY1}::nonsense`).bucket).toBeNull();
  });
});

describe('isBucketed / buildDayGroups', () => {
  it('is a single group until some item has a part-of-day', () => {
    expect(isBucketed([a, b])).toBe(false);
    expect(buildDayGroups(DAY1, [a, b])).toHaveLength(1);
  });

  it('splits into buckets once any item has one, keeping empties only when asked', () => {
    const withBucket = [{ ...a, time_bucket: 'morning' as Bucket }, b];
    expect(isBucketed(withBucket)).toBe(true);
    // morning + anytime have items; afternoon/evening are empty.
    expect(buildDayGroups(DAY1, withBucket, false)).toHaveLength(2);
    // While dragging, empty buckets must still be drop targets.
    expect(buildDayGroups(DAY1, withBucket, true)).toHaveLength(4);
  });
});

describe('resolveDrop — within one container', () => {
  const items = [a, b, c];

  it('moves an item down and gives it a key between its new neighbours', () => {
    // Drag 'a' onto index 1 (where 'b' sits) -> order becomes b, a, c.
    const res = resolveDrop({ days, items, activeId: 'a', overId: 'b', overIndex: 1 });
    expect(res).not.toBeNull();
    expect(res!.patch.order_key > b.order_key).toBe(true);
    expect(res!.patch.order_key < c.order_key).toBe(true);
    expect(res!.patch.day_id).toBe(DAY1);
  });

  it('moves an item up and sorts before the first neighbour', () => {
    const res = resolveDrop({ days, items, activeId: 'c', overId: 'a', overIndex: 0 });
    expect(res!.patch.order_key < a.order_key).toBe(true);
  });

  it('returns null for a drop onto the item’s own position', () => {
    expect(resolveDrop({ days, items, activeId: 'b', overId: 'b', overIndex: 1 })).toBeNull();
  });

  it('returns null when the drag ended outside any droppable', () => {
    expect(resolveDrop({ days, items, activeId: 'a', overId: null, overIndex: null })).toBeNull();
  });

  it('returns null for an unknown item id', () => {
    expect(resolveDrop({ days, items, activeId: 'ghost', overId: 'a', overIndex: 0 })).toBeNull();
  });
});

describe('resolveDrop — across days and Ideas', () => {
  it('moves an item to another day when dropped on that day’s container', () => {
    const res = resolveDrop({
      days,
      items: [a, b, c],
      activeId: 'a',
      overId: containerId(DAY2, null),
      overIndex: null,
    });
    expect(res!.patch.day_id).toBe(DAY2);
    expect(res!.patch.time_bucket).toBeNull();
  });

  it('moves an item into Ideas, clearing its day', () => {
    const res = resolveDrop({
      days,
      items: [a, b, c],
      activeId: 'a',
      overId: containerId(null, null),
      overIndex: null,
    });
    expect(res!.patch.day_id).toBeNull();
  });

  it('pulls an item out of Ideas onto a day', () => {
    const idea = item({ id: 'idea', order_key: 'a0', day_id: null });
    const res = resolveDrop({
      days,
      items: [idea, b],
      activeId: 'idea',
      overId: containerId(DAY1, null),
      overIndex: null,
    });
    expect(res!.patch.day_id).toBe(DAY1);
  });

  it('appends to the end when dropped on an empty container', () => {
    const res = resolveDrop({
      days,
      items: [a, b],
      activeId: 'a',
      overId: containerId(DAY2, null),
      overIndex: null,
    });
    // DAY2 is empty, so the key is generated against no neighbours at all.
    expect(typeof res!.patch.order_key).toBe('string');
    expect(res!.patch.order_key.length).toBeGreaterThan(0);
  });
});

describe('resolveDrop — D21 exact-time rule', () => {
  const morning = item({
    id: 'm',
    order_key: 'a0',
    time_bucket: 'morning',
    start_time: '09:30:00',
  });
  const evening = item({ id: 'e', order_key: 'a1', time_bucket: 'evening' });

  it('clears the exact time when the drop crosses buckets', () => {
    const res = resolveDrop({
      days,
      items: [morning, evening],
      activeId: 'm',
      overId: containerId(DAY1, 'evening'),
      overIndex: null,
    });
    expect(res!.patch.time_bucket).toBe('evening');
    expect(res!.patch.start_time).toBeNull();
  });

  it('keeps the exact time when the drop stays in the same bucket', () => {
    const other = item({ id: 'm2', order_key: 'a5', time_bucket: 'morning' });
    const res = resolveDrop({
      days,
      items: [morning, other, evening],
      activeId: 'm',
      overId: 'm2',
      overIndex: 1,
    });
    expect(res!.patch.time_bucket).toBe('morning');
    expect(res!.patch.start_time).toBe('09:30:00');
  });

  it('clears the exact time when a timed item is dragged to Ideas', () => {
    const res = resolveDrop({
      days,
      items: [morning, evening],
      activeId: 'm',
      overId: containerId(null, null),
      overIndex: null,
    });
    expect(res!.patch.day_id).toBeNull();
    expect(res!.patch.start_time).toBeNull();
  });

  it('keeps an Anytime item’s time when moved to another day’s Anytime', () => {
    const timed = item({ id: 't1', order_key: 'a0', time_bucket: null, start_time: '14:00:00' });
    const res = resolveDrop({
      days,
      items: [timed],
      activeId: 't1',
      overId: containerId(DAY2, null),
      overIndex: null,
    });
    expect(res!.patch.day_id).toBe(DAY2);
    expect(res!.patch.start_time).toBe('14:00:00');
  });
});


describe('fixed reservations', () => {
  it.each(['flight', 'transport', 'activity', 'car_rental'] as const)('never drags a fixed %s across days or buckets', type => {
    const fixed = item({ id: 'fixed', order_key: 'a0', type, reservation_date: '2026-09-12', start_time: '09:30:00' });
    expect(resolveDrop({ days, items: [fixed], activeId: fixed.id, overId: containerId(DAY2, 'evening'), overIndex: null })).toBeNull();
  });
  it('protects booked items even when their date is missing', () => {
    const fixed = item({ id: 'fixed', order_key: 'a0', booking_state: 'booked' });
    expect(resolveDrop({ days, items: [fixed], activeId: fixed.id, overId: containerId(null, null), overIndex: null })).toBeNull();
  });
});

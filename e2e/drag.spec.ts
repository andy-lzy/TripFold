import {
  dragAndCancel,
  dragItemIntoContainer,
  dragItemOnto,
  keyboardMove,
  rowOrder,
} from './support/drag';
import { expect, readItem, test } from './support/fixtures';

/**
 * P5 web drag-and-drop, end to end.
 *
 * The board shipped in 9abef1b typechecking and bundling but never
 * interactively verified. drag-model.test.ts covers the drop *resolution*;
 * these cover the part unit tests structurally cannot see — that a real mouse
 * gesture produces the drop we think it does, and that it persists.
 *
 * Assertions read the database back rather than trusting the DOM, since an
 * optimistic cache update can show a move that never reached the server.
 */

test('dragging a row upward reorders it within the day', async ({ signedIn, db, seed }) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 3,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Bravo', day: 0 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Alpha').waitFor();

  const before = await readItem(db, itemIds.Bravo);
  expect(before.order_key > (await readItem(db, itemIds.Alpha)).order_key).toBe(true);

  // Drag Bravo up onto Alpha's row.
  await dragItemOnto(signedIn, itemIds.Bravo, itemIds.Alpha);

  await expect
    .poll(async () => {
      const bravo = await readItem(db, itemIds.Bravo);
      const alpha = await readItem(db, itemIds.Alpha);
      return bravo.order_key < alpha.order_key;
    }, { message: 'Bravo should sort before Alpha after being dragged above it' })
    .toBe(true);

  // An upward reorder must not change the day — the bug this test was written for.
  const after = await readItem(db, itemIds.Bravo);
  expect(after.day_id).toBe(dayIds[0]);
});

test('dragging a row onto another day moves it to that day', async ({ signedIn, db, seed }) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 3,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Charlie', day: 1 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Charlie').waitFor();

  await dragItemOnto(signedIn, itemIds.Alpha, itemIds.Charlie);

  await expect
    .poll(async () => (await readItem(db, itemIds.Alpha)).day_id, {
      message: 'Alpha should have moved to day 2',
    })
    .toBe(dayIds[1]);
});

test('dragging a timed item across days keeps its Anytime time (D21)', async ({
  signedIn,
  db,
  seed,
}) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 3,
    items: [
      { title: 'Timed', day: 0 },
      { title: 'Charlie', day: 1 },
    ],
  });

  // Both items are Anytime (time_bucket null), so a cross-day drag stays in the
  // same bucket and must preserve the exact time.
  await db
    .from('itinerary_items')
    .update({ start_time: '14:00:00' })
    .eq('id', itemIds.Timed);

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Charlie').waitFor();

  await dragItemOnto(signedIn, itemIds.Timed, itemIds.Charlie);

  await expect
    .poll(async () => (await readItem(db, itemIds.Timed)).day_id)
    .toBe(dayIds[1]);
  expect((await readItem(db, itemIds.Timed)).start_time).toBe('14:00:00');
});

test('dragging a row into the empty Ideas bucket unassigns its day', async ({
  signedIn,
  db,
  seed,
}) => {
  const { tripId, itemIds } = await seed({
    days: 3,
    items: [{ title: 'Alpha', day: 0 }],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Alpha').waitFor();

  // 'ideas::none' is containerId(null, null) — the empty Ideas drop zone. This
  // covers the collision-detection fallback: no row sits under the pointer, so
  // the enclosing container must win.
  await dragItemIntoContainer(signedIn, itemIds.Alpha, 'ideas::none');

  await expect
    .poll(async () => (await readItem(db, itemIds.Alpha)).day_id, {
      message: 'Alpha should land in Ideas (day_id null)',
    })
    .toBeNull();
});

test('dragging into a different part-of-day clears the exact time (D21)', async ({
  signedIn,
  db,
  seed,
}) => {
  // Giving one item a bucket makes the day bucketed, so the board renders
  // Morning/Afternoon/Evening/Anytime groups instead of one flat list. Those
  // are a different droppable shape from the flat-day case above.
  const { tripId, dayIds, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Breakfast', day: 0, bucket: 'morning', time: '08:30:00' },
      { title: 'Dinner', day: 0, bucket: 'evening' },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Breakfast').waitFor();

  await dragItemIntoContainer(signedIn, itemIds.Breakfast, `${dayIds[0]}::evening`);

  await expect
    .poll(async () => (await readItem(db, itemIds.Breakfast)).time_bucket, {
      message: 'Breakfast should now be in the evening bucket',
    })
    .toBe('evening');

  // D21: direct manipulation wins over the time-driven auto-placement, so the
  // exact time is dropped rather than fighting the new bucket.
  expect((await readItem(db, itemIds.Breakfast)).start_time).toBeNull();
  expect((await readItem(db, itemIds.Breakfast)).day_id).toBe(dayIds[0]);
});

test('dragging within the same bucket keeps the exact time (D21)', async ({
  signedIn,
  db,
  seed,
}) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Museum', day: 0, bucket: 'morning', time: '09:15:00' },
      { title: 'Market', day: 0, bucket: 'morning' },
      { title: 'Dinner', day: 0, bucket: 'evening' },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Museum').waitFor();

  await dragItemOnto(signedIn, itemIds.Museum, itemIds.Market);

  await expect
    .poll(async () => (await readItem(db, itemIds.Museum)).start_time, {
      message: 'a within-bucket reorder must not discard the time',
    })
    .toBe('09:15:00');
  expect((await readItem(db, itemIds.Museum)).time_bucket).toBe('morning');
});

test('dragging a row downward inserts it between its new neighbours', async ({
  signedIn,
  db,
  seed,
}) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'First', day: 0 },
      { title: 'Second', day: 0 },
      { title: 'Third', day: 0 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Third').waitFor();

  // First -> onto Second: the only case where generateKeyBetween gets TWO real
  // neighbours. The 2-item tests always generate against one open end.
  await dragItemOnto(signedIn, itemIds.First, itemIds.Second);

  await expect
    .poll(async () => {
      const [first, second, third] = await Promise.all([
        readItem(db, itemIds.First),
        readItem(db, itemIds.Second),
        readItem(db, itemIds.Third),
      ]);
      return second.order_key < first.order_key && first.order_key < third.order_key;
    }, { message: 'First should sort strictly between Second and Third' })
    .toBe(true);
});

test('dragging an idea onto a day assigns it to that day', async ({ signedIn, db, seed }) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Maybe ramen', day: null }, // Ideas
      { title: 'Anchor', day: 0 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Maybe ramen').waitFor();

  await dragItemOnto(signedIn, itemIds['Maybe ramen'], itemIds.Anchor);

  await expect
    .poll(async () => (await readItem(db, itemIds['Maybe ramen'])).day_id, {
      message: 'an idea dragged onto a day should take that day',
    })
    .toBe(dayIds[0]);
});

test('dragging a row into an empty day moves it there', async ({ signedIn, db, seed }) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 3,
    items: [{ title: 'Alpha', day: 0 }],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Alpha').waitFor();

  // Day 2 has no items, so its drop zone only exists while dragging — the same
  // collision-detection fallback as Ideas, but on a day container.
  await dragItemIntoContainer(signedIn, itemIds.Alpha, `${dayIds[1]}::none`);

  await expect
    .poll(async () => (await readItem(db, itemIds.Alpha)).day_id, {
      message: 'Alpha should land on the empty day 2',
    })
    .toBe(dayIds[1]);
});

test('pressing Escape mid-drag leaves everything unchanged', async ({ signedIn, db, seed }) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Bravo', day: 0 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Bravo').waitFor();
  const before = await readItem(db, itemIds.Bravo);

  await dragAndCancel(signedIn, itemIds.Bravo);
  await signedIn.waitForTimeout(300);

  const after = await readItem(db, itemIds.Bravo);
  expect(after.order_key).toBe(before.order_key);
  expect(after.day_id).toBe(before.day_id);
});

test('a row can be moved with the keyboard alone', async ({ signedIn, db, seed }) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Bravo', day: 0 },
    ],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Bravo').waitFor();

  // Every control here is a roleless div, so the KeyboardSensor is the only
  // way a keyboard or screen-reader user can reorder anything.
  await keyboardMove(signedIn, itemIds.Alpha, 'ArrowDown');

  await expect
    .poll(async () => {
      const alpha = await readItem(db, itemIds.Alpha);
      const bravo = await readItem(db, itemIds.Bravo);
      return alpha.order_key > bravo.order_key;
    }, { message: 'Alpha should sort after Bravo once moved down by keyboard' })
    .toBe(true);
});

test('dragging into an empty part-of-day bucket sets that bucket', async ({
  signedIn,
  db,
  seed,
}) => {
  const { tripId, dayIds, itemIds } = await seed({
    days: 2,
    items: [{ title: 'Breakfast', day: 0, bucket: 'morning' }],
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Breakfast').waitFor();

  // Afternoon is empty, so it is only a drop target while a drag is running.
  await dragItemIntoContainer(signedIn, itemIds.Breakfast, `${dayIds[0]}::afternoon`);

  await expect
    .poll(async () => (await readItem(db, itemIds.Breakfast)).time_bucket, {
      message: 'Breakfast should move into the empty afternoon bucket',
    })
    .toBe('afternoon');
});

test('the board reorders optimistically, before the server replies', async ({
  signedIn,
  seed,
}) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Bravo', day: 0 },
    ],
  });

  // Hold the write open so anything we observe is purely the optimistic cache
  // update, not the server's response.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await signedIn.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') {
      await held;
    }
    await route.continue();
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Bravo').waitFor();
  expect(await rowOrder(signedIn)).toEqual([itemIds.Alpha, itemIds.Bravo]);

  await dragItemOnto(signedIn, itemIds.Bravo, itemIds.Alpha);

  // Still in flight, yet the UI has already moved.
  await expect
    .poll(() => rowOrder(signedIn), { message: 'UI should update before the PATCH resolves' })
    .toEqual([itemIds.Bravo, itemIds.Alpha]);

  release();
});

test('a failed move puts the row back where it was', async ({ signedIn, seed }) => {
  const { tripId, itemIds } = await seed({
    days: 2,
    items: [
      { title: 'Alpha', day: 0 },
      { title: 'Bravo', day: 0 },
    ],
  });

  await signedIn.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') {
      return route.fulfill({ status: 500, body: '{"message":"boom"}' });
    }
    return route.continue();
  });

  await signedIn.goto(`/trip/${tripId}`);
  await signedIn.getByText('Bravo').waitFor();

  await dragItemOnto(signedIn, itemIds.Bravo, itemIds.Alpha);

  // onError restores the pre-drag snapshot, so the optimistic move is undone
  // rather than leaving the board showing something the server never accepted.
  await expect
    .poll(() => rowOrder(signedIn), { message: 'a rejected move must not stay on screen' })
    .toEqual([itemIds.Alpha, itemIds.Bravo]);
});

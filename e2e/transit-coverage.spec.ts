import { expect, test } from './support/fixtures';

test('transit dismissals are independent, survive trip date changes, and can be restored', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const dismissOutbound = page.getByRole('button', { name: 'No booking needed for outbound' });
  const restoreOutbound = page.getByRole('button', { name: 'Restore outbound booking' });
  const dismissReturn = page.getByRole('button', { name: 'No booking needed for return' });
  const restoreReturn = page.getByRole('button', { name: 'Restore return booking' });

  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await expect(page.getByRole('heading', { name: 'Transit' })).toBeVisible();
  await dismissOutbound.click();
  await expect(restoreOutbound).toBeVisible();
  await expect(dismissReturn).toBeVisible();
  await dismissReturn.click();
  await expect(restoreReturn).toBeVisible();

  const changed = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-03' }).eq('id', tripId);
  expect(changed.error).toBeNull();
  await page.reload();
  await openBookings();
  await expect(page.getByText(/Trip starts.*NOV 1/)).toBeVisible();
  await expect(page.getByText(/Trip ends.*NOV 3/)).toBeVisible();
  await expect(restoreReturn).toBeVisible();
  await restoreOutbound.click();
  await expect(dismissOutbound).toBeVisible();

  const saved = await db.from('trips').select('outbound_not_needed,return_not_needed').eq('id', tripId).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ outbound_not_needed: false, return_not_needed: true });
});

test('a failed transit dismissal leaves the leg open for review', async ({ signedIn: page, seed }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await page.route('**/rest/v1/trips?*', async (route) => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { message: 'Save failed' } });
    else await route.continue();
  });
  const dismissReturn = page.getByRole('button', { name: 'No booking needed for return' });
  await dismissReturn.click();
  await expect(page.getByRole('alert')).toHaveText('Could not update transit. Try again.');
  await expect(dismissReturn).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Restore return booking' })).toHaveCount(0);
});

test('linking and marking an existing outbound flight booked leaves return open and preserves the original item', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds } = await seed({ days: 2, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const flight = await db.from('itinerary_items').insert({
    trip_id: tripId, day_id: dayIds[0], type: 'flight', title: 'Outbound flight', order_key: 'a0', start_time: '09:30',
  }).select('id').single();
  expect(flight.error).toBeNull();
  const itemId = flight.data!.id;
  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const outbound = page.getByTestId('transit-outbound');
  const returnLeg = page.getByTestId('transit-return');

  await page.goto(`/trip/${tripId}`);
  await expect(page.getByText('Outbound flight', { exact: true })).toBeVisible();
  await openBookings();
  await outbound.getByRole('button', { name: 'Link existing transport to outbound' }).click();
  await outbound.getByRole('button', { name: 'Link Outbound flight to outbound' }).click();
  await expect(outbound.getByText('Needs review', { exact: true })).toBeVisible();
  await outbound.getByRole('button', { name: 'View flight Outbound flight', exact: true }).click();
  await page.getByRole('button', { name: 'Edit flight', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Marked booked' }).check();
  await expect(page.getByRole('checkbox', { name: 'Fixed reservation' })).toBeChecked();
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(outbound.getByText('Booked', { exact: true })).toBeVisible();
  await expect(returnLeg.getByText('Needs review', { exact: true })).toBeVisible();

  const moved = await db.from('trips').update({ start_date: '2026-12-05', end_date: '2026-12-06' }).eq('id', tripId);
  expect(moved.error).toBeNull();
  await page.reload();
  await openBookings();
  await expect(outbound.getByText('Booked', { exact: true })).toBeVisible();
  await expect(outbound.getByText(/Marked booked.*NOV 1/)).toBeVisible();
  await outbound.getByRole('button', { name: 'Unlink Outbound flight' }).click();
  await expect(outbound.getByText('Needs review', { exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('id,booking_state,transit_leg,reservation_date,start_time').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual([{ id: itemId, booking_state: 'booked', transit_leg: null, reservation_date: '2026-11-01', start_time: '09:30:00' }]);
});

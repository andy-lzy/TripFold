import { expect, test } from './support/fixtures';

test('a ticket opens from both tabs, persists as booked, and can leave coverage without losing the activity', async ({ signedIn: page, seed, db, context }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [
    { title: 'Museum entry', day: 0, time: '10:30:00' },
    { title: 'Free walk', day: 0 },
  ] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const activities = await db.from('itinerary_items').update({ type: 'activity' }).eq('trip_id', tripId);
  expect(activities.error).toBeNull();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  const bookings = page.getByRole('tab', { name: 'Bookings', exact: true });
  const itinerary = page.getByRole('tab', { name: 'Itinerary', exact: true });
  const viewTicket = page.getByRole('button', { name: 'View ticket for Museum entry', exact: true });
  const details = page.getByTestId('booking-details');
  const heading = details.getByRole('heading', { name: 'Museum entry', exact: true });
  const backToTrip = page.getByRole('button', { name: 'Back to trip', exact: true });
  const editTicket = page.getByRole('button', { name: 'Edit ticket', exact: true });
  const save = () => page.getByText('Save', { exact: true }).click();
  const code = page.getByLabel('Confirmation code', { exact: true });
  await page.goto(`/trip/${tripId}`);
  await bookings.click();
  await expect(page.getByRole('heading', { name: 'Transit', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tickets', exact: true })).toHaveCount(0);
  await itinerary.click();
  await page.getByText('Museum entry', { exact: true }).click();
  await page.getByRole('radio', { name: 'Needs ticket', exact: true }).check();
  await page.getByLabel('Ticket venue', { exact: true }).fill('Museum north entrance');
  await code.fill('MUSEUM42');
  await save();
  await bookings.click();
  await expect(page.getByText('0 of 1 activity booked', { exact: true })).toBeVisible();
  await expect(viewTicket).toContainText('Needs ticket');
  await expect(page.getByRole('button', { name: 'View ticket for Free walk', exact: true })).toHaveCount(0);
  await expect(page.getByText('MUSEUM42', { exact: true })).toHaveCount(0);

  await viewTicket.click();
  await expect(heading).toBeVisible();
  await expect(details.getByText('Planned date', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-11-01', { exact: true })).toBeVisible();
  await expect(details.getByText('10:30 local time', { exact: true })).toBeVisible();
  await expect(details.getByText('Museum north entrance', { exact: true })).toBeVisible();
  await expect(details.getByText('Needs ticket', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Copy code', exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('MUSEUM42');
  await editTicket.click();
  await expect(code).toHaveValue('MUSEUM42');
  await page.getByRole('radio', { name: 'Marked booked', exact: true }).check();
  await expect(page.getByRole('checkbox', { name: 'Fixed reservation' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Reservation date', exact: true })).toContainText('Nov 1');
  await save();
  await expect(code).toHaveCount(0);
  await expect(details.getByText('Marked booked', { exact: true })).toBeVisible();
  await backToTrip.click();
  await expect(page.getByText('1 of 1 activity booked', { exact: true })).toBeVisible();

  const moved = await db.from('trips').update({ start_date: '2026-11-10', end_date: '2026-11-11' }).eq('id', tripId);
  expect(moved.error).toBeNull();
  await page.reload();
  await itinerary.click();
  await viewTicket.click();
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(details.getByText('2026-11-01', { exact: true })).toBeVisible();
  await expect(details.getByText('Planned date', { exact: true })).toHaveCount(0);
  await expect(details.getByText('Museum north entrance', { exact: true })).toBeVisible();
  await expect(details.getByText('MUSEUM42', { exact: true })).toBeVisible();
  await backToTrip.click();
  await bookings.click();
  await expect(viewTicket).toContainText('NOV 1 · 10:30');
  await viewTicket.click();
  await editTicket.click();
  await expect(code).toHaveValue('MUSEUM42');
  await page.getByRole('radio', { name: 'No ticket needed', exact: true }).check();
  await save();
  await expect(bookings).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Tickets', exact: true })).toHaveCount(0);
  await itinerary.click();
  await page.getByRole('button', { name: 'Edit fixed reservation Museum entry', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'No ticket needed', exact: true })).toBeChecked();

  const saved = await db.from('itinerary_items')
    .select('id,type,booking_state,reservation_date,start_time,location_text,booking')
    .eq('id', itemIds['Museum entry']).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({
    id: itemIds['Museum entry'], type: 'activity', booking_state: 'n/a', reservation_date: '2026-11-01',
    start_time: '10:30:00', location_text: 'Museum north entrance', booking: { confirmation: 'MUSEUM42' },
  });
});

test('a rejected ticket save keeps the draft and a retry updates the same activity', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 1, items: [{ title: 'Evening show', day: 0 }] });
  const item = await db.from('itinerary_items').update({ type: 'activity', booking_state: 'needed', booking: { provider: 'Box office' } })
    .eq('id', itemIds['Evening show']);
  expect(item.error).toBeNull();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await expect(page.getByText('Evening show', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await page.getByRole('button', { name: 'View ticket for Evening show', exact: true }).click();
  await expect(page.getByText('No confirmation code recorded', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy code', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit ticket', exact: true }).click();
  const code = page.getByLabel('Confirmation code', { exact: true });
  await code.fill('SHOW71');
  await page.getByRole('radio', { name: 'Marked booked', exact: true }).check();
  await page.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { message: 'Save failed' } });
    else await route.continue();
  });
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(code).toHaveValue('SHOW71');
  const before = await db.from('itinerary_items').select('booking_state,booking').eq('id', itemIds['Evening show']).single();
  expect(before.error).toBeNull();
  expect(before.data).toEqual({ booking_state: 'needed', booking: { provider: 'Box office' } });

  await page.unroute('**/rest/v1/itinerary_items*');
  await page.getByText('Save', { exact: true }).click();
  await expect(code).toHaveCount(0);
  await expect(page.getByText('SHOW71', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(page.getByText('1 of 1 activity booked', { exact: true })).toBeVisible();
  const after = await db.from('itinerary_items').select('booking_state,booking').eq('id', itemIds['Evening show']).single();
  expect(after.error).toBeNull();
  expect(after.data).toEqual({ booking_state: 'booked', booking: { provider: 'Box office', confirmation: 'SHOW71' } });
});

test('changing a booked rental into an activity does not mark the new activity ticket booked', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [{ title: 'Travel plan', day: null }] });
  const itemId = itemIds['Travel plan'];
  const rental = await db.from('itinerary_items').update({
    type: 'car_rental', booking_state: 'confirmed', reservation_date: '2026-11-01',
  }).eq('id', itemId);
  expect(rental.error).toBeNull();

  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await page.getByRole('button', { name: 'View car rental Travel plan', exact: true }).click();
  await page.getByRole('button', { name: 'Edit car rental', exact: true }).click();
  await page.getByText('Activity', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'No ticket needed', exact: true })).toBeChecked();
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Bookings', exact: true })).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  await openBookings();
  await expect(page.getByRole('button', { name: 'View ticket for Travel plan', exact: true })).toHaveCount(0);
  const saved = await db.from('itinerary_items').select('type,booking_state,reservation_date').eq('id', itemId).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ type: 'activity', booking_state: 'n/a', reservation_date: '2026-11-01' });
});

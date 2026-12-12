import { expect, test } from './support/fixtures';

test('a saved flight opens from both trip tabs and copies its current code after an edit and reload', async ({ signedIn: page, seed, db, context }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [{ title: 'Flight to London', day: null }] });
  const flightId = itemIds['Flight to London'];
  const dated = await db.from('trips').update({ start_date: '2026-11-02', end_date: '2026-11-03' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixture = await db.from('itinerary_items').update({
    type: 'flight', transit_leg: 'outbound', booking_state: 'booked',
    reservation_date: '2026-11-02', start_time: '19:20:00', departure_timezone: 'America/Chicago', location_text: 'ORD Terminal 5',
    arrival_date: '2026-11-03', end_time: '09:10:00', arrival_timezone: 'Europe/London', end_location_text: 'LHR Terminal 3',
    booking: { confirmation: 'LONDON42', seat: '12A' },
  }).eq('id', flightId);
  expect(fixture.error).toBeNull();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 390, height: 844 });

  const flight = page.getByRole('button', { name: 'View flight Flight to London', exact: true });
  const heading = page.getByRole('heading', { name: 'Flight to London', exact: true });
  const itinerary = page.getByRole('tab', { name: 'Itinerary', exact: true });
  const bookings = page.getByRole('tab', { name: 'Bookings', exact: true });
  const copy = page.getByRole('button', { name: 'Copy code', exact: true });

  await page.goto(`/trip/${tripId}`);
  await flight.click();
  await expect(heading).toBeVisible();
  await expect(page.getByText('2026-11-02', { exact: true })).toBeVisible();
  await expect(page.getByText('19:20 local time', { exact: true })).toBeVisible();
  await expect(page.getByText('America/Chicago', { exact: true })).toBeVisible();
  await expect(page.getByText('ORD Terminal 5', { exact: true })).toBeVisible();
  await expect(page.getByText('2026-11-03', { exact: true })).toBeVisible();
  await expect(page.getByText('09:10 local time', { exact: true })).toBeVisible();
  await expect(page.getByText('Europe/London', { exact: true })).toBeVisible();
  await expect(page.getByText('LHR Terminal 3', { exact: true })).toBeVisible();
  await expect(page.getByText('Marked booked', { exact: true })).toBeVisible();
  await page.goBack();
  await expect(itinerary).toHaveAttribute('aria-selected', 'true');

  await bookings.click();
  await flight.click();
  await expect(heading).toBeVisible();
  await expect(page.getByText('LONDON42', { exact: true })).toBeVisible();
  await copy.click();
  await expect(page.getByRole('status')).toHaveText('Code copied');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('LONDON42');

  await page.getByRole('button', { name: 'Edit flight', exact: true }).click();
  await page.getByLabel('Arrival location', { exact: true }).fill('LHR Terminal 5');
  await page.getByLabel('Confirmation code', { exact: true }).fill('LONDON84');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('LHR Terminal 5', { exact: true })).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(page.getByText('LHR Terminal 5', { exact: true })).toBeVisible();
  await expect(page.getByText('LONDON84', { exact: true })).toBeVisible();
  await copy.click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('LONDON84');
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(bookings).toHaveAttribute('aria-selected', 'true');

  const saved = await db.from('itinerary_items').select('id,booking,booking_state,end_location_text,transit_leg').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual([{
    id: flightId, booking: { confirmation: 'LONDON84', seat: '12A' }, booking_state: 'booked',
    end_location_text: 'LHR Terminal 5', transit_leg: 'outbound',
  }]);
});

test('a flexible flight with missing details shows no invented schedule or copy action', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 1, items: [{ title: 'Possible flight', day: 0 }] });
  const fixture = await db.from('itinerary_items').update({ type: 'flight' }).eq('id', itemIds['Possible flight']);
  expect(fixture.error).toBeNull();

  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'View flight Possible flight', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Possible flight', exact: true })).toBeVisible();
  await expect(page.getByText('Booking not recorded', { exact: true })).toBeVisible();
  await expect(page.getByText('Date not recorded', { exact: true })).toHaveCount(2);
  await expect(page.getByText('No confirmation code recorded', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy code', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit flight', exact: true }).click();
  await expect(page.getByLabel('Confirmation code', { exact: true })).toHaveValue('');
  await page.getByText('Cancel', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Possible flight', exact: true })).toBeVisible();

  await page.goto(`/trip/${tripId}?flightId=${itemIds['Possible flight']}`);
  await expect(page.getByRole('heading', { name: 'Possible flight', exact: true })).toBeVisible();
});

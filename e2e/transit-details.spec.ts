import { expect, test } from './support/fixtures';

test('a flight keeps both local schedules and its confirmation code after a trip date change', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 3, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-03' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixture = await db.from('itinerary_items').insert({
    trip_id: tripId, type: 'flight', title: 'Overnight flight', order_key: 'a0', transit_leg: 'outbound',
    reservation_date: '2026-11-01', booking_state: 'booked', booking: { provider: 'Example Air', seat: '12A' },
  }).select('id').single();
  expect(fixture.error).toBeNull();
  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const editFlight = async () => {
    await page.getByRole('button', { name: 'View flight Overnight flight', exact: true }).click();
    await page.getByRole('button', { name: 'Edit flight', exact: true }).click();
  };
  const selectDate = async (label: string, date: string) => {
    await page.getByRole('button', { name: label, exact: true }).click();
    const day = page.getByRole('button', { name: `Select ${date}`, exact: true });
    await day.click();
    await page.getByText('Done', { exact: true }).click();
    await expect(day).toHaveCount(0);
  };

  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await editFlight();
  await selectDate('Departure date', '2026-11-02');
  await page.getByLabel('Departure local time', { exact: true }).fill('23:50');
  await page.getByLabel('Departure time zone', { exact: true }).fill('America/Los_Angeles');
  await selectDate('Arrival date', '2026-11-02');
  await page.getByLabel('Arrival local time', { exact: true }).fill('20:15');
  await page.getByLabel('Arrival time zone', { exact: true }).fill('Europe/Paris');
  await page.getByLabel('Departure location', { exact: true }).fill('LAX Terminal B');
  await page.getByLabel('Arrival location', { exact: true }).fill('CDG Terminal 2E');
  await page.getByLabel('Confirmation code', { exact: true }).fill('TRIP42');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Arrival must be after departure.');
  const rejected = await db.from('itinerary_items').select('arrival_date').eq('id', fixture.data!.id).single();
  expect(rejected.error).toBeNull();
  expect(rejected.data?.arrival_date).toBeNull();
  await selectDate('Arrival date', '2026-11-03');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('LAX Terminal B', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(page.getByText('From LAX Terminal B', { exact: true })).toBeVisible();
  await expect(page.getByText('To CDG Terminal 2E', { exact: true })).toBeVisible();

  await page.getByText(/^Trip settings/).click();
  await page.getByText('Edit trip details', { exact: true }).click();
  await page.getByRole('button', { name: 'Trip dates', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-11-10', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-11-12', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByText('Save changes', { exact: true }).click();
  await expect(page.getByText(/Trip starts.*NOV 10/)).toBeVisible();
  await page.reload();
  await openBookings();
  await editFlight();
  await expect(page.getByRole('button', { name: 'Departure date', exact: true })).toContainText('Nov 2');
  await expect(page.getByRole('button', { name: 'Arrival date', exact: true })).toContainText('Nov 3');
  await expect(page.getByLabel('Departure local time', { exact: true })).toHaveValue('23:50');
  await expect(page.getByLabel('Arrival local time', { exact: true })).toHaveValue('20:15');
  await expect(page.getByLabel('Confirmation code', { exact: true })).toHaveValue('TRIP42');

  const saved = await db.from('itinerary_items')
    .select('reservation_date,start_time,departure_timezone,arrival_date,end_time,arrival_timezone,location_text,end_location_text,booking,transit_leg')
    .eq('id', fixture.data!.id).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({
    reservation_date: '2026-11-02', start_time: '23:50:00', departure_timezone: 'America/Los_Angeles',
    arrival_date: '2026-11-03', end_time: '20:15:00', arrival_timezone: 'Europe/Paris',
    location_text: 'LAX Terminal B', end_location_text: 'CDG Terminal 2E',
    booking: { provider: 'Example Air', seat: '12A', confirmation: 'TRIP42' }, transit_leg: 'outbound',
  });
});

test('invalid or rejected transport details preserve the draft, and a code alone leaves the leg in review', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  const fixture = await db.from('itinerary_items').insert({
    trip_id: tripId, type: 'transport', title: 'Return ferry', order_key: 'a0', transit_leg: 'return', booking_state: 'needed',
  }).select('id').single();
  expect(fixture.error).toBeNull();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings' }).click();
  const ferry = page.getByRole('button', { name: 'View transport Return ferry', exact: true });
  await ferry.click();
  await expect(page.getByText('No confirmation code recorded', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy code', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit transport', exact: true }).click();
  const code = page.getByLabel('Confirmation code', { exact: true });
  const save = () => page.getByText('Save', { exact: true }).click();
  await code.fill('FERRY19');
  await page.getByLabel('Arrival time zone', { exact: true }).fill('Unknown/Zone');
  await save();
  await expect(page.getByRole('alert')).toContainText('Enter a valid arrival time zone');
  await expect(code).toHaveValue('FERRY19');
  await page.getByLabel('Arrival time zone', { exact: true }).fill('Europe/London');
  await page.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { message: 'Save failed' } });
    else await route.continue();
  });
  await save();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(code).toHaveValue('FERRY19');
  await page.unroute('**/rest/v1/itinerary_items*');
  await save();
  await expect(code).toHaveCount(0);
  await expect(page.getByText('FERRY19', { exact: true })).toBeVisible();
  await expect(page.getByText('Needs booking', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(page.getByTestId('transit-return').getByText('Needs review', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Itinerary', exact: true }).click();
  await ferry.click();
  await expect(page.getByRole('heading', { name: 'Return ferry', exact: true })).toBeVisible();
  await expect(page.getByText('FERRY19', { exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('booking,booking_state,arrival_timezone').eq('id', fixture.data!.id).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ booking: { confirmation: 'FERRY19' }, booking_state: 'needed', arrival_timezone: 'Europe/London' });
});

test('a booked train shows its local endpoints from both tabs and saves changes to the existing segment', async ({ signedIn: page, seed, db, context }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-02', end_date: '2026-11-03' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixture = await db.from('itinerary_items').insert({
    trip_id: tripId, type: 'transport', title: 'Train to Paris', order_key: 'a0', transit_leg: 'outbound', booking_state: 'confirmed',
    reservation_date: '2026-11-02', start_time: '09:20', departure_timezone: 'Europe/London', location_text: 'St Pancras',
    arrival_date: '2026-11-02', end_time: '12:45', arrival_timezone: 'Europe/Paris', end_location_text: 'Gare du Nord',
    booking: { confirmation: 'RAIL42', seat: 'Car 8, 16A' },
  }).select('id').single();
  expect(fixture.error).toBeNull();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  const train = page.getByRole('button', { name: 'View transport Train to Paris', exact: true });
  const bookingTab = page.getByRole('tab', { name: 'Bookings', exact: true });
  const heading = page.getByRole('heading', { name: 'Train to Paris', exact: true });
  await page.goto(`/trip/${tripId}`);
  await train.click();
  await expect(heading).toBeVisible();
  await expect(page.getByText('2026-11-02', { exact: true })).toHaveCount(2);
  await expect(page.getByText('09:20 local time', { exact: true })).toBeVisible();
  await expect(page.getByText('12:45 local time', { exact: true })).toBeVisible();
  await expect(page.getByText('Europe/London', { exact: true })).toBeVisible();
  await expect(page.getByText('Europe/Paris', { exact: true })).toBeVisible();
  await expect(page.getByText('St Pancras', { exact: true })).toBeVisible();
  await expect(page.getByText('Gare du Nord', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();

  await bookingTab.click();
  await train.click();
  await expect(heading).toBeVisible();
  await expect(page.getByText('Marked booked', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Copy code', exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('RAIL42');
  await page.getByRole('button', { name: 'Edit transport', exact: true }).click();
  await page.getByLabel('Arrival location', { exact: true }).fill('Gare du Nord, platform 7');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Gare du Nord, platform 7', { exact: true })).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
  await expect(page.getByText('Gare du Nord, platform 7', { exact: true })).toBeVisible();
  await expect(page.getByText('RAIL42', { exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('id,type,end_location_text,transit_leg,booking_state,booking').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual([{
    id: fixture.data!.id, type: 'transport', end_location_text: 'Gare du Nord, platform 7', transit_leg: 'outbound',
    booking_state: 'confirmed', booking: { confirmation: 'RAIL42', seat: 'Car 8, 16A' },
  }]);
});

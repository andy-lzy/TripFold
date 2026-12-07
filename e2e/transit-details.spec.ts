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
  const editFlight = () => page.getByRole('button', { name: 'Edit Overnight flight' }).click();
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
  await selectDate('Arrival date', '2026-11-03');
  await page.getByLabel('Arrival local time', { exact: true }).fill('20:15');
  await page.getByLabel('Arrival time zone', { exact: true }).fill('Europe/Paris');
  await page.getByLabel('Departure location', { exact: true }).fill('LAX Terminal B');
  await page.getByLabel('Arrival location', { exact: true }).fill('CDG Terminal 2E');
  await page.getByLabel('Confirmation code', { exact: true }).fill('TRIP42');
  await page.getByText('Save', { exact: true }).click();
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
  await page.getByRole('button', { name: 'Edit Return ferry' }).click();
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
  await expect(page.getByTestId('transit-return').getByText('Needs review', { exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('booking,booking_state,arrival_timezone').eq('id', fixture.data!.id).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ booking: { confirmation: 'FERRY19' }, booking_state: 'needed', arrival_timezone: 'Europe/London' });
});

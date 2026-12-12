import { test, expect } from './support/fixtures';

test('missing night → booked stay → shared details and proof → persistent coverage and fixed dates', async ({ signedIn: page, seed, db, context }) => {
  const { tripId } = await seed({ days: 10, items: [] });
  const trip = await db.from('trips').update({ start_date: '2026-10-01', end_date: '2026-10-10' }).eq('id', tripId);
  expect(trip.error).toBeNull();
  const inserted = await db.from('itinerary_items').insert({ trip_id: tripId, type: 'lodging', title: 'First eight nights', order_key: 'a0', booking_state: 'booked', stay_check_in: '2026-10-01', stay_check_out: '2026-10-09' });
  expect(inserted.error).toBeNull();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const details = page.getByTestId('booking-details');
  const back = page.getByRole('button', { name: 'Back to trip', exact: true });
  const stay = page.getByRole('button', { name: 'View stay Last night hotel', exact: true });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await expect(page.getByText('8 of 9 nights covered')).toBeVisible();
  await page.getByRole('button', { name: 'Add stay for 2026-10-09', exact: true }).click();
  await page.getByLabel('Stay name', { exact: true }).fill('Last night hotel');
  await page.getByRole('button', { name: 'Stay dates', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-10-09', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-10-10', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByLabel('Stay address', { exact: true }).fill('12 Cedar Lane');
  await page.getByLabel('Booking provider', { exact: true }).fill('Hotel desk');
  await page.getByLabel('Stay notes', { exact: true }).fill('Check in at the east entrance');
  await page.getByLabel('Confirmation code', { exact: true }).fill('HOTEL-42');
  await page.getByRole('radio', { name: 'Booked', exact: true }).click();
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(page.getByText('9 of 9 nights covered')).toBeVisible();
  await page.getByRole('tab', { name: 'Itinerary' }).click();
  await page.getByRole('button', { name: 'View stay Last night hotel on 2026-10-10', exact: true }).click();
  await expect(details.getByRole('heading', { name: 'Last night hotel', exact: true })).toBeVisible();
  await expect(details.getByText('2026-10-09', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-10-10', { exact: true })).toBeVisible();
  await expect(details.getByText('12 Cedar Lane', { exact: true })).toBeVisible();
  await expect(details.getByText('Hotel desk', { exact: true })).toBeVisible();
  await expect(details.getByText('Check in at the east entrance', { exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'Copy code', exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('HOTEL-42');
  await back.click();
  await page.reload();
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await expect(page.getByText('9 of 9 nights covered')).toBeVisible();
  await stay.click();
  await page.reload();
  await expect(details.getByText('HOTEL-42', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-10-10', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit stay', exact: true }).click();
  await page.getByRole('radio', { name: 'Not booked', exact: true }).click();
  const address = page.getByLabel('Stay address', { exact: true });
  await address.fill('12 Cedar Lane, east door');
  await page.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { message: 'Save failed' } });
    else await route.continue();
  });
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(address).toHaveValue('12 Cedar Lane, east door');
  await page.unroute('**/rest/v1/itinerary_items*');
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(details.getByText('Not booked', { exact: true })).toBeVisible();
  await back.click();
  await expect(page.getByText('8 of 9 nights covered')).toBeVisible();
  await page.getByRole('button', { name: 'No stay needed for 2026-10-09' }).click();
  await expect(page.getByText('8 of 8 nights covered')).toBeVisible();
  await page.getByRole('button', { name: 'Require stay for 2026-10-09' }).click();
  await expect(page.getByText('8 of 9 nights covered')).toBeVisible();
  const moved = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-03' }).eq('id', tripId);
  expect(moved.error).toBeNull();
  await page.reload();
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await expect(page.getByText('0 of 2 nights covered')).toBeVisible();
  await expect(page.getByText('Stay extends outside trip dates. Review dates; your booking has not moved.').first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/stay-coverage-mobile.png', fullPage: true });
  await stay.click();
  await expect(details.getByText('2026-10-09', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-10-10', { exact: true })).toBeVisible();
  const saved = await db.from('itinerary_items').select('stay_check_in,stay_check_out,booking_state,location_text,booking').eq('trip_id', tripId).eq('title', 'Last night hotel').single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ stay_check_in: '2026-10-09', stay_check_out: '2026-10-10', booking_state: 'needed', location_text: '12 Cedar Lane, east door', booking: { confirmation: 'HOTEL-42', provider: 'Hotel desk' } });
});

test('failed save keeps the stay draft and does not claim coverage', async ({ signedIn: page, seed }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings' }).click();
  await page.getByRole('button', { name: 'Add stay', exact: true }).click();
  await page.getByLabel('Stay name', { exact: true }).fill('Unsaved hotel');
  await page.route('**/rest/v1/itinerary_items*', async route => {
    if (route.request().method() === 'POST') await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Save failed' }) });
    else await route.continue();
  });
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Stay name', { exact: true })).toHaveValue('Unsaved hotel');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('0 of 1 nights covered')).toBeVisible();
});

test('an undated stay opens details and can be dated, deleted, and restored through the editor', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 3, items: [{ title: 'Undated lodge', day: null }] });
  const itemId = itemIds['Undated lodge'];
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-03' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const stay = await db.from('itinerary_items').update({ type: 'lodging', booking_state: 'needed' }).eq('id', itemId);
  expect(stay.error).toBeNull();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings', exact: true }).click();
  await page.getByRole('button', { name: 'View stay Undated lodge', exact: true }).click();
  const details = page.getByTestId('booking-details');
  const edit = details.getByRole('button', { name: 'Edit stay', exact: true });
  await expect(details.getByText('Date not recorded', { exact: true })).toHaveCount(2);
  await expect(details.getByRole('button', { name: 'Copy code', exact: true })).toHaveCount(0);
  await edit.click();
  await expect(page.getByRole('button', { name: 'Stay dates', exact: true })).toContainText('Nov 1');
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(details.getByText('2026-11-01', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-11-02', { exact: true })).toBeVisible();
  await edit.click();
  await page.getByRole('button', { name: 'Delete stay', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Booking not found', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(details.getByRole('heading', { name: 'Undated lodge', exact: true })).toBeVisible();
  await page.reload();
  await expect(details.getByText('2026-11-02', { exact: true })).toBeVisible();

  const persisted = await db.from('itinerary_items').select('id,stay_check_in,stay_check_out,booking_state').eq('trip_id', tripId);
  expect(persisted.error).toBeNull();
  expect(persisted.data).toEqual([{ id: itemId, stay_check_in: '2026-11-01', stay_check_out: '2026-11-02', booking_state: 'needed' }]);
});

test('booked overnight transit covers its trip night once the local schedule is complete', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 3, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-02', end_date: '2026-11-04' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixture = await db.from('itinerary_items').insert({
    trip_id: tripId, type: 'flight', title: 'Red-eye to New York', transit_leg: 'outbound', order_key: 'a0',
    booking_state: 'needed', reservation_date: '2026-11-02', start_time: '23:00', departure_timezone: 'America/Los_Angeles',
    arrival_date: '2026-11-03', end_time: '07:15', booking: { confirmation: 'REDEYE42' },
  }).select('id').single();
  expect(fixture.error).toBeNull();
  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const edit = page.getByRole('button', { name: 'Edit flight', exact: true });
  const editFlight = async () => {
    await page.getByRole('button', { name: 'View flight Red-eye to New York', exact: true }).click();
    await edit.click();
  };
  const overnightLink = page.getByRole('button', { name: 'View overnight flight Red-eye to New York for 2026-11-02', exact: true });
  const save = async () => {
    await page.getByText('Save', { exact: true }).click();
    await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  };

  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await expect(page.getByText('0 of 2 nights covered', { exact: true })).toBeVisible();
  await editFlight();
  await page.getByRole('checkbox', { name: 'Marked booked', exact: true }).check();
  await save();
  await expect(page.getByTestId('transit-outbound').getByText('Booked', { exact: true })).toBeVisible();
  await expect(page.getByText('0 of 2 nights covered', { exact: true })).toBeVisible();

  await editFlight();
  await page.getByLabel('Arrival time zone', { exact: true }).fill('America/New_York');
  await save();
  await expect(page.getByText('1 of 2 nights covered', { exact: true })).toBeVisible();
  await expect(overnightLink).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add stay for 2026-11-02', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add stay for 2026-11-03', exact: true })).toBeVisible();

  await page.reload();
  await openBookings();
  await expect(page.getByText('1 of 2 nights covered', { exact: true })).toBeVisible();
  await overnightLink.click();
  await edit.click();
  await page.getByRole('checkbox', { name: 'Marked booked', exact: true }).uncheck();
  await save();
  await expect(page.getByText('0 of 2 nights covered', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add stay for 2026-11-02', exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('booking_state,arrival_timezone,booking').eq('id', fixture.data!.id).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ booking_state: 'needed', arrival_timezone: 'America/New_York', booking: { confirmation: 'REDEYE42' } });
  const overrides = await db.from('stay_night_overrides').select('night').eq('trip_id', tripId);
  expect(overrides.error).toBeNull();
  expect(overrides.data).toEqual([]);
});

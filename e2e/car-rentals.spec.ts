import { expect, test } from './support/fixtures';

test('a rental opens from both tabs, copies its code, and keeps both endpoints after trip dates change', async ({ signedIn: page, seed, db, context }) => {
  const { tripId, itemIds } = await seed({ days: 3, items: [{ title: 'Coastal rental', day: 0 }] });
  const itemId = itemIds['Coastal rental'];
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-03' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const rental = await db.from('itinerary_items').update({ type: 'car_rental', booking: { provider: 'Rental desk' } }).eq('id', itemId);
  expect(rental.error).toBeNull();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const openItinerary = () => page.getByRole('tab', { name: 'Itinerary' }).click();
  const card = page.getByRole('button', { name: 'View car rental Coastal rental', exact: true });
  const pickup = page.getByRole('button', { name: 'View rental pickup for Coastal rental', exact: true });
  const dropoff = page.getByRole('button', { name: 'View rental drop-off for Coastal rental', exact: true });
  const details = page.getByTestId('booking-details');
  const back = page.getByRole('button', { name: 'Back to trip', exact: true });
  const edit = page.getByRole('button', { name: 'Edit car rental', exact: true });

  await page.goto(`/trip/${tripId}`);
  await expect(page.getByText('Coastal rental', { exact: true })).toBeVisible();
  await openBookings();
  await expect(card).toContainText('Optional');
  await card.click();
  await expect(details.getByText('Optional', { exact: true })).toBeVisible();
  await edit.click();
  await page.getByRole('radio', { name: 'Marked booked', exact: true }).check();
  await expect(page.getByRole('button', { name: 'Pickup date', exact: true })).toContainText('Nov 1');
  await page.getByLabel('Pickup local time', { exact: true }).fill('09:00');
  await page.getByRole('button', { name: 'Drop-off date', exact: true }).click();
  const returnDay = page.getByRole('button', { name: 'Select 2026-11-03', exact: true });
  await page.getByRole('button', { name: 'Select 2026-11-01', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await expect(returnDay).toHaveCount(0);
  await page.getByLabel('Pickup location', { exact: true }).fill('Airport rental desk');
  await page.getByLabel('Drop-off location', { exact: true }).fill('Downtown depot');
  await page.getByLabel('Driver name', { exact: true }).fill('Alex Taylor');
  await page.getByLabel('Confirmation code', { exact: true }).fill('CAR42');
  await page.getByLabel('Drop-off local time', { exact: true }).fill('08:30');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Drop-off must be after pickup.');
  await page.getByRole('button', { name: 'Drop-off date', exact: true }).click();
  await returnDay.click();
  await page.getByText('Done', { exact: true }).click();
  await expect(returnDay).toHaveCount(0);
  await page.getByLabel('Drop-off local time', { exact: true }).fill('17:30');
  await page.getByLabel('Pickup time zone', { exact: true }).fill('America/Los_Angeles');
  await page.getByLabel('Drop-off time zone', { exact: true }).fill('America/Denver');
  await page.getByText('Save', { exact: true }).click();
  await expect(details.getByText('Driver · Alex Taylor', { exact: true })).toBeVisible();
  await expect(details.getByText('Marked booked', { exact: true })).toBeVisible();
  await back.click();
  await expect(card).toContainText('Booked');
  await expect(card).toContainText('09:00 · Airport rental desk');
  await expect(card).toContainText('17:30 · Downtown depot');
  await openItinerary();
  await expect(pickup).toContainText('2026-11-01 · 09:00 local time');
  await expect(dropoff).toContainText('2026-11-03 · 17:30 local time');
  await pickup.click();
  await expect(details.getByRole('heading', { name: 'Coastal rental', exact: true })).toBeVisible();
  await expect(details.getByText('Airport rental desk', { exact: true })).toBeVisible();
  await back.click();
  await dropoff.click();
  await expect(details.getByText('Downtown depot', { exact: true })).toBeVisible();
  await back.click();

  await page.getByText(/^Trip settings/).click();
  await page.getByText('Edit trip details', { exact: true }).click();
  await page.getByRole('button', { name: 'Trip dates', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-11-10', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-11-12', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByText('Save changes', { exact: true }).click();
  await expect(pickup).toContainText('Outside scheduled trip dates');
  await expect(dropoff).toContainText('Outside scheduled trip dates');
  await page.reload();
  await openBookings();
  await card.click();
  await page.reload();
  await expect(details.getByText('2026-11-01', { exact: true })).toBeVisible();
  await expect(details.getByText('2026-11-03', { exact: true })).toBeVisible();
  await expect(details.getByText('America/Los_Angeles', { exact: true })).toBeVisible();
  await expect(details.getByText('America/Denver', { exact: true })).toBeVisible();
  await expect(details.getByText('Driver · Alex Taylor', { exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'Copy code', exact: true }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('CAR42');

  const saved = await db.from('itinerary_items')
    .select('id,booking_state,reservation_date,start_time,location_text,departure_timezone,arrival_date,end_time,end_location_text,arrival_timezone,booking')
    .eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual([{
    id: itemId, booking_state: 'booked', reservation_date: '2026-11-01', start_time: '09:00:00',
    location_text: 'Airport rental desk', departure_timezone: 'America/Los_Angeles',
    arrival_date: '2026-11-03', end_time: '17:30:00', end_location_text: 'Downtown depot', arrival_timezone: 'America/Denver',
    booking: { provider: 'Rental desk', confirmation: 'CAR42', driver: 'Alex Taylor' },
  }]);
});

test('a skipped rental stays collapsed after reload and can be restored without losing its details', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [{ title: 'Backup car', day: 0 }] });
  const itemId = itemIds['Backup car'];
  const fixture = await db.from('itinerary_items').update({
    type: 'car_rental', booking_state: 'optional', end_location_text: 'Return garage', booking: { confirmation: 'BACKUP' },
  }).eq('id', itemId);
  expect(fixture.error).toBeNull();

  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const card = page.getByRole('button', { name: 'View car rental Backup car', exact: true });
  const details = page.getByTestId('booking-details');
  const back = page.getByRole('button', { name: 'Back to trip', exact: true });
  const edit = page.getByRole('button', { name: 'Edit car rental', exact: true });
  const save = () => page.getByText('Save', { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await card.click();
  await edit.click();
  await page.getByRole('radio', { name: 'Skip rental', exact: true }).check();
  await save();
  await expect(details.getByText('Skipped', { exact: true })).toBeVisible();
  await back.click();
  await expect(page.getByRole('button', { name: 'Show skipped rentals', exact: true })).toBeVisible();
  await page.reload();
  await openBookings();
  await expect(page.getByRole('button', { name: 'Show skipped rentals', exact: true })).toBeVisible();
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Show skipped rentals', exact: true }).click();
  await expect(card).toContainText('Skipped');
  await card.click();
  await expect(details.getByText('BACKUP', { exact: true })).toBeVisible();
  await edit.click();
  await page.getByRole('radio', { name: 'Optional', exact: true }).check();
  await save();
  await expect(details.getByText('Optional', { exact: true })).toBeVisible();
  await back.click();
  await expect(card).toContainText('Optional');
  await expect(page.getByRole('button', { name: 'Hide skipped rentals', exact: true })).toHaveCount(0);

  const saved = await db.from('itinerary_items').select('booking_state,end_location_text,booking').eq('id', itemId).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ booking_state: 'optional', end_location_text: 'Return garage', booking: { confirmation: 'BACKUP' } });
});

test('a rental with only a drop-off date shows that endpoint and keeps its flexible pickup', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds, itemIds } = await seed({ days: 2, items: [{ title: 'Rental with a return date', day: 0 }] });
  const itemId = itemIds['Rental with a return date'];
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const rental = await db.from('itinerary_items').update({ type: 'car_rental' }).eq('id', itemId);
  expect(rental.error).toBeNull();

  await page.goto(`/trip/${tripId}`);
  const scheduled = page.getByText('Rental with a return date', { exact: true });
  await scheduled.click();
  await page.getByRole('button', { name: 'Edit car rental', exact: true }).click();
  await page.getByRole('button', { name: 'Drop-off date', exact: true }).click();
  await page.getByRole('button', { name: 'Select 2026-11-02', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.getByText('Save', { exact: true }).click();
  const details = page.getByTestId('booking-details');
  await expect(details.getByText('2026-11-02', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  const dropoff = page.getByRole('button', { name: 'View rental drop-off for Rental with a return date', exact: true });
  await expect(dropoff).toContainText('2026-11-02');
  await page.reload();
  await expect(dropoff).toContainText('2026-11-02');
  await expect(scheduled).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'View rental pickup for Rental with a return date', exact: true })).toHaveCount(0);
  await dropoff.click();
  await expect(details.getByText('Date not recorded', { exact: true })).toBeVisible();
  await expect(details.getByText('Driver not recorded', { exact: true })).toBeVisible();
  await expect(details.getByText('No confirmation code recorded', { exact: true })).toBeVisible();
  await expect(details.getByRole('button', { name: 'Copy code', exact: true })).toHaveCount(0);

  const saved = await db.from('itinerary_items').select('day_id,reservation_date,arrival_date').eq('id', itemId).single();
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual({ day_id: dayIds[0], reservation_date: null, arrival_date: '2026-11-02' });
});

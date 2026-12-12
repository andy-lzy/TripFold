import { expect, test } from './support/fixtures';

test('booking costs saved in the editors roll up by currency and category after a reload', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [
    { title: 'Outbound flight', day: 0, time: '09:00:25', bucket: 'morning' }, { title: 'Museum ticket', day: 0 }, { title: 'Rental car', day: 0 },
    { title: 'Airport train', day: 0 }, { title: 'Lunch', day: 0 },
  ] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixtures = await Promise.all([
    db.from('itinerary_items').update({ type: 'flight' }).eq('id', itemIds['Outbound flight']),
    db.from('itinerary_items').update({ type: 'activity', booking_state: 'needed' }).eq('id', itemIds['Museum ticket']),
    db.from('itinerary_items').update({ type: 'car_rental' }).eq('id', itemIds['Rental car']),
    db.from('itinerary_items').update({ type: 'transport', cost_amount: '13.20', cost_currency: 'USD' }).eq('id', itemIds['Airport train']),
    db.from('itinerary_items').update({ type: 'food', cost_amount: '250', cost_currency: 'USD' }).eq('id', itemIds['Lunch']),
  ]);
  fixtures.forEach(({ error }) => expect(error).toBeNull());

  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const fillCost = async (amount: string, currency: string) => {
    await page.getByLabel('Booking amount', { exact: true }).fill(amount);
    await page.getByLabel('Booking currency', { exact: true }).fill(currency);
  };
  const saveItem = () => page.getByText('Save', { exact: true }).click();
  const dollars = page.getByTestId('booking-costs-USD');
  const yen = page.getByTestId('booking-costs-JPY');

  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await page.getByRole('button', { name: 'Add stay', exact: true }).click();
  await page.getByLabel('Stay name', { exact: true }).fill('Harbor hotel');
  await fillCost('120.50', 'usd');
  await page.getByRole('button', { name: 'Save stay', exact: true }).click();
  await expect(dollars).toContainText('USD 133.70');

  await page.getByRole('tab', { name: 'Itinerary' }).click();
  await page.getByText('Outbound flight', { exact: true }).click();
  await page.getByRole('button', { name: 'Edit flight', exact: true }).click();
  await fillCost('0.10', 'USD');
  await saveItem();
  await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await openBookings();
  await expect(dollars).toContainText('USD 133.80');
  await page.getByRole('button', { name: 'View ticket for Museum ticket', exact: true }).click();
  await page.getByRole('button', { name: 'Edit ticket', exact: true }).click();
  await fillCost('0.20', 'USD');
  await saveItem();
  await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(dollars).toContainText('USD 134.00');
  await page.getByRole('button', { name: 'View car rental Rental car', exact: true }).click();
  await page.getByRole('button', { name: 'Edit car rental', exact: true }).click();
  await fillCost('4500', 'JPY');
  await saveItem();
  await expect(page.getByText('Edit item', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to trip', exact: true }).click();
  await expect(yen).toContainText('JPY 4,500');

  await page.reload();
  await openBookings();
  await expect(dollars).toContainText('USD 134.00');
  await expect(dollars).toContainText('Stays');
  await expect(dollars).toContainText('Flights');
  await expect(dollars).toContainText('Other transport');
  await expect(dollars).toContainText('Tickets');
  await expect(yen).toContainText('JPY 4,500');
  await expect(yen).toContainText('Car rentals');
  await page.getByRole('button', { name: 'View stay Harbor hotel', exact: true }).click();
  await expect(page.getByText('Booking cost · USD 120.50', { exact: true })).toBeVisible();

  const stored = await db.from('itinerary_items').select('title,cost_amount::text,cost_currency').eq('trip_id', tripId);
  expect(stored.error).toBeNull();
  expect(stored.data).toEqual(expect.arrayContaining([
    { title: 'Harbor hotel', cost_amount: '120.5', cost_currency: 'USD' },
    { title: 'Outbound flight', cost_amount: '0.1', cost_currency: 'USD' },
    { title: 'Museum ticket', cost_amount: '0.2', cost_currency: 'USD' },
    { title: 'Rental car', cost_amount: '4500', cost_currency: 'JPY' },
  ]));
  const schedule = await db.from('itinerary_items').select('start_time,time_bucket,order_key').eq('id', itemIds['Outbound flight']).single();
  expect(schedule.error).toBeNull();
  expect(schedule.data).toEqual({ start_time: '09:00:25', time_bucket: 'morning', order_key: 'a0' });
});

test('invalid or rejected costs leave the saved total intact, and clearing removes the cost pair', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds, itemIds } = await seed({ days: 2, items: [{ title: 'Optional rental', day: 0 }] });
  const itemId = itemIds['Optional rental'];
  const fixture = await db.from('itinerary_items').update({
    type: 'car_rental', booking_state: 'optional', cost_amount: '12.40', cost_currency: 'USD', reservation_date: '2026-11-01',
  }).eq('id', itemId);
  expect(fixture.error).toBeNull();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('tab', { name: 'Bookings' }).click();
  const card = page.getByRole('button', { name: 'View car rental Optional rental', exact: true });
  const edit = page.getByRole('button', { name: 'Edit car rental', exact: true });
  const back = page.getByRole('button', { name: 'Back to trip', exact: true });
  const amount = page.getByLabel('Booking amount', { exact: true });
  const currency = page.getByLabel('Booking currency', { exact: true });
  const save = () => page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('USD 12.40', { exact: true })).toBeVisible();
  await card.click();
  await edit.click();
  await amount.fill('13.50');
  await currency.fill('JPY');
  await save();
  await expect(page.getByRole('alert')).toContainText('Enter a whole amount for JPY');
  await currency.fill('USD');
  await page.route('**/rest/v1/itinerary_items*', async (route) => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, json: { message: 'Save failed' } });
    else await route.continue();
  });
  await save();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(amount).toHaveValue('13.50');
  const unchanged = await db.from('itinerary_items').select('cost_amount::text,cost_currency').eq('id', itemId).single();
  expect(unchanged.error).toBeNull();
  expect(unchanged.data).toEqual({ cost_amount: '12.40', cost_currency: 'USD' });

  await page.unroute('**/rest/v1/itinerary_items*');
  await save();
  await expect(amount).toHaveCount(0);
  await back.click();
  await expect(page.getByText('USD 13.50', { exact: true })).toBeVisible();
  await card.click();
  await edit.click();
  await amount.clear();
  await save();
  await expect(amount).toHaveCount(0);
  await back.click();
  await expect(page.getByRole('heading', { name: 'Booking costs', exact: true })).toHaveCount(0);
  await expect(card).toBeVisible();
  const cleared = await db.from('itinerary_items').select('cost_amount,cost_currency,day_id,reservation_date,order_key').eq('id', itemId).single();
  expect(cleared.error).toBeNull();
  expect(cleared.data).toEqual({ cost_amount: null, cost_currency: null, day_id: dayIds[0], reservation_date: '2026-11-01', order_key: 'a0' });
});

test('a stay cost edit preserves booking status and merges changed proof into the latest record', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 2, items: [
    { title: 'Confirmed hotel', day: null }, { title: 'Skipped hotel', day: null },
  ] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const fixtures = await Promise.all((['confirmed', 'skipped'] as const).map((status) => {
    const title = status === 'confirmed' ? 'Confirmed hotel' : 'Skipped hotel';
    return db.from('itinerary_items').update({
      type: 'lodging', booking_state: status, stay_check_in: '2026-11-01', stay_check_out: '2026-11-02',
      booking: { provider: 'Hotel', confirmation: 'OLD' },
    }).eq('id', itemIds[title]);
  }));
  fixtures.forEach(({ error }) => expect(error).toBeNull());

  const openBookings = () => page.getByRole('tab', { name: 'Bookings' }).click();
  const back = page.getByRole('button', { name: 'Back to trip', exact: true });
  const edit = async (title: string) => {
    await page.getByRole('button', { name: `View stay ${title}`, exact: true }).click();
    await page.getByRole('button', { name: 'Edit stay', exact: true }).click();
  };
  const save = async (amount: string) => {
    await page.getByLabel('Booking amount', { exact: true }).fill(amount);
    await page.getByLabel('Booking currency', { exact: true }).fill('USD');
    await page.getByRole('button', { name: 'Save stay', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Save stay', exact: true })).toHaveCount(0);
  };
  await page.goto(`/trip/${tripId}`);
  await openBookings();
  await edit('Confirmed hotel');
  const concurrent = await db.from('itinerary_items').update({
    booking: { provider: 'Updated provider', confirmation: 'OLD', room: 'Suite' },
  }).eq('id', itemIds['Confirmed hotel']);
  expect(concurrent.error).toBeNull();
  await page.getByLabel('Confirmation code', { exact: true }).fill('NEW');
  await save('100');
  await back.click();
  await edit('Skipped hotel');
  await save('50');
  await back.click();

  await page.reload();
  await openBookings();
  await expect(page.getByTestId('booking-costs-USD')).toContainText('USD 100.00');
  await expect(page.getByText('1 of 1 nights covered', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View stay Skipped hotel', exact: true })).toContainText('Skipped');
  const saved = await db.from('itinerary_items').select('title,booking_state,cost_amount::text,booking').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual(expect.arrayContaining([
    { title: 'Confirmed hotel', booking_state: 'confirmed', cost_amount: '100', booking: { provider: 'Updated provider', confirmation: 'NEW', room: 'Suite' } },
    { title: 'Skipped hotel', booking_state: 'skipped', cost_amount: '50', booking: { provider: 'Hotel', confirmation: 'OLD' } },
  ]));
});

import { test, expect } from './support/fixtures';

test('fixed flight survives trip changes; explicit date edits persist and failed saves retain the draft', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 3, items: [{ title: 'Flight to Paris', day: 0, time: '09:30:00' }] });
  await db.from('trips').update({ start_date: '2026-10-01', end_date: '2026-10-03' }).eq('id', tripId);
  await db.from('itinerary_items').update({ type: 'flight' }).eq('id', itemIds['Flight to Paris']);
  await page.goto(`/trip/${tripId}`);
  await page.getByText('Flight to Paris', { exact: true }).click();
  await page.getByRole('checkbox', { name: 'Fixed reservation' }).click();
  await page.getByText('Save', { exact: true }).click();
  const fixed = page.getByRole('button', { name: 'Edit fixed reservation Flight to Paris' });
  await expect(fixed).toBeVisible();
  await expect(fixed).toContainText('2026-10-01');
  await expect(fixed).toContainText('09:30 local time');
  await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  await page.reload();
  await expect(fixed).toContainText('Outside scheduled trip dates');
  await expect(fixed).toContainText('2026-10-01');
  await fixed.click();
  await page.getByRole('button', { name: 'Reservation date' }).click();
  await page.getByRole('button', { name: 'Select 2026-10-02', exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await page.route('**/rest/v1/itinerary_items*', async route => {
    if (route.request().method() === 'PATCH') await route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"failed"}' });
    else await route.continue();
  });
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not save');
  await expect(page.getByRole('button', { name: 'Reservation date' })).toContainText('Oct 2');
  await page.unroute('**/rest/v1/itinerary_items*');
  await page.getByText('Save', { exact: true }).click();
  await expect(fixed).toContainText('2026-10-02');
  const saved = await db.from('itinerary_items').select('reservation_date,start_time,day_id').eq('id', itemIds['Flight to Paris']).single();
  expect(saved.data).toEqual({ reservation_date: '2026-10-02', start_time: '09:30:00', day_id: null });
});

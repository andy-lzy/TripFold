import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';

const modelPreviewCors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};

async function chooseItineraryScreenshot(page: Page) {
  const example = await page.context().newPage();
  await example.setContent('<main><h1>2026-11-01</h1><p>Visit the museum</p></main>');
  const buffer = await example.locator('main').screenshot();
  await example.close();
  await page.bringToFront();
  const fileChooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose screenshot', exact: true }).click();
  await (await fileChooser).setFiles({ name: 'itinerary.png', mimeType: 'image/png', buffer });
  await expect(page.getByText('itinerary.png', { exact: true })).toBeVisible();
}

test('a preview can be canceled and confirmation appends dated activities and Ideas notes', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds, itemIds } = await seed({ days: 2, items: [{ title: 'Already planned', day: 0 }] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const source = [
    'Ask about museum hours', '## 2026-11-01', '- Visit the museum', '2. Walk the old town',
    '## 2026-11-02', '- Harbor walk', '## 2026-11-09', '- Taxi to airport',
  ].join('\n');
  const open = page.getByRole('button', { name: 'Import plan', exact: true });
  const preview = page.getByTestId('plan-import-preview');
  const prepare = async () => {
    await open.click();
    await page.getByLabel('Itinerary text', { exact: true }).fill(source);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
  };

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await prepare();
  await expect(preview.getByText('3 notes go to Ideas.', { exact: true })).toBeVisible();
  await expect(preview.getByText('2026-11-01', { exact: true })).toHaveCount(2);
  await expect(preview.getByText('2026-11-02', { exact: true })).toHaveCount(1);
  await expect(preview.getByText('## 2026-11-09', { exact: true })).toBeVisible();
  await expect(preview.getByText('- Taxi to airport', { exact: true })).toBeVisible();
  const before = await db.from('itinerary_items').select('id').eq('trip_id', tripId);
  expect(before.error).toBeNull();
  expect(before.data).toEqual([{ id: itemIds['Already planned'] }]);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('Visit the museum', { exact: true })).toHaveCount(0);

  await prepare();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported 6 entries', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Visit the museum', { exact: true })).toBeVisible();
  await expect(page.getByText('Harbor walk', { exact: true })).toBeVisible();
  await expect(page.getByText('- Taxi to airport', { exact: true })).toBeVisible();

  const saved = await db.from('itinerary_items').select('title,type,source,day_id,booking_state,reservation_date').eq('trip_id', tripId).order('order_key');
  expect(saved.error).toBeNull();
  expect(saved.data?.filter(({ day_id }) => day_id === dayIds[0]).map(({ title }) => title)).toEqual([
    'Already planned', 'Visit the museum', 'Walk the old town',
  ]);
  const imported = saved.data?.filter(({ source: origin }) => origin === 'paste_import');
  expect(imported).toHaveLength(6);
  const expected = [
    { title: 'Visit the museum', type: 'activity', day_id: dayIds[0] },
    { title: 'Walk the old town', type: 'activity', day_id: dayIds[0] },
    { title: 'Harbor walk', type: 'activity', day_id: dayIds[1] },
    { title: 'Ask about museum hours', type: 'note', day_id: null },
    { title: '## 2026-11-09', type: 'note', day_id: null },
    { title: '- Taxi to airport', type: 'note', day_id: null },
  ];
  expect(imported).toEqual(expect.arrayContaining(expected.map((row) => ({
    ...row, source: 'paste_import', booking_state: 'n/a', reservation_date: null,
  }))));
});

test('retrying a preview after a lost response does not duplicate saved entries', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 1, items: [] });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  await page.getByLabel('Itinerary text', { exact: true }).fill('Remember to pack a rain jacket');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();

  const itemsRoute = '**/rest/v1/itinerary_items?*';
  await page.route(itemsRoute, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    await route.fulfill({ status: 500, json: { message: 'Response lost' } });
  });
  const confirm = page.getByRole('button', { name: 'Confirm import', exact: true });
  await confirm.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByTestId('plan-import-preview').getByText('Remember to pack a rain jacket', { exact: true })).toBeVisible();
  const committed = await db.from('itinerary_items').select('id,title,day_id,source').eq('trip_id', tripId);
  expect(committed.error).toBeNull();
  expect(committed.data).toEqual([{ id: expect.any(String), title: 'Remember to pack a rain jacket', day_id: null, source: 'paste_import' }]);

  await page.unroute(itemsRoute);
  await confirm.click();
  await expect(page.getByText('Imported 1 entry', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Remember to pack a rain jacket', { exact: true })).toHaveCount(1);
  const after = await db.from('itinerary_items').select('id,title,day_id,source').eq('trip_id', tripId);
  expect(after.error).toBeNull();
  expect(after.data).toEqual(committed.data);
});

test('a trip date change requires a fresh preview before it can import any rows', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 2, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();

  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  const input = page.getByLabel('Itinerary text', { exact: true });
  const source = 'Pack rain gear\n2026-11-01\n- River walk';
  await input.fill(source);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const moved = await db.from('trips').update({ start_date: '2026-11-04', end_date: '2026-11-05' }).eq('id', tripId);
  expect(moved.error).toBeNull();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Trip dates changed');
  const before = await db.from('itinerary_items').select('id').eq('trip_id', tripId);
  expect(before.error).toBeNull();
  expect(before.data).toEqual([]);

  await page.getByRole('button', { name: 'Back to text', exact: true }).click();
  await expect(input).toHaveValue(source);
  await input.fill(source.replace('2026-11-01', '2026-11-04'));
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByTestId('plan-import-preview').getByText('2026-11-04', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported 2 entries', { exact: true })).toBeVisible();
  const saved = await db.from('itinerary_items').select('title,trip_days!itinerary_items_day_id_fkey(date)').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual(expect.arrayContaining([
    { title: 'Pack rain gear', trip_days: null }, { title: 'River walk', trip_days: { date: '2026-11-04' } },
  ]));
});

test('AI preview preserves pasted lines and confirms only the reviewed dates into Supabase', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds } = await seed({ days: 2, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-02' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const lines = ['First day: visit the museum', 'Ask about coat storage', 'Monday: harbor walk', 'Maybe a late show'];

  await page.route('**/functions/v1/preview-plan', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: modelPreviewCors });
    expect(route.request().postDataJSON()).toEqual({ tripId, lines });
    await route.fulfill({ headers: modelPreviewCors, json: { assignments: [
      { line: 1, date: '2026-11-01' }, { line: 3, date: '2026-11-02' }, { line: 4, date: '2026-11-30' },
    ] } });
  });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  await page.getByLabel('Itinerary text', { exact: true }).fill(lines.join('\n'));
  await page.getByRole('button', { name: 'Preview with AI', exact: true }).click();
  const preview = page.getByTestId('plan-import-preview');
  await expect(preview.getByText('2 notes go to Ideas.', { exact: true })).toBeVisible();
  for (const line of lines) await expect(preview.getByText(line, { exact: true })).toBeVisible();
  const before = await db.from('itinerary_items').select('id').eq('trip_id', tripId);
  expect(before.error).toBeNull();
  expect(before.data).toEqual([]);

  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported 4 entries', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText(lines[0], { exact: true })).toBeVisible();
  await expect(page.getByText(lines[1], { exact: true })).toBeVisible();
  const saved = await db.from('itinerary_items').select('title,type,source,day_id').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toHaveLength(4);
  expect(saved.data).toEqual(expect.arrayContaining([
    { title: lines[0], type: 'activity', source: 'paste_import', day_id: dayIds[0] },
    { title: lines[1], type: 'note', source: 'paste_import', day_id: null },
    { title: lines[2], type: 'activity', source: 'paste_import', day_id: dayIds[1] },
    { title: lines[3], type: 'note', source: 'paste_import', day_id: null },
  ]));
});

test('AI ticket import saves only reviewed booking details and retries without duplicating them', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds } = await seed({ days: 1, items: [] });
  const date = '2026-11-01';
  const dated = await db.from('trips').update({ start_date: date, end_date: date }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const lines = [
    'Nov 1: Museum entry — ticket MUSEUM42 — USD 25.50',
    'Nov 1: Aquarium visit — ticket AQUA77 — USD 19.00',
  ];
  await page.route('**/functions/v1/preview-plan', (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: modelPreviewCors })
    : route.fulfill({ headers: modelPreviewCors, json: { assignments: [
      { line: 1, date, ticket: { title: 'Museum entry', confirmation: 'MUSEUM42', amount: '25.50', currency: 'USD' } },
      { line: 2, date, ticket: { title: 'Aquarium visit', confirmation: 'AQUA77', amount: '19.00', currency: 'USD' } },
    ] } }));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  await page.getByLabel('Itinerary text', { exact: true }).fill(lines.join('\n'));
  await page.getByRole('button', { name: 'Preview with AI', exact: true }).click();
  const preview = page.getByTestId('plan-import-preview');
  await expect(preview.getByText(lines[0], { exact: true })).toBeVisible();
  await expect(preview.getByText('Confirmation code · MUSEUM42', { exact: true })).toBeVisible();
  await expect(preview.getByText('Booking cost · USD 25.50', { exact: true })).toBeVisible();
  const museum = preview.getByRole('checkbox', { name: 'Save ticket for Museum entry as booked', exact: true });
  const aquarium = preview.getByRole('checkbox', { name: 'Save ticket for Aquarium visit as booked', exact: true });
  await expect(museum).not.toBeChecked();
  await expect(aquarium).not.toBeChecked();
  await museum.click();
  await expect(museum).toBeChecked();

  const readRows = async () => {
    const result = await db.from('itinerary_items')
      .select('id,title,type,day_id,source,booking_state,reservation_date,booking,cost_amount::text,cost_currency')
      .eq('trip_id', tripId).order('title');
    expect(result.error).toBeNull();
    return result.data;
  };
  expect(await readRows()).toEqual([]);

  const itemsRoute = '**/rest/v1/itinerary_items?*';
  await page.route(itemsRoute, async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    await route.fulfill({ status: 500, json: { message: 'Response lost' } });
  });

  const confirm = page.getByRole('button', { name: 'Confirm import', exact: true });
  await confirm.click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(museum).toBeDisabled();
  await expect(museum).toBeChecked();
  const saved = await readRows();
  const activity = { id: expect.any(String), day_id: dayIds[0], type: 'activity', source: 'paste_import' };
  expect(saved).toEqual([
    { ...activity, title: 'Aquarium visit', booking_state: 'n/a', reservation_date: null, booking: null, cost_amount: null, cost_currency: null },
    { ...activity, title: 'Museum entry', booking_state: 'booked', reservation_date: date, booking: { confirmation: 'MUSEUM42' }, cost_amount: '25.5', cost_currency: 'USD' },
  ]);

  await page.unroute(itemsRoute);
  await confirm.click();
  await expect(page.getByText('Imported 2 entries', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Aquarium visit', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Bookings', exact: true }).click();
  await expect(page.getByText('1 of 1 activity booked', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'View ticket for Aquarium visit', exact: true })).toHaveCount(0);
  const costs = page.getByTestId('booking-costs-USD');
  await expect(costs).toContainText('USD 25.50');
  await expect(costs).toContainText('Tickets');
  await page.getByRole('button', { name: 'View ticket for Museum entry', exact: true }).click();
  const details = page.getByTestId('booking-details');
  await expect(details.getByText(date, { exact: true })).toBeVisible();
  await expect(details.getByText('MUSEUM42', { exact: true })).toBeVisible();
  await expect(details.getByText('Booking cost · USD 25.50', { exact: true })).toBeVisible();
  expect(await readRows()).toEqual(saved);
});

test('an unavailable AI preview keeps the paste and lets the local preview save it', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds } = await seed({ days: 1, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-01' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const source = '2026-11-01\n- Walk to the pier';
  await page.route('**/functions/v1/preview-plan', (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: modelPreviewCors })
    : route.fulfill({ status: 503, headers: modelPreviewCors, json: { error: 'AI preview is unavailable' } }));

  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  const input = page.getByLabel('Itinerary text', { exact: true });
  await input.fill(source);
  await page.getByRole('button', { name: 'Preview with AI', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('AI preview is unavailable');
  await expect(input).toHaveValue(source);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByTestId('plan-import-preview').getByText('Walk to the pier', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported 1 entry', { exact: true })).toBeVisible();
  const saved = await db.from('itinerary_items').select('title,day_id,source').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toEqual([{ title: 'Walk to the pier', day_id: dayIds[0], source: 'paste_import' }]);
});

test('a screenshot is read into an editable draft before any trip items are written', async ({ signedIn: page, seed, db }) => {
  const { tripId, dayIds } = await seed({ days: 1, items: [] });
  const dated = await db.from('trips').update({ start_date: '2026-11-01', end_date: '2026-11-01' }).eq('id', tripId);
  expect(dated.error).toBeNull();
  const transcription = '2026-11-01\nVisit the museum';
  let reads = 0;
  await page.route('**/functions/v1/preview-plan', async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: modelPreviewCors });
    reads++;
    const body = route.request().postDataJSON();
    expect(body.tripId).toBe(tripId);
    expect(Object.keys(body).sort()).toEqual(['image', 'tripId']);
    expect(body.image.startsWith('iVBORw0KGgo') || body.image.startsWith('/9j/')).toBe(true);
    await route.fulfill({ headers: modelPreviewCors, json: { text: transcription } });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  const text = page.getByLabel('Itinerary text', { exact: true });
  await text.fill('Bring an umbrella');
  await chooseItineraryScreenshot(page);
  expect(reads).toBe(0);
  await page.getByRole('button', { name: 'Read screenshot', exact: true }).click();
  await expect(text).toHaveValue(`Bring an umbrella\n\n${transcription}`);
  expect(reads).toBe(1);
  const before = await db.from('itinerary_items').select('id').eq('trip_id', tripId);
  expect(before.error).toBeNull();
  expect(before.data).toEqual([]);

  await text.fill('Bring an umbrella\n\n2026-11-01\nVisit the city museum');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByTestId('plan-import-preview').getByText('Visit the city museum', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Confirm import', exact: true }).click();
  await expect(page.getByText('Imported 2 entries', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Visit the city museum', { exact: true })).toBeVisible();
  const saved = await db.from('itinerary_items').select('title,type,source,day_id,booking').eq('trip_id', tripId);
  expect(saved.error).toBeNull();
  expect(saved.data).toHaveLength(2);
  expect(saved.data).toEqual(expect.arrayContaining([
    { title: 'Bring an umbrella', type: 'note', source: 'paste_import', day_id: null, booking: null },
    { title: 'Visit the city museum', type: 'activity', source: 'paste_import', day_id: dayIds[0], booking: null },
  ]));
});

test('a failed screenshot read retains the selection and the existing text', async ({ signedIn: page, seed, db }) => {
  const { tripId } = await seed({ days: 1, items: [] });
  await page.route('**/functions/v1/preview-plan', (route) => route.request().method() === 'OPTIONS'
    ? route.fulfill({ status: 204, headers: modelPreviewCors })
    : route.fulfill({ status: 503, headers: modelPreviewCors, json: { error: 'Screenshot reading is unavailable' } }));

  await page.goto(`/trip/${tripId}`);
  await page.getByRole('button', { name: 'Import plan', exact: true }).click();
  const text = page.getByLabel('Itinerary text', { exact: true });
  await text.fill('Call the rental office');
  await chooseItineraryScreenshot(page);
  await page.getByRole('button', { name: 'Read screenshot', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Screenshot reading is unavailable');
  await expect(page.getByText('itinerary.png', { exact: true })).toBeVisible();
  await expect(text).toHaveValue('Call the rental office');
  await page.getByRole('button', { name: 'Remove screenshot', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Read screenshot', exact: true })).toHaveCount(0);
  await expect(text).toHaveValue('Call the rental office');
  const rows = await db.from('itinerary_items').select('id').eq('trip_id', tripId);
  expect(rows.error).toBeNull();
  expect(rows.data).toEqual([]);
});

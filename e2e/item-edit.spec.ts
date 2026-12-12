import { test, expect, readItem } from './support/fixtures';

test('item draft resets after cancel and save persists; delete can still be undone', async ({ signedIn: page, seed, db }) => {
  const { tripId, itemIds } = await seed({ days: 1, items: [{ title: 'Original stop', day: 0 }] });
  await page.goto(`/trip/${tripId}`);
  await page.getByText('Original stop', { exact: true }).click();
  const title = page.getByPlaceholder('What is it?');
  await title.fill('Discarded draft');
  await page.getByText('Cancel', { exact: true }).click();
  await page.getByText('Original stop', { exact: true }).click();
  await expect(title).toHaveValue('Original stop');
  await title.fill('Saved stop');
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Saved stop', { exact: true })).toBeVisible();
  expect((await readItem(db, itemIds['Original stop'])).title).toBe('Saved stop');
  await page.getByText('Saved stop', { exact: true }).click();
  await page.getByText('Delete', { exact: true }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByText('Saved stop', { exact: true })).toBeVisible();
  expect((await readItem(db, itemIds['Original stop'])).title).toBe('Saved stop');
});

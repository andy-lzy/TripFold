import { test, expect, mintUser } from './support/fixtures';

test('switching accounts in another tab hides cached trips while the new list is loading', async ({ signedIn: page, seed, db, context }) => {
  const { tripId } = await seed({ days: 1, items: [{ title: 'Private stop A', day: 0 }] });
  const { error } = await db.from('trips').update({ name: 'Private trip A' }).eq('id', tripId);
  if (error) throw error;
  await page.goto(`/trip/${tripId}`);
  await expect(page.getByText('Private stop A', { exact: true })).toBeVisible();
  await page.getByText('‹', { exact: true }).click();
  await expect(page.getByText('Private trip A', { exact: true })).toBeVisible();

  const b = await mintUser();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let requested!: () => void;
  const requestStarted = new Promise<void>((resolve) => { requested = resolve; });
  await page.route('**/rest/v1/trips?*', async (route) => {
    requested();
    await gate;
    await route.continue();
  });
  const otherTab = await context.newPage();
  try {
    // Supabase broadcasts the new identity to the original, still-mounted app.
    // Reloading the original page here would conceal the cache-leak regression.
    await otherTab.goto(`/#access_token=${b.session.access_token}&refresh_token=${b.session.refresh_token}&expires_in=3600&token_type=bearer&type=magiclink`);
    await requestStarted;
    await expect(page.getByText('Your trips', { exact: true })).toBeVisible();
    await expect(page.getByText('Private trip A', { exact: true })).toHaveCount(0);
    release();
    await expect(page.getByText('No trips yet', { exact: true })).toBeVisible();
    await otherTab.getByText('Sign out', { exact: true }).click();
    await expect(page.getByText('Your trips', { exact: true })).toHaveCount(0);
  } finally {
    release();
    await otherTab.close();
  }
});

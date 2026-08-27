import type { Page } from '@playwright/test';

/**
 * Drive a real dnd-kit drag with the browser's own mouse.
 *
 * This is the whole reason for Playwright here: dnd-kit's PointerSensor has an
 * `activationConstraint: { distance: 5 }` and measures droppable rects on a
 * rAF after activation. Synthetic dispatchEvent() calls do not reliably satisfy
 * either, so hand-rolled drags hang or resolve to the wrong target.
 */


/**
 * Wait until dnd-kit has actually picked the item up, rather than sleeping and
 * hoping. Its live region announces the lift, so that is a real signal — fixed
 * timeouts made the first test in a run flaky while Metro was still compiling.
 */
async function waitForPickup(page: Page, itemId: string) {
  // The live region holds only the LATEST announcement, and the activation move
  // can immediately replace "Picked up draggable item X" with "...was moved
  // over droppable area...". So match any announcement naming this item, not
  // one specific sentence.
  await page.waitForFunction(
    (id) =>
      Array.from(document.querySelectorAll('[aria-live]')).some((el) =>
        (el.textContent ?? '').includes(id),
      ),
    itemId,
    { timeout: 10_000 },
  );
}

/** Best-effort: give collision detection a moment to settle on a target. */
async function settle(page: Page) {
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null)))),
  );
}

const row = (page: Page, itemId: string) => page.locator(`[data-item-id="${itemId}"]`);

async function centre(page: Page, itemId: string) {
  const box = await row(page, itemId).boundingBox();
  if (!box) throw new Error(`row for ${itemId} has no bounding box`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Drag `sourceId`'s grip until it is over `targetId`'s row, then drop. */
export async function dragItemOnto(page: Page, sourceId: string, targetId: string) {
  const grip = row(page, sourceId).locator('[data-testid="item-grip"]');
  const g = await grip.boundingBox();
  if (!g) throw new Error(`grip for ${sourceId} has no bounding box`);

  const from = { x: g.x + g.width / 2, y: g.y + g.height / 2 };
  const to = await centre(page, targetId);

  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Clear the 5px activation threshold before travelling.
  await page.mouse.move(from.x, from.y + 8, { steps: 4 });
  await waitForPickup(page, sourceId);
  await page.mouse.move(to.x, to.y, { steps: 20 });
  await settle(page);
  await page.mouse.up();
}

/** True while a drag is active — the DragOverlay renders a floating copy. */
export async function isDragging(page: Page) {
  return (await page.locator('[data-testid="item-row"]').count()) > 0
    ? page.locator('text=Drop here').first().isVisible().catch(() => false)
    : false;
}

/**
 * Drag `sourceId`'s grip into a container (Ideas, an empty day, an empty
 * bucket) rather than onto another row. Exercises the fallback branch of the
 * board's collision detection, where no row is under the pointer.
 */
export async function dragItemIntoContainer(page: Page, sourceId: string, containerId: string) {
  const grip = row(page, sourceId).locator('[data-testid="item-grip"]');
  const g = await grip.boundingBox();
  if (!g) throw new Error(`grip for ${sourceId} has no bounding box`);

  const from = { x: g.x + g.width / 2, y: g.y + g.height / 2 };

  // Empty containers (Ideas, an empty day, an empty bucket) render as plain
  // "Nothing planned yet" text and only become droppables WHILE a drag is in
  // progress — so the drag has to start before the zone can be measured.
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 8, { steps: 4 });
  await waitForPickup(page, sourceId);

  const zone = page.locator(`[data-container-id="${containerId}"]`);
  const z = await zone.boundingBox();
  if (!z) {
    await page.mouse.up();
    throw new Error(`drop zone ${containerId} not present during drag`);
  }

  const to = { x: z.x + z.width / 2, y: z.y + Math.max(z.height / 2, 4) };
  await page.mouse.move(to.x, to.y, { steps: 20 });
  await settle(page);
  await page.mouse.up();
}

/** Start dragging `sourceId`, move a little, then abandon it with Escape. */
export async function dragAndCancel(page: Page, sourceId: string) {
  const grip = row(page, sourceId).locator('[data-testid="item-grip"]');
  const g = await grip.boundingBox();
  if (!g) throw new Error(`grip for ${sourceId} has no bounding box`);

  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - 40, { steps: 10 });
  await waitForPickup(page, sourceId);
  await page.keyboard.press('Escape');
  await page.mouse.up();
}

/**
 * Move a row using the keyboard only — the accessibility path provided by
 * dnd-kit's KeyboardSensor. Space lifts, arrows move, Space drops.
 */
export async function keyboardMove(
  page: Page,
  sourceId: string,
  key: 'ArrowDown' | 'ArrowUp',
  presses = 1,
) {
  const grip = row(page, sourceId).locator('[data-testid="item-grip"]');
  await grip.focus();
  await page.keyboard.press('Space');
  await waitForPickup(page, sourceId);
  for (let i = 0; i < presses; i++) {
    await page.keyboard.press(key);
    await settle(page);
  }
  await page.keyboard.press('Space');
  await settle(page);
}

/** Item ids in the order their rows appear in the DOM. */
export async function rowOrder(page: Page): Promise<string[]> {
  return page.$$eval('[data-testid="item-row"]', (els) =>
    els.map((e) => (e as HTMLElement).dataset.itemId ?? ''),
  );
}

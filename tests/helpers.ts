import { expect, type Locator, type Page } from '@playwright/test';

export const node = (page: Page, label: string): Locator =>
  page.locator('.react-flow__node').filter({ has: page.getByText(label, { exact: true }) });

export async function open(page: Page) {
  await page.goto('/');
  await expect(page.locator('.react-flow')).toBeVisible();
}

/** Drags a library item onto a point of the canvas, measured from its top left corner. */
export async function drop(page: Page, item: string, x: number, y: number) {
  await page
    .locator(`[data-library-item="${item}"]`)
    .dragTo(page.locator('.react-flow'), { targetPosition: { x, y } });
}

/** Connects two nodes: from a handle of the first to the middle of the second. */
export async function connect(
  page: Page,
  from: string,
  side: 'top' | 'right' | 'bottom' | 'left',
  to: string,
) {
  await node(page, from).hover();
  const handle = (await node(page, from).locator(`[data-handleid="${side}"]`).boundingBox())!;
  const target = (await node(page, to).boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 8 });
  await page.mouse.up();
}

/** Clicks the middle of the line between two nodes that sit in one row. */
export async function clickEdge(page: Page, from: string, to: string) {
  const a = (await node(page, from).boundingBox())!;
  const b = (await node(page, to).boundingBox())!;
  await page.mouse.click((a.x + a.width + b.x) / 2, a.y + a.height / 2);
}

export async function dragBy(page: Page, target: Locator, dx: number, dy: number) {
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

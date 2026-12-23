import { expect, test, type Page } from '@playwright/test';
import { clickEdge, connect, drop, dragBy, node, open } from './helpers';

const saved = (page: Page) => expect(page.getByRole('status')).toHaveText('Saved');
const details = (page: Page) => page.getByRole('complementary', { name: 'Details' });

test('notes, links, connections and layout survive a reload', async ({ page }) => {
  await open(page);
  await drop(page, 'nodejs', 200, 200);
  await drop(page, 'postgresql', 560, 200);
  await connect(page, 'Node.js', 'right', 'PostgreSQL');
  await node(page, 'PostgreSQL').click();
  await details(page).getByLabel('Label', { exact: true }).fill('Orders DB');
  await details(page).getByLabel('Notes').fill('**Why:** we need [joins](https://a.io) <b>raw</b>');
  await details(page).getByRole('button', { name: 'Add link' }).click();
  await details(page).getByLabel('Link 1 title').fill('Runbook');
  await details(page).getByLabel('Link 1 URL').fill('javascript:alert(1)');
  await expect(details(page).getByText('Start with https://')).toBeVisible();
  await details(page).getByLabel('Link 1 URL').fill('https://example.com/runbook');

  await clickEdge(page, 'Node.js', 'Orders DB');
  await details(page).getByLabel('Label', { exact: true }).fill('SQL over TLS');
  await details(page).getByText('dashed').click();
  await saved(page);

  await page.reload();
  await expect(node(page, 'Orders DB')).toBeVisible();
  await expect(page.locator('.react-flow__edge')).toContainText('SQL over TLS');
  await expect(page.locator('.react-flow__edge-path')).toHaveCSS('stroke-dasharray', /6/);
  await expect(node(page, 'Orders DB').getByLabel('Has notes')).toBeVisible();
  await node(page, 'Orders DB').click();
  await expect(details(page).getByLabel('Link 1 URL')).toHaveValue('https://example.com/runbook');
  await details(page).getByRole('button', { name: 'Preview' }).click();
  await expect(details(page).locator('strong')).toHaveText('Why:');
  await expect(details(page).locator('.markdown b')).toHaveCount(0); // raw HTML is not rendered
  await page.screenshot({ path: 'test-results/phase2.png' });
});

test('undo and redo from the top bar', async ({ page }) => {
  await open(page);
  await drop(page, 'redis', 300, 200);
  const start = (await node(page, 'Redis').boundingBox())!;
  await dragBy(page, node(page, 'Redis'), 128, 0);
  await page.getByRole('button', { name: 'Undo' }).click();
  expect((await node(page, 'Redis').boundingBox())!.x).toBeCloseTo(start.x, 0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(node(page, 'Redis')).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(node(page, 'Redis')).toHaveCount(1);
});

test('creates, renames, duplicates, switches and deletes diagrams', async ({ page }) => {
  await open(page);
  const menu = page.getByRole('button', { name: 'Switch diagram' });
  await page.getByLabel('Diagram name').fill('Shop');
  await drop(page, 'react', 300, 200);
  await menu.click();
  await page.getByRole('button', { name: 'New diagram' }).click();
  await expect(page.getByLabel('Diagram name')).toHaveValue('Untitled diagram');
  await expect(page.locator('.react-flow__node')).toHaveCount(0);

  await menu.click();
  await page.getByRole('button', { name: 'Duplicate Shop' }).click();
  await expect(page.getByLabel('Diagram name')).toHaveValue('Shop (copy)');
  await expect(node(page, 'React')).toBeVisible();

  await menu.click();
  await page.getByRole('button', { name: 'Delete Shop (copy)' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByLabel('Diagram name')).toHaveValue('Shop (copy)');
  await menu.click();
  await page.getByRole('button', { name: 'Delete Shop (copy)' }).click();
  await page.getByRole('button', { name: 'Delete diagram' }).click();
  await expect(page.getByLabel('Diagram name')).not.toHaveValue('Shop (copy)');
  await menu.click();
  await expect(page.getByRole('list', { name: 'Diagrams' }).getByRole('listitem')).toHaveCount(2);
});

test('two tabs: warns, and never overwrites newer data silently', async ({ page, context }) => {
  await open(page);
  await drop(page, 'react', 300, 200);
  await saved(page);
  const other = await context.newPage();
  await open(other);
  await expect(page.getByRole('alert')).toContainText('also open in another tab');
  await expect(other.getByRole('alert')).toContainText('also open in another tab');

  await other.getByLabel('Diagram name').fill('From tab two');
  await saved(other);
  await expect(page.getByRole('alert')).toContainText('newer changes');
  await page.getByLabel('Diagram name').fill('From tab one');
  await page.waitForTimeout(900); // longer than the save delay
  await expect(page.getByRole('status')).toHaveText('Saving paused');

  await page.getByRole('button', { name: 'Keep mine as a copy' }).click();
  await expect(page.getByLabel('Diagram name')).toHaveValue('From tab one (copy)');
  await saved(page);
  await expect(other.getByLabel('Diagram name')).toHaveValue('From tab two');
  await expect(other.getByRole('alert')).toHaveCount(0);
});

test('blocked storage: keeps the diagram in memory and offers an export', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('blocked', 'SecurityError');
    };
  });
  await open(page);
  await drop(page, 'react', 300, 200);
  await expect(page.getByRole('status')).toHaveText('Save failed');
  await expect(node(page, 'React')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('alert').getByRole('button', { name: 'Export JSON' }).click();
  expect((await download).suggestedFilename()).toBe('untitled-diagram.json');
});

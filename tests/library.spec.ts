import { expect, test } from '@playwright/test';
import { node, open } from './helpers';

test('every logo loads, in both themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await open(page);
    const logos = page.locator('[data-library-item] img');
    await expect(logos).toHaveCount(158);
    await expect
      .poll(() =>
        logos.evaluateAll((all) => all.filter((i) => !(i as HTMLImageElement).naturalWidth).length),
      )
      .toBe(0);
    await page.screenshot({ path: `test-results/library-${colorScheme}.png` });
  }
});

test('searches by alias, filters by category, collapses, and works by keyboard', async ({
  page,
}) => {
  await open(page);
  const search = page.getByLabel('Search services');
  const items = page.locator('[data-library-item]:not([data-library-item="custom"])');
  await search.fill('k8s');
  await expect(items.first()).toHaveText('Kubernetes');
  await search.fill('pg');
  await expect(items.first()).toHaveText('PostgreSQL');
  await search.press('ArrowDown'); // Custom service
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(node(page, 'PostgreSQL')).toHaveCount(1);

  await search.fill('');
  await page.getByLabel('Category').selectOption('Azure');
  await expect(items).toHaveCount(10);
  await page.getByRole('button', { name: 'Azure', exact: true }).click();
  await expect(items).toHaveCount(0);
});

test('custom service: name, logo upload, and limits', async ({ page }) => {
  await open(page);
  await page.locator('[data-library-item="custom"]').press('Enter');
  const panel = page.getByRole('complementary', { name: 'Details' });
  await panel.getByLabel('Service name').fill('Billing core');
  await expect(node(page, 'Billing core')).toBeVisible();
  const file = panel.getByLabel('Logo file');
  await file.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(panel.getByRole('alert')).toContainText('PNG or SVG');
  await file.setInputFiles({
    name: 'a.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(201 * 1024),
  });
  await expect(panel.getByRole('alert')).toContainText('limit is 200 KB');

  // A hostile SVG: it renders as an image, and its script never runs.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="window.hacked=1">
    <script>window.hacked = 1</script><circle cx="5" cy="5" r="5" fill="red"/></svg>`;
  await file.setInputFiles({ name: 'a.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svg) });
  await expect(node(page, 'Billing core').locator('img')).toHaveAttribute(
    'src',
    /^data:image\/svg/,
  );
  await expect(node(page, 'Billing core').locator('svg script')).toHaveCount(0);
  expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
  await expect(page.getByRole('status')).toHaveText('Saved');
  await page.reload();
  await expect(node(page, 'Billing core').locator('img')).toBeVisible();
});

import { expect, test, type Page } from '@playwright/test';
import type { Diagram } from '../src/model/types';
import { drop, node, open } from './helpers';

const withNotes = (notes: string): Diagram => ({
  schemaVersion: 1,
  id: 'odd',
  name: 'Odd notes',
  nodes: [
    { id: 'a', serviceId: 'redis', label: 'Cache', notes, links: [], position: { x: 0, y: 0 } },
  ],
  edges: [],
  shapes: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

/** Collects what the Content Security Policy blocks. */
function blocked(page: Page): string[] {
  const messages: string[] = [];
  page.on('console', (m) => {
    if (/content security policy/i.test(m.text())) messages.push(m.text());
  });
  return messages;
}

for (const depth of [20, 1_000, 20_000]) {
  test(`notes with ${depth} nested quotes do not stop the app`, async ({ page }) => {
    await open(page);
    await page.getByLabel('Diagram file').setInputFiles({
      name: 'odd.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(withNotes(`${'>'.repeat(depth)} deep`))),
    });
    await node(page, 'Cache').click();
    const details = page.getByRole('complementary', { name: 'Details' });
    await details.getByRole('button', { name: 'Preview' }).click();
    await expect(details.locator('.markdown')).toContainText('deep');
    await expect(details.locator('blockquote')).toHaveCount(depth === 20 ? 20 : 0);
    // The app still works, and simpler notes are formatted again.
    await details.getByRole('button', { name: 'Write' }).click();
    await details.getByLabel('Notes').fill('Now **fine**');
    await details.getByRole('button', { name: 'Preview' }).click();
    await expect(details.locator('.markdown strong')).toHaveText('fine');
  });
}

test('refuses a logo that would crash the tab, and keeps the open diagram', async ({ page }) => {
  await open(page);
  await drop(page, 'nodejs', 300, 200);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg">${'<g>'.repeat(4000)}${'</g>'.repeat(4000)}</svg>`;
  const diagram = withNotes('');
  const logoDataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  Object.assign(diagram.nodes[0]!, { serviceId: null, custom: { name: 'x', logoDataUrl } });
  await page.getByLabel('Diagram file').setInputFiles({
    name: 'odd.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(diagram)),
  });
  await expect(page.getByText('simple SVG of up to 200 KB')).toBeVisible();
  await expect(node(page, 'Node.js')).toBeAttached();
});

test('the policy blocks foreign scripts and requests', async ({ page }) => {
  const messages = blocked(page);
  await open(page);
  const result = await page.evaluate(async () => {
    const w = window as unknown as { ran?: boolean };
    const script = document.createElement('script');
    script.textContent = 'window.ran = true';
    document.body.append(script);
    const holder = document.createElement('div');
    holder.innerHTML = '<img src="data:," onerror="window.ran = true">';
    document.body.append(holder);
    const sent = await fetch('https://example.com/').then(
      () => true,
      () => false,
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    return { ran: w.ran ?? false, sent };
  });
  expect(result).toEqual({ ran: false, sent: false });
  expect(messages.length).toBeGreaterThanOrEqual(3);
});

test('the policy does not get in the way of normal work', async ({ page }) => {
  const messages = blocked(page);
  await open(page);
  await drop(page, 'nodejs', 300, 200);
  for (const format of ['PNG', 'SVG']) {
    await page.getByRole('button', { name: 'Export' }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: `${format} image` }).click();
    await download;
  }
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(node(page, 'Node.js')).toBeVisible();
  expect(messages).toEqual([]);
});

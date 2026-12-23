import { expect, test, type Page } from '@playwright/test';
import type { Diagram } from '../src/model/types';
import { services } from './fixtures';
import { connect, drop, node, open } from './helpers';

const details = (page: Page) => page.getByRole('complementary', { name: 'Details' });

async function load(page: Page, diagram: Diagram) {
  await page.getByLabel('Diagram file').setInputFiles({
    name: 'd.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(diagram)),
  });
  await expect(page.locator('.react-flow__node')).toHaveCount(diagram.nodes.length);
}

test('shortcuts work on the canvas and stay out of text fields', async ({ page }) => {
  await open(page);
  const nodes = page.locator('.react-flow__node');
  await drop(page, 'nodejs', 200, 150);
  await drop(page, 'redis', 520, 150);
  await connect(page, 'Node.js', 'right', 'Redis');

  await page.keyboard.press('/');
  await expect(page.getByLabel('Search services')).toBeFocused();
  await page.keyboard.press('/'); // types, because the field has the focus
  await expect(page.getByLabel('Search services')).toHaveValue('/');
  await page.getByLabel('Search services').fill('');

  // Two nodes and the connection between them.
  await node(page, 'Node.js').click();
  await page.keyboard.down('Control');
  await node(page, 'Redis').click();
  await page.keyboard.up('Control');
  await expect(details(page)).toHaveCount(0); // hidden for more than one node
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(nodes).toHaveCount(4);
  await expect(page.locator('.react-flow__edge')).toHaveCount(2);
  await page.keyboard.press('Control+d');
  await expect(nodes).toHaveCount(6);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(nodes).toHaveCount(2);
  await page.keyboard.press('Control+Shift+z');
  await expect(nodes).toHaveCount(4);
  await node(page, 'Redis').last().click();
  await page.keyboard.press('Backspace');
  await expect(nodes).toHaveCount(3);
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);

  // Backspace, Delete and Ctrl+Z inside a field edit the text, not the canvas.
  await node(page, 'Redis').first().click();
  const count = await nodes.count();
  const notes = details(page).getByLabel('Notes');
  await notes.fill('abc');
  await notes.press('Backspace');
  await notes.press('Delete');
  await expect(notes).toHaveValue('ab');
  await notes.press('Control+z');
  await expect(nodes).toHaveCount(count);

  await notes.blur();
  await page.keyboard.press('Escape');
  await expect(details(page)).toHaveCount(0);
});

test('search finds labels and notes, and moves the view to the result', async ({ page }) => {
  await open(page);
  await load(page, stress(200, 0));
  await page.locator('.react-flow__pane').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+f');
  const search = page.getByLabel('Search labels and notes');
  await expect(search).toBeFocused();
  await search.fill('needle');
  await expect(page.getByRole('search').getByRole('status')).toHaveText('1 match');
  await search.press('Enter');
  await expect(details(page).getByLabel('Label', { exact: true })).toHaveValue('Node 173');
  const target = page.locator('[data-id="n173"]');
  const canvas = (await page.locator('.react-flow').boundingBox())!;
  await expect
    .poll(async () => {
      const box = (await target.boundingBox())!;
      return Math.max(
        Math.abs(box.x + box.width / 2 - canvas.x - canvas.width / 2),
        Math.abs(box.y + box.height / 2 - canvas.y - canvas.height / 2),
      );
    })
    .toBeLessThan(10);
  await search.press('Escape');
  await expect(search).toHaveCount(0);
});

test('theme follows the system, and the toggle overrides it', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: /^Theme/ }).click(); // light
  await page.getByRole('button', { name: /^Theme/ }).click(); // dark
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
});

test('small screens can open, pan and read, but not edit', async ({ page }) => {
  await open(page);
  await load(page, stress(4, 3));
  await expect(page.getByRole('status')).toHaveText('Saved');
  await page.setViewportSize({ width: 420, height: 800 });
  await page.reload();
  const target = page.locator('[data-id="n0"]');
  await expect(target).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Library' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Export' })).toHaveCount(0);

  const transform = () => page.locator('.react-flow__viewport').getAttribute('style');
  const before = await transform();
  const position = await target.getAttribute('style');
  const box = (await target.boundingBox())!;
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 60, { steps: 5 });
  await page.mouse.up();
  expect(await target.getAttribute('style')).toBe(position); // the node did not move
  expect(await transform()).not.toBe(before); // the view did
  await target.click();
  await expect(details(page)).toContainText('Note 0');
  await expect(target.locator('.react-flow__handle').first()).toBeHidden();
  await expect(details(page).getByRole('textbox')).toHaveCount(0);
  await page.keyboard.press('Delete');
  await expect(page.locator('.react-flow__node')).toHaveCount(4);
  await page.screenshot({ path: 'test-results/small.png' });
});

test('dragging and zooming stay smooth with 200 nodes and 300 connections', async ({ page }) => {
  test.setTimeout(60_000); // The limits that matter are the frame times below.
  await open(page);
  await load(page, stress(200, 300));
  await expect(page.locator('.react-flow__edge')).toHaveCount(300);
  const measure = async (action: () => Promise<void>) => {
    await page.evaluate(() => {
      const w = window as unknown as { frames: number[]; stop: boolean };
      w.frames = [];
      w.stop = false;
      let last = performance.now();
      const tick = (now: number) => {
        w.frames.push(now - last);
        last = now;
        if (!w.stop) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await action();
    const frames = await page.evaluate(() => {
      const w = window as unknown as { frames: number[]; stop: boolean };
      w.stop = true;
      return w.frames.slice(1).sort((a, b) => a - b);
    });
    const at = (q: number) => Math.round(frames[Math.floor((frames.length - 1) * q)]!);
    return { median: at(0.5), p95: at(0.95), frames: frames.length };
  };
  const box = (await page.locator('[data-id="n90"]').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const drag = await measure(async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 0; i < 60; i++) await page.mouse.move(x + i * 3, y + Math.sin(i / 6) * 60);
    await page.mouse.up();
  });
  const zoom = await measure(async () => {
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, i < 20 ? -60 : 60);
  });
  console.log('frame times in ms', { drag, zoom });
  // Loose limits: this runs without a GPU, next to other tests.
  expect(drag.median).toBeLessThan(50);
  expect(zoom.median).toBeLessThan(50);
});

function stress(nodeCount: number, edgeCount: number): Diagram {
  const nodes = Array.from({ length: nodeCount }, (_, i) => ({
    id: `n${i}`,
    serviceId: services[i % services.length]!.id,
    label: `Node ${i}`,
    notes: i === 173 ? 'A **needle** in here' : `Note ${i}`,
    links: [],
    position: { x: (i % 20) * 208, y: Math.floor(i / 20) * 176 },
  }));
  const edges = Array.from({ length: edgeCount }, (_, i) => ({
    id: `e${i}`,
    source: `n${i % nodeCount}`,
    target: `n${(i * 7 + 1 + Math.floor(i / nodeCount)) % nodeCount}`,
    ...(i % 4 === 0 && { label: 'HTTPS' }),
    style: i % 3 === 0 ? ('dashed' as const) : ('solid' as const),
  })).filter((e) => e.source !== e.target);
  while (edges.length < edgeCount) {
    const i = edges.length;
    edges.push({
      id: `x${i}`,
      source: `n${i % nodeCount}`,
      target: `n${(i + 21) % nodeCount}`,
      style: 'solid',
    });
  }
  return {
    schemaVersion: 1,
    id: `stress-${nodeCount}-${edgeCount}`,
    name: 'Stress',
    nodes,
    edges,
    shapes: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

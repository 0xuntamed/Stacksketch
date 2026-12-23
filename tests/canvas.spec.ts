import { expect, test } from '@playwright/test';
import { connect, drop, dragBy, node, open } from './helpers';

test('draws a connected 5-node diagram, then moves and deletes', async ({ page }) => {
  await open(page);
  await drop(page, 'nextjs', 150, 150);
  const canvas = (await page.locator('.react-flow').boundingBox())!;
  const first = (await node(page, 'Next.js').boundingBox())!;
  expect(Math.abs(first.x + first.width / 2 - canvas.x - 150)).toBeLessThan(12);
  expect(Math.abs(first.y + first.height / 2 - canvas.y - 150)).toBeLessThan(12);
  await drop(page, 'nodejs', 450, 150);
  await drop(page, 'postgresql', 800, 90);
  await drop(page, 'redis', 800, 280);
  await drop(page, 'kafka', 450, 420);
  await expect(page.locator('.react-flow__node')).toHaveCount(5);

  await connect(page, 'Next.js', 'right', 'Node.js');
  await connect(page, 'Node.js', 'right', 'PostgreSQL');
  await connect(page, 'Node.js', 'right', 'Redis');
  await connect(page, 'Node.js', 'bottom', 'Apache Kafka');
  await expect(page.locator('.react-flow__edge')).toHaveCount(4);

  const redis = node(page, 'Redis');
  const before = (await redis.boundingBox())!;
  await dragBy(page, redis, 0, 96);
  const after = (await redis.boundingBox())!;
  const moved = Math.round(after.y - before.y);
  expect(moved).toBeGreaterThan(60);
  expect(moved % 16).toBe(0); // snapped to the grid

  // Deleting a node also removes its connection.
  await redis.click();
  await page.keyboard.press('Delete');
  await expect(page.locator('.react-flow__node')).toHaveCount(4);
  await expect(page.locator('.react-flow__edge')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/phase1.png' });
});

test('adds a service at the center of the view with Enter', async ({ page }) => {
  await open(page);
  await page.locator('[data-library-item="docker"]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(node(page, 'Docker')).toHaveCount(2);
  const canvas = (await page.locator('.react-flow').boundingBox())!;
  const box = (await node(page, 'Docker').first().boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (canvas.x + canvas.width / 2))).toBeLessThan(20);
  expect(Math.abs(box.y + box.height / 2 - (canvas.y + canvas.height / 2))).toBeLessThan(20);
});

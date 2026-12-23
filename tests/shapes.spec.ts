import { expect, test, type Page } from '@playwright/test';
import { dragBy, drop, node, open } from './helpers';

const shapes = (page: Page) => page.locator('.react-flow__node-shape');
const panel = (page: Page) => page.getByRole('group', { name: 'Shape style' });
const canvasBox = async (page: Page) => (await page.locator('.react-flow').boundingBox())!;

/** Drags on the canvas, measured from its top left corner. */
async function draw(page: Page, x1: number, y1: number, x2: number, y2: number) {
  const { x, y } = await canvasBox(page);
  await page.mouse.move(x + x1, y + y1);
  await page.mouse.down();
  await page.mouse.move(x + x2, y + y2, { steps: 6 });
  await page.mouse.up();
}

const blankClick = (page: Page) =>
  page.locator('.react-flow__pane').click({ position: { x: 700, y: 560 } });

test('draws a box, writes in it, colors it, and keeps it after a reload', async ({ page }) => {
  await open(page);
  await page.keyboard.press('r');
  await expect(page.getByRole('button', { name: 'Box', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await draw(page, 260, 120, 580, 320);
  await expect(shapes(page)).toHaveCount(1);
  const box = (await shapes(page).boundingBox())!;
  expect(Math.abs(box.width - 320)).toBeLessThanOrEqual(16);
  expect(Math.abs(box.height - 200)).toBeLessThanOrEqual(16);
  // The tool goes back to Select, and the box is ready to be styled.
  await expect(page.getByTestId('draw-layer')).toHaveCount(0);

  await expect(page.getByLabel('Box text')).toBeFocused(); // ready to write
  await page.getByLabel('Box text').fill('Private\nnetwork');
  await panel(page).getByRole('group', { name: 'Border and text' }).getByLabel('Blue').click();
  await expect(page.getByLabel('Box text')).toBeFocused(); // a color does not end the typing
  await page.keyboard.press('Escape');
  await panel(page).getByRole('group', { name: 'Background' }).getByLabel('Yellow').click();
  await panel(page).getByLabel('Dashed').click();

  const look = () =>
    shapes(page)
      .locator('> div')
      .first()
      .evaluate((el) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopStyle];
      });
  const expected = ['rgb(24, 100, 171)', 'rgb(255, 243, 191)', 'dashed'];
  expect(await look()).toEqual(expected);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(shapes(page)).toContainText('Private\nnetwork', { useInnerText: true });
  expect(await look()).toEqual(expected);
});

test('a new box starts with a centered text cursor in Medium size', async ({ page }) => {
  await open(page);
  await page.keyboard.press('r');
  await draw(page, 260, 120, 580, 320);
  const field = page.getByLabel('Box text');
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('font-size', '20px');
  await expect(field).toHaveCSS('text-align', 'center');
  await expect(panel(page).getByLabel('Medium').last()).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.type('Orders');
  const box = (await shapes(page).boundingBox())!;
  const text = (await field.boundingBox())!;
  expect(Math.abs(text.y + text.height / 2 - (box.y + box.height / 2))).toBeLessThan(2);

  // One undo step for the words, and one for the box.
  await blankClick(page);
  await expect(shapes(page)).toHaveText('Orders');
  await page.keyboard.press('Control+z');
  await expect(shapes(page)).toHaveText('');
  await page.keyboard.press('Control+z');
  await expect(shapes(page)).toHaveCount(0);

  // Clicking away without writing keeps the box, and selecting it later does not start writing.
  await page.keyboard.press('r');
  await draw(page, 260, 120, 580, 320);
  await expect(field).toBeFocused();
  await blankClick(page);
  await expect(field).toHaveCount(0);
  const empty = (await shapes(page).boundingBox())!;
  await page.mouse.click(empty.x + 60, empty.y + 1);
  await expect(panel(page)).toBeVisible();
  await expect(field).toHaveCount(0);
  await page.keyboard.press('Delete');
  await expect(shapes(page)).toHaveCount(0);
});

test('adds text with one click, and one undo removes it', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await draw(page, 300, 200, 300, 200);
  await page.keyboard.type('Draft vr/');
  await blankClick(page);
  await expect(shapes(page)).toHaveText('Draft vr/'); // shortcut letters are typed
  await expect(page.getByTestId('draw-layer')).toHaveCount(0);

  // Edit it again with a double click.
  await shapes(page).dblclick();
  await page.keyboard.press('End');
  await page.keyboard.type(' two');
  await blankClick(page);
  await expect(shapes(page)).toHaveText('Draft vr/ two');
  await page.keyboard.press('Control+z');
  await expect(shapes(page)).toHaveText('Draft vr/');
  await page.keyboard.press('Control+z');
  await expect(shapes(page)).toHaveCount(0);

  // A text without words leaves nothing behind, also not in the history.
  await page.keyboard.press('t');
  await draw(page, 300, 200, 300, 200);
  await expect(page.getByRole('textbox', { name: 'Text', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(shapes(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('services stay usable inside a box', async ({ page }) => {
  await open(page);
  await drop(page, 'redis', 420, 260);
  await page.keyboard.press('r');
  await draw(page, 260, 120, 620, 420);
  // Selected, filled, or hollow: the box never covers the service.
  await node(page, 'Redis').click();
  await expect(page.getByRole('complementary', { name: 'Details' })).toBeVisible();
  await page.keyboard.press('Escape');

  // A hollow box lets the canvas through, but its border selects it.
  const { x, y } = await canvasBox(page);
  await page.mouse.click(x + 320, y + 390);
  await expect(panel(page)).toHaveCount(0);
  const box = (await shapes(page).boundingBox())!;
  await page.mouse.click(box.x + 60, box.y + 1);
  await expect(panel(page)).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Details' })).toHaveCount(0);

  await panel(page).getByRole('group', { name: 'Background' }).getByLabel('Blue').click();
  await page.keyboard.press('Escape');
  await page.mouse.click(x + 320, y + 390); // a filled box reacts everywhere
  await expect(panel(page)).toBeVisible();
  await node(page, 'Redis').click();
  await expect(page.getByRole('complementary', { name: 'Details' })).toBeVisible();
});

test('resizes and moves a box, each as one undo step', async ({ page }) => {
  await open(page);
  await page.keyboard.press('r');
  await draw(page, 260, 120, 460, 260);
  await panel(page).getByRole('group', { name: 'Background' }).getByLabel('Green').click();
  const start = (await shapes(page).boundingBox())!;
  const size = async () => {
    const b = (await shapes(page).boundingBox())!;
    return [b.x, b.y, b.width, b.height].map(Math.round);
  };
  const before = await size();

  await page.mouse.move(start.x, start.y); // the top left corner changes position and size
  await page.mouse.down();
  await page.mouse.move(start.x - 64, start.y - 32, { steps: 8 });
  await page.mouse.up();
  const resized = await size();
  expect(resized[2]).toBeGreaterThan(before[2]! + 40);
  expect(resized[0]! + resized[2]!).toBe(before[0]! + before[2]!); // the other side stays

  await dragBy(page, shapes(page), 96, 64);
  expect((await size())[0]).toBeGreaterThan(resized[0]! + 60);
  await page.keyboard.press('Control+z');
  expect(await size()).toEqual(resized);
  await page.keyboard.press('Control+z');
  expect(await size()).toEqual(before);

  // A box grows when its text needs more room.
  await page.keyboard.press('Enter');
  await page.getByLabel('Box text').fill(Array(14).fill('line').join('\n'));
  await page.keyboard.press('Escape');
  expect((await size())[3]).toBeGreaterThan(280);

  await page.keyboard.press('Control+d');
  await expect(shapes(page)).toHaveCount(2);
  await page.keyboard.press('Delete');
  await expect(shapes(page)).toHaveCount(1);
});

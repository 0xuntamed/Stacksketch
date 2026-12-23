import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { everyService } from './fixtures';
import { node, open } from './helpers';

const importFile = (page: Page, content: string, name = 'diagram.json') =>
  page
    .getByLabel('Diagram file')
    .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(content) });

async function exportAs(page: Page, item: string) {
  await page.getByRole('button', { name: 'Export' }).click();
  const download = page.waitForEvent('download', { timeout: 40_000 });
  await page.getByRole('button', { name: item }).click();
  const file = await download;
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
}

test('a JSON export and import restores the diagram exactly', async ({ page }) => {
  const diagram = everyService();
  await open(page);
  await importFile(page, JSON.stringify(diagram));
  await expect(page.getByLabel('Diagram name')).toHaveValue('Every service');
  const first = await exportAs(page, 'JSON file');
  expect(first.name).toBe('every-service.json');
  expect(JSON.parse(first.data.toString())).toStrictEqual(diagram);

  // The id exists now, so the same file becomes a copy. Everything else stays the same.
  await importFile(page, first.data.toString());
  await expect(page.getByLabel('Diagram name')).toHaveValue('Every service (copy)');
  const copy = JSON.parse((await exportAs(page, 'JSON file')).data.toString());
  expect(copy.id).not.toBe(diagram.id);
  expect({ ...copy, id: diagram.id, name: diagram.name }).toStrictEqual(diagram);
});

test('a damaged file changes nothing and says what is wrong', async ({ page }) => {
  await open(page);
  await page.getByLabel('Diagram name').fill('Mine');
  const dialog = page.getByRole('dialog');
  const bad = everyService() as unknown as { edges: { target: string }[] };
  bad.edges[0]!.target = 'gone';
  for (const [content, message] of [
    ['{"a": ', 'Not valid JSON'],
    ['{"name": "package"}', 'not a tech diagram file'],
    [JSON.stringify(bad), 'edges[0].target: no node has the id "gone"'],
  ] as const) {
    await importFile(page, content);
    await expect(dialog).toContainText(message);
    await expect(dialog).toContainText('Nothing was changed');
    await dialog.getByRole('button', { name: 'Close' }).click();
  }
  await expect(page.getByLabel('Diagram name')).toHaveValue('Mine');
  await expect(page.locator('.react-flow__node')).toHaveCount(0);
});

for (const format of ['png', 'svg'] as const) {
  test(`${format} shows the full diagram with every logo`, async ({ page }) => {
    // This checks the content. 160 nodes take 5 to 10 seconds to export, and longer on a busy computer.
    test.setTimeout(60_000);
    const diagram = everyService();
    await open(page);
    await importFile(page, JSON.stringify(diagram));
    await expect(node(page, 'Billing core')).toBeAttached();
    // Select a node and zoom in: neither may change the image.
    await node(page, 'Redis').click();
    await page.getByRole('button', { name: 'Zoom In' }).click();

    const { data } = await exportAs(page, `${format.toUpperCase()} image`);
    await writeFile(`test-results/export.${format}`, data);
    if (format === 'svg') expect(data.toString()).not.toMatch(/(src|href)="http/); // self-contained
    const blank = await page.evaluate(
      async ({ url, nodes, shapes }) => {
        const image = new Image();
        image.src = url;
        await image.decode();
        const items = [...nodes, ...shapes];
        const left = Math.min(...items.map((n) => n.position.x)) - 48;
        const top = Math.min(...items.map((n) => n.position.y)) - 48;
        const width = Math.max(...nodes.map((n) => n.position.x)) + 144 + 48 - left;
        const scale = image.naturalWidth / width;
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        // The upper part of each node holds only the logo. Count its pixels that are not white.
        return nodes
          .filter((n) => {
            const { data } = context.getImageData(
              (n.position.x - left + 46) * scale,
              (n.position.y - top + 16) * scale,
              52 * scale,
              46 * scale,
            );
            let ink = 0;
            for (let i = 0; i < data.length; i += 4) {
              if (Math.min(data[i]!, data[i + 1]!, data[i + 2]!) < 215) ink += 1;
            }
            return ink / (data.length / 4) < 0.02;
          })
          .map((n) => n.id);
      },
      {
        url: `data:image/${format === 'svg' ? 'svg+xml' : 'png'};base64,${data.toString('base64')}`,
        nodes: diagram.nodes.map(({ id, position }) => ({ id, position })),
        shapes: diagram.shapes.map(({ position }) => ({ position })),
      },
    );
    expect(blank, 'nodes without a logo in the image').toEqual([]);
  });
}

test('exports notes as one Markdown file', async ({ page }) => {
  await open(page);
  await importFile(page, JSON.stringify(everyService()));
  await expect(page.getByLabel('Diagram name')).toHaveValue('Every service');
  const { name, data } = await exportAs(page, 'Notes as Markdown');
  expect(name).toBe('every-service.md');
  const text = data.toString();
  expect(text.match(/^## /gm)).toHaveLength(everyService().nodes.filter((n) => n.notes).length);
  expect(text).toContain(
    '## Future thing\n\nService: Unknown service (service-from-the-future)\n\nKeep me',
  );
});

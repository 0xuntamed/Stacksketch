import { expect, it } from 'vitest';
import { searchDiagram } from './search';
import { createText, DEFAULT_STYLE } from './shapes';
import type { DiagramNode } from './types';

const node = (label: string, notes = ''): DiagramNode => ({
  id: label,
  serviceId: null,
  label,
  notes,
  links: [],
  position: { x: 0, y: 0 },
});

it('matches labels and shape text first, then notes with a snippet', () => {
  const nodes = [
    node('API', `Talks to\nthe Orders service. ${'x'.repeat(80)}`),
    node('Orders DB'),
    node('Cache'),
  ];
  const shapes = [{ ...createText(DEFAULT_STYLE, { x: 0, y: 0 }), text: 'All\norders' }];
  const found = searchDiagram({ nodes, shapes }, ' orders ');
  expect(found.map((m) => m.title)).toEqual(['Orders DB', 'All orders', 'API']);
  expect(found[2]?.snippet).toMatch(/^Talks to the Orders service\. x+…$/);
  expect(searchDiagram({ nodes, shapes }, '  ')).toEqual([]);
});

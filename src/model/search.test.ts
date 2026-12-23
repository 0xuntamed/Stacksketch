import { expect, it } from 'vitest';
import { searchNodes } from './search';
import type { DiagramNode } from './types';

const node = (label: string, notes = ''): DiagramNode => ({
  id: label,
  serviceId: null,
  label,
  notes,
  links: [],
  position: { x: 0, y: 0 },
});

it('matches labels first, then notes with a snippet', () => {
  const nodes = [
    node('API', `Talks to\nthe Orders service. ${'x'.repeat(80)}`),
    node('Orders DB'),
    node('Cache'),
  ];
  const found = searchNodes(nodes, ' orders ');
  expect(found.map((m) => m.node.label)).toEqual(['Orders DB', 'API']);
  expect(found[1]?.snippet).toMatch(/^Talks to the Orders service\. x+…$/);
  expect(searchNodes(nodes, '  ')).toEqual([]);
});

import { expect, it } from 'vitest';
import { createDiagram } from './diagram';
import { notesToMarkdown } from './notesMarkdown';
import type { DiagramNode } from './types';

const node = (label: string, notes: string, links: DiagramNode['links'] = []): DiagramNode => ({
  id: label,
  serviceId: 'postgresql',
  label,
  notes,
  links,
  position: { x: 0, y: 0 },
});

it('writes a section for each node that has notes', () => {
  const diagram = {
    ...createDiagram('Shop'),
    nodes: [
      node('Orders DB', '**Why:** joins\n', [
        { title: 'Run [book]', url: 'https://a.io/x' },
        { title: 'Bad', url: 'javascript:alert(1)' },
        { title: 'Empty', url: '' },
      ]),
      node('No notes', '  '),
      node('PostgreSQL', 'Replica'),
    ],
  };
  expect(notesToMarkdown(diagram, () => 'PostgreSQL')).toBe(`# Shop

## Orders DB

Service: PostgreSQL

**Why:** joins

Links:

- [Run \\[book\\]](<https://a.io/x>)
- Bad

## PostgreSQL

Replica
`);
});

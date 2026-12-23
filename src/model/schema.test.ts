import { describe, expect, it } from 'vitest';
import { createDiagram } from './diagram';
import { parseDiagram } from './schema';
import { createBox, createText, DEFAULT_STYLE } from './shapes';
import type { Diagram } from './types';

const png = 'data:image/png;base64,iVBORw0KGgo=';

export const full: Diagram = {
  ...createDiagram('Shop'),
  nodes: [
    {
      id: 'n1',
      serviceId: 'a-service-from-the-future',
      label: 'API ✓',
      notes: '# Why\n\n- fast\n',
      links: [{ title: 'Docs', url: 'https://example.com' }],
      position: { x: -12.5, y: 3 },
    },
    {
      id: 'n2',
      serviceId: null,
      custom: { name: 'Billing', logoDataUrl: png },
      label: '',
      notes: '',
      links: [],
      position: { x: 300, y: 0 },
    },
  ],
  shapes: [
    {
      ...createBox(DEFAULT_STYLE, { x: 0, y: 0, width: 300, height: 200 }),
      text: 'Private\nnetwork',
      fill: 'blue',
    },
    { ...createText(DEFAULT_STYLE, { x: 5, y: -40 }), text: 'Draft' },
  ],
  edges: [
    {
      id: 'e1',
      source: 'n1',
      target: 'n2',
      sourceHandle: 'right',
      label: 'HTTPS',
      style: 'dashed',
    },
  ],
};

const problems = (data: unknown) => {
  const result = parseDiagram(data);
  return result.ok ? [] : result.problems;
};

describe('parseDiagram', () => {
  it('restores a diagram exactly after a JSON round trip', () => {
    const result = parseDiagram(JSON.parse(JSON.stringify(full)));
    expect(result.ok && result.diagram).toStrictEqual(full);
  });

  it('names the place of each problem', () => {
    const bad = structuredClone(full) as unknown as { nodes: Record<string, unknown>[] };
    bad.nodes[1]!.label = 5;
    expect(problems(bad)[0]).toMatch(/^nodes\[1\]\.label: /);
  });

  it.each([
    ['not an object', 'hello', /not a Stacksketch file/],
    ['another JSON file', { name: 'package' }, /not a Stacksketch file/],
    ['a newer format', { ...full, schemaVersion: 2 }, /newer version/],
    ['a missing node', { ...full, nodes: [full.nodes[0]] }, /edges\[0\]\.target: no node/],
    ['a repeated id', { ...full, nodes: [full.nodes[0], full.nodes[0]], edges: [] }, /used twice/],
    [
      'a remote logo',
      {
        ...full,
        nodes: [
          full.nodes[0],
          { ...full.nodes[1], custom: { name: 'x', logoDataUrl: 'https://x.io/a.png' } },
        ],
      },
      /embedded PNG or simple SVG/,
    ],
  ])('refuses %s', (_name, data, message) => {
    expect(problems(data).join('\n')).toMatch(message);
  });

  it('refuses a logo over 200 KB', () => {
    const logoDataUrl = `data:image/png;base64,${'A'.repeat(280_000)}`;
    const nodes = [full.nodes[0]!, { ...full.nodes[1]!, custom: { name: 'x', logoDataUrl } }];
    expect(problems({ ...full, nodes })).toHaveLength(1);
  });
});

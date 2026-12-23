import { readFileSync } from 'node:fs';
import type { Diagram, DiagramNode, Service } from '../src/model/types';

export const services = JSON.parse(readFileSync('src/catalog/services.json', 'utf8')) as Service[];

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#c026d3"/></svg>';

/** A diagram with every service in the library, one custom logo, and one unknown service. */
export function everyService(): Diagram {
  const place = (i: number) => ({ x: (i % 16) * 208 - 1000, y: Math.floor(i / 16) * 176 - 333.5 });
  const nodes: DiagramNode[] = services.map((s, i) => ({
    id: `n-${s.id}`,
    serviceId: s.id,
    label: s.name,
    notes: i % 3 === 0 ? `# ${s.name}\n\nWhy: *because* ✓` : '',
    links: i % 5 === 0 ? [{ title: 'Docs', url: s.website }] : [],
    position: place(i),
  }));
  nodes.push(
    {
      id: 'n-custom',
      serviceId: null,
      custom: {
        name: 'Billing',
        logoDataUrl: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
      },
      label: 'Billing core',
      notes: '',
      links: [],
      position: place(services.length),
    },
    {
      id: 'n-unknown',
      serviceId: 'service-from-the-future',
      label: 'Future thing',
      notes: 'Keep me',
      links: [],
      position: place(services.length + 1),
    },
  );
  return {
    schemaVersion: 1,
    id: 'fixture-every-service',
    name: 'Every service',
    nodes,
    edges: [
      {
        id: 'e1',
        source: nodes[0]!.id,
        target: nodes[1]!.id,
        sourceHandle: 'right',
        targetHandle: 'left',
        label: 'HTTPS',
        style: 'solid',
      },
      { id: 'e2', source: nodes[1]!.id, target: nodes[17]!.id, style: 'dashed' },
    ],
    shapes: [
      {
        id: 's-box',
        type: 'box',
        text: 'Core\nservices',
        position: { x: -1100, y: -430 },
        width: 700,
        height: 260,
        color: 'blue',
        fontSize: 20,
        align: 'left',
        fill: 'blue',
        strokeWidth: 2,
        strokeStyle: 'dashed',
        corners: 'round',
        verticalAlign: 'top',
      },
      {
        id: 's-text',
        type: 'text',
        text: 'Draft — not approved',
        position: { x: 0, y: -430 },
        color: 'red',
        fontSize: 28,
        align: 'left',
      },
    ],
    createdAt: '2026-01-02T03:04:05.678Z',
    updatedAt: '2026-02-03T04:05:06.789Z',
  };
}

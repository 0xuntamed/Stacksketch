import { newId } from '../lib/id';
import type { CustomService, Diagram, DiagramEdge, DiagramNode } from './types';

/** The part of a diagram that undo and redo restore. */
export type Content = Pick<Diagram, 'nodes' | 'edges' | 'shapes'>;

export const contentOf = ({ nodes, edges, shapes }: Content): Content => ({ nodes, edges, shapes });

export const GRID = 16;
export const NODE_WIDTH = 144;
export const NODE_MIN_HEIGHT = 112;

export const HANDLES = ['top', 'right', 'bottom', 'left'] as const;
export type HandleSide = (typeof HANDLES)[number];

export function createDiagram(name = 'Untitled diagram'): Diagram {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: newId(),
    name,
    nodes: [],
    edges: [],
    shapes: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function copyDiagram(diagram: Diagram): Diagram {
  return { ...diagram, id: newId(), name: `${diagram.name} (copy)` };
}

export function createNode(
  service: { id: string; name: string } | { custom: CustomService },
  position: { x: number; y: number },
): DiagramNode {
  const base = { id: newId(), notes: '', links: [], position };
  return 'custom' in service
    ? { ...base, serviceId: null, custom: service.custom, label: service.custom.name }
    : { ...base, serviceId: service.id, label: service.name };
}

export function snap(position: { x: number; y: number }, grid = GRID) {
  return {
    x: Math.round(position.x / grid) * grid,
    y: Math.round(position.y / grid) * grid,
  };
}

/** Moves a position diagonally until no node sits exactly there. */
export function freePosition(nodes: DiagramNode[], position: { x: number; y: number }) {
  let { x, y } = position;
  while (
    nodes.some((n) => Math.abs(n.position.x - x) < GRID && Math.abs(n.position.y - y) < GRID)
  ) {
    x += GRID * 2;
    y += GRID * 2;
  }
  return { x, y };
}

export function canConnect(edges: DiagramEdge[], next: Omit<DiagramEdge, 'id' | 'style'>): boolean {
  if (next.source === next.target) return false;
  return !edges.some(
    (e) =>
      e.source === next.source &&
      e.target === next.target &&
      e.sourceHandle === next.sourceHandle &&
      e.targetHandle === next.targetHandle,
  );
}

/** The side of a target box that faces the source box. */
export function facingSide(
  from: { x: number; y: number },
  target: { x: number; y: number; width: number; height: number },
): HandleSide {
  const dx = (from.x - (target.x + target.width / 2)) / target.width;
  const dy = (from.y - (target.y + target.height / 2)) / target.height;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'top' : 'bottom';
}

/** `ids` holds nodes and shapes. */
export function removeElements(
  content: Content,
  ids: ReadonlySet<string>,
  edgeIds: ReadonlySet<string>,
): Content {
  return {
    nodes: content.nodes.filter((n) => !ids.has(n.id)),
    edges: content.edges.filter(
      (e) => !edgeIds.has(e.id) && !ids.has(e.source) && !ids.has(e.target),
    ),
    shapes: content.shapes.filter((s) => !ids.has(s.id)),
  };
}

/** The nodes and shapes with these ids, and the connections between the nodes. */
export function pick(content: Content, ids: ReadonlySet<string>): Content {
  return {
    nodes: content.nodes.filter((n) => ids.has(n.id)),
    edges: content.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
    shapes: content.shapes.filter((s) => ids.has(s.id)),
  };
}

/** Copies content with new ids, moved by an offset. */
export function cloneContent(content: Content, offset: number): Content {
  const ids = new Map(content.nodes.map((n) => [n.id, newId()]));
  const move = ({ x, y }: { x: number; y: number }) => ({ x: x + offset, y: y + offset });
  return {
    nodes: content.nodes.map((n) => ({
      ...structuredClone(n),
      id: ids.get(n.id)!,
      position: move(n.position),
    })),
    edges: content.edges.flatMap((e) => {
      const source = ids.get(e.source);
      const target = ids.get(e.target);
      return source && target ? [{ ...e, id: newId(), source, target }] : [];
    }),
    shapes: content.shapes.map((s) => ({ ...s, id: newId(), position: move(s.position) })),
  };
}

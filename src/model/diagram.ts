import { newId } from '../lib/id';
import type { CustomService, Diagram, DiagramEdge, DiagramNode } from './types';

/** The part of a diagram that undo and redo restore. */
export type Content = Pick<Diagram, 'nodes' | 'edges'>;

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

export function removeElements(
  content: Content,
  nodeIds: ReadonlySet<string>,
  edgeIds: ReadonlySet<string>,
): Content {
  return {
    nodes: content.nodes.filter((n) => !nodeIds.has(n.id)),
    edges: content.edges.filter(
      (e) => !edgeIds.has(e.id) && !nodeIds.has(e.source) && !nodeIds.has(e.target),
    ),
  };
}

/** The selected nodes and the connections between them. */
export function pick(content: Content, nodeIds: ReadonlySet<string>): Content {
  return {
    nodes: content.nodes.filter((n) => nodeIds.has(n.id)),
    edges: content.edges.filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target)),
  };
}

/** Copies content with new ids, moved by an offset. */
export function cloneContent(content: Content, offset: number): Content {
  const ids = new Map(content.nodes.map((n) => [n.id, newId()]));
  return {
    nodes: content.nodes.map((n) => ({
      ...structuredClone(n),
      id: ids.get(n.id)!,
      position: { x: n.position.x + offset, y: n.position.y + offset },
    })),
    edges: content.edges.flatMap((e) => {
      const source = ids.get(e.source);
      const target = ids.get(e.target);
      return source && target ? [{ ...e, id: newId(), source, target }] : [];
    }),
  };
}

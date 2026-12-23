// The only module that converts between the saved model and React Flow's types.
import { MarkerType, type Edge, type Node } from '@xyflow/react';
import { HANDLES } from './diagram';
import type { DiagramEdge, DiagramNode } from './types';

export type FlowNode = Node<{ node: DiagramNode }, 'service'>;
export type FlowEdge = Edge<{ edge: DiagramEdge }, 'smoothstep'>;

export type Selection = { nodes: ReadonlySet<string>; edges: ReadonlySet<string> };

/**
 * Builds React Flow nodes. It reuses the previous object when nothing changed, so React Flow
 * and React skip those nodes, and keeps the measured size when something did.
 */
export function toFlowNodes(
  nodes: DiagramNode[],
  previous: FlowNode[] = [],
  selection?: Selection,
): FlowNode[] {
  const byId = new Map(previous.map((n) => [n.id, n]));
  return nodes.map((node) => {
    const old = byId.get(node.id);
    const selected = selection ? selection.nodes.has(node.id) : (old?.selected ?? false);
    if (
      old &&
      old.data.node === node &&
      (old.selected ?? false) === selected &&
      old.position.x === node.position.x &&
      old.position.y === node.position.y
    ) {
      return old;
    }
    return {
      ...old,
      id: node.id,
      type: 'service',
      position: node.position,
      data: old?.data.node === node ? old.data : { node },
      selected,
      dragging: false,
      ariaLabel: node.label || 'Unnamed node',
    };
  });
}

export function toFlowEdges(
  edges: DiagramEdge[],
  previous: FlowEdge[] = [],
  selection?: Selection,
): FlowEdge[] {
  const byId = new Map(previous.map((e) => [e.id, e]));
  return edges.map((edge) => {
    const old = byId.get(edge.id);
    const selected = selection ? selection.edges.has(edge.id) : (old?.selected ?? false);
    if (old && old.data?.edge === edge && (old.selected ?? false) === selected) return old;
    return withArrow({
      id: edge.id,
      type: 'smoothstep',
      source: edge.source,
      target: edge.target,
      sourceHandle: knownHandle(edge.sourceHandle, 'right'),
      targetHandle: knownHandle(edge.targetHandle, 'left'),
      data: { edge },
      selected,
      label: edge.label || undefined,
      labelBgPadding: [6, 3],
      labelBgBorderRadius: 4,
      style: edge.style === 'dashed' ? { strokeDasharray: '6 5' } : undefined,
      pathOptions: { borderRadius: 10 },
    } as FlowEdge);
  });
}

/** The arrow is a shared SVG marker, so it needs its own color when the edge is selected. */
export function withArrow(edge: FlowEdge): FlowEdge {
  const color = edge.selected ? 'var(--accent)' : 'var(--edge)';
  return {
    ...edge,
    markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color },
  };
}

/** Moves the positions from React Flow back into the model. Unchanged nodes keep their identity. */
export function applyPositions(nodes: DiagramNode[], flowNodes: FlowNode[]): DiagramNode[] {
  const byId = new Map(flowNodes.map((n) => [n.id, n.position]));
  let changed = false;
  const next = nodes.map((node) => {
    const p = byId.get(node.id);
    if (!p || (p.x === node.position.x && p.y === node.position.y)) return node;
    changed = true;
    return { ...node, position: { x: p.x, y: p.y } };
  });
  return changed ? next : nodes;
}

/** Imported files may name a handle that this version does not have. The model keeps it. */
function knownHandle(handle: string | undefined, fallback: string): string {
  return (HANDLES as readonly string[]).includes(handle ?? '') ? handle! : fallback;
}

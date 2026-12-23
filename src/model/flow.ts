// The only module that converts between the saved model and React Flow's types.
import { MarkerType, type Edge, type Node, type XYPosition } from '@xyflow/react';
import { HANDLES, type Content } from './diagram';
import { LINE_HEIGHT } from './shapes';
import type { BoxShape, DiagramEdge, DiagramNode, DiagramShape } from './types';

export type ServiceFlowNode = Node<{ node: DiagramNode }, 'service'>;
export type ShapeFlowNode = Node<{ shape: DiagramShape }, 'shape'>;
export type FlowNode = ServiceFlowNode | ShapeFlowNode;
export type FlowEdge = Edge<{ edge: DiagramEdge }, 'smoothstep'>;

export type Selection = { nodes: ReadonlySet<string>; edges: ReadonlySet<string> };

/**
 * Builds React Flow nodes from services and shapes. It reuses the previous object when nothing
 * changed, so React Flow and React skip it, and keeps the measured size when something did.
 */
export function toFlowNodes(
  { nodes, shapes }: Pick<Content, 'nodes' | 'shapes'>,
  previous: FlowNode[] = [],
  selection?: Selection,
): FlowNode[] {
  const byId = new Map(previous.map((n) => [n.id, n]));
  const state = (id: string) => {
    const old = byId.get(id);
    return { old, selected: selection ? selection.nodes.has(id) : (old?.selected ?? false) };
  };
  const same = (old: FlowNode, position: XYPosition, selected: boolean) =>
    (old.selected ?? false) === selected &&
    old.position.x === position.x &&
    old.position.y === position.y;

  const services = nodes.map((node): FlowNode => {
    const { old, selected } = state(node.id);
    if (old?.type === 'service' && old.data.node === node && same(old, node.position, selected)) {
      return old;
    }
    return {
      id: node.id,
      type: 'service',
      position: node.position,
      data: old?.type === 'service' && old.data.node === node ? old.data : { node },
      selected,
      measured: old?.measured,
      ariaLabel: node.label || 'Unnamed node',
    };
  });

  const drawn = shapes.map((shape): FlowNode => {
    const { old, selected } = state(shape.id);
    if (old?.type === 'shape' && old.data.shape === shape && same(old, shape.position, selected)) {
      return old;
    }
    const isBox = shape.type === 'box';
    const size = isBox
      ? { width: shape.width, height: shape.height }
      : shape.width !== undefined && { width: shape.width };
    return {
      id: shape.id,
      type: 'shape',
      position: shape.position,
      data: { shape },
      selected,
      ...size,
      // A first guess, because React Flow hides a node without a size and a text needs the focus.
      measured: isBox
        ? { width: shape.width, height: shape.height }
        : (old?.measured ?? { width: shape.width ?? 40, height: shape.fontSize * LINE_HEIGHT }),
      // Boxes sit behind the connections, which are at 0.
      zIndex: isBox ? -1 : 0,
      // Clicks go through a box without a background: see index.css.
      className: isBox && shape.fill === 'none' ? 'hollow' : undefined,
      ariaLabel: `${isBox ? 'Box' : 'Text'}: ${shape.text || 'empty'}`,
    };
  });
  return [
    ...drawn.filter((n) => n.zIndex === -1),
    ...services,
    ...drawn.filter((n) => n.zIndex === 0),
  ];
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

/** Moves positions and sizes from React Flow back into the model. Unchanged items keep identity. */
export function applyLayout(content: Content, flowNodes: FlowNode[]): Content {
  const byId = new Map(flowNodes.map((n) => [n.id, n]));
  let changed = false;
  const update = <T extends DiagramNode | DiagramShape>(item: T, size?: Partial<BoxShape>): T => {
    const flow = byId.get(item.id);
    if (!flow) return item;
    const { x, y } = flow.position;
    const moved = x !== item.position.x || y !== item.position.y;
    const resized = Object.entries(size ?? {}).some(([k, v]) => item[k as keyof T] !== v);
    if (!moved && !resized) return item;
    changed = true;
    return { ...item, ...size, position: { x, y } };
  };
  const nodes = content.nodes.map((node) => update(node));
  const shapes = content.shapes.map((shape) => {
    const { width, height } = byId.get(shape.id) ?? {};
    if (width === undefined) return update(shape);
    return update(
      shape,
      shape.type === 'box' && height !== undefined ? { width, height } : { width },
    );
  });
  return changed ? { ...content, nodes, shapes } : content;
}

/** Imported files may name a handle that this version does not have. The model keeps it. */
function knownHandle(handle: string | undefined, fallback: string): string {
  return (HANDLES as readonly string[]).includes(handle ?? '') ? handle! : fallback;
}

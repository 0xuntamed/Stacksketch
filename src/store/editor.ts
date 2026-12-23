import type { EdgeChangeset, NodeChangeset } from '@xyflow/react';
import { create } from 'zustand';
import {
  canConnect,
  cloneContent,
  contentOf,
  createDiagram,
  GRID,
  pick,
  removeElements,
  type Content,
} from '../model/diagram';
import {
  applyLayout,
  toFlowEdges,
  toFlowNodes,
  withArrow,
  type FlowEdge,
  type FlowNode,
  type Selection,
} from '../model/flow';
import { newId } from '../lib/id';
import { reorder, restyle, type ShapeStyle } from '../model/shapes';
import type { Diagram, DiagramEdge, DiagramNode, DiagramShape } from '../model/types';

const HISTORY_LIMIT = 200;
/** A pause longer than this starts a new undo step in the same text field. */
const TEXT_PAUSE_MS = 2000;

const NONE: ReadonlySet<string> = new Set();

type EditorState = {
  /** The saved model. Only changes when an edit is complete, so a drag changes it once. */
  diagram: Diagram;
  /** The live view for React Flow: positions during a drag, measured sizes, and selection. */
  flowNodes: FlowNode[];
  flowEdges: FlowEdge[];
  past: Content[];
  future: Content[];
  /** Goes up each time a diagram loads. The canvas uses it to fit the view. */
  loads: number;

  load: (diagram: Diagram) => void;
  rename: (name: string) => void;

  onNodesChange: (changes: NodeChangeset<FlowNode>) => void;
  onEdgesChange: (changes: EdgeChangeset<FlowEdge>) => void;

  addNode: (node: DiagramNode) => void;
  connect: (edge: Omit<DiagramEdge, 'id' | 'style'>) => void;
  /** Edits with the same `textKey` merge into one undo step until endTextEdit or a pause. */
  updateNode: (id: string, patch: Partial<Omit<DiagramNode, 'id'>>, textKey?: string) => void;
  updateEdge: (id: string, patch: Partial<Omit<DiagramEdge, 'id'>>, textKey?: string) => void;
  endTextEdit: () => void;

  addShape: (shape: DiagramShape) => void;
  setShapeText: (id: string, text: string) => void;
  /** Removes a text that is still empty. An empty box stays. */
  finishShapeText: (id: string) => void;
  /** Makes a box tall enough for its text. It belongs to the edit before it, so it adds no step. */
  growBox: (id: string, height: number) => void;
  restyleSelection: (patch: Partial<ShapeStyle>) => void;
  orderSelection: (to: 'front' | 'back') => void;

  select: (nodeIds: Iterable<string>, edgeIds?: Iterable<string>) => void;
  deleteSelection: () => void;
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
  undo: () => void;
  redo: () => void;
};

let openEdit: { key: string; at: number } | null = null;
/** A text that was just added. Typing its first words is part of adding it. */
let freshText: string | null = null;
let clipboard: { content: Content; pastes: number } | null = null;

export const useEditor = create<EditorState>()((set, get) => {
  /** Shows new content without touching the history. */
  const show = (content: Content, selection?: Selection) => {
    const { diagram, flowNodes, flowEdges } = get();
    set({
      diagram: { ...diagram, ...content, updatedAt: new Date().toISOString() },
      flowNodes: toFlowNodes(content, flowNodes, selection),
      flowEdges: toFlowEdges(content.edges, flowEdges, selection),
    });
  };

  /** Applies one edit as one undo step. */
  const commit = (
    content: Partial<Content>,
    options: { key?: string; selection?: Selection; amend?: boolean } = {},
  ) => {
    const { diagram, past } = get();
    const before = contentOf(diagram);
    const now = Date.now();
    const merge =
      options.key !== undefined &&
      openEdit?.key === options.key &&
      now - openEdit.at < TEXT_PAUSE_MS;
    openEdit = options.key === undefined ? null : { key: options.key, at: now };
    if (!merge && !options.amend)
      set({ past: [...past, before].slice(-HISTORY_LIMIT), future: [] });
    show({ ...before, ...content }, options.selection);
  };

  const insert = (content: Content) => {
    const { diagram } = get();
    commit(
      {
        nodes: [...diagram.nodes, ...content.nodes],
        edges: [...diagram.edges, ...content.edges],
        shapes: [...diagram.shapes, ...content.shapes],
      },
      {
        selection: {
          nodes: new Set([...content.nodes, ...content.shapes].map((item) => item.id)),
          edges: NONE,
        },
      },
    );
  };

  const selected = () => {
    const { flowNodes, flowEdges } = get();
    return {
      nodes: new Set(flowNodes.filter((n) => n.selected).map((n) => n.id)),
      edges: new Set(flowEdges.filter((e) => e.selected).map((e) => e.id)),
    };
  };

  const isFresh = (ids: ReadonlySet<string>) => freshText !== null && ids.has(freshText);

  return {
    diagram: createDiagram(),
    flowNodes: [],
    flowEdges: [],
    past: [],
    future: [],
    loads: 0,

    load: (diagram) => {
      openEdit = null;
      set({
        loads: get().loads + 1,
        diagram,
        flowNodes: toFlowNodes(diagram),
        flowEdges: toFlowEdges(diagram.edges),
        past: [],
        future: [],
      });
    },

    rename: (name) => {
      const { diagram } = get();
      if (name === diagram.name) return;
      set({ diagram: { ...diagram, name, updatedAt: new Date().toISOString() } });
    },

    onNodesChange: (changes) => {
      const wasActive = get().flowNodes.some((n) => n.dragging || n.resizing);
      const flowNodes = changes.applyTo(get().flowNodes);
      set({ flowNodes });
      // Mouse drags report dragging: false once, at the end, and resizing works the same way.
      // Arrow keys report dragging: false on every press.
      const resizing = new Set<string>();
      let finished = false;
      for (const change of changes) {
        if (change.type !== 'dimensions') continue;
        if (change.resizing) resizing.add(change.id);
        else if (change.resizing === false) finished = true;
      }
      for (const change of changes) {
        if (change.type === 'position' && !change.dragging && !resizing.has(change.id)) {
          finished = true;
        }
      }
      if (!finished) return;
      const before = contentOf(get().diagram);
      const content = applyLayout(before, flowNodes);
      if (content !== before) commit(content, { key: wasActive ? undefined : 'nudge' });
    },

    onEdgesChange: (changes) => {
      const before = new Map(get().flowEdges.map((e) => [e.id, e]));
      set({
        flowEdges: changes
          .applyTo(get().flowEdges)
          .map((e) => (before.get(e.id)?.selected === e.selected ? e : withArrow(e))),
      });
    },

    addNode: (node) => {
      const nodes = [...get().diagram.nodes, node];
      // Selecting opens the details panel. A custom service needs that at once, for its name.
      const selection = { nodes: new Set([node.id]), edges: NONE };
      commit({ nodes }, node.serviceId === null ? { selection } : {});
    },

    connect: (edge) => {
      const { diagram } = get();
      const { source, target, sourceHandle, targetHandle } = edge;
      // A connection joins services. The pointer may also be over a box or a text.
      const isNode = (id: string) => diagram.nodes.some((n) => n.id === id);
      if (!isNode(source) || !isNode(target)) return;
      if (!canConnect(diagram.edges, edge)) return;
      const added: DiagramEdge = {
        id: newId(),
        source,
        target,
        // No keys with undefined values: they would not survive a JSON round trip.
        ...(sourceHandle && { sourceHandle }),
        ...(targetHandle && { targetHandle }),
        style: 'solid',
      };
      commit({ edges: [...diagram.edges, added] });
    },

    updateNode: (id, patch, textKey) =>
      commit(
        { nodes: get().diagram.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) },
        { key: textKey },
      ),

    updateEdge: (id, patch, textKey) =>
      commit(
        {
          edges: get().diagram.edges.map((e) => {
            if (e.id !== id) return e;
            const next = { ...e, ...patch };
            // Keep the saved shape clean: no label rather than an empty one.
            if (!next.label) delete next.label;
            return next;
          }),
        },
        { key: textKey },
      ),

    endTextEdit: () => {
      openEdit = null;
    },

    addShape: (shape) => {
      insert({ nodes: [], edges: [], shapes: [shape] });
      freshText = shape.type === 'text' ? shape.id : null;
    },

    setShapeText: (id, text) =>
      commit(
        { shapes: get().diagram.shapes.map((s) => (s.id === id ? { ...s, text } : s)) },
        { key: `text:${id}`, amend: id === freshText },
      ),

    finishShapeText: (id) => {
      const { diagram, past } = get();
      const fresh = id === freshText;
      freshText = null;
      const shape = diagram.shapes.find((s) => s.id === id);
      if (shape?.type === 'text' && shape.text.trim() === '') {
        const added = fresh ? past.at(-1) : undefined;
        if (added) {
          set({ past: past.slice(0, -1) });
          show(added);
        } else {
          commit(removeElements(diagram, new Set([id]), NONE), { key: `text:${id}` });
        }
      }
      openEdit = null;
    },

    growBox: (id, height) => {
      const content = contentOf(get().diagram);
      show({
        ...content,
        shapes: content.shapes.map((s) => (s.id === id && s.type === 'box' ? { ...s, height } : s)),
      });
    },

    restyleSelection: (patch) => {
      const { nodes } = selected();
      const { shapes } = get().diagram;
      const next = shapes.map((s) => (nodes.has(s.id) ? restyle(s, patch) : s));
      if (next.some((s, i) => s !== shapes[i])) commit({ shapes: next }, { amend: isFresh(nodes) });
    },

    orderSelection: (to) => {
      const { nodes } = selected();
      const { shapes } = get().diagram;
      const next = reorder(shapes, nodes, to);
      if (next.some((s, i) => s !== shapes[i])) commit({ shapes: next });
    },

    select: (nodeIds, edgeIds = []) => {
      const { diagram, flowNodes, flowEdges } = get();
      const selection = { nodes: new Set(nodeIds), edges: new Set(edgeIds) };
      // Keep live positions: build from the flow nodes, not from the saved model.
      set({
        flowNodes: flowNodes.map((n) =>
          (n.selected ?? false) === selection.nodes.has(n.id)
            ? n
            : { ...n, selected: selection.nodes.has(n.id) },
        ),
        flowEdges: toFlowEdges(diagram.edges, flowEdges, selection),
      });
    },

    deleteSelection: () => {
      const { nodes, edges } = selected();
      if (nodes.size + edges.size > 0) commit(removeElements(get().diagram, nodes, edges));
    },

    copy: () => {
      const { nodes } = selected();
      if (nodes.size > 0) clipboard = { content: pick(get().diagram, nodes), pastes: 0 };
    },

    paste: () => {
      if (!clipboard) return;
      clipboard.pastes += 1;
      insert(cloneContent(clipboard.content, clipboard.pastes * GRID * 2));
    },

    duplicate: () => {
      const { nodes } = selected();
      if (nodes.size > 0) insert(cloneContent(pick(get().diagram, nodes), GRID * 2));
    },

    undo: () => {
      const { past, future, diagram } = get();
      const previous = past.at(-1);
      if (!previous) return;
      openEdit = null;
      set({
        past: past.slice(0, -1),
        future: [contentOf(diagram), ...future],
      });
      show(previous);
    },

    redo: () => {
      const { past, future, diagram } = get();
      const next = future[0];
      if (!next) return;
      openEdit = null;
      set({
        past: [...past, contentOf(diagram)],
        future: future.slice(1),
      });
      show(next);
    },
  };
});

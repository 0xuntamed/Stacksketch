import type { EdgeChangeset, NodeChangeset } from '@xyflow/react';
import { create } from 'zustand';
import {
  canConnect,
  cloneContent,
  createDiagram,
  GRID,
  pick,
  removeElements,
  type Content,
} from '../model/diagram';
import {
  applyPositions,
  toFlowEdges,
  toFlowNodes,
  withArrow,
  type FlowEdge,
  type FlowNode,
  type Selection,
} from '../model/flow';
import { newId } from '../lib/id';
import type { Diagram, DiagramEdge, DiagramNode } from '../model/types';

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

  select: (nodeIds: Iterable<string>, edgeIds?: Iterable<string>) => void;
  deleteSelection: () => void;
  copy: () => void;
  paste: () => void;
  duplicate: () => void;
  undo: () => void;
  redo: () => void;
};

let openEdit: { key: string; at: number } | null = null;
let clipboard: { content: Content; pastes: number } | null = null;

export const useEditor = create<EditorState>()((set, get) => {
  /** Shows new content without touching the history. */
  const show = (content: Content, selection?: Selection) => {
    const { diagram, flowNodes, flowEdges } = get();
    set({
      diagram: { ...diagram, ...content, updatedAt: new Date().toISOString() },
      flowNodes: toFlowNodes(content.nodes, flowNodes, selection),
      flowEdges: toFlowEdges(content.edges, flowEdges, selection),
    });
  };

  /** Applies one edit as one undo step. */
  const commit = (
    content: Partial<Content>,
    options: { key?: string; selection?: Selection } = {},
  ) => {
    const { diagram, past } = get();
    const before = { nodes: diagram.nodes, edges: diagram.edges };
    const now = Date.now();
    const merge =
      options.key !== undefined &&
      openEdit?.key === options.key &&
      now - openEdit.at < TEXT_PAUSE_MS;
    openEdit = options.key === undefined ? null : { key: options.key, at: now };
    if (!merge) set({ past: [...past, before].slice(-HISTORY_LIMIT), future: [] });
    show({ ...before, ...content }, options.selection);
  };

  const insert = (content: Content) => {
    const { diagram } = get();
    commit(
      {
        nodes: [...diagram.nodes, ...content.nodes],
        edges: [...diagram.edges, ...content.edges],
      },
      { selection: { nodes: new Set(content.nodes.map((n) => n.id)), edges: NONE } },
    );
  };

  const selected = () => {
    const { flowNodes, flowEdges } = get();
    return {
      nodes: new Set(flowNodes.filter((n) => n.selected).map((n) => n.id)),
      edges: new Set(flowEdges.filter((e) => e.selected).map((e) => e.id)),
    };
  };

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
        flowNodes: toFlowNodes(diagram.nodes),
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
      const wasDragging = get().flowNodes.some((n) => n.dragging);
      const flowNodes = changes.applyTo(get().flowNodes);
      set({ flowNodes });
      // Mouse drags report dragging: false once, at the end. Arrow keys report it on every press.
      let finished = false;
      for (const change of changes) {
        if (change.type === 'position' && !change.dragging) finished = true;
      }
      if (!finished) return;
      const { diagram } = get();
      const nodes = applyPositions(diagram.nodes, flowNodes);
      if (nodes !== diagram.nodes) commit({ nodes }, { key: wasDragging ? undefined : 'nudge' });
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
        future: [{ nodes: diagram.nodes, edges: diagram.edges }, ...future],
      });
      show(previous);
    },

    redo: () => {
      const { past, future, diagram } = get();
      const next = future[0];
      if (!next) return;
      openEdit = null;
      set({
        past: [...past, { nodes: diagram.nodes, edges: diagram.edges }],
        future: future.slice(1),
      });
      show(next);
    },
  };
});

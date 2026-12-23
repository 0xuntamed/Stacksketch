import { NodeChangeset, type NodeChange } from '@xyflow/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDiagram, createNode } from '../model/diagram';
import type { FlowNode } from '../model/flow';
import { useEditor } from './editor';

const editor = () => useEditor.getState();
const change = (...changes: NodeChange<FlowNode>[]) =>
  editor().onNodesChange(new NodeChangeset<FlowNode>(changes));

function add(name: string, x = 0) {
  const node = createNode({ id: name, name }, { x, y: 0 });
  editor().addNode(node);
  return node.id;
}

beforeEach(() => editor().load(createDiagram()));

describe('undo and redo', () => {
  it('treats one drag as one step', () => {
    const id = add('a');
    const steps = editor().past.length;
    for (const x of [10, 20, 30]) {
      change({ id, type: 'position', position: { x, y: 0 }, dragging: true });
    }
    expect(editor().diagram.nodes[0]?.position.x).toBe(0); // not saved during the drag
    change({ id, type: 'position', position: { x: 32, y: 0 }, dragging: false });
    expect(editor().diagram.nodes[0]?.position.x).toBe(32);
    expect(editor().past.length).toBe(steps + 1);
    editor().undo();
    expect(editor().diagram.nodes[0]?.position.x).toBe(0);
    expect(editor().flowNodes[0]?.position.x).toBe(0);
    editor().redo();
    expect(editor().flowNodes[0]?.position.x).toBe(32);
  });

  it('keeps two drags in quick succession apart', () => {
    const id = add('a');
    const steps = editor().past.length;
    for (const x of [16, 32]) {
      change({ id, type: 'position', position: { x, y: 0 }, dragging: true });
      change({ id, type: 'position', position: { x, y: 0 }, dragging: false });
    }
    expect(editor().past.length).toBe(steps + 2);
  });

  it('merges continuous typing, and splits it by field, blur and pause', () => {
    vi.useFakeTimers();
    const id = add('a');
    const steps = () => editor().past.length;
    const start = steps();
    const type = (text: string, field: 'notes' | 'label' = 'notes') =>
      editor().updateNode(id, { [field]: text }, `${field}:${id}`);
    type('h');
    type('hi');
    expect(steps()).toBe(start + 1);
    type('x', 'label');
    expect(steps()).toBe(start + 2);
    editor().endTextEdit();
    type('xy', 'label');
    expect(steps()).toBe(start + 3);
    vi.advanceTimersByTime(5000);
    type('xyz', 'label');
    expect(steps()).toBe(start + 4);
    vi.useRealTimers();
  });

  it('clears redo after a new edit', () => {
    add('a');
    editor().undo();
    add('b');
    expect(editor().future).toEqual([]);
  });
});

describe('editing', () => {
  it('deletes the connections of a deleted node in one step', () => {
    const a = add('a');
    const b = add('b', 300);
    editor().connect({ source: a, target: b });
    editor().select([a]);
    editor().deleteSelection();
    expect(editor().diagram.nodes.map((n) => n.id)).toEqual([b]);
    expect(editor().diagram.edges).toEqual([]);
    editor().undo();
    expect(editor().diagram.nodes).toHaveLength(2);
    expect(editor().diagram.edges).toHaveLength(1);
  });

  it('duplicates nodes with their notes and the connections between them', () => {
    const a = add('a');
    const b = add('b', 300);
    editor().connect({ source: a, target: b, sourceHandle: 'right' });
    editor().updateNode(a, { notes: 'why' });
    editor().select([a, b]);
    editor().duplicate();
    const { nodes, edges } = editor().diagram;
    expect(nodes).toHaveLength(4);
    expect(edges).toHaveLength(2);
    const copy = nodes[2]!;
    expect(copy.notes).toBe('why');
    expect(edges[1]).toMatchObject({
      source: copy.id,
      target: nodes[3]!.id,
      sourceHandle: 'right',
    });
    // Each copy is independent.
    editor().updateNode(copy.id, { notes: 'other' });
    expect(editor().diagram.nodes[0]?.notes).toBe('why');
    // The copies are selected, not the originals.
    expect(
      editor()
        .flowNodes.filter((n) => n.selected)
        .map((n) => n.id),
    ).toEqual([copy.id, nodes[3]!.id]);
  });

  it('pastes into another diagram', () => {
    editor().select([add('a')]);
    editor().copy();
    editor().load(createDiagram());
    editor().paste();
    editor().paste();
    const [first, second] = editor().diagram.nodes;
    expect(first?.label).toBe('a');
    expect(second?.position).not.toEqual(first?.position);
  });

  it('refuses self connections and exact duplicates, and stores no undefined keys', () => {
    const a = add('a');
    const b = add('b', 300);
    editor().connect({ source: a, target: a });
    editor().connect({ source: a, target: b, sourceHandle: undefined });
    editor().connect({ source: a, target: b });
    expect(editor().diagram.edges).toHaveLength(1);
    expect(Object.keys(editor().diagram.edges[0]!)).toEqual(['id', 'source', 'target', 'style']);
    const { id } = editor().diagram.edges[0]!;
    editor().updateEdge(id, { label: 'HTTPS' });
    editor().updateEdge(id, { label: '' });
    expect(editor().diagram.edges[0]).not.toHaveProperty('label');
  });
});

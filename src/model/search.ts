import type { Diagram } from './types';

export type Match = {
  id: string;
  title: string;
  snippet?: string;
  position: { x: number; y: number };
};

/** Finds nodes by label and shapes by text, then nodes by notes. The snippet shows where. */
export function searchDiagram(
  { nodes, shapes }: Pick<Diagram, 'nodes' | 'shapes'>,
  query: string,
): Match[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const direct: Match[] = [];
  const byNotes: Match[] = [];
  for (const { id, label, notes: raw, position } of nodes) {
    const notes = oneLine(raw);
    const at = notes.toLowerCase().indexOf(needle);
    const snippet = at === -1 ? undefined : cut(notes, at, needle.length);
    const match = { id, title: label, snippet, position };
    if (label.toLowerCase().includes(needle)) direct.push(match);
    else if (snippet) byNotes.push(match);
  }
  for (const { id, text, position } of shapes) {
    const title = oneLine(text);
    if (title.toLowerCase().includes(needle)) direct.push({ id, title, position });
  }
  return [...direct, ...byNotes];
}

const oneLine = (text: string) => text.replace(/\s+/g, ' ');

function cut(text: string, at: number, length: number): string {
  const start = Math.max(0, at - 24);
  const end = Math.min(text.length, at + length + 40);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

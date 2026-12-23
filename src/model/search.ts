import type { DiagramNode } from './types';

export type Match = { node: DiagramNode; snippet?: string };

/** Finds nodes by label, then by notes. The snippet shows where the notes match. */
export function searchNodes(nodes: DiagramNode[], query: string): Match[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const byLabel: Match[] = [];
  const byNotes: Match[] = [];
  for (const node of nodes) {
    const notes = node.notes.replace(/\s+/g, ' ');
    const at = notes.toLowerCase().indexOf(needle);
    const snippet = at === -1 ? undefined : cut(notes, at, needle.length);
    if (node.label.toLowerCase().includes(needle)) byLabel.push({ node, snippet });
    else if (snippet) byNotes.push({ node, snippet });
  }
  return [...byLabel, ...byNotes];
}

function cut(text: string, at: number, length: number): string {
  const start = Math.max(0, at - 24);
  const end = Math.min(text.length, at + length + 40);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
}

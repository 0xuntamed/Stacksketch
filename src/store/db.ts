import Dexie, { type Table } from 'dexie';
import type { Diagram } from '../model/types';

type Row = {
  id: string;
  name: string;
  updatedAt: string;
  /** Goes up by one on every write. A tab may only write when it has seen the latest revision. */
  rev: number;
  diagram: Diagram;
};

export type Summary = { id: string; name: string; updatedAt: string };

export type WriteResult = { ok: true; rev: number } | { ok: false; reason: 'changed' | 'deleted' };

class Database extends Dexie {
  diagrams!: Table<Row, string>;
  constructor() {
    // The app's first name. With a new name, existing diagrams would seem to be gone.
    super('tech-diagrams');
    this.version(1).stores({ diagrams: 'id, [updatedAt+id+name]' });
  }
}

export const db = new Database();

/** Lists diagrams, newest first. Reads only the index, not the diagrams and their logos. */
export async function listDiagrams(): Promise<Summary[]> {
  const keys = await db.diagrams.orderBy('[updatedAt+id+name]').reverse().keys();
  return (keys as unknown as [string, string, string][]).map(([updatedAt, id, name]) => ({
    updatedAt,
    id,
    name,
  }));
}

/** The stored data is not validated here: see parseDiagram. */
export async function readDiagram(id: string): Promise<{ data: unknown; rev: number } | undefined> {
  const row = await db.diagrams.get(id);
  return row && { data: row.diagram, rev: row.rev };
}

/** Writes only if nobody else wrote since `baseRev`. Use 0 for a diagram that is not stored yet. */
export async function writeDiagram(diagram: Diagram, baseRev: number): Promise<WriteResult> {
  if (!db.isOpen()) await db.open(); // a failed open is not retried automatically
  return db.transaction('rw', db.diagrams, async (): Promise<WriteResult> => {
    const current = await db.diagrams.get(diagram.id);
    if ((current?.rev ?? 0) !== baseRev) {
      return { ok: false, reason: current ? 'changed' : 'deleted' };
    }
    const rev = baseRev + 1;
    const { id, name, updatedAt } = diagram;
    await db.diagrams.put({ id, name, updatedAt, rev, diagram });
    return { ok: true, rev };
  });
}

export async function deleteDiagram(id: string): Promise<void> {
  await db.diagrams.delete(id);
}

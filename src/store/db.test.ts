import 'fake-indexeddb/auto';
import { beforeEach, expect, it } from 'vitest';
import { createDiagram } from '../model/diagram';
import { db, deleteDiagram, listDiagrams, readDiagram, writeDiagram } from './db';

beforeEach(() => db.diagrams.clear());

it('refuses to overwrite a newer revision', async () => {
  const diagram = createDiagram('mine');
  expect(await writeDiagram(diagram, 0)).toEqual({ ok: true, rev: 1 });
  // Another tab, which also read revision 1, writes first.
  expect(await writeDiagram({ ...diagram, name: 'theirs' }, 1)).toEqual({ ok: true, rev: 2 });
  expect(await writeDiagram({ ...diagram, name: 'mine again' }, 1)).toEqual({
    ok: false,
    reason: 'changed',
  });
  expect((await readDiagram(diagram.id))?.data).toMatchObject({ name: 'theirs' });
});

it('reports a diagram that was deleted elsewhere', async () => {
  const diagram = createDiagram();
  await writeDiagram(diagram, 0);
  await deleteDiagram(diagram.id);
  expect(await writeDiagram(diagram, 1)).toEqual({ ok: false, reason: 'deleted' });
});

it('lists diagrams by last change, newest first', async () => {
  await writeDiagram({ ...createDiagram('old'), updatedAt: '2026-01-01T00:00:00.000Z' }, 0);
  await writeDiagram({ ...createDiagram('new'), updatedAt: '2026-02-01T00:00:00.000Z' }, 0);
  expect((await listDiagrams()).map((d) => d.name)).toEqual(['new', 'old']);
});

// Which diagram this tab has open, and how it gets saved.
import { create } from 'zustand';
import { readSetting, writeSetting } from '../lib/storage';
import { newId } from '../lib/id';
import { copyDiagram, createDiagram } from '../model/diagram';
import { parseDiagram } from '../model/schema';
import type { Diagram } from '../model/types';
import { deleteDiagram, listDiagrams, readDiagram, writeDiagram, type Summary } from './db';
import { useEditor } from './editor';

const SAVE_DELAY_MS = 500;
const LAST_OPEN = 'last-diagram';

export type SaveStatus = 'saving' | 'saved' | 'failed' | 'paused';

type Session = {
  ready: boolean;
  status: SaveStatus;
  /** Set when another tab saved or deleted this diagram. Saving stops until the user decides. */
  conflict: 'changed' | 'deleted' | null;
  openElsewhere: boolean;
  diagrams: Summary[];
  /** A problem to show the user, such as a stored diagram that could not be read. */
  notice: { title: string; details: string[] } | null;
};

export const useSession = create<Session>()(() => ({
  ready: false,
  status: 'saved',
  conflict: null,
  openElsewhere: false,
  diagrams: [],
  notice: null,
}));

const setSession = useSession.setState;
const currentDiagram = () => useEditor.getState().diagram;

/** The revision that this tab last read or wrote. 0 means the diagram is not stored yet. */
let rev = 0;
/** The exact object that storage holds. Anything else in the editor is unsaved. */
let stored: Diagram | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let queue: Promise<void> = Promise.resolve();
let lastSeen: Diagram | null = null;

export const hasUnsavedChanges = () => currentDiagram() !== stored;

// ---------------------------------------------------------------- saving

function scheduleSave() {
  if (useSession.getState().conflict) return;
  setSession({ status: 'saving' });
  clearTimeout(timer);
  timer = setTimeout(() => void saveNow(), SAVE_DELAY_MS);
}

/** Saves pending changes. Saves run one after another, so each one knows the latest revision. */
export function saveNow(): Promise<void> {
  clearTimeout(timer);
  queue = queue.then(save);
  return queue;
}

/** Call before leaving a diagram. Returns false when its changes could not be saved. */
export async function settle(): Promise<boolean> {
  await saveNow();
  return !hasUnsavedChanges();
}

async function save() {
  const diagram = currentDiagram();
  if (useSession.getState().conflict) return;
  if (diagram === stored) {
    setSession({ status: 'saved' });
    return;
  }
  setSession({ status: 'saving' });
  try {
    const result = await writeDiagram(diagram, rev);
    if (currentDiagram().id !== diagram.id) return; // the user opened another diagram meanwhile
    if (!result.ok) {
      setConflict(result.reason);
      return;
    }
    rev = result.rev;
    stored = diagram;
    if (currentDiagram() === diagram) setSession({ status: 'saved' });
    post({ type: 'saved', id: diagram.id, rev });
    void refreshList();
  } catch (error) {
    console.error('Save failed', error);
    setSession({ status: 'failed' });
  }
}

function setConflict(conflict: 'changed' | 'deleted') {
  clearTimeout(timer);
  setSession({ conflict, status: 'paused' });
}

export async function refreshList() {
  try {
    setSession({ diagrams: await listDiagrams() });
  } catch {
    // Storage is blocked. The save status already tells the user.
  }
}

// ---------------------------------------------------------------- opening

function show(diagram: Diagram, storedRev: number) {
  clearTimeout(timer);
  rev = storedRev;
  stored = storedRev > 0 ? diagram : null;
  setSession({ status: 'saved', conflict: null, openElsewhere: false });
  useEditor.getState().load(diagram);
  writeSetting(LAST_OPEN, diagram.id);
  post({ type: 'open', id: diagram.id });
}

/** Shows a diagram that is not stored yet, and stores it. */
export async function openNew(diagram: Diagram) {
  show(diagram, 0);
  await saveNow();
}

/** Opens a stored diagram. Damaged data stays in storage and the open diagram does not change. */
export async function openStored(id: string): Promise<boolean> {
  try {
    const row = await readDiagram(id);
    if (!row) return false;
    const result = parseDiagram(row.data);
    if (!result.ok) {
      setSession({
        notice: { title: 'This diagram is damaged and was not opened', details: result.problems },
      });
      return false;
    }
    show(result.diagram, row.rev);
    return true;
  } catch (error) {
    console.error('Open failed', error);
    return false;
  }
}

export async function start() {
  await refreshList();
  const last = readSetting(LAST_OPEN);
  const ids = useSession.getState().diagrams.map((d) => d.id);
  const candidates = last && ids.includes(last) ? [last, ...ids.filter((i) => i !== last)] : ids;
  let opened = false;
  for (const id of candidates) {
    opened = await openStored(id);
    if (opened) break;
  }
  if (!opened) await openNew(createDiagram());
  setSession({ ready: true });

  useEditor.subscribe((state) => {
    if (state.diagram !== stored && state.diagram !== lastSeen) scheduleSave();
    lastSeen = state.diagram;
  });
}

// ---------------------------------------------------------------- actions on diagrams

export const newDiagram = () => openNew(createDiagram());

/** Duplicates any diagram in the list and opens the copy. */
export async function duplicateDiagram(id: string) {
  if (id !== currentDiagram().id && !(await openStored(id))) return;
  await openNew(copyDiagram(currentDiagram()));
}

/** Opens an imported diagram. If its id already exists here, it becomes a copy with a new id. */
export async function importDiagram(diagram: Diagram) {
  const exists =
    diagram.id === currentDiagram().id ||
    (await readDiagram(diagram.id).then(
      (row) => row !== undefined,
      () => false, // storage is blocked, so there is nothing to overwrite
    ));
  await openNew(exists ? copyDiagram(diagram) : diagram);
}

export async function removeDiagram(id: string) {
  const isOpen = id === currentDiagram().id;
  if (isOpen) {
    clearTimeout(timer);
    await queue; // let a running save finish, so it does not store the diagram again
    clearTimeout(timer);
    stored = currentDiagram();
  }
  try {
    await deleteDiagram(id);
  } catch (error) {
    console.error('Delete failed', error);
    setSession({ notice: { title: 'The diagram could not be deleted', details: [] } });
    return;
  }
  post({ type: 'deleted', id });
  if (isOpen) await openNext();
  else await refreshList();
}

/** Opens the most recent diagram, or an empty one when there are none. */
export async function openNext() {
  await refreshList();
  for (const next of useSession.getState().diagrams) {
    if (await openStored(next.id)) return;
  }
  await newDiagram();
}

// ---------------------------------------------------------------- conflicts between tabs

/** Drops the changes in this tab and shows what the other tab saved. */
export async function loadNewest() {
  if (!(await openStored(currentDiagram().id))) setConflict('deleted');
}

/** Keeps the changes in this tab under a new id. The other tab's version stays as it is. */
export const keepAsCopy = () => openNew(copyDiagram(currentDiagram()));

type Message =
  | { type: 'open' | 'here' | 'close' | 'deleted'; id: string }
  | { type: 'saved'; id: string; rev: number };

const tab = newId();
const channel =
  typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('tech-diagrams');

function post(message: Message) {
  channel?.postMessage({ ...message, tab });
}

if (channel) {
  channel.onmessage = (event: MessageEvent<Message & { tab: string }>) => {
    const message = event.data;
    if (message.tab === tab) return;
    if (message.type === 'saved' || message.type === 'deleted') void refreshList();
    const sameDiagram = message.id === currentDiagram().id;
    if (message.type === 'open' || message.type === 'close') {
      // Another tab opened or left a diagram. Ask again who else has ours.
      if (message.type === 'open' && sameDiagram) {
        setSession({ openElsewhere: true });
        post({ type: 'here', id: message.id });
      } else if (useSession.getState().openElsewhere) {
        setSession({ openElsewhere: false });
        post({ type: 'open', id: currentDiagram().id });
      }
      return;
    }
    if (!sameDiagram) return;
    if (message.type === 'here') setSession({ openElsewhere: true });
    if (message.type === 'saved' && message.rev > rev) setConflict('changed');
    if (message.type === 'deleted') setConflict('deleted');
  };
}

window.addEventListener('pagehide', () => {
  void saveNow();
  post({ type: 'close', id: currentDiagram().id });
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) post({ type: 'open', id: currentDiagram().id });
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void saveNow();
});
window.addEventListener('beforeunload', (event) => {
  if (useSession.getState().ready && hasUnsavedChanges()) event.preventDefault();
});

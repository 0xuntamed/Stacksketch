import { useEditor } from '../store/editor';
import {
  duplicateDiagram,
  newDiagram,
  openStored,
  removeDiagram,
  useSession,
} from '../store/session';
import { ask } from './dialog';
import { CheckIcon, ChevronDownIcon, CopyIcon, PlusIcon, TrashIcon } from './icons';
import { leaveThen } from './leave';
import { Menu } from './Menu';

export function DiagramSwitcher({ readOnly }: { readOnly: boolean }) {
  const diagrams = useSession((s) => s.diagrams);
  const openId = useEditor((s) => s.diagram.id);

  const remove = async (id: string, name: string) => {
    const answer = await ask({
      title: `Delete "${name}"?`,
      body: 'This removes the diagram and its notes from this browser. You cannot undo it.',
      choices: [{ value: 'delete', label: 'Delete diagram', kind: 'danger' }],
    });
    if (answer === 'delete') await removeDiagram(id);
  };

  return (
    <Menu label={<ChevronDownIcon />} name="Switch diagram" className="btn-icon">
      {(close) => (
        <div className="w-80 max-w-[calc(100vw-2rem)]">
          <ul className="max-h-80 overflow-y-auto" aria-label="Diagrams">
            {diagrams.map((d) => (
              <li key={d.id} className="flex items-center rounded-md hover:bg-sunken">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px]"
                  aria-current={d.id === openId || undefined}
                  onClick={() => {
                    close();
                    if (d.id !== openId) void leaveThen(() => openStored(d.id));
                  }}
                >
                  <CheckIcon
                    className={`shrink-0 text-accent ${d.id === openId ? '' : 'invisible'}`}
                  />
                  <span className="min-w-0">
                    <span className="block truncate">{d.name || 'Untitled diagram'}</span>
                    <span className="block text-xs text-ink-soft">{formatDate(d.updatedAt)}</span>
                  </span>
                </button>
                {!readOnly && (
                  <>
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label={`Duplicate ${d.name}`}
                      title="Duplicate"
                      onClick={() => {
                        close();
                        void leaveThen(() => duplicateDiagram(d.id));
                      }}
                    >
                      <CopyIcon />
                    </button>
                    <button
                      type="button"
                      className="btn-icon hover:text-danger"
                      aria-label={`Delete ${d.name}`}
                      title="Delete"
                      onClick={() => {
                        close();
                        void remove(d.id, d.name);
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
          {!readOnly && (
            <div className="mt-1 border-t border-line pt-1">
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[13px] hover:bg-sunken"
                onClick={() => {
                  close();
                  void leaveThen(newDiagram);
                }}
              >
                <PlusIcon /> New diagram
              </button>
            </div>
          )}
        </div>
      )}
    </Menu>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

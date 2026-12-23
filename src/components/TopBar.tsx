import { useEditor } from '../store/editor';
import { usePrefs, type Theme } from '../store/prefs';
import { useSession, type SaveStatus } from '../store/session';
import { DiagramSwitcher } from './DiagramSwitcher';
import { ExportMenu, ImportButton } from './FileActions';
import { MonitorIcon, MoonIcon, RedoIcon, SunIcon, UndoIcon } from './icons';

const statusText: Record<SaveStatus, string> = {
  saving: 'Saving',
  saved: 'Saved',
  failed: 'Save failed',
  paused: 'Saving paused',
};

export function TopBar({ readOnly }: { readOnly: boolean }) {
  const status = useSession((s) => s.status);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-surface px-3">
      <DiagramName readOnly={readOnly} />
      <DiagramSwitcher readOnly={readOnly} />
      <span
        role="status"
        className={`ml-1 text-xs whitespace-nowrap ${status === 'failed' ? 'font-semibold text-danger' : 'text-ink-soft'}`}
      >
        {statusText[status]}
      </span>
      <div className="flex-1" />
      {!readOnly && (
        <>
          <button
            type="button"
            className="btn-icon"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={undo}
          >
            <UndoIcon />
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={redo}
          >
            <RedoIcon />
          </button>
          <span className="mx-1.5 h-5 w-px bg-line" />
          <ImportButton />
          <ExportMenu />
        </>
      )}
      <ThemeToggle />
    </header>
  );
}

function DiagramName({ readOnly }: { readOnly: boolean }) {
  const name = useEditor((s) => s.diagram.name);
  const rename = useEditor((s) => s.rename);
  if (readOnly) return <h1 className="min-w-0 truncate font-semibold">{name}</h1>;
  return (
    // The hidden copy of the name sets the width, so the field fits its text.
    <div className="grid max-w-96 min-w-0 font-semibold">
      <span
        className="invisible col-start-1 row-start-1 truncate px-2.5 whitespace-pre"
        aria-hidden="true"
      >
        {name || 'Untitled diagram'}
      </span>
      <input
        className="col-start-1 row-start-1 w-full min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 hover:border-line focus:border-line-strong"
        size={1}
        aria-label="Diagram name"
        value={name}
        placeholder="Untitled diagram"
        onChange={(e) => rename(e.target.value)}
        onBlur={(e) => e.target.value.trim() === '' && rename('Untitled diagram')}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </div>
  );
}

const themes: Record<Theme, { icon: typeof SunIcon; label: string; next: Theme }> = {
  system: { icon: MonitorIcon, label: 'same as the system', next: 'light' },
  light: { icon: SunIcon, label: 'light', next: 'dark' },
  dark: { icon: MoonIcon, label: 'dark', next: 'system' },
};

function ThemeToggle() {
  const theme = usePrefs((s) => s.theme);
  const setTheme = usePrefs((s) => s.setTheme);
  const { icon: Icon, label, next } = themes[theme];
  return (
    <button
      type="button"
      className="btn-icon"
      aria-label={`Theme: ${label}`}
      title={`Theme: ${label}`}
      onClick={() => setTheme(next)}
    >
      <Icon />
    </button>
  );
}

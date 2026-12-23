import { useEffect, type ReactNode } from 'react';
import { downloadJson } from '../lib/download';
import { useEditor } from '../store/editor';
import { keepAsCopy, loadNewest, openNext, saveNow, useSession } from '../store/session';
import { tell } from './dialog';
import { WarningIcon } from './icons';

/** Problems with saving that need a decision. They stay until the problem is gone. */
export function Banners() {
  const { status, conflict, openElsewhere, notice } = useSession();

  useEffect(() => {
    if (!notice) return;
    useSession.setState({ notice: null });
    void tell(notice.title, notice.details);
  }, [notice]);

  if (conflict === 'changed') {
    return (
      <Banner text="Another tab saved newer changes to this diagram. This tab stopped saving.">
        <button type="button" className="btn" onClick={() => void loadNewest()}>
          Load newest
        </button>
        <button type="button" className="btn" onClick={() => void keepAsCopy()}>
          Keep mine as a copy
        </button>
      </Banner>
    );
  }
  if (conflict === 'deleted') {
    return (
      <Banner text="Another tab deleted this diagram. This tab still has it in memory.">
        <button type="button" className="btn" onClick={() => void keepAsCopy()}>
          Keep mine as a copy
        </button>
        <button type="button" className="btn" onClick={() => void openNext()}>
          Close it
        </button>
      </Banner>
    );
  }
  if (status === 'failed') {
    return (
      <Banner text="Save failed. The browser's storage is full or blocked. Your diagram is only in this tab.">
        <button
          type="button"
          className="btn"
          onClick={() => downloadJson(useEditor.getState().diagram)}
        >
          Export JSON
        </button>
        <button type="button" className="btn" onClick={() => void saveNow()}>
          Try again
        </button>
      </Banner>
    );
  }
  if (openElsewhere) {
    return <Banner text="This diagram is also open in another tab. Edit it in only one of them." />;
  }
  return null;
}

function Banner({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-warn-bg px-4 py-1.5 text-[13px] text-warn-ink"
    >
      <WarningIcon className="shrink-0" />
      <span className="mr-2">{text}</span>
      {children}
    </div>
  );
}

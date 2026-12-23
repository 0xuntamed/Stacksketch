import { useEffect } from 'react';
import { useEditor } from '../store/editor';
import { editShape, setTool, useTools } from '../store/tools';
import { useSearchOpen } from './DiagramSearch';
import { LIBRARY_SEARCH_ID } from './Sidebar';

/** All canvas shortcuts. They never run while the user types in a field. */
export function useShortcuts(readOnly: boolean) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || isTyping(event.target)) return;
      if (run(event, readOnly)) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly]);
}

/** Returns true when it handled the key. */
function run(event: KeyboardEvent, readOnly: boolean): boolean {
  const editor = useEditor.getState();
  const key = event.key.toLowerCase();

  if (event.ctrlKey || event.metaKey) {
    if (key === 'f' && !event.shiftKey) {
      useSearchOpen.setState({ open: true });
      return true;
    }
    if (readOnly) return false;
    if (key === 'z') {
      if (event.shiftKey) editor.redo();
      else editor.undo();
      return true;
    }
    if (event.shiftKey) return false;
    if (key === 'd') {
      editor.duplicate();
      return true; // even with no selection, so the browser does not add a bookmark
    }
    if (key === 'v') {
      editor.paste();
      return true;
    }
    if (key === 'c') {
      // Let the browser copy text that the user selected, such as rendered notes.
      if (window.getSelection()?.toString()) return false;
      editor.copy();
      return true;
    }
    return false;
  }

  const { tool } = useTools.getState();
  if (key === 'escape' && tool !== 'select') {
    setTool('select');
    return true;
  }
  if (key === 'escape') {
    editor.select([]);
    return true;
  }
  if (readOnly) return false;
  if (key === 'v' || key === 'r' || key === 't') {
    setTool(key === 'v' ? 'select' : key === 'r' ? 'box' : 'text');
    return true;
  }
  if (key === 'enter' && !onControl(event.target)) {
    const selected = editor.flowNodes.filter((n) => n.selected);
    if (selected.length !== 1 || selected[0]?.type !== 'shape') return false;
    editShape(selected[0].id);
    return true;
  }
  if (key === '/') {
    const search = document.getElementById(LIBRARY_SEARCH_ID) as HTMLInputElement | null;
    search?.focus();
    search?.select();
    return true;
  }
  if (key === 'delete' || key === 'backspace') {
    editor.deleteSelection();
    return true;
  }
  return false;
}

/** Enter on a button or link belongs to that control. */
function onControl(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.closest('button, a, [role="button"]') !== null;
}

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest('input, textarea, select') !== null)
  );
}

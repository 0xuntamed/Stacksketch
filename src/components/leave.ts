import { downloadJson } from '../lib/download';
import { useEditor } from '../store/editor';
import { settle } from '../store/session';
import { ask } from './dialog';

/** Runs an action that replaces the open diagram, but never drops unsaved changes silently. */
export async function leaveThen(action: () => Promise<unknown>) {
  if (!(await settle())) {
    const { diagram } = useEditor.getState();
    const answer = await ask({
      title: `"${diagram.name}" has changes that are not saved`,
      body: 'If you continue, this tab loses them. Export the diagram first to keep them.',
      choices: [
        { value: 'continue', label: 'Continue without saving', kind: 'danger' },
        { value: 'export', label: 'Export JSON and continue', kind: 'primary' },
      ],
    });
    if (answer === null) return;
    if (answer === 'export') downloadJson(useEditor.getState().diagram);
  }
  await action();
}

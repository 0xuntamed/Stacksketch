import { useReactFlow } from '@xyflow/react';
import { useRef, useState } from 'react';
import { downloadBlob, downloadJson, fileName } from '../lib/download';
import { exportImage, type ImageFormat } from '../lib/exportImage';
import { notesToMarkdown } from '../model/notesMarkdown';
import { parseDiagram } from '../model/schema';
import { useEditor } from '../store/editor';
import { importDiagram } from '../store/session';
import { tell } from './dialog';
import { DownloadIcon, UploadIcon } from './icons';
import { leaveThen } from './leave';
import { serviceName } from './Logo';
import { Menu, MenuItem } from './Menu';

export function ImportButton() {
  const input = useRef<HTMLInputElement>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    const title = `"${file.name}" was not imported`;
    const unchanged = 'Nothing was changed.';
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch (error) {
      const reason =
        error instanceof SyntaxError
          ? `Not valid JSON: ${error.message}`
          : 'The file could not be read.';
      await tell(title, [reason], unchanged);
      return;
    }
    const result = parseDiagram(data);
    if (!result.ok) await tell(title, result.problems, unchanged);
    else await leaveThen(() => importDiagram(result.diagram));
  };

  return (
    <>
      <button
        type="button"
        className="btn"
        title="Import a diagram from a JSON file"
        onClick={() => input.current?.click()}
      >
        <UploadIcon /> Import
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="Diagram file"
        onChange={(e) => {
          void open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </>
  );
}

export function ExportMenu() {
  const { getNodes, getNodesBounds } = useReactFlow();
  const [busy, setBusy] = useState(false);
  const empty = useEditor((s) => s.diagram.nodes.length === 0);
  const hasNotes = useEditor((s) => s.diagram.nodes.some((n) => n.notes.trim() !== ''));

  const image = async (format: ImageFormat) => {
    setBusy(true);
    // A large diagram takes seconds and blocks the page, so let "Exporting…" appear first.
    await new Promise((resolve) => setTimeout(resolve, 50));
    try {
      const { diagram } = useEditor.getState();
      const blob = await exportImage(format, getNodesBounds(getNodes()));
      downloadBlob(blob, fileName(diagram, format));
    } catch (error) {
      console.error('Export failed', error);
      await tell('The image could not be exported', [
        error instanceof Error ? error.message : 'Unknown error',
      ]);
    } finally {
      setBusy(false);
    }
  };

  const notes = () => {
    const { diagram } = useEditor.getState();
    const markdown = notesToMarkdown(diagram, serviceName);
    downloadBlob(new Blob([markdown], { type: 'text/markdown' }), fileName(diagram, 'md'));
  };

  const items: { label: string; hint: string; disabled?: boolean; run: () => void }[] = [
    {
      label: 'PNG image',
      hint: 'The full diagram, to share',
      disabled: empty,
      run: () => void image('png'),
    },
    {
      label: 'SVG image',
      hint: 'Sharp at any size, for browsers',
      disabled: empty,
      run: () => void image('svg'),
    },
    {
      label: 'JSON file',
      hint: 'Can be imported again',
      run: () => downloadJson(useEditor.getState().diagram),
    },
    {
      label: 'Notes as Markdown',
      hint: 'One section per node with notes',
      disabled: !hasNotes,
      run: notes,
    },
  ];

  return (
    <Menu
      align="right"
      label={
        <>
          <DownloadIcon /> {busy ? 'Exporting…' : 'Export'}
        </>
      }
    >
      {(close) =>
        items.map(({ label, hint, disabled, run }) => (
          <MenuItem
            key={label}
            hint={hint}
            disabled={disabled || busy}
            onClick={() => {
              close();
              run();
            }}
          >
            {label}
          </MenuItem>
        ))
      }
    </Menu>
  );
}

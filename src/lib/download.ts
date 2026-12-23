import type { Diagram } from '../model/types';

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function fileName(diagram: Diagram, extension: string): string {
  const base = diagram.name
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 80);
  return `${base || 'diagram'}.${extension}`;
}

export function downloadJson(diagram: Diagram) {
  const json = JSON.stringify(diagram, null, 2);
  downloadBlob(new Blob([json], { type: 'application/json' }), fileName(diagram, 'json'));
}

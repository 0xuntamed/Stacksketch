// Image export, based on https://reactflow.dev/examples/misc/download-image.
// html-to-image stays at 1.11.11: the React Flow docs say later versions export images wrongly.
import { getViewportForBounds, type Rect } from '@xyflow/react';
import { toBlob, toSvg } from 'html-to-image';

const PADDING = 48;
/** Browsers refuse larger canvases. Chrome allows 16384 px per side, and Safari less area. */
const MAX_SIDE = 16_000;
const MAX_AREA = 120_000_000;

export type ImageFormat = 'png' | 'svg';

/** Renders the whole diagram, not only the visible area. */
export async function exportImage(format: ImageFormat, nodesBounds: Rect): Promise<Blob> {
  const viewport = document.querySelector<HTMLElement>('.react-flow__viewport');
  if (!viewport) throw new Error('The canvas is not ready.');
  await loadLogos(viewport);

  const bounds = withEdges(viewport, nodesBounds);
  const width = Math.ceil(bounds.width + PADDING * 2);
  const height = Math.ceil(bounds.height + PADDING * 2);
  const { x, y, zoom } = getViewportForBounds(bounds, width, height, 1, 1, `${PADDING}px`);
  const backgroundColor = getComputedStyle(document.documentElement)
    .getPropertyValue('--canvas')
    .trim();
  const options = {
    width,
    height,
    skipFonts: true, // the app only uses system fonts
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${x}px, ${y}px) scale(${zoom})`,
    },
    // Leave out what only helps to edit: connection dots, resize controls and grab areas.
    filter: (element: HTMLElement) =>
      !element.matches?.('.react-flow__handle, .react-flow__resize-control, [data-export-hidden]'),
  };

  // Hides the selection while the library copies the styles: see index.css.
  document.documentElement.classList.add('exporting');
  try {
    if (format === 'svg') {
      const url = await toSvg(viewport, options);
      const svg = decodeURIComponent(url.slice(url.indexOf(',') + 1));
      const background = `<rect width="100%" height="100%" fill="${backgroundColor}"/>`;
      return new Blob([svg.replace(/<svg[^>]*>/, (tag) => tag + background)], {
        type: 'image/svg+xml',
      });
    }
    const blob = await toBlob(viewport, {
      ...options,
      backgroundColor,
      pixelRatio: imageScale(width, height),
    });
    if (!blob) throw new Error('The browser could not create the image.');
    return blob;
  } finally {
    document.documentElement.classList.remove('exporting');
  }
}

/** 2x for sharp text, or less when the image would be too large for the browser. */
export function imageScale(width: number, height: number): number {
  return Math.min(2, MAX_SIDE / width, MAX_SIDE / height, Math.sqrt(MAX_AREA / (width * height)));
}

/** Connections and their labels can reach outside the box around the nodes. */
function withEdges(viewport: HTMLElement, nodes: Rect): Rect {
  let { x: left, y: top } = nodes;
  let right = left + nodes.width;
  let bottom = top + nodes.height;
  for (const edge of viewport.querySelectorAll<SVGGElement>('g.react-flow__edge')) {
    const box = edge.getBBox();
    left = Math.min(left, box.x);
    top = Math.min(top, box.y);
    right = Math.max(right, box.x + box.width);
    bottom = Math.max(bottom, box.y + box.height);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** html-to-image leaves out a logo it cannot load, and remembers that. Stop before it can. */
async function loadLogos(viewport: HTMLElement) {
  const urls = new Set([...viewport.querySelectorAll('img')].map((img) => img.src));
  await Promise.all(
    [...urls]
      .filter((url) => !url.startsWith('data:'))
      .map(async (url) => {
        const ok = await fetch(url).then(
          (r) => r.ok,
          () => false,
        );
        if (!ok) throw new Error(`A logo could not be loaded: ${url.split('/').at(-1)}`);
      }),
  );
}

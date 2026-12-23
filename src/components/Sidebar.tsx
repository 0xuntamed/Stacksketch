import { useReactFlow } from '@xyflow/react';
import type { KeyboardEvent } from 'react';
import { categories, services } from '../catalog/catalog';
import { DRAG_TYPE, nodeFromLibrary } from '../lib/dnd';
import { freePosition, snap } from '../model/diagram';
import type { Service } from '../model/types';
import { useEditor } from '../store/editor';
import { usePrefs } from '../store/prefs';
import { Logo } from './Logo';

export function Sidebar() {
  const place = usePlaceAtCenter();
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-surface" aria-label="Library">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {categories.map((category) => (
          <section key={category.id} aria-label={category.name}>
            <h2 className="px-2 pt-3 pb-1 text-xs font-semibold text-ink-soft">{category.name}</h2>
            {services
              .filter((s) => s.category === category.id)
              .map((s) => (
                <LibraryItem key={s.id} item={s.id} name={s.name} service={s} onPlace={place} />
              ))}
          </section>
        ))}
      </div>
    </aside>
  );
}

/** Adds a library item at the center of the visible canvas. */
export function usePlaceAtCenter() {
  const { screenToFlowPosition } = useReactFlow();
  return (item: string) => {
    const box = document.querySelector('.react-flow')?.getBoundingClientRect();
    if (!box) return;
    const center = screenToFlowPosition(
      { x: box.left + box.width / 2, y: box.top + box.height / 2 },
      { snapToGrid: false },
    );
    const node = nodeFromLibrary(item, center);
    if (!node) return;
    const { diagram, addNode } = useEditor.getState();
    const start = usePrefs.getState().snap ? snap(node.position) : node.position;
    addNode({ ...node, position: freePosition(diagram.nodes, start) });
  };
}

type ItemProps = {
  item: string;
  name: string;
  service?: Service;
  onPlace: (item: string) => void;
};

export function LibraryItem({ item, name, service, onPlace }: ItemProps) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !e.repeat) {
      e.preventDefault();
      onPlace(item);
    }
  };
  return (
    // A div, because Firefox does not start a drag from a <button>.
    <div
      role="button"
      tabIndex={0}
      draggable
      data-library-item={item}
      className="flex cursor-grab items-center gap-2 rounded-md px-1.5 py-0.5 text-[13px] hover:bg-sunken"
      title={`Drag ${name} onto the canvas, or press Enter to add it`}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, item);
        e.dataTransfer.effectAllowed = 'copy';
      }}
      onKeyDown={onKeyDown}
      // Screen readers activate with a click that has no pointer detail.
      onClick={(e) => e.detail === 0 && onPlace(item)}
    >
      <Logo service={service} name={name} size={30} />
      <span className="min-w-0 truncate">{name}</span>
    </div>
  );
}

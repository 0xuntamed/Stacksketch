import { useReactFlow } from '@xyflow/react';
import { useState, type KeyboardEvent } from 'react';
import { categories, findService, services } from '../catalog/catalog';
import { searchServices } from '../catalog/search';
import { CUSTOM_ITEM, DRAG_TYPE, nodeFromLibrary } from '../lib/dnd';
import { freePosition, snap } from '../model/diagram';
import { useEditor } from '../store/editor';
import { usePrefs } from '../store/prefs';
import { ChevronDownIcon, ChevronRightIcon, PlusIcon } from './icons';
import { Logo } from './Logo';

export const LIBRARY_SEARCH_ID = 'library-search';

export function Sidebar() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const place = usePlaceAtCenter();

  const inCategory = category ? services.filter((s) => s.category === category) : services;
  const searching = query.trim() !== '';
  const results = searching ? searchServices(inCategory, query) : [];

  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    setCollapsed(next);
  };

  return (
    <aside
      className="flex w-64 shrink-0 flex-col border-r border-line bg-surface"
      aria-label="Library"
      onKeyDown={moveFocus}
    >
      <div className="flex flex-col gap-2 border-b border-line p-3">
        <input
          id={LIBRARY_SEARCH_ID}
          type="search"
          className="field"
          aria-label="Search services"
          placeholder="Search services  ( / )"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="field"
          aria-label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <LibraryItem item={CUSTOM_ITEM} name="Custom service" onPlace={place} />
        {searching &&
          results.map((s) => <LibraryItem key={s.id} item={s.id} name={s.name} onPlace={place} />)}
        {searching && results.length === 0 && (
          <p className="px-2 py-3 text-[13px] text-ink-soft">
            No service matches "{query.trim()}". Add it as a custom service.
          </p>
        )}
        {!searching &&
          categories
            .filter((c) => !category || c.id === category)
            .map((c) => {
              const open = !collapsed.has(c.id);
              const Chevron = open ? ChevronDownIcon : ChevronRightIcon;
              return (
                <section key={c.id}>
                  <h2>
                    <button
                      type="button"
                      data-library-stop
                      aria-expanded={open}
                      className="mt-2 flex w-full items-center gap-1 rounded-md px-1 py-1 text-xs font-semibold text-ink-soft hover:text-ink"
                      onClick={() => toggle(c.id)}
                    >
                      <Chevron width={14} height={14} />
                      {c.name}
                    </button>
                  </h2>
                  {open &&
                    services
                      .filter((s) => s.category === c.id)
                      .map((s) => (
                        <LibraryItem key={s.id} item={s.id} name={s.name} onPlace={place} />
                      ))}
                </section>
              );
            })}
      </div>
    </aside>
  );
}

/** The up and down arrows move between the search box, categories and services. */
function moveFocus(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  if (event.target instanceof HTMLSelectElement) return;
  const stops = [
    ...event.currentTarget.querySelectorAll<HTMLElement>(
      `#${LIBRARY_SEARCH_ID}, [data-library-item], [data-library-stop]`,
    ),
  ];
  const index = stops.indexOf(document.activeElement as HTMLElement);
  const next = stops[index + (event.key === 'ArrowDown' ? 1 : -1)];
  if (index === -1 || !next) return;
  event.preventDefault();
  next.focus();
}

/** Adds a library item at the center of the visible canvas. */
function usePlaceAtCenter() {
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

type ItemProps = { item: string; name: string; onPlace: (item: string) => void };

function LibraryItem({ item, name, onPlace }: ItemProps) {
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
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || e.repeat) return;
        e.preventDefault();
        onPlace(item);
      }}
      // Screen readers activate with a click that has no pointer detail.
      onClick={(e) => e.detail === 0 && onPlace(item)}
    >
      {item === CUSTOM_ITEM ? (
        <span className="flex size-[30px] shrink-0 items-center justify-center rounded-lg border border-dashed border-line-strong text-ink-soft">
          <PlusIcon />
        </span>
      ) : (
        <Logo service={findService(item)} name={name} size={30} />
      )}
      <span className="min-w-0 truncate">{name}</span>
    </div>
  );
}

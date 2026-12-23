import { useReactFlow } from '@xyflow/react';
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { NODE_MIN_HEIGHT, NODE_WIDTH } from '../model/diagram';
import { searchNodes, type Match } from '../model/search';
import { useEditor } from '../store/editor';
import { CloseIcon, SearchIcon } from './icons';

export const useSearchOpen = create<{ open: boolean }>()(() => ({ open: false }));

/** Searches labels and notes in the open diagram, and moves the view to a result. */
export function DiagramSearch() {
  const open = useSearchOpen((s) => s.open);
  if (open) return <SearchBox />;
  return (
    <button
      type="button"
      className="btn absolute top-3 right-3 z-5"
      title="Search this diagram (Ctrl+F)"
      onClick={() => useSearchOpen.setState({ open: true })}
    >
      <SearchIcon /> Find
    </button>
  );
}

function SearchBox() {
  const nodes = useEditor((s) => s.diagram.nodes);
  const select = useEditor((s) => s.select);
  const { setCenter, getInternalNode, getZoom } = useReactFlow();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const matches = searchNodes(nodes, query);
  const current = Math.min(active, matches.length - 1);

  useEffect(() => {
    list.current?.children[current]?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const close = () => useSearchOpen.setState({ open: false });

  const go = (match: Match) => {
    const { id, position } = match.node;
    select([id]);
    // Wait until the details panel has taken its space, so the center is right.
    setTimeout(() => {
      const size = getInternalNode(id)?.measured;
      void setCenter(
        position.x + (size?.width ?? NODE_WIDTH) / 2,
        position.y + (size?.height ?? NODE_MIN_HEIGHT) / 2,
        { zoom: Math.max(getZoom(), 1), duration: 250 },
      );
    }, 60);
  };

  return (
    <div
      role="search"
      aria-label="This diagram"
      className="absolute top-3 right-3 z-5 w-72 max-w-[calc(100%-1.5rem)] rounded-lg border border-line bg-surface p-1.5 shadow-lg"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        close();
      }}
    >
      <div className="flex gap-1">
        <input
          type="text"
          className="field"
          aria-label="Search labels and notes"
          placeholder="Search labels and notes"
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive(Math.min(current + 1, matches.length - 1));
            else if (e.key === 'ArrowUp') setActive(Math.max(current - 1, 0));
            else if (e.key === 'Enter' && matches[current]) go(matches[current]);
            else return;
            e.preventDefault();
          }}
        />
        <button type="button" className="btn-icon" aria-label="Close search" onClick={close}>
          <CloseIcon />
        </button>
      </div>
      {query.trim() !== '' && (
        <p className="px-2 pt-1.5 text-xs text-ink-soft" role="status">
          {matches.length === 0
            ? 'No matches'
            : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`}
        </p>
      )}
      <ul ref={list} className="max-h-72 overflow-y-auto">
        {matches.map((match, i) => (
          <li key={match.node.id}>
            <button
              type="button"
              className={`mt-1 block w-full rounded-md px-2 py-1 text-left text-[13px] hover:bg-sunken ${i === current ? 'bg-sunken' : ''}`}
              onClick={() => {
                setActive(i);
                go(match);
              }}
            >
              <span className="block truncate font-medium">{match.node.label || 'No label'}</span>
              {match.snippet && (
                <span className="block truncate text-xs text-ink-soft">{match.snippet}</span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

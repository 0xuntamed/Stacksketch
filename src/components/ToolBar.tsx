import { setTool, useTools, type Tool } from '../store/tools';
import { PointerIcon, SquareIcon, TypeIcon } from './icons';

const tools: { tool: Tool; name: string; keyName: string; icon: typeof PointerIcon }[] = [
  { tool: 'select', name: 'Select', keyName: 'V', icon: PointerIcon },
  { tool: 'box', name: 'Box', keyName: 'R', icon: SquareIcon },
  { tool: 'text', name: 'Text', keyName: 'T', icon: TypeIcon },
];

export function ToolBar() {
  const active = useTools((s) => s.tool);
  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="absolute top-3 left-1/2 z-5 flex -translate-x-1/2 gap-0.5 rounded-lg border border-line bg-surface p-1 shadow-sm"
    >
      {tools.map(({ tool, name, keyName, icon: Icon }) => (
        <button
          key={tool}
          type="button"
          aria-label={name}
          aria-pressed={active === tool}
          title={`${name} (${keyName})`}
          className={`relative flex size-9 items-center justify-center rounded-md ${active === tool ? 'bg-accent-soft text-accent' : 'text-ink-soft hover:bg-sunken hover:text-ink'}`}
          onClick={() => setTool(tool)}
        >
          <Icon />
          <span className="absolute right-1 bottom-0.5 text-[9px] leading-none" aria-hidden="true">
            {keyName}
          </span>
        </button>
      ))}
    </div>
  );
}

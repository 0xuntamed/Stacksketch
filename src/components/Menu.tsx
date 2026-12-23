import { useEffect, useRef, useState, type ReactNode } from 'react';

type Props = {
  label: ReactNode;
  /** Accessible name of the button, when the label is not enough. */
  name?: string;
  className?: string;
  align?: 'left' | 'right';
  children: (close: () => void) => ReactNode;
};

/** A button that opens a small panel. Escape, an outside click, or leaving with Tab closes it. */
export function Menu({ label, name, className = 'btn', align = 'left', children }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // Capture: the canvas stops pointer events from bubbling.
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation();
        e.preventDefault();
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className={className}
        aria-expanded={open}
        aria-label={name}
        title={name}
        onClick={() => setOpen(!open)}
      >
        {label}
      </button>
      {open && (
        <div
          className={`absolute top-full z-20 mt-1.5 rounded-lg border border-line bg-surface p-1 shadow-lg ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  children,
  hint,
  disabled,
  onClick,
}: {
  children: ReactNode;
  hint?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="block w-full rounded-md px-2.5 py-1.5 text-left text-[13px] whitespace-nowrap hover:bg-sunken disabled:opacity-45 disabled:hover:bg-transparent"
      onClick={onClick}
    >
      {children}
      {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
    </button>
  );
}

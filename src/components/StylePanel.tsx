import type { ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  ALIGNS,
  COLORS,
  CORNERS,
  FILLS,
  FONT_SIZES,
  STROKE_STYLES,
  STROKE_WIDTHS,
  VERTICAL_ALIGNS,
  type ShapeStyle,
} from '../model/shapes';
import { useEditor } from '../store/editor';
import { useTools } from '../store/tools';
import {
  AlignBottomIcon,
  AlignCenterIcon,
  AlignLeftIcon,
  AlignMiddleIcon,
  AlignRightIcon,
  AlignTopIcon,
  CopyIcon,
  ToBackIcon,
  ToFrontIcon,
  TrashIcon,
} from './icons';

const alignIcons = { left: AlignLeftIcon, center: AlignCenterIcon, right: AlignRightIcon };
const verticalIcons = { top: AlignTopIcon, middle: AlignMiddleIcon, bottom: AlignBottomIcon };
const sizeNames = { 16: 'Small', 20: 'Medium', 28: 'Large', 36: 'Extra large' } as const;
const widthNames = { 1: 'Thin', 2: 'Medium', 4: 'Bold' } as const;

/** Colors and style of the selected shapes, or of the next one while a drawing tool is on. */
export function StylePanel() {
  const tool = useTools((s) => s.tool);
  const defaults = useTools((s) => s.style);
  const selectedIds = useEditor(
    useShallow((s) => s.flowNodes.filter((n) => n.type === 'shape' && n.selected).map((n) => n.id)),
  );
  const shapes = useEditor((s) => s.diagram.shapes);
  const { restyleSelection, orderSelection, duplicate, deleteSelection } = useEditor.getState();

  const drawing = tool !== 'select';
  const selected = drawing ? [] : shapes.filter((s) => selectedIds.includes(s.id));
  const firstBox = selected.find((s) => s.type === 'box');
  if (!drawing && selected.length === 0) return null;

  const showBox = drawing ? tool === 'box' : firstBox !== undefined;
  const style: ShapeStyle = { ...defaults, ...selected[0], ...firstBox };
  const change = (patch: Partial<ShapeStyle>) => {
    useTools.setState({ style: { ...defaults, ...patch } });
    if (!drawing) restyleSelection(patch);
  };

  return (
    <div
      role="group"
      aria-label="Shape style"
      className="absolute top-3 left-3 z-5 flex max-h-[calc(100%-9.5rem)] w-54 flex-col gap-3 overflow-y-auto rounded-lg border border-line bg-surface p-3 shadow-sm"
      // Keep the focus in the text field, so choosing a color does not end the editing.
      onMouseDown={(e) => e.preventDefault()}
    >
      <Section title={showBox ? 'Border and text' : 'Color'}>
        {COLORS.map((color) => (
          <Swatch
            key={color}
            name={color}
            value={`var(--shape-${color})`}
            active={style.color === color}
            onClick={() => change({ color })}
          />
        ))}
      </Section>
      {showBox && (
        <>
          <Section title="Background">
            {FILLS.map((fill) => (
              <Swatch
                key={fill}
                name={fill === 'none' ? 'no background' : fill}
                value={fill === 'none' ? undefined : `var(--fill-${fill})`}
                active={style.fill === fill}
                onClick={() => change({ fill })}
              />
            ))}
          </Section>
          <Section title="Border width">
            {STROKE_WIDTHS.map((strokeWidth) => (
              <Option
                key={strokeWidth}
                name={widthNames[strokeWidth]}
                active={style.strokeWidth === strokeWidth}
                onClick={() => change({ strokeWidth })}
              >
                <Line width={strokeWidth} />
              </Option>
            ))}
          </Section>
          <Section title="Border style">
            {STROKE_STYLES.map((strokeStyle) => (
              <Option
                key={strokeStyle}
                name={strokeStyle}
                active={style.strokeStyle === strokeStyle}
                onClick={() => change({ strokeStyle })}
              >
                <Line width={2} style={strokeStyle} />
              </Option>
            ))}
          </Section>
          <Section title="Corners">
            {CORNERS.map((corners) => (
              <Option
                key={corners}
                name={corners}
                active={style.corners === corners}
                onClick={() => change({ corners })}
              >
                <span
                  className="size-3.5 border-t-2 border-l-2 border-current"
                  style={{ borderTopLeftRadius: corners === 'round' ? 8 : 0 }}
                />
              </Option>
            ))}
          </Section>
        </>
      )}
      <Section title="Text size">
        {FONT_SIZES.map((fontSize) => (
          <Option
            key={fontSize}
            name={sizeNames[fontSize]}
            active={style.fontSize === fontSize}
            onClick={() => change({ fontSize })}
          >
            <span className="text-xs font-semibold">
              {{ 16: 'S', 20: 'M', 28: 'L', 36: 'XL' }[fontSize]}
            </span>
          </Option>
        ))}
      </Section>
      <Section title="Text align">
        {ALIGNS.map((align) => {
          const Icon = alignIcons[align];
          return (
            <Option
              key={align}
              name={align}
              active={style.align === align}
              onClick={() => change({ align })}
            >
              <Icon />
            </Option>
          );
        })}
        {showBox &&
          VERTICAL_ALIGNS.map((verticalAlign) => {
            const Icon = verticalIcons[verticalAlign];
            return (
              <Option
                key={verticalAlign}
                name={verticalAlign}
                active={style.verticalAlign === verticalAlign}
                onClick={() => change({ verticalAlign })}
              >
                <Icon />
              </Option>
            );
          })}
      </Section>
      {!drawing && (
        <Section title="Actions">
          <Option name="Send to back" onClick={() => orderSelection('back')}>
            <ToBackIcon />
          </Option>
          <Option name="Bring to front" onClick={() => orderSelection('front')}>
            <ToFrontIcon />
          </Option>
          <Option name="Duplicate" onClick={duplicate}>
            <CopyIcon />
          </Option>
          <Option name="Delete" onClick={deleteSelection}>
            <TrashIcon />
          </Option>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="mb-1 text-xs text-ink-soft">{title}</p>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

type ChoiceProps = { name: string; active?: boolean; onClick: () => void };

const title = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

function Swatch({ name, value, active, onClick }: ChoiceProps & { value?: string }) {
  return (
    <button
      type="button"
      aria-label={title(name)}
      aria-pressed={active}
      title={title(name)}
      className={`size-6 rounded-md border border-line-strong/50 ${value ? '' : 'swatch-none'} ${active ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''}`}
      style={{ background: value }}
      onClick={onClick}
    />
  );
}

function Option({ name, active, onClick, children }: ChoiceProps & { children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={title(name)}
      aria-pressed={active}
      title={title(name)}
      className={`flex size-7 items-center justify-center rounded-md ${active ? 'bg-accent-soft text-accent' : 'bg-sunken text-ink hover:text-accent'}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function Line({ width, style = 'solid' }: { width: number; style?: ShapeStyle['strokeStyle'] }) {
  return (
    <span className="w-4 border-current" style={{ borderTopWidth: width, borderTopStyle: style }} />
  );
}

import { NodeResizeControl, NodeResizer, type NodeProps } from '@xyflow/react';
import { memo, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { GRID } from '../model/diagram';
import type { ShapeFlowNode } from '../model/flow';
import { LINE_HEIGHT, MIN_BOX } from '../model/shapes';
import type { DiagramShape } from '../model/types';
import { useEditor } from '../store/editor';
import { editShape, useTools } from '../store/tools';

const PADDING = 10;
const justify = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;

export const ShapeNode = memo(function ShapeNode({
  id,
  data,
  selected,
  draggable,
}: NodeProps<ShapeFlowNode>) {
  const { shape } = data;
  const editing = useTools((s) => s.editingId === id) && selected && draggable;
  const growBox = useEditor((s) => s.growBox);
  const textRef = useRef<HTMLDivElement>(null);
  const isBox = shape.type === 'box';
  const boxHeight = isBox ? shape.height : 0;
  const frame = isBox ? (PADDING + shape.strokeWidth) * 2 : 0;

  // A box grows with its text. Only while the user works on it, so opening a file changes nothing.
  useLayoutEffect(() => {
    if (!isBox || !selected || !draggable || !textRef.current) return;
    const needed = textRef.current.offsetHeight + frame;
    if (shape.text && needed > boxHeight) growBox(id, Math.ceil(needed / GRID) * GRID);
  });

  const style: CSSProperties = {
    color: `var(--shape-${shape.color})`,
    fontSize: shape.fontSize,
    lineHeight: LINE_HEIGHT,
    textAlign: shape.align,
  };
  const wraps = isBox || shape.width !== undefined;
  const text = <ShapeText ref={textRef} shape={shape} editing={editing} wraps={wraps} />;

  if (!isBox) {
    return (
      <div style={style} onDoubleClick={() => draggable && editShape(id)}>
        {text}
        {selected && draggable && (
          <>
            <div
              className="pointer-events-none absolute -inset-1 rounded border border-accent opacity-60"
              data-export-hidden
            />
            {(['left', 'right'] as const).map((side) => (
              <NodeResizeControl
                key={side}
                position={side}
                resizeDirection="horizontal"
                minWidth={MIN_BOX}
                className="shape-handle"
              />
            ))}
          </>
        )}
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full flex-col"
      style={{
        ...style,
        justifyContent: justify[shape.verticalAlign],
        padding: PADDING,
        background: shape.fill === 'none' ? undefined : `var(--fill-${shape.fill})`,
        border: `${shape.strokeWidth}px ${shape.strokeStyle} currentColor`,
        borderRadius: shape.corners === 'round' ? 12 : 0,
      }}
      onDoubleClick={() => draggable && editShape(id)}
    >
      {text}
      {/* An empty box is hollow: only its border and text react, so you can work inside it. */}
      {[
        'inset-x-0 -top-2 h-4',
        'inset-x-0 -bottom-2 h-4',
        'inset-y-0 -left-2 w-4',
        'inset-y-0 -right-2 w-4',
      ].map((edge) => (
        <div key={edge} className={`pointer-events-auto absolute ${edge}`} data-export-hidden />
      ))}
      {selected && draggable && (
        <NodeResizer
          minWidth={MIN_BOX}
          minHeight={MIN_BOX}
          handleClassName="shape-handle"
          lineClassName="shape-line"
        />
      )}
    </div>
  );
});

type TextProps = {
  ref: React.Ref<HTMLDivElement>;
  shape: DiagramShape;
  editing: boolean;
  wraps: boolean;
};

/** The text, or a field on top of an invisible copy of it, so the field always fits its text. */
function ShapeText({ ref, shape, editing, wraps }: TextProps) {
  const setShapeText = useEditor((s) => s.setShapeText);
  const finishShapeText = useEditor((s) => s.finishShapeText);
  const { id, text } = shape;
  const flow = wraps ? 'whitespace-pre-wrap wrap-anywhere' : 'whitespace-pre';
  const placeholder = shape.type === 'text' ? 'Text' : '';

  if (!editing) {
    return (
      <div ref={ref} className={`${flow} ${text ? 'pointer-events-auto' : ''}`}>
        {text}
      </div>
    );
  }
  return (
    <div ref={ref} className="grid">
      <div className={`invisible col-start-1 row-start-1 min-w-2 ${flow}`} aria-hidden="true">
        {/* A trailing line break needs something after it to take up space. */}
        {`${text || placeholder}\u200b`}
      </div>
      <textarea
        autoFocus
        cols={1}
        rows={1}
        className={`nodrag nopan nowheel pointer-events-auto col-start-1 row-start-1 block size-full resize-none overflow-hidden bg-transparent outline-none ${flow}`}
        style={{ textAlign: 'inherit' }}
        aria-label={shape.type === 'box' ? 'Box text' : 'Text'}
        placeholder={placeholder}
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setShapeText(id, e.target.value)}
        onBlur={() => {
          editShape(null);
          finishShapeText(id);
        }}
        onKeyDown={(e) => {
          // Keep Delete, arrows and letters away from the canvas while typing.
          e.stopPropagation();
          if (e.key === 'Escape') e.currentTarget.blur();
        }}
      />
    </div>
  );
}

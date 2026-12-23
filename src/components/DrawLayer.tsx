import { useReactFlow } from '@xyflow/react';
import { useState, type PointerEvent } from 'react';
import { createBox, createText, DEFAULT_BOX } from '../model/shapes';
import { useEditor } from '../store/editor';
import { usePrefs } from '../store/prefs';
import { editShape, setTool, useTools } from '../store/tools';

type Point = { x: number; y: number };
/** Shorter drags count as a click. */
const CLICK_DISTANCE = 6;

/** Covers the canvas while the box or text tool is on, and turns a drag or a click into a shape. */
export function DrawLayer() {
  const tool = useTools((s) => s.tool);
  const style = useTools((s) => s.style);
  const { screenToFlowPosition } = useReactFlow();
  const [drag, setDrag] = useState<{ from: Point; to: Point } | null>(null);
  if (tool === 'select') return null;

  const point = (e: PointerEvent) => ({ x: e.clientX, y: e.clientY });

  const finish = (from: Point, to: Point) => {
    const isClick = Math.hypot(to.x - from.x, to.y - from.y) < CLICK_DISTANCE;
    const options = { snapToGrid: usePrefs.getState().snap };
    const a = screenToFlowPosition(
      { x: Math.min(from.x, to.x), y: Math.min(from.y, to.y) },
      options,
    );
    const b = screenToFlowPosition(
      { x: Math.max(from.x, to.x), y: Math.max(from.y, to.y) },
      options,
    );
    const size = isClick ? DEFAULT_BOX : { width: b.x - a.x, height: b.y - a.y };
    const { addShape } = useEditor.getState();
    if (tool === 'box') {
      addShape(createBox(style, { ...a, ...size }));
    } else {
      const wide = !isClick && size.width >= 48;
      const shape = createText(style, a, wide ? size.width : undefined);
      addShape(shape);
      editShape(shape.id);
    }
    setTool('select');
  };

  const box = (() => {
    if (!drag) return undefined;
    const canvas = document.querySelector('.react-flow')?.getBoundingClientRect();
    return {
      left: Math.min(drag.from.x, drag.to.x) - (canvas?.left ?? 0),
      top: Math.min(drag.from.y, drag.to.y) - (canvas?.top ?? 0),
      width: Math.abs(drag.to.x - drag.from.x),
      height: Math.abs(drag.to.y - drag.from.y),
    };
  })();

  return (
    <div
      data-testid="draw-layer"
      className={`absolute inset-0 z-4 touch-none ${tool === 'box' ? 'cursor-crosshair' : 'cursor-text'}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag({ from: point(e), to: point(e) });
      }}
      onPointerMove={(e) => drag && setDrag({ ...drag, to: point(e) })}
      onPointerUp={(e) => {
        setDrag(null);
        if (drag) finish(drag.from, point(e));
      }}
      onPointerCancel={() => setDrag(null)}
      // Zooming still works while a tool is on.
      onWheel={(e) =>
        document
          .querySelector('.react-flow__pane')
          ?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent))
      }
    >
      {box && <div className="absolute border border-dashed border-accent" style={box} />}
    </div>
  );
}

import { newId } from '../lib/id';
import type { BoxShape, DiagramShape, TextShape } from './types';

// Colors are saved by name. Each theme has its own readable value for a name: see index.css.
export const COLORS = [
  'ink',
  'gray',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
] as const;
export const FILLS = [
  'none',
  'paper',
  'gray',
  'red',
  'orange',
  'yellow',
  'green',
  'blue',
  'violet',
] as const;
export const STROKE_WIDTHS = [1, 2, 4] as const;
export const STROKE_STYLES = ['solid', 'dashed', 'dotted'] as const;
export const CORNERS = ['round', 'sharp'] as const;
export const FONT_SIZES = [16, 20, 28, 36] as const;
export const ALIGNS = ['left', 'center', 'right'] as const;
export const VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const;

export const MIN_BOX = 32;
export const DEFAULT_BOX = { width: 208, height: 128 };
export const LINE_HEIGHT = 1.3;

/** The look of a shape. A box uses all of it, and a text only the first three. */
export type ShapeStyle = Pick<
  BoxShape,
  | 'color'
  | 'fontSize'
  | 'align'
  | 'fill'
  | 'strokeWidth'
  | 'strokeStyle'
  | 'corners'
  | 'verticalAlign'
>;

export const DEFAULT_STYLE: ShapeStyle = {
  color: 'ink',
  fontSize: 20,
  align: 'center',
  fill: 'none',
  strokeWidth: 2,
  strokeStyle: 'solid',
  corners: 'round',
  verticalAlign: 'middle',
};

type Point = { x: number; y: number };

export function createBox(
  style: ShapeStyle,
  rect: Point & { width: number; height: number },
): BoxShape {
  const { x, y, width, height } = rect;
  return {
    id: newId(),
    type: 'box',
    text: '',
    position: { x, y },
    width: Math.max(width, MIN_BOX),
    height: Math.max(height, MIN_BOX),
    ...style,
  };
}

/** Without a width, a text is as wide as its longest line. */
export function createText(style: ShapeStyle, position: Point, width?: number): TextShape {
  return {
    id: newId(),
    type: 'text',
    text: '',
    position,
    ...(width !== undefined && { width }),
    color: style.color,
    fontSize: style.fontSize,
    align: width === undefined ? 'left' : style.align,
  };
}

/** Applies the parts of a style that the shape has. Unchanged shapes keep their identity. */
export function restyle(shape: DiagramShape, patch: Partial<ShapeStyle>): DiagramShape {
  const known = Object.entries(patch).filter(
    ([key, value]) => key in shape && shape[key as keyof DiagramShape] !== value,
  );
  return known.length > 0 ? ({ ...shape, ...Object.fromEntries(known) } as DiagramShape) : shape;
}

/** Moves shapes behind or in front of the other shapes. The list is in drawing order. */
export function reorder(
  shapes: DiagramShape[],
  ids: ReadonlySet<string>,
  to: 'front' | 'back',
): DiagramShape[] {
  const moved = shapes.filter((s) => ids.has(s.id));
  const rest = shapes.filter((s) => !ids.has(s.id));
  return to === 'front' ? [...rest, ...moved] : [...moved, ...rest];
}

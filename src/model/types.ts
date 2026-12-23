// The saved data model. It is separate from React Flow's types: see flow.ts for the conversion.

import type {
  ALIGNS,
  COLORS,
  CORNERS,
  FILLS,
  FONT_SIZES,
  STROKE_STYLES,
  STROKE_WIDTHS,
  VERTICAL_ALIGNS,
} from './shapes';

export type Service = {
  /** Stable and kebab-case. Never rename or reuse an id, because saved diagrams depend on it. */
  id: string;
  name: string;
  /** Id of a category in categories.json. */
  category: string;
  aliases: string[];
  /** Paths inside /public. */
  logo: { light: string; dark?: string };
  website: string;
};

export type Category = { id: string; name: string };

export type NodeLink = { title: string; url: string };

export type CustomService = { name: string; logoDataUrl?: string };

export type DiagramNode = {
  id: string;
  /** null for a custom service. */
  serviceId: string | null;
  custom?: CustomService;
  label: string;
  /** Markdown. */
  notes: string;
  links: NodeLink[];
  position: { x: number; y: number };
};

export type EdgeStyle = 'solid' | 'dashed';

export type DiagramEdge = {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  label?: string;
  style: EdgeStyle;
};

type ShapeBase = {
  id: string;
  /** Plain text. Line breaks are kept. */
  text: string;
  position: { x: number; y: number };
  color: (typeof COLORS)[number];
  fontSize: (typeof FONT_SIZES)[number];
  align: (typeof ALIGNS)[number];
};

/** A rectangle with text inside. */
export type BoxShape = ShapeBase & {
  type: 'box';
  width: number;
  height: number;
  fill: (typeof FILLS)[number];
  strokeWidth: (typeof STROKE_WIDTHS)[number];
  strokeStyle: (typeof STROKE_STYLES)[number];
  corners: (typeof CORNERS)[number];
  verticalAlign: (typeof VERTICAL_ALIGNS)[number];
};

/** Text on the canvas. It wraps when it has a width. */
export type TextShape = ShapeBase & { type: 'text'; width?: number };

export type DiagramShape = BoxShape | TextShape;

export type Diagram = {
  schemaVersion: 1;
  id: string;
  name: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** Boxes and text, in drawing order. Files from before this feature do not have it. */
  shapes: DiagramShape[];
  createdAt: string;
  updatedAt: string;
};

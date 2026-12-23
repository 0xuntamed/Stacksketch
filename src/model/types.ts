// The saved data model. It is separate from React Flow's types: see flow.ts for the conversion.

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

export type Diagram = {
  schemaVersion: 1;
  id: string;
  name: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  createdAt: string;
  updatedAt: string;
};

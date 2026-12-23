import { z } from 'zod';
import { isLogoDataUrl } from '../lib/logoFile';
import type { Diagram } from './types';

const id = z.string().min(1, 'must not be empty');

const nodeSchema = z.object({
  id,
  serviceId: z.string().nullable(),
  custom: z
    .object({
      name: z.string(),
      logoDataUrl: z
        .string()
        .refine(isLogoDataUrl, 'must be an embedded PNG or SVG of up to 200 KB')
        .optional(),
    })
    .optional(),
  label: z.string(),
  notes: z.string(),
  // Unsafe URLs are kept as text. The app only makes http, https and mailto links clickable.
  links: z.array(z.object({ title: z.string(), url: z.string() })),
  position: z.object({ x: z.number(), y: z.number() }),
});

const edgeSchema = z.object({
  id,
  source: id,
  target: id,
  sourceHandle: z.string().optional(),
  targetHandle: z.string().optional(),
  label: z.string().optional(),
  style: z.enum(['solid', 'dashed']),
});

const diagramSchema: z.ZodType<Diagram> = z
  .object({
    schemaVersion: z.literal(1),
    id,
    name: z.string(),
    nodes: z.array(nodeSchema),
    edges: z.array(edgeSchema),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  })
  .superRefine((diagram, ctx) => {
    const problem = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    const nodeIds = new Set<string>();
    diagram.nodes.forEach((n, i) => {
      if (nodeIds.has(n.id)) problem(['nodes', i, 'id'], `"${n.id}" is used twice`);
      nodeIds.add(n.id);
    });
    const edgeIds = new Set<string>();
    diagram.edges.forEach((e, i) => {
      if (edgeIds.has(e.id)) problem(['edges', i, 'id'], `"${e.id}" is used twice`);
      edgeIds.add(e.id);
      for (const end of ['source', 'target'] as const) {
        if (!nodeIds.has(e[end])) problem(['edges', i, end], `no node has the id "${e[end]}"`);
      }
    });
  });

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; problems: string[] };

const MAX_PROBLEMS = 5;

/** Validates imported or stored data. It never changes the data to make it fit. */
export function parseDiagram(data: unknown): ParseResult {
  if (typeof data !== 'object' || data === null || !('schemaVersion' in data)) {
    return { ok: false, problems: ['This is not a tech diagram file.'] };
  }
  if (typeof data.schemaVersion === 'number' && data.schemaVersion > 1) {
    return {
      ok: false,
      problems: [`This file needs a newer version of the app (file format ${data.schemaVersion}).`],
    };
  }
  const result = diagramSchema.safeParse(data);
  if (result.success) return { ok: true, diagram: result.data };
  const all = result.error.issues.map((issue) => `${where(issue.path)}: ${issue.message}`);
  const problems = all.slice(0, MAX_PROBLEMS);
  if (all.length > MAX_PROBLEMS) problems.push(`and ${all.length - MAX_PROBLEMS} more problems`);
  return { ok: false, problems };
}

/** Turns ["nodes", 3, "label"] into "nodes[3].label". */
function where(path: readonly PropertyKey[]): string {
  return path.reduce<string>(
    (text, key) =>
      typeof key === 'number' ? `${text}[${key}]` : `${text && `${text}.`}${String(key)}`,
    '',
  );
}

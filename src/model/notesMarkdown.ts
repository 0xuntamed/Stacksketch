import { safeUrl } from '../lib/url';
import type { Diagram, DiagramNode, NodeLink } from './types';

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

/** One Markdown file with a section for each node that has notes. */
export function notesToMarkdown(
  diagram: Diagram,
  serviceName: (node: DiagramNode) => string,
): string {
  const sections = diagram.nodes
    .filter((node) => node.notes.trim() !== '')
    .map((node) => {
      const service = oneLine(serviceName(node));
      const label = oneLine(node.label) || service;
      const parts = [`## ${label}`];
      if (service !== label) parts.push(`Service: ${service}`);
      parts.push(node.notes.trim());
      const links = node.links.filter((l) => l.url.trim() !== '').map(linkLine);
      if (links.length > 0) parts.push(`Links:\n\n${links.join('\n')}`);
      return parts.join('\n\n');
    });
  return `${[`# ${oneLine(diagram.name)}`, ...sections].join('\n\n')}\n`;
}

function linkLine({ title, url }: NodeLink): string {
  const href = safeUrl(url);
  const text = oneLine(title || url).replace(/[[\]\\]/g, '\\$&');
  return href ? `- [${text}](<${href}>)` : `- ${text}`;
}

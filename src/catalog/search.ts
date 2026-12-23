import type { Service } from '../model/types';

const simplify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Lower is better. undefined means no match. */
function rank(text: string, raw: string, simple: string): number | undefined {
  const lower = text.toLowerCase();
  if (lower === raw) return 0;
  if (lower.startsWith(raw)) return 1;
  if (lower.split(/[\s/.-]+/).some((word) => word.startsWith(raw))) return 2;
  // "nextjs" finds "Next.js", and "route53" finds "Route 53".
  if (simple.length > 1 && simplify(text).startsWith(simple)) return 2;
  if (raw.length > 1 && lower.includes(raw)) return 3;
  return undefined;
}

/** Finds services by name and alias, best match first. An empty query returns them all. */
export function searchServices(services: Service[], query: string): Service[] {
  const raw = query.trim().toLowerCase();
  if (!raw) return services;
  const simple = simplify(raw);
  return services
    .flatMap((service) => {
      const ranks = [service.name, ...service.aliases]
        .map((text) => rank(text, raw, simple))
        .filter((r) => r !== undefined);
      return ranks.length > 0 ? [{ service, best: Math.min(...ranks) }] : [];
    })
    .sort((a, b) => a.best - b.best)
    .map((r) => r.service);
}

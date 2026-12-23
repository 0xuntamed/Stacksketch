import type { Category, Service } from '../model/types';
import categoriesJson from './categories.json';
import servicesJson from './services.json';

export const categories: Category[] = categoriesJson;
export const services: Service[] = servicesJson;

const byId = new Map(services.map((s) => [s.id, s]));

export function findService(id: string | null): Service | undefined {
  return id === null ? undefined : byId.get(id);
}

/** Logos live in /public, next to index.html. */
export function logoUrl(path: string): string {
  return import.meta.env.BASE_URL + path;
}

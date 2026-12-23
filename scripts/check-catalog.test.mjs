import { expect, it } from 'vitest';
import { checkCatalog } from './check-catalog.mjs';

const service = {
  id: 'a',
  name: 'A',
  category: 'db',
  aliases: [],
  logo: { light: 'logos/a.svg' },
  website: 'https://a.io',
};
const valid = {
  categories: [{ id: 'db', name: 'Databases' }],
  services: [service],
  files: ['logos/a.svg'],
};

it('accepts a valid catalog', () => expect(checkCatalog(valid)).toEqual([]));

it.each([
  ['a duplicate id', { services: [service, service] }, 'a: duplicate id'],
  ['an unknown category', { services: [{ ...service, category: 'x' }] }, 'a: unknown category "x"'],
  ['a missing logo', { files: [] }, 'a: missing logo file public/logos/a.svg'],
  [
    'a missing dark logo',
    { services: [{ ...service, logo: { light: 'logos/a.svg', dark: 'logos/a-dark.svg' } }] },
    'a: missing logo file public/logos/a-dark.svg',
  ],
  [
    'an id that is not kebab-case',
    { services: [{ ...service, id: 'A b' }] },
    'A b: the id must be kebab-case',
  ],
])('reports %s', (_name, change, problem) =>
  expect(checkCatalog({ ...valid, ...change })).toContain(problem),
);

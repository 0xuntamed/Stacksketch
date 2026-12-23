/** Around 4000 levels, drawing an SVG crashes the browser tab. Real logos have fewer than 20. */
const MAX_DEPTH = 200;
/** How many elements all <use> copies may add up to. Copies of copies grow very fast. */
const MAX_COPIES = 5000;

// These patterns read each part of a file once, also when it is broken. So a tag stops at the next
// "<", which XML does not allow inside of a tag, and an unclosed comment runs to the end.
const TAG = /<(\/?)([^\s<>/!?"']+)(?=[\s/>])((?:"[^"<]*"|'[^'<]*'|[^<>"'])*)>/g;
const NOT_MARKUP = /<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<\?[\s\S]*?(?:\?>|$)/g;
const ENTITY_WITH_MARKUP = /<!ENTITY[^"'<>]*(?:"[^"<&%]*|'[^'<&%]*)[<&%]/;

/**
 * A few KB of SVG can crash or freeze the tab, also through <img>. In a saved diagram, that would
 * happen again each time the app opens. This finds such files without drawing them.
 */
export function isTooComplexSvg(source: string): boolean {
  if (ENTITY_WITH_MARKUP.test(source)) return true;
  const open: (string | undefined)[] = [];
  /** For each id, the ids that <use> copies inside of it. The empty id is the whole file. */
  const copies = new Map<string, string[]>([['', []]]);

  for (const [, slash, name = '', attributes = ''] of source
    .replace(NOT_MARKUP, '')
    .matchAll(TAG)) {
    if (slash) {
      open.pop();
      continue;
    }
    const id = attribute(attributes, 'id');
    if (id && !copies.has(id)) copies.set(id, []);
    if (/^(.*:)?use$/.test(name)) {
      const target = attribute(attributes, '(?:xlink:)?href')?.trim();
      if (target?.includes('&')) return true; // hides what it copies
      if (target?.startsWith('#')) {
        for (const parent of new Set(['', id, ...open])) {
          if (parent !== undefined) copies.get(parent)?.push(target.slice(1));
        }
      }
    }
    if (attributes.endsWith('/')) continue;
    open.push(id);
    if (open.length > MAX_DEPTH) return true;
  }

  const sizes = new Map<string, number>();
  const size = (id: string): number => {
    const known = sizes.get(id);
    if (known !== undefined) return known;
    sizes.set(id, 0); // browsers skip a copy that contains itself
    let total = 1;
    for (const target of copies.get(id) ?? []) total += size(target);
    sizes.set(id, total);
    return total;
  };
  return size('') > MAX_COPIES;
}

function attribute(attributes: string, name: string): string | undefined {
  const match = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
  return match?.[1] ?? match?.[2];
}

import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { isLogoDataUrl } from './logoFile';
import { isTooComplexSvg } from './svgLimits';

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const nested = (n: number) => svg('<g>'.repeat(n) + '</g>'.repeat(n));
const copies = (levels: number) =>
  svg(
    `<defs><path id="u0"/>${Array.from(
      { length: levels },
      (_, i) => `<g id="u${i + 1}">${`<use href="#u${i}"/>`.repeat(10)}</g>`,
    ).join('')}</defs><use href="#u${levels}"/>`,
  );

it('accepts every logo in the library', () => {
  const files = readdirSync('public/logos');
  expect(files.length).toBeGreaterThan(150);
  const refused = files.filter((f) => isTooComplexSvg(readFileSync(`public/logos/${f}`, 'utf8')));
  expect(refused).toEqual([]);
});

it.each([
  ['a few levels', nested(50)],
  ['many siblings', svg('<g></g><path d="M0 0"/>'.repeat(5000))],
  ['a few copies', copies(2)],
  ['a copy of itself', svg('<g id="a"><use href="#a"/></g>')],
  [
    'namespace entities, as Illustrator writes them',
    `<!DOCTYPE svg [<!ENTITY ns "http://www.w3.org/2000/svg">]>${svg('')}`,
  ],
])('accepts %s', (_, source) => expect(isTooComplexSvg(source)).toBe(false));

it.each([
  ['deep nesting', nested(4000)],
  ['deep nesting behind comments', svg('<g><!-- </g> --><![CDATA[</g>]]>'.repeat(4000))],
  ['deep nesting behind quoted brackets', svg('<g a="/>">'.repeat(4000))],
  ['copies of copies', copies(20)],
  ['entities with markup', `<!DOCTYPE svg [<!ENTITY a "<g/>">]>${svg('&a;')}`],
])('refuses %s', (_, source) => {
  expect(isTooComplexSvg(source)).toBe(true);
  expect(isLogoDataUrl(`data:image/svg+xml;base64,${btoa(source)}`)).toBe(false);
});

it.each([
  ...[
    '<a "',
    '<',
    '<a ',
    '<use href="#a"',
    '<!--',
    '<?',
    '<![CDATA[',
    "<!ENTITY '",
    '<!ENTITY ',
    '<a b="c" ',
  ].map((part) => part.repeat(200_000 / part.length)),
  ...['a', ' ', '"', '&', 'id ', '\'"'].flatMap((part) =>
    ['<', '<a ', '<!ENTITY "'].map((start) => start + part.repeat(200_000 / part.length)),
  ),
])('reads a broken file fast (%#)', (source) => {
  const start = performance.now();
  isTooComplexSvg(source);
  expect(performance.now() - start).toBeLessThan(500);
});

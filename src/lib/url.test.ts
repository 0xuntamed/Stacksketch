import { expect, it } from 'vitest';
import { safeUrl } from './url';

it.each(['https://a.io/x', 'http://a.io/', 'mailto:me@a.io', ' https://a.io/ '])(
  'allows %s',
  (url) => expect(safeUrl(url)).toBe(url.trim()),
);

it.each([
  'javascript:alert(1)',
  ' JaVaScRiPt:alert(1)',
  'java\nscript:alert(1)',
  'data:text/html,<script>',
  'file:///etc/passwd',
  '//a.io',
  'a.io',
  '',
])('refuses %j', (url) => expect(safeUrl(url)).toBeUndefined());

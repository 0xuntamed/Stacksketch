import { expect, it } from 'vitest';
import { imageScale } from './exportImage';

it('uses 2x until the image gets too large for a browser canvas', () => {
  expect(imageScale(1000, 800)).toBe(2);
  const scale = imageScale(20_000, 9_000);
  expect(20_000 * scale).toBeLessThanOrEqual(16_000);
  expect(20_000 * scale * 9_000 * scale).toBeLessThanOrEqual(120_000_001);
});

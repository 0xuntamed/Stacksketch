export const MAX_LOGO_BYTES = 200 * 1024;

const PREFIX = /^data:image\/(png|svg\+xml);base64,/;

/** Reads an uploaded logo as a data URL, or throws an Error with a message for the user. */
export async function readLogoFile(file: File): Promise<string> {
  if (file.size > MAX_LOGO_BYTES) {
    throw new Error(`The logo is ${Math.ceil(file.size / 1024)} KB. The limit is 200 KB.`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectType(bytes);
  if (!type) throw new Error('The logo must be a PNG or SVG file.');
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `data:${type};base64,${btoa(binary)}`;
}

/** Looks at the content, because a file name can say anything. */
function detectType(bytes: Uint8Array): string | undefined {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => bytes[i] === b)) return 'image/png';
  const text = new TextDecoder().decode(bytes);
  return /<svg[\s>]/i.test(text) ? 'image/svg+xml' : undefined;
}

/** Checks a logo from an imported file. Remote URLs are refused, so opening a file loads nothing. */
export function isLogoDataUrl(value: string): boolean {
  const match = PREFIX.exec(value);
  if (!match) return false;
  const base64 = value.slice(match[0].length);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) return false;
  return Math.floor((base64.replace(/=+$/, '').length * 3) / 4) <= MAX_LOGO_BYTES;
}

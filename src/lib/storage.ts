// Small settings in localStorage. Reading or writing it can throw when storage is blocked.
// The app's first name. A new prefix would lose the settings that people already have.
const PREFIX = 'tech-diagrams:';

export function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {
    // The setting lasts until the page closes.
  }
}

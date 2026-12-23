import { useState } from 'react';
import { findService, logoUrl } from '../catalog/catalog';
import type { CustomService, Service } from '../model/types';
import { useIsDark } from '../store/prefs';

type Props = {
  service?: Service;
  custom?: CustomService;
  /** Used for the initials when there is no logo. */
  name: string;
  size: number;
};

/**
 * A logo on a tile. Most logos only exist for light backgrounds, so in the dark theme they keep
 * a light tile. Uploaded SVGs are untrusted, so every logo renders through <img>, never inline.
 */
export function Logo({ service, custom, name, size }: Props) {
  const dark = useIsDark();
  const hasDark = dark && service?.logo.dark !== undefined;
  const src = service
    ? logoUrl((hasDark && service.logo.dark) || service.logo.light)
    : custom?.logoDataUrl;
  const [failedSrc, setFailedSrc] = useState<string>();
  const padding = Math.round(size * 0.14);

  if (!src || failedSrc === src) {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-lg border border-line bg-sunken font-semibold text-ink-soft"
        style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
        aria-hidden="true"
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-lg ${hasDark ? '' : 'bg-white'}`}
      style={{ width: size, height: size, padding }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="size-full object-contain"
        onError={() => setFailedSrc(src)}
      />
    </span>
  );
}

export function initials(name: string): string {
  const words = name
    .trim()
    .split(/[\s\-_/.]+/)
    .filter(Boolean);
  const letters =
    words.length > 1 ? words.slice(0, 2).map((w) => [...w][0]) : [...(words[0] ?? '?')].slice(0, 2);
  return letters.join('').toUpperCase();
}

/** The name of the service behind a node, for display. */
export function serviceName(node: { serviceId: string | null; custom?: CustomService }): string {
  if (node.serviceId === null) return node.custom?.name || 'Custom service';
  return findService(node.serviceId)?.name ?? `Unknown service (${node.serviceId})`;
}

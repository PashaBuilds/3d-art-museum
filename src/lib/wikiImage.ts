/**
 * Derive a sized Wikimedia thumbnail from any upload.wikimedia.org URL.
 *
 * Wikimedia only renders a whitelist of standard widths for anonymous
 * hotlinked requests (arbitrary sizes return HTTP 400), so requested sizes
 * snap up to the nearest standard width. Callers should still fall back to
 * the original via onError (tiny originals can't be thumbnailed at all).
 */
const STANDARD_WIDTHS = [330, 960, 1280] as const;

function snap(px: number): number {
  return STANDARD_WIDTHS.find((s) => s >= px) ?? 1280;
}

export function wikiThumb(url: string, px: number): string {
  const size = snap(px);
  if (url.includes("/thumb/")) {
    return url.replace(/\/(\d+)px-/, `/${size}px-`);
  }
  const m = url.match(
    /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/(.+)\/([^/]+)$/,
  );
  if (!m) return url;
  return `${m[1]}/thumb/${m[2]}/${m[3]}/${size}px-${m[3]}`;
}

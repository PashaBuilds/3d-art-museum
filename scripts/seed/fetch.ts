/** Polite Wikimedia client: identified UA, request spacing, retry with backoff. */

const USER_AGENT =
  "ArtHistoryMuseum/1.0 (https://github.com/mertcukur/3d-art-museum; mertcukur96@gmail.com) seed-script";

const SPACING_MS = 250;
let lastRequest = 0;

async function politeDelay() {
  const wait = lastRequest + SPACING_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();
}

export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    await politeDelay();
    try {
      const res = await fetch(url, {
        ...init,
        headers: {
          "user-agent": USER_AGENT,
          accept: "application/json",
          ...(init?.headers ?? {}),
        },
      });
      if (res.status === 404) throw Object.assign(new Error("404"), { notFound: true });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if ((err as { notFound?: boolean }).notFound) throw err;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1) ** 2));
    }
  }
  throw lastError;
}

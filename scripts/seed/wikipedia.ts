import { fetchJson } from "./fetch";
import type { WikiSummary } from "./transform";

const REST = "https://en.wikipedia.org/api/rest_v1";
const ACTION = "https://en.wikipedia.org/w/api.php";
const COMMONS_ACTION = "https://commons.wikimedia.org/w/api.php";

function underscore(title: string): string {
  return title.replace(/ /g, "_");
}

export async function getSummary(title: string): Promise<WikiSummary | null> {
  try {
    return await fetchJson<WikiSummary>(
      `${REST}/page/summary/${encodeURIComponent(underscore(title))}?redirect=true`,
    );
  } catch (err) {
    if ((err as { notFound?: boolean }).notFound) return null;
    throw err;
  }
}

type ExtractResponse = {
  query?: { pages?: { extract?: string; title?: string }[] };
};

/** Full-article plain text with `== Section ==` headings preserved. */
export async function getPlainExtract(title: string): Promise<string | null> {
  const params = new URLSearchParams({
    action: "query",
    prop: "extracts",
    explaintext: "1",
    exsectionformat: "wiki",
    redirects: "1",
    format: "json",
    formatversion: "2",
    titles: title,
  });
  const json = await fetchJson<ExtractResponse>(`${ACTION}?${params}`);
  return json.query?.pages?.[0]?.extract ?? null;
}

type PagePropsResponse = {
  query?: { pages?: { pageprops?: { wikibase_item?: string } }[] };
};

export async function getQid(title: string): Promise<string | null> {
  const params = new URLSearchParams({
    action: "query",
    prop: "pageprops",
    ppprop: "wikibase_item",
    redirects: "1",
    format: "json",
    formatversion: "2",
    titles: title,
  });
  const json = await fetchJson<PagePropsResponse>(`${ACTION}?${params}`);
  return json.query?.pages?.[0]?.pageprops?.wikibase_item ?? null;
}

export type CommonsImageInfo = {
  /** ~2048px-wide render for gallery textures / inspect view */
  imageUrl: string;
  /** ~480px-wide render for thumbnails */
  thumbUrl: string;
  width: number;
  height: number;
  /** Commons file description (plain text), fallback story source */
  description: string | null;
};

type ImageInfoResponse = {
  query?: {
    normalized?: { from: string; to: string }[];
    pages?: {
      title: string;
      imageinfo?: {
        url: string;
        thumburl?: string;
        width: number;
        height: number;
        extmetadata?: { ImageDescription?: { value?: string } };
      }[];
    }[];
  };
};

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Batch imageinfo for up to 50 Commons filenames (no `File:` prefix). */
export async function getImageInfo(
  fileNames: string[],
): Promise<Map<string, CommonsImageInfo>> {
  const result = new Map<string, CommonsImageInfo>();
  for (let i = 0; i < fileNames.length; i += 50) {
    const batch = fileNames.slice(i, i + 50);
    const params = new URLSearchParams({
      action: "query",
      prop: "imageinfo",
      iiprop: "url|size|extmetadata",
      iiurlwidth: "2048",
      iiextmetadatafilter: "ImageDescription",
      format: "json",
      formatversion: "2",
      titles: batch.map((f) => `File:${f}`).join("|"),
    });
    const json = await fetchJson<ImageInfoResponse>(COMMONS_ACTION, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    // map normalized titles back to what we asked for
    const denormalize = new Map<string, string>();
    for (const n of json.query?.normalized ?? []) {
      denormalize.set(n.to, n.from);
    }
    for (const page of json.query?.pages ?? []) {
      const info = page.imageinfo?.[0];
      if (!info || !info.width || !info.height) continue;
      const asked = denormalize.get(page.title) ?? page.title;
      const key = asked.replace(/^File:/, "").replace(/_/g, " ");
      const big = info.thumburl ?? info.url;
      const thumb = big.includes("/2048px-")
        ? big.replace("/2048px-", "/480px-")
        : big;
      const rawDesc = info.extmetadata?.ImageDescription?.value;
      result.set(key, {
        imageUrl: big,
        thumbUrl: thumb,
        width: info.width,
        height: info.height,
        description: rawDesc ? stripHtml(rawDesc) : null,
      });
    }
  }
  return result;
}

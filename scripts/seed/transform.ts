import type { FunFact } from "../../src/lib/types";

/* ---------- Wikipedia REST summary ---------- */

export type WikiSummary = {
  extract?: string;
  thumbnail?: { source: string; width: number; height: number };
  originalimage?: { source: string; width: number; height: number };
  content_urls?: { desktop?: { page?: string } };
  title?: string;
};

export function summaryToArtistPatch(json: WikiSummary): {
  bio: string;
  portraitUrl: string | null;
  wikiUrl: string;
} {
  return {
    bio: json.extract?.trim() ?? "",
    portraitUrl: json.originalimage?.source ?? json.thumbnail?.source ?? null,
    wikiUrl: json.content_urls?.desktop?.page ?? "",
  };
}

/* ---------- Year parsing ---------- */

export function parseYear(text: string | undefined | null): number | null {
  if (!text) return null;
  const m = text.match(/-?\d{3,4}/);
  if (!m) return null;
  const y = parseInt(m[0], 10);
  if (!Number.isFinite(y) || y === 0) return null;
  return y;
}

/* ---------- Wikidata SPARQL → painting candidates ---------- */

type SparqlBinding = Record<string, { type: string; value: string } | undefined>;
export type SparqlResult = {
  results: { bindings: SparqlBinding[] };
};

export type PaintingCandidate = {
  qid: string;
  title: string;
  hasRealLabel: boolean;
  yearText: string;
  yearNum: number | null;
  commonsFile: string;
  sitelinks: number;
  articleTitle: string | null;
};

export function sparqlToPaintingCandidates(
  json: SparqlResult,
): PaintingCandidate[] {
  const byQid = new Map<string, PaintingCandidate>();
  for (const b of json.results.bindings) {
    const itemUri = b.item?.value ?? "";
    const qid = itemUri.split("/").pop() ?? "";
    if (!qid || byQid.has(qid)) continue;
    const image = b.image?.value ?? "";
    const fileEncoded = image.split("Special:FilePath/").pop() ?? "";
    const commonsFile = decodeURIComponent(fileEncoded);
    if (!commonsFile) continue;
    const title = b.itemLabel?.value ?? qid;
    const yearNum = parseYear(b.inception?.value);
    const articleUrl = b.article?.value ?? null;
    const articleTitle = articleUrl
      ? decodeURIComponent(
          articleUrl.split("/wiki/").pop()!.replace(/_/g, " "),
        )
      : null;
    byQid.set(qid, {
      qid,
      title,
      hasRealLabel: !/^Q\d+$/.test(title),
      yearText: yearNum ? String(yearNum) : "",
      yearNum,
      commonsFile,
      sitelinks: parseInt(b.sitelinks?.value ?? "0", 10) || 0,
      articleTitle,
    });
  }
  return [...byQid.values()].sort((a, z) => z.sitelinks - a.sitelinks);
}

/* ---------- Wikipedia plaintext extract → story + fun facts ---------- */

const FACT_SECTIONS =
  /histor|provenance|legacy|theft|vandalism|reception|interpretation|conservation|restoration|commission/i;

const MAX_STORY = 700;
const FACT_MIN = 40;
const FACT_MAX = 260;
const MAX_FACTS = 4;
const MAX_FACTS_PER_SECTION = 2;

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function extractToStoryAndFacts(
  plainExtract: string,
  articleUrl: string,
): { story: string; funFacts: FunFact[] } {
  const text = plainExtract.replace(/\r\n/g, "\n");

  // Lead = everything before the first level-2 heading.
  const firstHeading = text.search(/^==[^=].*==\s*$/m);
  const lead = (firstHeading === -1 ? text : text.slice(0, firstHeading)).trim();

  const paragraphs = lead.split(/\n+/).filter((p) => p.trim().length > 0);
  let story = paragraphs.slice(0, 2).join("\n\n").trim();
  if (story.length > MAX_STORY) {
    const cut = story.slice(0, MAX_STORY);
    const lastEnd = Math.max(
      cut.lastIndexOf(". "),
      cut.lastIndexOf(".\n"),
      cut.endsWith(".") ? cut.length - 1 : -1,
    );
    story = lastEnd > 0 ? cut.slice(0, lastEnd + 1) : cut;
  }

  // Sections: split body on level-2 headings, keep fact-bearing ones.
  const funFacts: FunFact[] = [];
  const sectionRe = /^==([^=].*?)==\s*$/gm;
  const headings: { name: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = sectionRe.exec(text)) !== null) {
    headings.push({ name: m[1].trim(), start: m.index, end: sectionRe.lastIndex });
  }
  for (let i = 0; i < headings.length; i++) {
    const h = headings[i];
    if (!FACT_SECTIONS.test(h.name)) continue;
    const bodyEnd = i + 1 < headings.length ? headings[i + 1].start : text.length;
    const body = text
      .slice(h.end, bodyEnd)
      .replace(/^===.*===\s*$/gm, "") // drop sub-headings
      .trim();
    let fromSection = 0;
    for (const sentence of splitSentences(body)) {
      if (sentence.length < FACT_MIN || sentence.length > FACT_MAX) continue;
      funFacts.push({ text: sentence, sourceUrl: articleUrl });
      fromSection++;
      if (funFacts.length >= MAX_FACTS) return { story, funFacts };
      if (fromSection >= MAX_FACTS_PER_SECTION) break;
    }
  }
  return { story, funFacts };
}

/* ---------- Commons image URLs ---------- */

export function commonsImageUrls(fileName: string): {
  imageUrl: string;
  thumbUrl: string;
} {
  const encoded = encodeURIComponent(fileName.replace(/ /g, "_"));
  const base = `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}`;
  return { imageUrl: base, thumbUrl: `${base}?width=480` };
}

import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  MAX_PAINTINGS,
  MIN_PAINTINGS,
  PERIODS,
  type PeriodConfig,
} from "./config";
import {
  extractToStoryAndFacts,
  sparqlToPaintingCandidates,
  summaryToArtistPatch,
} from "./transform";
import {
  getImageInfo,
  getPlainExtract,
  getQid,
  getSummary,
} from "./wikipedia";
import { queryArtistDates, queryWorks } from "./wikidata";
import type { Artist, MuseumData, Painting, Period } from "../../src/lib/types";

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const onlyArg = args.find((a) => a.startsWith("--only="));
const ONLY = onlyArg ? onlyArg.slice("--only=".length).split(",") : null;

function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Bump a Wikipedia thumbnail URL to a larger render when it follows the
 *  standard /###px- pattern; otherwise return as-is. */
function bumpThumb(url: string, px: number): string {
  return url.replace(/\/(\d+)px-/, `/${px}px-`);
}

function trimStory(text: string, max = 700): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastEnd = cut.lastIndexOf(". ");
  return lastEnd > 100 ? cut.slice(0, lastEnd + 1) : cut;
}

const usedPaintingQids = new Set<string>();

async function buildArtist(
  title: string,
  period: PeriodConfig,
): Promise<{ artist: Artist; paintings: Painting[] } | null> {
  const label = `${period.slug} / ${title}`;
  const qid = await getQid(title);
  if (!qid) {
    console.warn(`  ✗ ${label}: no Wikidata item`);
    return null;
  }
  const summary = await getSummary(title);
  if (!summary?.extract) {
    console.warn(`  ✗ ${label}: no Wikipedia summary`);
    return null;
  }

  const works = sparqlToPaintingCandidates(
    await queryWorks(qid, Boolean(period.broadWorks)),
  ).filter((c) => c.hasRealLabel && !usedPaintingQids.has(c.qid));

  const shortlist = works.slice(0, 40);
  const imageInfo = await getImageInfo(shortlist.map((c) => c.commonsFile));
  const usable = shortlist.filter((c) => imageInfo.has(c.commonsFile));
  if (usable.length < MIN_PAINTINGS) {
    console.warn(
      `  ✗ ${label}: only ${usable.length} works with usable Commons images`,
    );
    return null;
  }

  const patch = summaryToArtistPatch(summary);
  const dates = await queryArtistDates(qid);
  const activeStart =
    dates.workStart ??
    (dates.birthYear ? dates.birthYear + 25 : period.startYear);
  const activeEnd =
    dates.workEnd ??
    dates.deathYear ??
    Math.min(period.endYear, activeStart + 40);

  const slug = slugify(summary.title ?? title);
  const artist: Artist = {
    slug,
    periodSlug: period.slug,
    name: summary.title ?? title,
    birthYear: dates.birthYear,
    deathYear: dates.deathYear,
    activeStart,
    activeEnd: Math.max(activeEnd, activeStart + 1),
    bio: patch.bio,
    portraitUrl: patch.portraitUrl ? bumpThumb(patch.portraitUrl, 640) : null,
    wikiUrl: patch.wikiUrl,
  };

  const paintings: Painting[] = [];
  for (const c of usable.slice(0, MAX_PAINTINGS)) {
    const info = imageInfo.get(c.commonsFile)!;
    let story = "";
    let funFacts: Painting["funFacts"] = [];
    let wikiUrl: string | null = null;
    if (c.articleTitle) {
      wikiUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(
        c.articleTitle.replace(/ /g, "_"),
      )}`;
      const extract = await getPlainExtract(c.articleTitle);
      if (extract) {
        const parsed = extractToStoryAndFacts(extract, wikiUrl);
        story = parsed.story;
        funFacts = parsed.funFacts;
      }
    }
    if (!story && info.description) story = trimStory(info.description);
    paintings.push({
      id: `${slug}--${c.qid.toLowerCase()}`,
      artistSlug: slug,
      title: c.title,
      yearText: c.yearText || "date unknown",
      yearNum: c.yearNum,
      imageUrl: info.imageUrl,
      thumbUrl: info.thumbUrl,
      aspectRatio: info.width / info.height,
      story,
      funFacts,
      wikiUrl,
      sort: paintings.length,
    });
  }
  for (const p of usable.slice(0, MAX_PAINTINGS)) usedPaintingQids.add(p.qid);
  console.log(`  ✓ ${label}: ${paintings.length} works`);
  return { artist, paintings };
}

async function buildPeriod(
  cfg: PeriodConfig,
  usedArtists: Set<string>,
  keep: { artists: Artist[]; paintings: Painting[] } = {
    artists: [],
    paintings: [],
  },
): Promise<{ period: Period; artists: Artist[]; paintings: Painting[] }> {
  console.log(`\n■ ${cfg.name}`);
  const summary = await getSummary(cfg.article);
  const period: Period = {
    slug: cfg.slug,
    name: cfg.name,
    startYear: cfg.startYear,
    endYear: cfg.endYear,
    summary: summary?.extract ? trimStory(summary.extract, 500) : "",
    wikiUrl:
      summary?.content_urls?.desktop?.page ??
      `https://en.wikipedia.org/wiki/${encodeURIComponent(cfg.article.replace(/ /g, "_"))}`,
    color: cfg.color,
    sort: PERIODS.indexOf(cfg),
  };

  const artists: Artist[] = [...keep.artists];
  const paintings: Painting[] = [...keep.paintings];
  for (const a of keep.artists) {
    usedArtists.add(a.name);
    console.log(`  ▸ keeping ${a.name}`);
  }
  for (const title of cfg.artists) {
    if (artists.length >= cfg.targetArtists) break;
    if (usedArtists.has(title)) continue;
    try {
      const built = await buildArtist(title, cfg);
      if (built) {
        usedArtists.add(title);
        artists.push(built.artist);
        paintings.push(...built.paintings);
      }
    } catch (err) {
      console.warn(`  ✗ ${cfg.slug} / ${title}: ${(err as Error).message}`);
    }
  }
  return { period, artists, paintings };
}

async function persistToNeon(data: MuseumData) {
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  const schema = await import("../../src/db/schema");
  const sql = neon(process.env.DATABASE_URL!);

  await sql`CREATE TABLE IF NOT EXISTS periods (
    slug text PRIMARY KEY, name text NOT NULL, start_year integer NOT NULL,
    end_year integer NOT NULL, summary text NOT NULL, wiki_url text NOT NULL,
    color text NOT NULL, sort integer NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS artists (
    slug text PRIMARY KEY,
    period_slug text NOT NULL REFERENCES periods(slug) ON DELETE CASCADE,
    name text NOT NULL, birth_year integer, death_year integer,
    active_start integer NOT NULL, active_end integer NOT NULL,
    bio text NOT NULL, portrait_url text, wiki_url text NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS paintings (
    id text PRIMARY KEY,
    artist_slug text NOT NULL REFERENCES artists(slug) ON DELETE CASCADE,
    title text NOT NULL, year_text text NOT NULL, year_num integer,
    image_url text NOT NULL, thumb_url text NOT NULL,
    aspect_ratio real NOT NULL, story text NOT NULL,
    fun_facts jsonb NOT NULL DEFAULT '[]', wiki_url text, sort integer NOT NULL)`;

  const db = drizzle(sql, { schema });
  await db.delete(schema.paintings);
  await db.delete(schema.artists);
  await db.delete(schema.periods);
  await db.insert(schema.periods).values(data.periods);
  await db.insert(schema.artists).values(data.artists);
  for (let i = 0; i < data.paintings.length; i += 50) {
    await db.insert(schema.paintings).values(data.paintings.slice(i, i + 50));
  }
  console.log("\n✓ Neon Postgres updated (full reseed)");
}

async function main() {
  const selected = ONLY
    ? PERIODS.filter((p) => ONLY.includes(p.slug))
    : PERIODS;
  if (selected.length === 0) {
    console.error(`No periods match --only=${ONLY}`);
    process.exit(1);
  }

  const outPath = join(process.cwd(), "src", "data", "museum-data.json");
  const previous: MuseumData =
    existsSync(outPath) && ONLY
      ? (JSON.parse(readFileSync(outPath, "utf8")) as MuseumData)
      : { periods: [], artists: [], paintings: [] };

  const selectedSlugs = new Set(selected.map((p) => p.slug));
  const usedArtists = new Set<string>(previous.artists.map((a) => a.name));
  for (const p of previous.paintings) {
    usedPaintingQids.add(p.id.split("--").pop()!.toUpperCase());
  }

  const data: MuseumData = { periods: [], artists: [], paintings: [] };
  for (const cfg of selected) {
    const keptArtists = previous.artists.filter(
      (a) => a.periodSlug === cfg.slug,
    );
    const keptSlugs = new Set(keptArtists.map((a) => a.slug));
    const built = await buildPeriod(cfg, usedArtists, {
      artists: keptArtists,
      paintings: previous.paintings.filter((pt) =>
        keptSlugs.has(pt.artistSlug),
      ),
    });
    data.periods.push(built.period);
    data.artists.push(...built.artists);
    data.paintings.push(...built.paintings);
  }

  // Merge untouched periods back in, then sort.
  const untouched = previous.periods.filter((p) => !selectedSlugs.has(p.slug));
  const untouchedArtists = previous.artists.filter(
    (a) => !selectedSlugs.has(a.periodSlug),
  );
  const untouchedArtistSlugs = new Set(untouchedArtists.map((a) => a.slug));
  data.periods.push(...untouched);
  data.artists.push(...untouchedArtists);
  data.paintings.push(
    ...previous.paintings.filter((pt) =>
      untouchedArtistSlugs.has(pt.artistSlug),
    ),
  );
  data.periods.sort((a, b) => a.sort - b.sort);

  // Coverage report
  console.log("\n=== COVERAGE ===");
  let failed = false;
  for (const period of data.periods) {
    const artists = data.artists.filter((a) => a.periodSlug === period.slug);
    const cfg = PERIODS.find((p) => p.slug === period.slug)!;
    const counts = artists
      .map(
        (a) =>
          `${a.name} (${data.paintings.filter((pt) => pt.artistSlug === a.slug).length})`,
      )
      .join(", ");
    const ok = artists.length >= Math.min(3, cfg.targetArtists);
    if (!ok) failed = true;
    console.log(
      `${ok ? "✓" : "✗"} ${period.name} [${artists.length}/${cfg.targetArtists}]: ${counts || "—"}`,
    );
  }
  for (const a of data.artists) {
    const n = data.paintings.filter((pt) => pt.artistSlug === a.slug).length;
    if (n < MIN_PAINTINGS) {
      failed = true;
      console.log(`✗ ${a.name}: only ${n} paintings`);
    }
  }

  writeFileSync(outPath, JSON.stringify(data, null, 1));
  console.log(
    `\n✓ Snapshot written: ${data.periods.length} periods, ${data.artists.length} artists, ${data.paintings.length} paintings`,
  );

  if (process.env.DATABASE_URL && !DRY_RUN) {
    await persistToNeon(data);
  } else if (!process.env.DATABASE_URL) {
    console.log("(no DATABASE_URL in .env.local — skipped Neon write)");
  }

  if (failed) {
    console.error("\n✗ Coverage floors not met — see report above.");
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

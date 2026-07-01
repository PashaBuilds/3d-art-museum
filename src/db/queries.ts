import { asc, eq } from "drizzle-orm";
import { getDb } from "./client";
import { artists, paintings, periods } from "./schema";
import type {
  ArtistWithPaintings,
  MuseumData,
  Painting,
} from "@/lib/types";
import snapshot from "@/data/museum-data.json";

const snap = snapshot as unknown as MuseumData;

/** Timeline payload: every period and artist (paintings stay per-museum). */
export async function getMuseumData(): Promise<MuseumData> {
  const db = getDb();
  if (!db) {
    return { periods: snap.periods, artists: snap.artists, paintings: [] };
  }
  const [p, a] = await Promise.all([
    db.select().from(periods).orderBy(asc(periods.sort)),
    db.select().from(artists).orderBy(asc(artists.activeStart)),
  ]);
  return { periods: p, artists: a, paintings: [] };
}

export async function getArtistWithPaintings(
  slug: string,
): Promise<ArtistWithPaintings | null> {
  const db = getDb();
  if (!db) {
    const artist = snap.artists.find((a) => a.slug === slug);
    if (!artist) return null;
    const period = snap.periods.find((p) => p.slug === artist.periodSlug);
    if (!period) return null;
    const works = snap.paintings
      .filter((pt) => pt.artistSlug === slug)
      .sort((x, y) => x.sort - y.sort);
    return { artist, period, paintings: works };
  }
  const [artist] = await db
    .select()
    .from(artists)
    .where(eq(artists.slug, slug));
  if (!artist) return null;
  const [period] = await db
    .select()
    .from(periods)
    .where(eq(periods.slug, artist.periodSlug));
  if (!period) return null;
  const works = await db
    .select()
    .from(paintings)
    .where(eq(paintings.artistSlug, slug))
    .orderBy(asc(paintings.sort));
  return { artist, period, paintings: works as Painting[] };
}

export async function getAllArtistSlugs(): Promise<string[]> {
  const db = getDb();
  if (!db) return snap.artists.map((a) => a.slug);
  const rows = await db.select({ slug: artists.slug }).from(artists);
  return rows.map((r) => r.slug);
}

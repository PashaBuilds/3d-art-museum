export type Period = {
  slug: string;
  name: string;
  startYear: number;
  endYear: number;
  summary: string;
  wikiUrl: string;
  color: string;
  sort: number;
};

export type Artist = {
  slug: string;
  periodSlug: string;
  name: string;
  birthYear: number | null;
  deathYear: number | null;
  activeStart: number;
  activeEnd: number;
  bio: string;
  portraitUrl: string | null;
  wikiUrl: string;
};

export type FunFact = { text: string; sourceUrl: string };

export type Painting = {
  id: string;
  artistSlug: string;
  title: string;
  yearText: string;
  yearNum: number | null;
  imageUrl: string;
  thumbUrl: string;
  aspectRatio: number;
  story: string;
  funFacts: FunFact[];
  wikiUrl: string | null;
  sort: number;
};

export type MuseumData = {
  periods: Period[];
  artists: Artist[];
  paintings: Painting[];
};

export type ArtistWithPaintings = {
  artist: Artist;
  period: Period;
  paintings: Painting[];
};

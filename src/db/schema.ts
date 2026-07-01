import {
  integer,
  jsonb,
  pgTable,
  real,
  text,
} from "drizzle-orm/pg-core";
import type { FunFact } from "@/lib/types";

export const periods = pgTable("periods", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  startYear: integer("start_year").notNull(),
  endYear: integer("end_year").notNull(),
  summary: text("summary").notNull(),
  wikiUrl: text("wiki_url").notNull(),
  color: text("color").notNull(),
  sort: integer("sort").notNull(),
});

export const artists = pgTable("artists", {
  slug: text("slug").primaryKey(),
  periodSlug: text("period_slug")
    .notNull()
    .references(() => periods.slug, { onDelete: "cascade" }),
  name: text("name").notNull(),
  birthYear: integer("birth_year"),
  deathYear: integer("death_year"),
  activeStart: integer("active_start").notNull(),
  activeEnd: integer("active_end").notNull(),
  bio: text("bio").notNull(),
  portraitUrl: text("portrait_url"),
  wikiUrl: text("wiki_url").notNull(),
});

export const paintings = pgTable("paintings", {
  id: text("id").primaryKey(),
  artistSlug: text("artist_slug")
    .notNull()
    .references(() => artists.slug, { onDelete: "cascade" }),
  title: text("title").notNull(),
  yearText: text("year_text").notNull(),
  yearNum: integer("year_num"),
  imageUrl: text("image_url").notNull(),
  thumbUrl: text("thumb_url").notNull(),
  aspectRatio: real("aspect_ratio").notNull(),
  story: text("story").notNull(),
  funFacts: jsonb("fun_facts").$type<FunFact[]>().notNull().default([]),
  wikiUrl: text("wiki_url"),
  sort: integer("sort").notNull(),
});

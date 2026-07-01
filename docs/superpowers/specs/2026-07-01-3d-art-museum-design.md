# 3D Art Museum — Design

**Date:** 2026-07-01 · **Status:** Approved direction (Timeline: "Dark Cosmos Map")

## What we're building

A browser app with two connected experiences:

1. **The Timeline** — a zoomable, pannable infinite canvas of art history on a dark "cosmos" backdrop. Zoomed out: 16 period constellations laid along a flowing time axis, positioned and sized by real date ranges. Zooming into a period dissolves its label into artist nodes placed at the years they actually worked. Clicking an artist opens a museum-placard card (portrait, dates, who they were, why they mattered). A filter dropdown (by period / by artist) swaps canvas content with GSAP-animated transitions.
2. **The Museum** — from an artist's card, enter a first-person 3D gallery (WASD + pointer-lock mouse) hung with that artist's real paintings. Clicking a painting opens an inspect view: high-res zoom, title, year, story, fun facts.

## Hard requirements (from the brief)

- ≥ 12 periods covered comprehensively (we ship 16: Medieval, Gothic, Renaissance, Baroque, Rococo, Neoclassicism, Romanticism, Realism, Impressionism, Post-Impressionism, Expressionism, Cubism, Surrealism, Abstract Expressionism, Pop Art, Contemporary).
- ≥ 3 artists per period, ≥ 8 paintings per artist museum.
- **All content from Wikipedia/Wikimedia** — bios, dates, images, stories, fun facts. Zero AI-generated facts or artwork. If it isn't on Wikipedia/Commons, it doesn't ship.
- All data stored in Neon Postgres (`DATABASE_URL` in `.env.local`, never printed).
- Gallery realism: PBR materials, per-painting spotlights, soft shadows, reflective floor, frame glare, ACES tone mapping.
- User check-ins: (1) timeline direction — **done, picked A**; (2) artist-card design before rollout; (3) museum-entry interaction + painting-inspect interaction.

## Stack

- **Next.js 15 (App Router) + TypeScript** — one app serves timeline, museum, and API.
- **React Three Fiber + drei + three** — 3D galleries. `@react-three/postprocessing` only if perf allows.
- **GSAP** — timeline zoom choreography, filter dropdown, card transitions.
- **Neon Postgres** via `@neondatabase/serverless` + **Drizzle ORM**; seed scripts run with `tsx`.
- Timeline is DOM-based (one transformed container, ~60 nodes total) — crisp text, CSS glow effects, no WebGL needed on the canvas; GSAP drives pan/zoom/LOD transitions.

## Data pipeline (seed scripts, run once `.env.local` exists)

1. **Periods** — curated list of 16 period slugs with real date ranges; descriptions fetched from each period's Wikipedia article (REST summary endpoint).
2. **Artists** — curated list of canonical artist names per period (names are pointers only); bio/dates/portrait fetched from Wikipedia REST summary + Wikidata (birth/death/movement). Working-date placement uses Wikidata work-period when present, else floruit ≈ age 25 → death.
3. **Paintings** — per artist, query Wikidata SPARQL (`P170` creator, has `P18` image), rank by Wikipedia sitelink count; fetch title/year from Wikidata, image from Commons (thumb + high-res URLs via Special:FilePath / imageinfo), story = the painting's English Wikipedia article extract (or Commons description if no article), fun facts = extracted from the article's section content (verbatim-sourced sentences, stored with source URL).
4. **Licensing reality** — Commons only hosts PD/free images, so anything fetched is usable. For late periods (Abstract Expressionism, Pop Art, Contemporary) availability is thinner; the seeder verifies each artist has ≥ 8 usable paintings and reports substitutions from a curated alternates list rather than silently shipping thin museums.
5. Seeder is idempotent (upsert by slug) and prints a coverage report (periods × artists × painting counts).

## Database schema

- `periods` — id, slug, name, start_year, end_year, summary, wiki_url, color, sort.
- `artists` — id, slug, period_id, name, birth_year, death_year, active_start, active_end, bio, portrait_url, wiki_url.
- `paintings` — id, artist_id, title, year, image_url (high-res), thumb_url, aspect_ratio, story, fun_facts (jsonb: [{text, source_url}]), wiki_url, sort.

## App architecture

- `/` — timeline (client component over server-fetched data; data serialized once, canvas fully client-side).
- `/museum/[artistSlug]` — R3F gallery; room generated procedurally from painting count (paintings spaced on walls, room length scales), loading state with museum-style title wall.
- Museum realism: `ACESFilmicToneMapping`; wood floor with `MeshReflectorMaterial` (blurred reflections); plaster walls (normal-mapped roughness); each painting gets a `SpotLight` (penumbra, shadow-mapped) aimed from a ceiling track; frames = beveled geometry, `clearcoat` for glare; low ambient + subtle environment fill; `PointerLockControls` + WASD with wall-collision clamping.
- Inspect: raycast click → GSAP camera ease toward painting → DOM overlay (high-res Commons image, title, year, story, fun facts); Esc/click-out returns control.
- Error handling: image fetch fallbacks (thumb → full), DB unavailable → friendly "museum closed" screen; seed failures per-item logged, never partial-write an artist below 8 paintings.

## Testing

- Seed pipeline: unit-test parsers (Wikidata/Commons/Wikipedia response → rows) with fixture JSON; live smoke test for 1 artist.
- App: type-safe queries via Drizzle; Playwright smoke (timeline renders, zoom reveals artists, card opens, museum route mounts) — best-effort given WebGL in CI runs locally only.

## Out of scope

Auth, user accounts, mobile-first optimization (desktop-first; WASD implies keyboard), non-English Wikipedia, offline mode.

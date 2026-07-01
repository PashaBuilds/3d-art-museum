# The Timeline — A 3D Museum of Art History

An interactive museum of art history that runs in the browser:

- **The Timeline** — a zoomable, infinite-canvas "dark cosmos" of 18 art
  periods (Medieval → Contemporary). Periods are constellations positioned by
  their real date ranges; zooming in dissolves them into the artists who
  worked those years. Click an artist for a museum-placard card.
- **The Museum** — from any artist's card, walk a first-person 3D gallery
  (WASD + mouse) hung with their real paintings under individual spotlights.
  Click a painting for a high-res inspect view with its story and fun facts.

**Every fact and image comes from Wikipedia, Wikidata, and Wikimedia
Commons.** Nothing is AI-generated. Every fun fact links its source article.

## Stack

Next.js 15 · React Three Fiber + drei · GSAP · Neon Postgres + Drizzle ·
Wikipedia REST / Wikidata SPARQL / Commons imageinfo seed pipeline.

## Setup

```bash
npm install
npm run seed        # gathers the collection from Wikipedia (~15 min, polite rate limits)
npm run dev         # http://localhost:3000
```

The seeder always writes a local snapshot (`src/data/museum-data.json`).
If `.env.local` contains `DATABASE_URL` (Neon Postgres), it also creates the
tables and stores everything there; the app prefers the database and falls
back to the snapshot. See `.env.example`.

```bash
npm run seed:check  # dry run (no DB writes)
npm test            # seed-transform unit tests
```

## Coverage rules

The seeder enforces ≥3 artists per period and ≥8 works per artist museum,
walking a curated alternates list when a canonical artist lacks enough
freely-licensed images on Commons (a real constraint for post-1945 art), and
exits non-zero with a coverage report if the floors can't be met.

## Controls

| Where | Input | Action |
| --- | --- | --- |
| Timeline | scroll / drag | zoom (semantic) / pan |
| Timeline | click period | fly into its artists |
| Museum | W A S D + mouse | walk + look |
| Museum | click painting | inspect (Esc to exit) |

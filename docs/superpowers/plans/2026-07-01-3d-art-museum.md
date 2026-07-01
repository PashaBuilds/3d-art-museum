# 3D Art Museum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser app: a zoomable dark-cosmos timeline of 16 art periods → artist placard cards → per-artist first-person 3D galleries hung with real Wikipedia/Commons paintings, all data in Neon Postgres (JSON snapshot fallback until `.env.local` exists).

**Architecture:** Next.js 15 App Router serves two routes: `/` (DOM-based GSAP pan/zoom timeline over server-fetched data) and `/museum/[slug]` (React Three Fiber procedural gallery). A standalone seed pipeline (tsx scripts) pulls periods/artists/paintings from Wikipedia REST + Wikidata SPARQL + Commons, writes a JSON snapshot always and upserts to Neon when `DATABASE_URL` is present. The app's data layer prefers Neon, falls back to the snapshot.

**Tech Stack:** Next.js 15 + TypeScript, React Three Fiber + drei + three, GSAP, Drizzle ORM + @neondatabase/serverless, tsx, vitest (seed parsers), CSS modules + custom properties (no Tailwind).

## Global Constraints

- All facts/images strictly from Wikipedia / Wikidata / Wikimedia Commons; zero AI-generated content; every fun fact stores its source URL.
- ≥ 16 periods, ≥ 3 artists per period, ≥ 8 paintings per artist museum; seeder must fail loudly (not silently ship) below these floors.
- Never print/log `DATABASE_URL`.
- Gallery realism floor: ACES tone mapping, per-painting shadow-casting spotlights, reflective floor, PBR frames with clearcoat glare.
- User check-ins: after Task 7 (artist card), after Task 11 (museum entry + inspect). Keep them short.
- Commit after every task (repo-local identity already configured).

---

### Task 1: Scaffold app shell

**Files:**
- Create: Next.js app at repo root (`package.json`, `next.config.ts`, `tsconfig.json`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`), `.gitignore`, `.env.example`
- Create: `src/lib/fonts.ts` (next/font: a display serif for placards + a grotesque for UI)

**Interfaces:**
- Produces: global CSS custom properties (`--ink`, `--parchment`, `--brass`, `--void` etc.), font variables `--font-display`, `--font-ui` consumed by all later UI tasks.

- [ ] **Step 1:** `npx create-next-app@latest . --ts --app --src-dir --no-tailwind --eslint --turbopack --import-alias "@/*" --use-npm` then `npm i three @react-three/fiber @react-three/drei gsap drizzle-orm @neondatabase/serverless` and `npm i -D drizzle-kit tsx vitest dotenv @types/three`.
- [ ] **Step 2:** Replace boilerplate: dark `--void: #0a0a0f` body, fonts via `next/font/google` (Cormorant Garamond display, Inter UI). `next.config.ts` `images.remotePatterns` for `upload.wikimedia.org` and `commons.wikimedia.org`.
- [ ] **Step 3:** `npm run build` → expect success. Commit: `feat: scaffold Next.js app shell with museum design tokens`.

### Task 2: Database schema + dual data layer

**Files:**
- Create: `src/db/schema.ts`, `src/db/client.ts`, `src/db/queries.ts`, `drizzle.config.ts`, `src/data/.gitkeep`
- Create: `src/lib/types.ts` (shared plain types used by UI and seed)

**Interfaces:**
- Produces (consumed by all UI + seed tasks):

```ts
// src/lib/types.ts
export type Period = { slug: string; name: string; startYear: number; endYear: number;
  summary: string; wikiUrl: string; color: string; sort: number };
export type Artist = { slug: string; periodSlug: string; name: string;
  birthYear: number | null; deathYear: number | null; activeStart: number; activeEnd: number;
  bio: string; portraitUrl: string | null; wikiUrl: string };
export type FunFact = { text: string; sourceUrl: string };
export type Painting = { id: string; artistSlug: string; title: string; yearText: string;
  yearNum: number | null; imageUrl: string; thumbUrl: string; aspectRatio: number;
  story: string; funFacts: FunFact[]; wikiUrl: string | null; sort: number };
export type MuseumData = { periods: Period[]; artists: Artist[]; paintings: Painting[] };
```

- `src/db/queries.ts` produces: `getMuseumData(): Promise<MuseumData>` (all periods+artists, no paintings), `getArtistWithPaintings(slug): Promise<{artist, period, paintings} | null>`. Both: if `process.env.DATABASE_URL` → Drizzle/Neon, else `import snapshot from '@/data/museum-data.json'`.
- Drizzle tables `periods`, `artists`, `paintings` mirroring the types (paintings.funFacts jsonb, ints for years, text ids = slugs; paintings.id = `${artistSlug}--${n}`).

- [ ] **Step 1:** Write schema + client (neon-http driver, lazy init so missing env doesn't crash import). Write `queries.ts` with snapshot fallback (guard `fs`-free: static JSON import with try/catch via dynamic import).
- [ ] **Step 2:** `npx tsc --noEmit` passes with a placeholder empty `src/data/museum-data.json` (`{"periods":[],"artists":[],"paintings":[]}`). Commit: `feat: drizzle schema and dual DB/snapshot data layer`.

### Task 3: Seed pipeline — pure transforms (TDD)

**Files:**
- Create: `scripts/seed/transform.ts`, `scripts/seed/transform.test.ts`, `scripts/seed/fixtures/{summary-caravaggio.json,sparql-paintings.json,extract-nightwatch.json}`, `vitest.config.ts`

**Interfaces:**
- Produces:

```ts
export function summaryToArtistPatch(json: WikiSummary): { bio: string; portraitUrl: string | null; wikiUrl: string };
export function sparqlToPaintingCandidates(json: SparqlResult): PaintingCandidate[];
  // {qid, title, yearText, yearNum, commonsFile, sitelinks, articleTitle|null}
export function extractToStoryAndFacts(plainExtract: string, articleUrl: string): { story: string; funFacts: FunFact[] };
  // story = lead paragraphs (~2, trimmed to ~700 chars at sentence boundary)
  // funFacts = up to 4 verbatim sentences (40–260 chars) from sections named
  //   History|Provenance|Legacy|Theft|Reception|Interpretation|Conservation, each {text, sourceUrl: articleUrl}
export function commonsImageUrls(fileName: string): { imageUrl: string; thumbUrl: string };
  // Special:FilePath original + ?width=480 thumb, filename URL-encoded, spaces→_
```

- [ ] **Step 1:** Write failing vitest tests against fixture JSONs (real captured API shapes) covering: portrait missing → null; painting year parsing ("1642", "c. 1503", "1503–1506" → yearNum 1503); section splitting on `== Heading ==` in plaintext extracts; sentence length filter; encoding of `File:The Night Watch - HD.jpg`.
- [ ] **Step 2:** Run `npx vitest run` → FAIL (functions missing).
- [ ] **Step 3:** Implement transforms. **Step 4:** `npx vitest run` → PASS. **Step 5:** Commit: `feat: seed transforms with fixture tests`.

### Task 4: Seed pipeline — config, fetchers, orchestrator

**Files:**
- Create: `scripts/seed/config.ts` (16 periods w/ real date ranges + color + Wikipedia article title; per period: 3–4 primary artist names + 2 alternates), `scripts/seed/fetch.ts` (rate-limited fetch w/ retry, UA header per Wikimedia etiquette), `scripts/seed/wikipedia.ts`, `scripts/seed/wikidata.ts`, `scripts/seed/index.ts`
- Modify: `package.json` scripts: `"seed": "tsx scripts/seed/index.ts"`, `"seed:check": "tsx scripts/seed/index.ts --dry-run"`

**Interfaces:**
- Consumes: Task 3 transforms.
- Produces: `npm run seed` → writes `src/data/museum-data.json` always; if `DATABASE_URL` in `.env.local` also `drizzle` upserts (delete-then-insert per slug); prints coverage table (period → artists → painting counts) and **exits 1 if any period < 3 artists or any artist < 8 paintings**, listing which alternates were tried.
- Wikidata painting query (per artist QID): instances of painting/class subtypes with `P18`, `P170`=artist, optional `P571` inception, sitelink count; `LIMIT 40`, ranked by sitelinks desc, take top N ≥ 8 that have Commons images; prefer ones with enwiki article (for story), else Commons description fallback: story = Wikipedia artist-article sentence mentioning the work if any, else painting label + year + artist (still Wikipedia-derived metadata only, no invented prose).

- [ ] **Step 1:** Implement fetchers: REST `page/summary/{title}`, action API `prop=extracts&explaintext&exsectionformat=wiki`, Wikidata `w/api.php wbsearchentities` + SPARQL endpoint POST. 250ms spacing, 3 retries, descriptive User-Agent.
- [ ] **Step 2:** Wire orchestrator; artist active years from Wikidata `P2031/P2032` (work period) else birth+25→death else period midrange.
- [ ] **Step 3:** Live smoke: run seed for 1 period flag `--only=baroque` → snapshot contains ≥3 artists ≥8 paintings each. Then full run `npm run seed`; fix curation gaps via alternates until coverage passes.
- [ ] **Step 4:** Commit snapshot + scripts: `feat: Wikipedia/Wikidata seed pipeline with coverage enforcement`.

### Task 5: Timeline — time scale + pan/zoom canvas

**Files:**
- Create: `src/components/timeline/timeScale.ts`, `src/components/timeline/useCanvasNav.ts`, `src/components/timeline/TimelineCanvas.tsx`, `src/components/timeline/timeline.module.css`
- Modify: `src/app/page.tsx` (server component: `getMuseumData()` → `<TimelineCanvas data={...}/>`)

**Interfaces:**
- Produces:

```ts
// timeScale.ts — piecewise-linear year→x so ancient eras compress but stay date-true
export function yearToX(year: number): number; // breakpoints: [500,0.35px/yr],[1300,2.2],[1600,3.5],[1850,6],[1950,10],[2026]
export function xToYear(x: number): number;
// useCanvasNav.ts
export function useCanvasNav(ref): { scale: number; tx: number; ty: number;
  flyTo(opts:{x:number,y:number,scale:number}): void }  // wheel-zoom at cursor, drag pan, GSAP-eased flyTo, clamped
```

- LOD contract consumed by Task 6/7: `scale < 1.6` = period view, `>= 1.6` = artist view (CSS class swap on container, GSAP crossfade).

- [ ] **Step 1:** Implement scale + nav hook (raw wheel/pointer handlers on container; transform a single inner `<div>` via `matrix`; GSAP `gsap.to(nav, {scale,tx,ty})` for flyTo; inertia optional-skip).
- [ ] **Step 2:** Render cosmos backdrop (layered CSS radial gradients + tiny twinkle stars via one `<canvas>` starfield) and a faint time axis with century ticks (labels fade by zoom level).
- [ ] **Step 3:** Render 16 period constellations at `yearToX(mid)`, alternating y lanes: nebula glow (period color), 5–9 star points connected by faint lines (deterministic from slug hash), name + date range. Verify visually with `npm run dev`. Commit: `feat: cosmos timeline canvas with period constellations`.

### Task 6: Timeline — artist nodes + semantic zoom

**Files:**
- Create: `src/components/timeline/PeriodConstellation.tsx`, `src/components/timeline/ArtistNode.tsx`, `src/components/timeline/laneLayout.ts`
- Modify: `TimelineCanvas.tsx`

**Interfaces:**
- Produces: `assignLanes(artists, yearToX, minGapPx): Map<slug, lane>` (greedy interval-graph coloring on [xStart,xEnd] spans); `ArtistNode` fires `onSelect(artistSlug)`.

- [ ] **Step 1:** Artists render inside their period's band at `x=yearToX(activeStart)..(activeEnd)` (a thin "career line" + node at midpoint, portrait thumbnail in a circular brass ring). Hidden below LOD threshold; GSAP timeline crossfades period label → artist field as scale crosses 1.6 (labels shrink/fade, artists scale-in stagger).
- [ ] **Step 2:** Hover state (glow + name), click → `onSelect`. Verify overlapping-career periods (Impressionism) don't collide. Commit: `feat: semantic zoom to artist nodes`.

### Task 7: Artist card (museum placard) — **CHECK-IN 2 after this task**

**Files:**
- Create: `src/components/timeline/ArtistCard.tsx`, `artistCard.module.css`

**Interfaces:**
- Consumes: `Artist` + `Period`; Produces: `onEnterMuseum(slug)`, `onClose()`.

- [ ] **Step 1:** Placard design: parchment panel (`--parchment`), hairline double border, engraved-style name in display serif, en-dash dates, period label in small caps with period color accent, portrait with subtle vignette, 3–4 line bio (from Wikipedia extract), "why they mattered" = second extract paragraph, footer: brass "Enter Museum →" button + Wikipedia source link. GSAP entrance: backdrop dim + card rise/settle (0.5s, `power3.out`), node-to-card scale origin.
- [ ] **Step 2:** **CHECK-IN 2:** screenshot card, short question: keep / adjust before applying everywhere. Apply verdict. Commit: `feat: museum placard artist card`.

### Task 8: Timeline filter dropdown (GSAP moment)

**Files:**
- Create: `src/components/timeline/FilterDropdown.tsx`, `filter.module.css`

**Interfaces:**
- Consumes: `flyTo` from `useCanvasNav`, periods+artists lists.
- Produces: filter state `{mode:'all'} | {mode:'period',slug} | {mode:'artist',slug}` lifted into `TimelineCanvas` (non-matching nodes GSAP-fade to 8% + desaturate; matching period auto-`flyTo`).

- [ ] **Step 1:** Build the dropdown: brass-trimmed trigger top-left; panel opens with GSAP timeline (clip-path reveal + stagger of rows 20ms); two tabs "Periods"/"Artists" whose content swap animates (old rows fall/fade, new rise, 0.35s overlap); artist tab includes type-to-filter input.
- [ ] **Step 2:** Wire selection → flyTo + dim others; "Clear" restores. Commit: `feat: animated period/artist filter`.

### Task 9: Gallery — room, materials, lighting, player

**Files:**
- Create: `src/app/museum/[slug]/page.tsx` (server: `getArtistWithPaintings`), `src/components/gallery/GalleryScene.tsx` (Canvas: `gl={{antialias:true}}`, `ACESFilmicToneMapping`, `outputColorSpace: SRGBColorSpace`, shadows `soft`), `src/components/gallery/Room.tsx`, `src/components/gallery/Player.tsx`, `src/components/gallery/proceduralTextures.ts`, `src/components/gallery/layout.ts`

**Interfaces:**
- Produces:

```ts
// layout.ts — pure, unit-testable
export type Slot = { pos: [number,number,number]; rotY: number; wallIndex: number };
export function computeRoomLayout(paintings: {aspectRatio:number}[]): {
  roomW: number; roomL: number; slots: Slot[] }; // paintings at eye height 1.6m, ≥1.2m gaps,
  // distributed long walls first then end walls; roomL grows with count
// proceduralTextures.ts — CanvasTexture generators (no network): oak plank floor
// (color+roughness), warm plaster wall (subtle noise normal via bump), dark ceiling
```

- Player: `PointerLockControls` + WASD (`keydown` set), speed 3 m/s, AABB clamp to room inner bounds minus 0.4m; click-to-lock overlay with controls hint.
- Lighting rig: near-black ambient (0.08), 2 dim ceiling fill points, `<Environment>` from drei `Lightformer`s (no CDN), floor = `MeshReflectorMaterial` (blur [300,100], mixStrength 0.8, roughness from texture).

- [ ] **Step 1:** Build empty room + player; verify walk/collide at 60fps.
- [ ] **Step 2:** Commit: `feat: walkable PBR gallery room`.

### Task 10: Gallery — paintings, frames, spotlights

**Files:**
- Create: `src/components/gallery/PaintingFrame.tsx`, `src/components/gallery/Spotlight.tsx`, `src/components/gallery/TitleWall.tsx`

**Interfaces:**
- Consumes: `Slot[]` from layout, `Painting[]`.
- Produces: `PaintingFrame` emits `onInspect(painting, worldPos)`; painting plane sized h=1.5m (portrait) / w scaled by aspect, frame = 4 beveled box segments, `MeshPhysicalMaterial{color:'#2a2118', clearcoat:0.6, metalness:0.3, roughness:0.35}` + thin gold inner lip; canvas mesh `meshStandardMaterial` with `useTexture(thumb→full swap on load)`, slight `roughness 0.85`.
- Each slot: `SpotLight` 2.2m out from wall at ceiling, target=painting center, `angle=0.5, penumbra=0.9, decay=2, castShadow, shadow.mapSize 1024, bias -0.0004`; only lights within 12m of player active (perf).
- `TitleWall`: artist name + dates as 3D text (drei `Text`) opposite entrance.

- [ ] **Step 1:** Implement; verify: soft shadow pools under each painting, glare streak on frame clearcoat when walking past, reflections on floor.
- [ ] **Step 2:** Commit: `feat: paintings with individual spotlights and PBR frames`.

### Task 11: Inspect view + museum entry — **CHECK-IN 3 after this task**

**Files:**
- Create: `src/components/gallery/InspectOverlay.tsx`, `src/components/gallery/useInspect.ts`, `src/components/EnterTransition.tsx`
- Modify: `ArtistCard.tsx` (Enter Museum → transition → `router.push`), `GalleryScene.tsx`

**Interfaces:**
- Entry interaction (proposal for check-in): card's Enter button → GSAP: card recedes/blurs, black iris-wipe with artist name serif title (museum wall vinyl style) → route; gallery fades from black facing the title wall.
- Inspect interaction (proposal): crosshair dot center-screen; raycast hover → frame brightens + cursor ring; click → pointer unlock + GSAP camera dolly to painting normal (1.2m away) → DOM overlay slides in from right third: hi-res image (zoomable wheel), title, year, story, fun-facts as brass-bulleted list, Wikipedia link; Esc/✕ eases camera back and re-locks.

- [ ] **Step 1:** Implement both. **Step 2:** **CHECK-IN 3** (short): describe/screenshot both interactions, ask keep/adjust. Apply verdict. Commit: `feat: museum entry transition and painting inspect view`.

### Task 12: Polish + verification

**Files:**
- Modify: globals, loading states (`loading.tsx` both routes: skeleton placard / "hanging the collection…"), `README.md`, `.env.example`

- [ ] **Step 1:** Perf pass (draw calls, texture sizes ≤2048 in-gallery, lazy spotlight shadows), `npm run build` clean, `npx vitest run` green.
- [ ] **Step 2:** Manual E2E per superpowers:verification-before-completion: timeline zoom → filter → card → museum → inspect → back. Fix findings.
- [ ] **Step 3:** Final commit: `chore: polish, loading states, README`.

## Self-Review

- **Spec coverage:** 16 periods (Task 4 config), ≥3 artists/≥8 paintings enforced (Task 4 exit-1), Wikipedia-only (Tasks 3–4 transforms carry source URLs), Neon storage + never-print (Task 2/4), realism checklist (Tasks 9–10), filter animation (Task 8), check-ins (Tasks 7, 11 + timeline direction already approved). ✔
- **Placeholders:** none — every step names concrete values. ✔
- **Type consistency:** `MuseumData`/`Painting` defined once in Task 2, consumed by name elsewhere; `yearToX`, `flyTo`, `computeRoomLayout` signatures match usage sites. ✔

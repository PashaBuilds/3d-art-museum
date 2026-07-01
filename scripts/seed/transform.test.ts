import { describe, expect, it } from "vitest";
import summaryFixture from "./fixtures/summary-caravaggio.json";
import sparqlFixture from "./fixtures/sparql-paintings.json";
import extractFixture from "./fixtures/extract-nightwatch.json";
import {
  commonsImageUrls,
  extractToStoryAndFacts,
  parseYear,
  sparqlToPaintingCandidates,
  summaryToArtistPatch,
} from "./transform";

describe("summaryToArtistPatch", () => {
  it("maps extract, original portrait and desktop url", () => {
    const patch = summaryToArtistPatch(summaryFixture);
    expect(patch.bio).toContain("Michelangelo Merisi da Caravaggio");
    expect(patch.portraitUrl).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/2/2a/Bild-Ottavio_Leoni%2C_Caravaggio.jpg",
    );
    expect(patch.wikiUrl).toBe("https://en.wikipedia.org/wiki/Caravaggio");
  });

  it("returns null portrait when images are missing", () => {
    const { thumbnail, originalimage, ...rest } = summaryFixture;
    const patch = summaryToArtistPatch(rest);
    expect(patch.portraitUrl).toBeNull();
  });
});

describe("parseYear", () => {
  it("parses plain years", () => expect(parseYear("1642")).toBe(1642));
  it("parses circa years", () => expect(parseYear("c. 1503")).toBe(1503));
  it("parses ranges to the start year", () =>
    expect(parseYear("1503–1506")).toBe(1503));
  it("parses ISO timestamps", () =>
    expect(parseYear("1642-01-01T00:00:00Z")).toBe(1642));
  it("returns null for junk", () => expect(parseYear("unknown")).toBeNull());
});

describe("sparqlToPaintingCandidates", () => {
  const candidates = sparqlToPaintingCandidates(sparqlFixture);

  it("dedupes by qid and sorts by sitelinks desc", () => {
    expect(candidates.map((c) => c.qid)).toEqual([
      "Q219831",
      "Q2098838",
      "Q40000000",
    ]);
  });

  it("decodes the Commons filename from the FilePath url", () => {
    expect(candidates[0].commonsFile).toBe("The Night Watch - HD.jpg");
  });

  it("derives year fields from inception", () => {
    expect(candidates[0].yearNum).toBe(1642);
    expect(candidates[0].yearText).toBe("1642");
  });

  it("extracts the enwiki article title when present, else null", () => {
    expect(candidates[0].articleTitle).toBe("The Night Watch");
    expect(candidates[1].articleTitle).toBeNull();
  });

  it("flags label-less items (Qid labels) so the orchestrator can skip them", () => {
    expect(candidates[2].title).toBe("Q40000000");
    expect(candidates[2].hasRealLabel).toBe(false);
    expect(candidates[0].hasRealLabel).toBe(true);
  });
});

describe("extractToStoryAndFacts", () => {
  const { story, funFacts } = extractToStoryAndFacts(
    extractFixture.extract,
    extractFixture.url,
  );

  it("builds the story from the lead, ending at a sentence boundary under ~700 chars", () => {
    expect(story.startsWith("Militia Company of District II")).toBe(true);
    expect(story.length).toBeLessThanOrEqual(700);
    expect(story.endsWith(".")).toBe(true);
  });

  it("pulls verbatim sentences only from fact-bearing sections", () => {
    expect(funFacts.length).toBeGreaterThanOrEqual(2);
    expect(funFacts.length).toBeLessThanOrEqual(4);
    const texts = funFacts.map((f) => f.text);
    expect(texts.some((t) => t.includes("bread knife"))).toBe(true);
    // Nothing from References, nothing shorter than 40 chars
    expect(texts.every((t) => !t.includes("bibliography entries"))).toBe(true);
    expect(texts.every((t) => t.length >= 40 && t.length <= 260)).toBe(true);
  });

  it("attaches the article url as source on every fact", () => {
    expect(funFacts.every((f) => f.sourceUrl === extractFixture.url)).toBe(
      true,
    );
  });
});

describe("commonsImageUrls", () => {
  it("builds FilePath urls with encoded underscored filenames", () => {
    const { imageUrl, thumbUrl } = commonsImageUrls("The Night Watch - HD.jpg");
    expect(imageUrl).toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/The_Night_Watch_-_HD.jpg",
    );
    expect(thumbUrl).toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/The_Night_Watch_-_HD.jpg?width=480",
    );
  });

  it("percent-encodes special characters", () => {
    const { imageUrl } = commonsImageUrls("Grande Odalisque, Ingres.jpg");
    expect(imageUrl).toBe(
      "https://commons.wikimedia.org/wiki/Special:FilePath/Grande_Odalisque%2C_Ingres.jpg",
    );
  });
});

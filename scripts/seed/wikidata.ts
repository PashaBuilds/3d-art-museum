import { fetchJson } from "./fetch";
import { parseYear, type SparqlResult } from "./transform";

const SPARQL_ENDPOINT = "https://query.wikidata.org/sparql";

async function sparql(query: string): Promise<SparqlResult> {
  return fetchJson<SparqlResult>(SPARQL_ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/sparql-results+json",
    },
    body: new URLSearchParams({ query }).toString(),
  });
}

const PAINTING = "wd:Q3305213"; // painting
const WORK_OF_ART = "wd:Q838948"; // work of art (murals, sculpture, installations…)

/** Works by an artist that have a Commons image, ranked later by sitelinks. */
export async function queryWorks(
  artistQid: string,
  broad: boolean,
): Promise<SparqlResult> {
  const roots = broad ? `${PAINTING} ${WORK_OF_ART}` : PAINTING;
  const query = `
SELECT ?item ?itemLabel ?image ?inception ?sitelinks ?article WHERE {
  ?item wdt:P170 wd:${artistQid} ;
        wdt:P18 ?image ;
        wikibase:sitelinks ?sitelinks .
  ?item wdt:P31/wdt:P279* ?root .
  VALUES ?root { ${roots} }
  OPTIONAL { ?item wdt:P571 ?inception . }
  OPTIONAL {
    ?article schema:about ?item ;
             schema:isPartOf <https://en.wikipedia.org/> .
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 80`;
  return sparql(query);
}

export type ArtistDates = {
  birthYear: number | null;
  deathYear: number | null;
  workStart: number | null;
  workEnd: number | null;
};

export async function queryArtistDates(
  artistQid: string,
): Promise<ArtistDates> {
  const query = `
SELECT ?birth ?death ?workStart ?workEnd WHERE {
  OPTIONAL { wd:${artistQid} wdt:P569 ?birth . }
  OPTIONAL { wd:${artistQid} wdt:P570 ?death . }
  OPTIONAL { wd:${artistQid} wdt:P2031 ?workStart . }
  OPTIONAL { wd:${artistQid} wdt:P2032 ?workEnd . }
}
LIMIT 1`;
  const json = await sparql(query);
  const b = json.results.bindings[0] ?? {};
  return {
    birthYear: parseYear(b.birth?.value),
    deathYear: parseYear(b.death?.value),
    workStart: parseYear(b.workStart?.value),
    workEnd: parseYear(b.workEnd?.value),
  };
}

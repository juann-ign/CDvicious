// The query reads Wikidata's public catalog. It never receives a saved library.
import { writeFile, mkdir, rename, rm } from "node:fs/promises";

const rowLimit = 100_001;
const endpoint = new URL("https://query.wikidata.org/sparql");
const query = `
SELECT ?spotify ?item ?label WHERE {
  ?item wdt:P2205 ?spotify ;
        wdt:P136 ?genre .
  ?genre rdfs:label ?label .
  FILTER(LANG(?label) = "en")
}
LIMIT ${rowLimit}
`;
endpoint.searchParams.set("query", query);

const response = await fetch(endpoint, {
  headers: {
    Accept: "application/sparql-results+json",
    "User-Agent": "CDvicious/0.1 (https://github.com/juann-ign/CDvicious; public genre snapshot)",
  },
  signal: AbortSignal.timeout(70_000),
});
if (!response.ok) {
  const retryAfter = response.headers.get("retry-after");
  throw new Error(`Wikidata returned HTTP ${response.status}${retryAfter ? ` (Retry-After: ${retryAfter})` : ""}`);
}

const payload = await response.json();
const rows = payload?.results?.bindings;
if (!Array.isArray(rows) || !rows.length || rows.length >= rowLimit) {
  throw new Error("Wikidata returned an empty or truncated result");
}

const byEdition = new Map();
for (const row of rows) {
  const spotifyId = row.spotify?.value;
  const itemId = /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(row.item?.value ?? "")?.[1];
  const label = row.label?.value;
  if (typeof spotifyId !== "string" || !/^[A-Za-z0-9]{22}$/.test(spotifyId) || !itemId || typeof label !== "string" || !label.trim()) continue;
  const key = `${spotifyId}:${itemId}`;
  let genres = byEdition.get(key);
  if (!genres) {
    genres = new Set();
    byEdition.set(key, genres);
  }
  genres.add(label.normalize("NFC").trim());
}

// Keep conflicting items in the snapshot so the matcher can reject ambiguity.
const recordLines = [...byEdition.keys()].sort().map((key) => {
  const [spotifyId, itemId] = key.split(":");
  return `    ${JSON.stringify([spotifyId, itemId, [...byEdition.get(key)].sort()])}`;
});
if (!recordLines.length) throw new Error("Wikidata returned no valid album matches");
const dataDir = new URL("../src/data/", import.meta.url);
await mkdir(dataDir, { recursive: true });
const destination = new URL("wikidata-genre-index.json", dataDir);
const pending = new URL(`wikidata-genre-index.${process.pid}.tmp`, dataDir);
try {
  await writeFile(pending, `{\n  "records": [\n${recordLines.join(",\n")}\n  ]\n}\n`, { flag: "wx" });
  await rename(pending, destination);
} finally {
  await rm(pending, { force: true });
}
console.log(`Imported ${recordLines.length} Spotify album / Wikidata item pairs from ${rows.length} claims`);

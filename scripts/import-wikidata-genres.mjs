// The query reads Wikidata's public catalog. It never receives a saved library.
import { writeFile, mkdir, readFile, rename, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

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

export function buildWikidataSnapshot(payload, previousRecords = []) {
  const rows = payload?.results?.bindings;
  if (!Array.isArray(rows) || !rows.length || rows.length >= rowLimit) {
    throw new Error("Wikidata returned an empty or truncated result");
  }

  const byEdition = new Map();
  let rejected = 0;
  for (const row of rows) {
    const spotifyId = row?.spotify?.value;
    const itemId = /^https?:\/\/www\.wikidata\.org\/entity\/(Q[1-9]\d*)$/.exec(row?.item?.value ?? "")?.[1];
    const label = row?.label?.value;
    if (typeof spotifyId !== "string" || !/^[A-Za-z0-9]{22}$/.test(spotifyId) || !itemId || typeof label !== "string" || !label.trim()) {
      rejected++;
      continue;
    }
    const key = `${spotifyId}:${itemId}`;
    let genres = byEdition.get(key);
    if (!genres) {
      genres = new Set();
      byEdition.set(key, genres);
    }
    genres.add(label.normalize("NFC").trim());
  }

  // Keep conflicting items in the snapshot so the matcher can reject ambiguity.
  const records = [...byEdition.keys()].sort().map((key) => {
    const [spotifyId, itemId] = key.split(":");
    return [spotifyId, itemId, [...byEdition.get(key)].sort()];
  });
  if (!records.length) throw new Error("Wikidata returned no valid album matches");
  const ids = new Set(records.map(([id]) => id));
  const oldIds = new Set(previousRecords.map(([id]) => id));
  const retained = [...oldIds].filter(id => ids.has(id)).length;
  if (oldIds.size && retained < oldIds.size * 0.9) throw new Error("Wikidata result lost over 10% of previous IDs");
  const conflictingIds = new Set();
  for (let index = 1; index < records.length; index++) {
    if (records[index][0] === records[index - 1][0]) conflictingIds.add(records[index][0]);
  }
  return { records, stats: { claims: rows.length, rejected, distinctSpotifyIds: ids.size, conflictingIds: conflictingIds.size } };
  }

async function refresh() {
  const response = await fetch(endpoint, {
    headers: {
      Accept: "application/sparql-results+json",
      "User-Agent": "CDvicious/0.1 (https://github.com/juann-ign/CDvicious; public genre snapshot)",
    },
    signal: AbortSignal.timeout(70_000),
  });
  if (!response.ok || response.headers.has("x-sparql-maxrows")) {
    const retryAfter = response.headers.get("retry-after");
    throw new Error(`Wikidata returned HTTP ${response.status}${retryAfter ? ` (Retry-After: ${retryAfter})` : ""}`);
  }
  const dataDir = new URL("../src/data/", import.meta.url);
  await mkdir(dataDir, { recursive: true });
  const destination = new URL("wikidata-genre-index.json", dataDir);
  const previous = await readFile(destination, "utf8").then(JSON.parse, (error) => {
    if (error.code === "ENOENT") return { records: [] };
    throw error;
  });
  const { records, stats } = buildWikidataSnapshot(await response.json(), previous.records);
  const metadata = { endpoint: endpoint.origin + endpoint.pathname, retrievedOn: new Date().toISOString().slice(0, 10), license: "CC0-1.0", ...stats };
  const recordLines = records.map(record => `    ${JSON.stringify(record)}`);
  const pending = new URL(`wikidata-genre-index.${process.pid}.tmp`, dataDir);
  try {
    await writeFile(pending, `{\n  "metadata": ${JSON.stringify(metadata)},\n  "records": [\n${recordLines.join(",\n")}\n  ]\n}\n`, { flag: "wx" });
    await rename(pending, destination);
  } finally {
    await rm(pending, { force: true });
  }
  console.log(JSON.stringify(metadata));
  }

  if (resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) await refresh();

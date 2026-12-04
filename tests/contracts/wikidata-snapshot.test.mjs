import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWikidataSnapshot } from "../../scripts/import-wikidata-genres.mjs";

const spotifyId = "A".repeat(22);
const row = (item, label) => ({ spotify: { value: spotifyId }, item: { value: `http://www.wikidata.org/entity/${item}` }, label: { value: label } });

test("Wikidata snapshot sorts and deduplicates labels while retaining ID conflicts", () => {
  const bindings = [row("Q2", "Rock"), row("Q1", "Jazz"), row("Q1", "Jazz"), row("Q1", "Bebop"), {}];
  const { records, stats } = buildWikidataSnapshot({ results: { bindings } });
  assert.deepEqual(records, [[spotifyId, "Q1", ["Bebop", "Jazz"]], [spotifyId, "Q2", ["Rock"]]]);
  assert.deepEqual(stats, { claims: 5, rejected: 1, distinctSpotifyIds: 1, conflictingIds: 1 });
});

test("Wikidata snapshot rejects malformed, empty and materially degraded results", () => {
  assert.throws(() => buildWikidataSnapshot({}), /empty or truncated/);
  assert.throws(() => buildWikidataSnapshot({ results: { bindings: [{}] } }), /no valid/);
  assert.throws(() => buildWikidataSnapshot({ results: { bindings: [row("Q2", "Rock")] } }, [["B".repeat(22), "Q1", ["Jazz"]]]), /lost over/);
});

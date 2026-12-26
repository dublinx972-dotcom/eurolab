import { writeFileSync } from "node:fs";
import { ids, rule } from "../packages/games/index.ts";
import { exhaustive, space } from "../packages/combinatorics/index.ts";
import { defaults, select, exactTop } from "../packages/models/index.ts";
import assert from "node:assert/strict";
const result = [];
for (const game of ids) {
  const r = rule(game),
    c = { ...defaults(game), model: "M5" as const },
    sp = space(r);
  let checksum = 0;
  const start = performance.now(),
    mem = process.memoryUsage().rss;
  const count = exhaustive(r, (a, b, i) => {
    checksum = (checksum + a[0] + b[0] + (i % 7)) >>> 0;
  });
  assert.equal(count, sp.total);
  const end = performance.now();
  const x = select(r, [], c);
  assert.equal(x.selected.length, 5);
  const t = performance.now();
  exactTop(r, [], c);
  const last = performance.now();
  result.push({
    game,
    count,
    checksum,
    enumerationMs: end - start,
    ranking50kMs: t - end,
    exactTop5Ms: last - t,
    rssBefore: mem,
    rssAfter: process.memoryUsage().rss,
    peakRssKiB: process.resourceUsage().maxRSS,
  });
}
const record = {
  at: new Date().toISOString(),
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  device: "ordinateur",
  result,
};
console.log(record);
writeFileSync("BENCHMARKS.json", JSON.stringify(record, null, 2) + "\n");

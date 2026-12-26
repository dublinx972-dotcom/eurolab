import test from "node:test";
import assert from "node:assert/strict";
import { catchUp, updateCumul } from "../packages/validation/prospective.ts";
test("Rattrapage de plusieurs publications et exclusion des engagements tardifs", () => {
  const rows = ["2026-01-03", "2026-01-05", "2026-01-07"].map((date) => ({
    date,
    nums: [1, 2, 3, 4, 5],
    extra: [1],
  }));
  assert.deepEqual(catchUp(rows, rows[0].date), [2, 3]);
  assert.deepEqual(catchUp(rows, rows[2].date), [3]);
  assert.throws(() => catchUp(rows, "2024-01-01"));
  const entry = {
    model: "M0",
    version: "0.1",
    gross: 2,
    cost: 11,
    exact: false,
    meanHits: 0.4,
    verified: true,
  };
  const a = updateCumul(null, rows[0].date, [
    entry,
    { ...entry, model: "M8", verified: false },
  ]);
  assert.equal(Object.keys(a.groups).length, 1);
  assert.deepEqual(updateCumul(a, a.date, [entry]), a);
  const b = updateCumul(a, rows[1].date, [
    { ...entry, meanHits: 0.6, gross: null },
  ]);
  assert.deepEqual(b.groups["M0 · 0.1"], {
    n: 2,
    gross: null,
    cost: 22,
    exact: 0,
    meanHits: 0.5,
  });
  assert.throws(() => updateCumul(b, rows[2].date, [entry, entry]));
  assert.throws(() => updateCumul(b, a.date, []));
});

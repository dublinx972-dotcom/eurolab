import test from "node:test";
import assert from "node:assert/strict";
import { ids } from "../packages/games/index.ts";
import { type Batch, review } from "../packages/suggestions/index.ts";
import {
  lineScore,
  scoreboard,
  scoreSources,
} from "../apps/mobile/src/scoreboard.ts";

for (const g of ids) {
  const loto = g === "loto",
    date = loto ? "2026-12-26" : "2026-12-25";
  const draw = { date, nums: [1, 2, 3, 4, 5], extra: loto ? [6] : [6, 8] };
  const miss = { nums: [6, 7, 8, 9, 10], extra: loto ? [1] : [1, 2] };
  const partial = { nums: [1, 5, 7, 8, 9], extra: loto ? [6] : [6, 7] };
  const batch: Batch = {
    created: date + "T12:00:00Z",
    label: "Série 1",
    selected: [miss, partial],
  };
  test(g + " • correspondances exactes avec compléments séparés", () => {
    assert.deepEqual(lineScore(g, miss, draw), {
      n: 0,
      b: 0,
      numbers: "Aucun bon numéro",
      extra: loto ? "N° Chance manqué" : "Aucune étoile",
    });
    const onlyBonus = lineScore(g, { ...miss, extra: draw.extra }, draw);
    assert.equal(onlyBonus.n, 0);
    assert.equal(onlyBonus.b, draw.extra.length);
    assert.equal(
      onlyBonus.extra,
      loto ? "N° Chance trouvé" : "2 étoiles sur 2",
    );
    assert.equal(
      lineScore(g, partial, draw).extra,
      loto ? "N° Chance trouvé" : "1 étoile sur 2",
    );
    assert.equal(
      lineScore(g, { ...miss, nums: [5, 9, 10, 11, 12] }, draw).numbers,
      "1 bon numéro",
    );
    assert.equal(lineScore(g, draw, draw).numbers, "5 bons numéros");
  });
  test(g + " • ordre d’origine, séries répétées et ex æquo", () => {
    const batches = [
      batch,
      { ...batch, label: "Série 2", selected: [partial] },
    ];
    const a = scoreboard(g, draw, batches)!;
    assert.deepEqual(
      a.lines.map((t) => [t.series, t.position, t.n, t.b]),
      [
        [1, 1, 0, 0],
        [1, 2, 2, 1],
        [2, 1, 2, 1],
      ],
    );
    assert.equal(a.best.position, 2);
    assert.equal(a.best.n, 2);
    assert.equal(a.ties, 2);
    assert.equal(review(g, draw, batches)?.distinct, 2);
    assert.equal(scoreboard(g, draw, []), null);
  });
  test(g + " • priorité personnelle et rejet des sélections tardives", () => {
    const r = {
      game: g,
      date,
      batches: [{ ...batch, label: "M0" }],
      suggestion: { ...batch, label: "S1" },
    };
    assert.equal(scoreSources(g, date, r, [batch])[0].id, "mine");
    assert.equal(scoreSources(g, date, r, [])[0].id, "s");
    assert.equal(
      scoreSources(g, date, { ...r, suggestion: undefined }, [])[0].id,
      "all",
    );
    assert.equal(
      scoreSources(g, date, undefined, [
        { ...batch, created: date + "T19:15:00Z" },
      ]).length,
      0,
    );
    assert.equal(
      scoreSources(g, date, undefined, [
        { ...batch, received: date + "T20:00:00Z" },
      ]).length,
      0,
    );
    assert.equal(
      scoreSources(g, date, { ...r, date: "2026-01-01" }, []).length,
      0,
    );
  });
}

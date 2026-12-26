import test from "node:test";
import assert from "node:assert/strict";
import { guard } from "../scripts/challenger.ts";
import { readFileSync } from "node:fs";
test("Agent désactivé et propositions bornées", () => {
  const limits = JSON.parse(
    readFileSync("research/shared/limits.json", "utf8"),
  );
  assert.equal(limits.autoPromotion, false);
  if (!limits.enabled) assert.equal(limits.budgetEuro, 0);
  const p = {
    game: "loto",
    hypothesis: "h",
    rationale: "r",
    limitations: "l",
    reject: false,
    terms: [{ feature: "pairs", weight: 1, power: 2 }],
  };
  assert.equal(guard(p).terms.length, 1);
  for (const t of [
    { feature: "commande", weight: 0, power: 1 },
    { feature: "pairs", weight: 11, power: 1 },
    { feature: "pairs", power: 9, weight: 0 },
  ])
    assert.throws(() => guard({ ...p, terms: [t] }));
});

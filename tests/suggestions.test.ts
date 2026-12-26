import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ids, type Draw, rule, validate } from "../packages/games/index.ts";
import { all, defaults } from "../packages/models/index.ts";
import {
  type Review,
  following,
  onTime,
  review,
  refine,
  propose,
  verifyRelease,
  inspectSeals,
} from "../packages/suggestions/index.ts";
import { seal } from "../packages/validation/index.ts";
import { collect } from "../apps/mobile/src/personal.ts";
import type { Local } from "../apps/mobile/src/format.ts";
for (const g of ids) {
  const data = JSON.parse(
    readFileSync("data/" + g + "/principal.json", "utf8"),
  ) as Draw[];
  const i = data.findLastIndex(
    (d, i) =>
      i > 1000 &&
      following(g, data[i - 1].date) === d.date &&
      onTime(g, d.date, d.date + "T09:00:00Z"),
  );
  const rows = data.slice(i - 210, i),
    actual = data[i],
    date = actual.date,
    last = rows.at(-1)!,
    now = new Date(date + "T09:00:00Z");
  const created = now.toISOString(),
    received = date + "T09:01:00Z",
    late = date + "T20:45:00Z";
  const config = { ...defaults(g), k: 100 },
    r = rule(g, date);
  const local: Local = { config, sims: [], proofs: [], folds: [], manual: [] };
  test(g + " • bilan des grilles distinctes et des compléments", () => {
    const t = {
      nums: [...actual.nums].reverse(),
      extra: [...actual.extra].reverse(),
    };
    const different = {
      nums: actual.nums,
      extra: actual.extra.map((x) => 1 + (x % r.m)),
    };
    const a = review(g, actual, [
      { label: "A", created, selected: [actual, different] },
      { label: "B", created, selected: [t] },
    ])!;
    assert.equal(a.total, 3);
    assert.equal(a.distinct, 2);
    assert.equal(a.plus, 1);
    assert.equal(a.distribution[5], 2);
    assert.equal(a.common.length, 5);
    assert.deepEqual(a.items[0].labels, ["A", "B"]);
    assert.equal(a.expected, 25 / r.n);
    assert.equal(a.cost, r.price! * 2);
    assert.equal(review(g, actual, []), null);
  });
  test(
    g + " • seule la sélection antérieure vérifiée est recevable",
    async () => {
      const s = await seal(g, rows, date, config, "test", now);
      const allRows = [...rows, actual];
      assert.equal(
        (await inspectSeals(g, allRows, [s], received, "preuve")).length,
        1,
      );
      assert.equal(
        (await inspectSeals(g, allRows, [s], late, "preuve")).length,
        0,
      );
      assert.equal(
        (await inspectSeals(g, allRows.slice(1), [s], received)).length,
        0,
      );
      assert.equal(
        (await inspectSeals(g, allRows, [{ ...s, hash: "modifiée" }], received))
          .length,
        0,
      );
      assert.equal(
        (await inspectSeals(g, allRows, [s], date + "T08:00:00Z")).length,
        0,
      );
      const sim = {
        game: g,
        date,
        selected: s.proof.selected,
        kind: "sim",
        created,
        config,
      };
      const privateData = await collect(g, allRows, {
        ...local,
        proofs: [s],
        sims: [sim, { ...sim, created: late }],
      });
      assert.equal(privateData.excluded, 1);
      assert.equal(privateData.byDate.get(date)?.length, 2);
      assert.equal(
        review(g, actual, privateData.history[0].batches)?.distinct,
        config.final,
      );
    },
  );
  test(
    g + " • sélection reproductible, historique figé, bilan personnel différé",
    async () => {
      const s = await propose(g, rows, [], date, "test", 5, 42, {}, now);
      const signed = { ...s, sha: "git", received };
      assert.equal(await verifyRelease(g, rows, date, s), false);
      assert.equal(await verifyRelease(g, rows, date, signed), true);
      assert.equal(
        await verifyRelease(g, rows, date, { ...signed, received: late }),
        false,
      );
      assert.equal(await verifyRelease(g, rows.slice(2), date, signed), false);
      const wrong = structuredClone(signed);
      wrong.proposal.selected.pop();
      assert.equal(await verifyRelease(g, rows, date, wrong), false);
      const p = s.proposal;
      assert.equal(p.window, config.window);
      assert.equal(new Set(p.selected.map((t) => t.nums.join(","))).size, 5);
      assert.equal(p.selected[0].fresh, 5);
      for (const t of p.selected) validate(g, { ...t, date }, true);
      const upcoming = await collect(g, rows, { ...local, suggestions: [s] });
      assert.equal(upcoming.byDate.size, 0);
      const past = await collect(g, [...rows, actual], {
        ...local,
        suggestions: [s, wrong],
      });
      assert.equal(past.excluded, 1);
      assert.equal(past.byDate.get(date)?.[0].selected.length, 5);
      const future: Review = {
        game: g,
        date,
        batches: [{ label: "futur", model: "M0", created, selected: [actual] }],
      };
      assert.deepEqual(
        refine(g, rows, [future], date, 5, 42).selected,
        p.selected,
      );
      assert.throws(() => refine(g, [...rows, actual], [], date));
      assert.throws(() => refine(g, rows, [], date, 501));
      await assert.rejects(propose(g, rows, [], following(g, date), "test"));
      await assert.rejects(
        propose(g, rows, [], date, "test", 5, 42, {}, new Date(late)),
      );
    },
  );
  test(
    g +
      " • les résultats antérieurs et les fréquences interviennent dans le calcul",
    () => {
      const past: Review = {
        game: g,
        date: last.date,
        batches: all.map((model) => ({
          model,
          created: last.date + "T10:00:00Z",
          label: model,
          selected: [last],
        })),
      };
      const out = refine(g, rows, [past], date);
      assert.deepEqual(out.priorDates, [last.date]);
      for (const t of out.selected) {
        assert.ok(Math.abs(t.adjustment - (5 - 25 / r.n) / 21) < 1e-10);
        const window = rows.slice(-config.window);
        const freq =
          window.reduce(
            (v, d) =>
              v +
              (d.nums.filter((x) => t.nums.includes(x)).length * r.n) / 5 +
              (d.extra.filter((x) => t.extra.includes(x)).length * r.m) / r.b,
            0,
          ) /
          window.length /
          (5 + r.b);
        assert.ok(Math.abs(t.frequency - freq) < 1e-10);
      }
    },
  );
}

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  type Game,
  type Draw,
  rule,
  ids,
  validate,
  matches,
  prizeRank,
  gain,
  nextDate,
  paris,
} from "../packages/games/index.ts";
import {
  ticket,
  index,
  rank,
  sample,
  random,
  walk,
  space,
  hyper,
  fiveChance,
} from "../packages/combinatorics/index.ts";
import {
  defaults,
  all,
  select,
  exactTop,
  train,
} from "../packages/models/index.ts";
import {
  prepare,
  fold,
  compare,
  schedule,
} from "../packages/backtesting/index.ts";
import { tail, wilson, holm, anomaly } from "../packages/statistics/index.ts";
import { seal, verify, digest } from "../packages/validation/index.ts";
import { parseManual } from "../packages/storage/index.ts";
const load = (g: Game): Draw[] =>
  JSON.parse(readFileSync("data/" + g + "/principal.json", "utf8"));
for (const g of ids) {
  const r = rule(g),
    sp = space(r),
    a = load(g),
    c = { ...defaults(g), k: 300 };
  test(g + " • univers et bijection", () => {
    assert.deepEqual(
      sp,
      g === "loto"
        ? { main: 1906884, bonus: 10, total: 19068840 }
        : { main: 2118760, bonus: 66, total: 139838160 },
    );
    for (const i of [0, 1, sp.total - 1, ...sample(sp.total, 5000, 32)])
      assert.equal(index(ticket(i, r), r), i);
    let count = 0;
    walk(r.n, 5, (x, i) => {
      if (i % 173 === 0) assert.equal(rank(x), i);
      count++;
    });
    assert.equal(count, sp.main);
    assert.ok(
      Math.abs(
        Array.from({ length: 6 }, (_, x) => hyper(r.n, 5, x)).reduce(
          (a, b) => a + b,
        ) - 1,
      ) < 1e-12,
    );
  });
  test(g + " • historique, limites et ordre strict", () => {
    assert.ok(a.length > 1500);
    a.forEach((d, i) => {
      validate(g, d);
      if (i) assert.ok(a[i - 1].date < d.date);
    });
    for (const patch of [
      { nums: [1, 2, 3, 4, 4] },
      { nums: [1, 2, 3, 4, 51] },
      { extra: [0] },
      { extra: g === "loto" ? [11] : [4, 13] },
      { extra: [] },
      { date: "2020-02-31" },
    ])
      assert.throws(() => validate(g, { ...a.at(-1)!, ...patch }));
    assert.throws(() => parseManual(g, JSON.stringify([a[0], a[0]]), []));
    assert.throws(() =>
      parseManual(
        g,
        JSON.stringify([{ ...a.at(-1), nums: [1, 2, 3, 4, 5] }]),
        a,
      ),
    );
  });
  test(g + " • M0 sans remise, témoin et biais injecté", () => {
    const ids = sample(sp.total, 50000, 199);
    assert.equal(new Set(ids).size, 50000);
    assert.deepEqual(ids, sample(sp.total, 50000, 199));
    const rng = random(90),
      rows = Array.from({ length: 1400 }, (_, i) => ({
        ...ticket(rng(sp.total), r),
        date: String(i),
      }));
    assert.ok(anomaly(rows, r.n) > 0.01);
    const biased = rows.map((d, i) =>
      i % 3 || d.nums.includes(1) ? d : { ...d, nums: [1, ...d.nums.slice(1)] },
    );
    assert.ok(anomaly(biased, r.n) < 1e-8);
  });
  test(g + " • dix moteurs, classement exhaustif et indépendance", () => {
    for (const model of all) {
      const p = { ...c, model },
        x = select(r, a, p),
        y = select(r, a, p);
      assert.deepEqual(x.selected, y.selected);
      assert.equal(new Set(x.pool).size, c.k);
      assert.deepEqual([...x.pool].sort(), [...select(r, a, c).pool].sort());
      for (const t of x.selected) validate(g, { ...t, date: a.at(-1)!.date });
    }
    const tiny = { ...r, n: 8, m: 4 },
      p = { ...c, model: "M2" as const },
      calc = train(tiny, [], p);
    const ranks = Array.from({ length: space(tiny).total }, (_, i) =>
      calc.score(ticket(i, tiny)),
    )
      .sort((a, b) => b - a)
      .slice(0, c.final);
    assert.deepEqual(
      exactTop(tiny, [], p).map((x) => x.score),
      ranks,
    );
  });
  test(g + " • futur invisible, reprise et mêmes groupes de candidats", () => {
    const i = a.length - 4;
    const future = a.map((d, j) => (j < i ? d : { ...d, ...ticket(0, r) }));
    for (const model of all) {
      const p = { ...c, model };
      assert.deepEqual(
        fold(g, a, i, p).selected,
        fold(g, future, i, p).selected,
      );
    }
    assert.throws(() => prepare(g, a, a[i].date, c));
    assert.throws(() => prepare(g, [a[3], a[3]], a[i].date, c));
    const j = {
      game: g,
      config: c,
      models: all.slice(0, 3),
      from: a[i].date,
      to: a.at(-1)!.date,
      count: 4,
      levels: [100, 10],
    };
    const plan = schedule(a, j),
      run = (x: typeof plan) =>
        x
          .map((t) => fold(g, a, t.i, { ...c, model: t.model }))
          .map(({ ms, ...f }) => ({ ...f, ms: 0 }));
    const first = run(plan),
      resume = [...run(plan.slice(0, 3)), ...run(plan.slice(3))];
    assert.deepEqual(resume, first);
    assert.equal(compare(resume).length, 3);
    assert.equal(first[0].steps[0].main, first[1].steps[0].main);
  });
  test(g + " • rangs, gains inconnus et montants publiés", () => {
    const win = {
      ...ticket(0, r),
      date: "2025-11-18",
      gains: [100, 30],
      winners: [1, 1],
    };
    assert.equal(prizeRank(r, 5, r.b), 1);
    assert.equal(gain(g, win, win), 100);
    assert.equal(gain(g, win, { ...win, winners: [0] }), null);
    assert.equal(gain(g, win, { ...win, gains: [] }), null);
    assert.deepEqual(matches(win, win), [5, r.b]);
    assert.equal(prizeRank(r, 0, 0), 0);
    assert.equal(prizeRank(r, 2, 0), g === "loto" ? 8 : 13);
  });
  test(g + " • preuves, falsification et clôture de Paris", async () => {
    const date = g === "loto" ? "2025-06-02" : "2025-06-03";
    const ss = await seal(
      g,
      a.filter((x) => x.date < date),
      date,
      c,
      "test",
      new Date(date + "T15:00Z"),
    );
    assert.ok(await verify(ss, date + "T18:14:59Z"));
    assert.equal(await verify(ss, date + "T18:15:00Z"), false);
    await assert.rejects(
      seal(g, [], date, c, "test", new Date(date + "T18:15:00Z")),
    );
    ss.proof.selected[0].nums[0]++;
    assert.equal(await verify(ss), false);
    assert.equal(await digest({ x: 1, y: 2 }), await digest({ y: 2, x: 1 }));
  });
}
test("Une preuve future ne vaut pas résultat officiel", async () => {
  const future = nextDate("euromillions", new Date("2031-02-01T10:00Z"));
  const s = await seal("euromillions", [], future, {
    ...defaults("euromillions"),
    k: 10,
  });
  assert.ok(await verify(s));
  assert.throws(() =>
    validate("euromillions", { ...s.proof.selected[0], date: future }),
  );
});
test("Règles et changement d’heure", () => {
  assert.equal(rule("euromillions", "2011-05-06").m, 9);
  assert.equal(rule("euromillions", "2011-05-10").m, 11);
  assert.equal(rule("euromillions", "2016-09-27").m, 12);
  assert.throws(() => rule("loto", "2008-10-04"));
  assert.equal(rule("loto", "2008-10-06").price, null);
  assert.equal(paris(new Date("2025-12-01T19:15Z")).time, "20:15");
  assert.equal(nextDate("loto", new Date("2025-06-02T18:15Z")), "2025-06-04");
  assert.equal(
    nextDate("loto", new Date("2025-06-02T18:15Z"), {
      loto: { "2025-06-04": null },
    }),
    "2025-06-07",
  );
  assert.equal(
    space(rule("loto")).total + space(rule("euromillions")).total,
    158907000,
  );
});
test("Poisson-binomiale, intervalles, multiplicité et référence VBA", () => {
  assert.ok(Math.abs(tail([0.2, 0.3], 1) - 0.44) < 1e-12);
  assert.ok(Math.abs(tail([0.2, 0.3], 2) - 0.06) < 1e-12);
  assert.deepEqual(holm([0.03, 0.01, 0.5]), [0.06, 0.03, 0.5]);
  assert.ok(wilson(46, 1950)[0] < fiveChance(rule("euromillions"), 50000));
  assert.equal(
    defaults("loto").window !== defaults("euromillions").window,
    true,
  );
});

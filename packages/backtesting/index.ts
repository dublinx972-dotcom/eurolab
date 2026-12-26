import {
  type Game,
  type Draw,
  type Ticket,
  gain,
  rule,
  matches,
  prizeRank,
} from "../games/index.ts";
import {
  type Config,
  type Model,
  select,
  coverage,
  locate,
  checkConfig,
} from "../models/index.ts";
import { space, ticket, rank } from "../combinatorics/index.ts";
import { wilson, tail, mean, sum, holm } from "../statistics/index.ts";
export const standardLevels = [
  1000000, 500000, 250000, 100000, 50000, 25000, 10000, 5000, 1000, 500, 100,
  50, 20, 10, 5, 1,
];
export function levelsFor(c: Config, levels = standardLevels) {
  return [
    ...new Set([
      c.k,
      ...levels.filter(
        (k) => Number.isSafeInteger(k) && k >= c.final && k < c.k,
      ),
      c.final,
    ]),
  ].sort((a, b) => b - a);
}
export function best(g: Game, rows: Ticket[], d: Draw) {
  const r = rule(g, d.date);
  return rows
    .map((t, i) => {
      const [n, b] = matches(t, d);
      return { n, b, rank: prizeRank(r, n, b), pos: i + 1, t };
    })
    .sort(
      (a, b) => (a.rank || 99) - (b.rank || 99) || b.n - a.n || b.b - a.b,
    )[0];
}
export function evaluate(g: Game, selected: Ticket[], d: Draw) {
  const r = rule(g, d.date),
    cost = r.price === null ? null : r.price * selected.length;
  const prizes = selected.map((t) => gain(g, t, d)),
    gross = prizes.includes(null) ? null : sum(prizes as number[]);
  const hits = selected.map((t) => matches(t, d));
  const cov = coverage(selected);
  return {
    cost,
    gross,
    net: gross === null || cost === null ? null : gross - cost,
    meanHits: mean(hits.map((h) => h[0])),
    best: best(g, selected, d),
    five: hits.some((h) => h[0] === 5),
    bonus: hits.some((h) => h[1] === r.b),
    exact: hits.some((h) => h[0] === 5 && h[1] === r.b),
    distinct: cov.main,
    extraCount: cov.bonus,
  };
}
export function prepare(g: Game, history: Draw[], date: string, c: Config) {
  if (
    history.some(
      (d, i) => d.date >= date || (i > 0 && d.date <= history[i - 1].date),
    )
  )
    throw Error("Fuite temporelle ou doublon");
  const r = rule(g, date);
  const local = {
    ...c,
    seed:
      (c.seed ^
        Number(date.replaceAll("-", "")) ^
        (g === "loto" ? 0x22 : 0x15)) >>>
      0,
  };
  // Les caractéristiques des époques précédentes ne sont pas projetées sur les nouvelles règles.
  const train = history
    .filter((d) => rule(g, d.date).version === r.version)
    .slice(-c.window);
  const res = select(r, train, local);
  return {
    ...res,
    trainStart: train[0]?.date ?? null,
    trainEnd: train.at(-1)?.date ?? null,
    trainCount: train.length,
    seed: local.seed,
  };
}
export function fold(
  g: Game,
  draws: Draw[],
  i: number,
  c: Config,
  levels = standardLevels,
) {
  const start = performance.now(),
    date = draws[i].date,
    r = rule(g, date),
    sp = space(r);
  const { pool, selected, trainStart, trainEnd, trainCount, seed } = prepare(
    g,
    draws.slice(0, i),
    date,
    c,
  );
  const d = draws[i],
    result = evaluate(g, selected, d),
    winner = locate(pool, d, r);
  const main = rank(d.nums),
    bonus = rank(d.extra),
    stages = levelsFor(c, levels).reverse();
  const mains = new Set<number>(),
    extras = new Set<number>();
  let bestCandidate = { n: -1, b: -1, pos: 0, t: ticket(pool[0], r) },
    firstFive = 0,
    firstBonus = 0,
    startIndex = 0;
  const steps = stages
    .map((k) => {
      for (let j = startIndex; j < k; j++) {
        const m = Math.floor(pool[j] / sp.bonus),
          b = pool[j] % sp.bonus;
        mains.add(m);
        extras.add(b);
        if (m === main && !firstFive) firstFive = j + 1;
        if (b === bonus && !firstBonus) firstBonus = j + 1;
        const t = ticket(pool[j], r),
          [nh, bh] = matches(t, d);
        if (
          nh > bestCandidate.n ||
          (nh === bestCandidate.n && bh > bestCandidate.b)
        )
          bestCandidate = { n: nh, b: bh, pos: j + 1, t };
      }
      startIndex = k;
      return {
        k,
        main: mains.size,
        bonus: extras.size,
        exact: !!winner && winner <= k,
        five: firstFive > 0,
        extra: firstBonus > 0,
        p: k / sp.total,
        pFive: mains.size / sp.main,
        pExtra: extras.size / sp.bonus,
      };
    })
    .reverse();
  return {
    date,
    model: c.model,
    trainStart,
    trainEnd,
    trainCount,
    seed,
    selected,
    ...result,
    winner,
    percentile: winner ? winner / c.k : null,
    bestCandidate,
    steps,
    total: sp.total,
    eliminatedAt: steps.find((s) => !s.exact)?.k ?? null,
    ms: performance.now() - start,
  };
}
export type Fold = ReturnType<typeof fold>;
export function summarize(rows: Fold[]) {
  if (!rows.length) throw Error("Aucun tirage dans la période");
  const n = rows.length;
  const steps = rows[0].steps.map((s, i) => {
    const items = rows.map((r) => r.steps[i]);
    const measure = (
      kind: "exact" | "five" | "extra",
      baseline: "p" | "pFive" | "pExtra",
    ) => {
      const hits = items.filter((x) => x[kind]).length,
        ps = items.map((x) => x[baseline]),
        expected = mean(ps);
      return {
        hits,
        rate: hits / n,
        expected,
        lift: hits / n / expected,
        ci: wilson(hits, n),
        p: tail(ps, hits),
      };
    };
    return {
      k: s.k,
      initial: i ? rows[0].steps[i - 1].k : mean(rows.map((r) => r.total)),
      exact: measure("exact", "p"),
      five: measure("five", "pFive"),
      extra: measure("extra", "pExtra"),
    };
  });
  const money = (key: "gross" | "cost") =>
    rows.some((r) => r[key] == null) ? null : sum(rows.map((r) => r[key]!));
  const gross = money("gross"),
    cost = money("cost"),
    net = gross != null && cost != null ? gross - cost : null;
  return {
    model: rows[0].model,
    n,
    from: rows[0].date,
    to: rows.at(-1)!.date,
    steps,
    meanHits: mean(rows.map((r) => r.meanHits)),
    best: mean(rows.map((r) => r.best.n)),
    candidate: mean(rows.map((r) => r.bestCandidate.n)),
    gross,
    cost,
    net,
    roi: net != null && cost ? net / cost : null,
    ms: sum(rows.map((r) => r.ms)),
    adjusted: 1,
  };
}
export function compare(rows: Fold[]) {
  const summaries = [...new Set(rows.map((r) => r.model))].map((m) =>
    summarize(rows.filter((r) => r.model === m)),
  );
  const adjusted = holm(summaries.map((s) => s.steps.at(-1)!.exact.p));
  return summaries.map((s, i) => ({ ...s, adjusted: adjusted[i] }));
}
export type Job = {
  game: Game;
  config: Config;
  models: Model[];
  from: string;
  to: string;
  count: number;
  levels: number[];
};
export function schedule(draws: Draw[], job: Job) {
  checkConfig(job.config);
  if (
    !Number.isInteger(job.count) ||
    job.count < 1 ||
    job.count > 5000 ||
    job.from > job.to
  )
    throw Error("Période ou effectif invalide");
  const indices = draws
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => i > 0 && d.date >= job.from && d.date <= job.to)
    .slice(-job.count);
  if (!indices.length) throw Error("Aucun tirage à évaluer");
  const models = [...new Set<Model>(["M0", ...job.models])];
  return indices.flatMap(({ i }) => models.map((model) => ({ i, model })));
}

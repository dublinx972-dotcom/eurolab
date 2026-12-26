import type { Rule, Draw, Ticket, Game } from "../games/index.ts";
import {
  index,
  rank,
  walk,
  space,
  sample,
  ticket,
} from "../combinatorics/index.ts";
import { sum } from "../statistics/index.ts";
export const models = {
  M0: "Hasard uniforme",
  M2: "Profil descriptif",
  M3: "Fréquences et retards",
  M4: "Paires fréquentes",
  M5: "Filtre multicritère",
  M6: "Régression logistique",
  M7: "Compromis pondéré",
  M8: "Couverture gloutonne",
  M9: "Anti-partage présumé",
  M10: "Ensemble adaptatif",
};
export type Model = keyof typeof models;
export const all = Object.keys(models) as Model[];
export const version = "0.1.0";
export type Config = {
  model: Model;
  seed: number;
  k: number;
  final: number;
  window: number;
};
export function defaults(g: Game): Config {
  return {
    model: "M0",
    seed: g === "loto" ? 4910 : 5012,
    k: 50000,
    final: 5,
    window: g === "loto" ? 156 : 104,
  };
}
export type Selection = Ticket & { score: number; position: number };
export function checkConfig(c: Config) {
  for (const [x, min, max] of [
    [c.k, 1, 1000000],
    [c.final, 1, Math.min(500, c.k)],
    [c.seed, 0, 4294967295],
    [c.window, 10, 5000],
  ])
    if (!Number.isInteger(x) || x < min || x > max)
      throw Error(
        "Paramètres invalides. Vérifiez le volume, la graine et le nombre de grilles.",
      );
  if (!all.includes(c.model)) throw Error("Modèle inconnu");
}
function features(
  rows: Draw[],
  n: number,
  k: number,
  field: "nums" | "extra",
  learn: boolean,
) {
  const cnt = new Float64Array(n + 1),
    lags = new Float64Array(n + 1),
    pairs = new Float64Array((n + 1) ** 2);
  const p = k / n,
    w = [Math.log(p / (1 - p)), 0, 0];
  const input = (j: number, t: number) => [
    1,
    (cnt[j] - t * p) / Math.sqrt(1 + t * p * (1 - p)),
    Math.min(3, lags[j] * p) - 1,
  ];
  let lossA = 0,
    lossB = 0;
  rows.forEach((d, i) => {
    const a = d[field];
    for (let j = 1; j <= n; j++) {
      const y = Number(a.includes(j));
      if (learn && i >= 10) {
        const f = input(j, i),
          pred = 1 / (1 + Math.exp(-(w[0] + w[1] * f[1] + w[2] * f[2])));
        for (let x = 0; x < 3; x++)
          w[x] += 0.008 * ((y - pred) * f[x] - 0.005 * w[x]);
      }
      if (i > 10) {
        const prior = (cnt[j] + 5 * p) / (i + 5);
        lossA += (prior - y) ** 2;
        lossB += (p - y) ** 2;
      }
      cnt[j] += y;
      lags[j] = y ? 0 : lags[j] + 1;
    }
    for (const x of a) for (const y of a) if (x !== y) pairs[x * (n + 1) + y]++;
  });
  const learned = Array.from(cnt, (_, j) => {
    const f = input(j, rows.length);
    return w[1] * f[1] + w[2] * f[2];
  });
  const freq = Array.from(cnt, (_, j) => {
    const f = input(j, rows.length);
    return f[1] - 0.15 * f[2];
  });
  const weight = 1 / (1 + Math.exp(4 * (lossA - lossB)));
  return { learned, freq, weight, pairs };
}
export function train(r: Rule, rows: Draw[], c: Config) {
  const history = rows.slice(-c.window);
  const a = features(history, r.n, 5, "nums", c.model === "M6"),
    b = features(
      history.filter((d) => d.extra.every((x) => x <= r.m)),
      r.m,
      r.b,
      "extra",
      c.model === "M6",
    );
  const mid = (5 * (r.n + 1)) / 2,
    sd = Math.sqrt((5 * (r.n - 5) * (r.n + 1)) / 12);
  function main(x: number[]) {
    let total = 0,
      odds = 0,
      birth = 0,
      chain = 0,
      f = 0,
      l = 0,
      pairs = 0;
    for (let i = 0; i < 5; i++) {
      const v = x[i];
      total += v;
      odds += v % 2;
      birth += Number(v <= 31);
      chain += Number(v - x[i - 1] === 1);
      f += a.freq[v];
      l += a.learned[v];
      for (let j = 0; j < i; j++) pairs += a.pairs[v * (r.n + 1) + x[j]];
    }
    const balance = -Math.abs(total - mid) / sd - 0.4 * Math.abs(odds - 2.5),
      popular = -birth - 0.5 * chain;
    const pair =
      pairs / Math.max(1, ((history.length * 20) / (r.n * (r.n - 1))) * 10);
    switch (c.model) {
      case "M2":
        return balance;
      case "M3":
        return f;
      case "M4":
        return pair;
      case "M5":
        return balance + 0.18 * f - 0.3 * chain;
      case "M6":
        return l;
      case "M7":
        return 0.5 * balance + 0.3 * popular + 0.2 * pair;
      case "M9":
        return popular;
      case "M10":
        return a.weight * f + (1 - a.weight) * pair;
      default:
        return 0;
    }
  }
  function extra(x: number[]) {
    if (c.model === "M6") return sum(x.map((v) => b.learned[v]));
    if (["M3", "M5", "M10"].includes(c.model))
      return (
        sum(x.map((v) => b.freq[v])) *
        (c.model === "M5" ? 0.18 : c.model === "M10" ? b.weight : 1)
      );
    return 0;
  }
  return { main, extra, score: (t: Ticket) => main(t.nums) + extra(t.extra) };
}
function diversify(a: Uint32Array, r: Rule, f: number, scores: Float64Array) {
  const used = new Set<number>(),
    pairs = new Set<number>(),
    bonus = new Set<number>();
  for (let i = 0; i < f; i++) {
    let max = -1,
      best = i;
    for (let j = i; j < Math.min(a.length, i + 2048); j++) {
      const t = ticket(a[j], r);
      let s = 0;
      t.nums.forEach((v, k) => {
        if (!used.has(v)) s += 3;
        for (let h = 0; h < k; h++) if (!pairs.has(t.nums[h] * 64 + v)) s++;
      });
      for (const v of t.extra) if (!bonus.has(v)) s += 2;
      if (s > max) {
        best = j;
        max = s;
      }
    }
    const temp = a[i];
    a[i] = a[best];
    a[best] = temp;
    scores[i] = max;
    const t = ticket(a[i], r);
    t.extra.forEach((v) => bonus.add(v));
    t.nums.forEach((v, k) => {
      used.add(v);
      for (let h = 0; h < k; h++) pairs.add(t.nums[h] * 64 + v);
    });
  }
}
export function select(
  r: Rule,
  rows: Draw[],
  c: Config,
  progress: (p: number) => void = () => {},
) {
  checkConfig(c);
  const { total } = space(r),
    pool = sample(total, c.k, c.seed),
    scores = new Float64Array(c.k);
  progress(0.12);
  if (c.model === "M8") diversify(pool, r, c.final, scores);
  else if (c.model !== "M0") {
    const model = train(r, rows, c);
    const idx = new Uint32Array(c.k);
    for (let i = 0; i < c.k; i++) {
      idx[i] = i;
      scores[i] = model.score(ticket(pool[i], r));
      if (!(i % 8192)) progress(0.12 + (0.65 * i) / c.k);
    }
    idx.sort((x, y) => scores[y] - scores[x]);
    const copy = pool.slice(),
      s = scores.slice();
    for (let i = 0; i < c.k; i++) {
      pool[i] = copy[idx[i]];
      scores[i] = s[idx[i]];
    }
  }
  progress(0.96);
  const selected: Selection[] = Array.from(pool.slice(0, c.final), (id, i) => ({
    ...ticket(id, r),
    position: i + 1,
    score: scores[i],
  }));
  return { pool, selected };
}
// Top exact pour les scores séparables. Aucune matrice N × B n’est allouée.
export function exactTop(
  r: Rule,
  rows: Draw[],
  c: Config,
  progress: (x: number) => void = () => {},
) {
  checkConfig(c);
  if (c.model === "M0" || c.model === "M8")
    throw Error("Choisir un score séparable pour le classement exhaustif.");
  const model = train(r, rows, c),
    s = space(r),
    a: { nums: number[]; score: number }[] = [],
    b: { extra: number[]; score: number }[] = [];
  walk(r.m, r.b, (x) => b.push({ extra: x.slice(), score: model.extra(x) }));
  const sort = (x: { score: number }, y: { score: number }) =>
    y.score - x.score;
  walk(r.n, 5, (x, i) => {
    const score = model.main(x);
    if (a.length < c.final || score > a.at(-1)!.score) {
      a.push({ nums: x.slice(), score });
      a.sort(sort);
      if (a.length > c.final) a.pop();
    }
    if (!(i % 16384)) progress(i / s.main);
  });
  const t = a.flatMap((x) =>
    b.map((y) => ({ nums: x.nums, extra: y.extra, score: x.score + y.score })),
  );
  return t
    .sort(sort)
    .slice(0, c.final)
    .map((x, i) => ({ ...x, position: i + 1 }));
}
export function coverage(a: Ticket[]) {
  return {
    main: new Set(a.map((t) => rank(t.nums))).size,
    bonus: new Set(a.map((t) => rank(t.extra))).size,
    balls: new Set(a.flatMap((t) => t.nums)).size,
  };
}
export function locate(pool: Uint32Array, t: Ticket, r: Rule) {
  return pool.indexOf(index(t, r)) + 1 || null;
}

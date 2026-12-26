import {
  type Game,
  type Ticket,
  type Draw,
  type Calendar,
  rule,
  validate,
  paris,
  closeTime,
  matches,
  prizeRank,
  gain,
} from "../games/index.ts";
import { type Model, all, defaults } from "../models/index.ts";
import { prepare } from "../backtesting/index.ts";
import { mean, sum } from "../statistics/index.ts";
import { verify, digest, type Sealed } from "../validation/index.ts";
import { rank, sample, space, ticket } from "../combinatorics/index.ts";

export type Batch = {
  label: string;
  selected: Ticket[];
  created: string;
  received?: string;
  sha?: string;
  model?: Model;
  version?: string;
  origins?: Model[][];
};
export type Review = {
  game: Game;
  date: string;
  batches: Batch[];
  suggestion?: Batch;
  statistics?: {
    motors: ReturnType<typeof summarize>;
    suggestions: ReturnType<typeof summarize>;
    baseline: ReturnType<typeof summarize>;
  };
};
export type Recommendation = Ticket & {
  models: Model[];
  fresh: number;
  newExtra: number;
  adjustment: number;
  frequency: number;
};
export type Proposal = {
  game: Game;
  date: string;
  asOf: string;
  count: number;
  created: string;
  history: string;
  window: number;
  version: "S1";
  revision: string;
  seed: number;
  priorDates: string[];
  selected: Recommendation[];
};
export type Release = {
  proposal: Proposal;
  hash: string;
  received?: string;
  sha?: string;
};
export type Cycle = {
  reviews: Review[];
  upcoming?: Release;
  waitFor?: string;
  generated: string;
};
export const bare = (t: Ticket): Ticket => ({
  nums: [...t.nums].sort((a, b) => a - b),
  extra: [...t.extra].sort((a, b) => a - b),
});
const id = (t: Ticket) => rank(t.nums) + "/" + rank(t.extra);
export function onTime(
  g: Game,
  date: string,
  created: string,
  cal: Calendar = {},
) {
  if (!created || !Number.isFinite(Date.parse(created))) return false;
  const t = paris(new Date(created)),
    cut = closeTime(g, date, cal);
  return !!cut && (t.date < date || (t.date === date && t.time < cut));
}
export function following(g: Game, date: string, cal: Calendar = {}) {
  for (let i = 1; i <= 31; i++) {
    const next = new Date(Date.parse(date + "T12:00Z") + i * 86400000)
      .toISOString()
      .slice(0, 10);
    if (closeTime(g, next, cal)) return next;
  }
  throw Error("Aucun tirage programmé");
}
export async function inspectSeals(
  g: Game,
  rows: Draw[],
  seals: Sealed[],
  received?: string,
  sha?: string,
  cal: Calendar = {},
) {
  const last = rows.at(-1)!,
    expected = await digest(rows.slice(0, -1)),
    batches: Batch[] = [],
    seen = new Set<Model>();
  for (const s of seals) {
    const p = s.proof;
    if (
      p.game !== g ||
      p.date !== last.date ||
      p.history !== expected ||
      !(await verify(s, received, cal))
    )
      continue;
    if (seen.has(p.config.model))
      throw Error("Plusieurs engagements du même moteur");
    seen.add(p.config.model);
    batches.push({
      label: p.config.model,
      model: p.config.model,
      version: p.version,
      selected: p.selected.map(bare),
      created: p.created,
      received,
      sha,
    });
  }
  return batches;
}
export function review(g: Game, d: Draw, batches: Batch[]) {
  const distinct = new Map<string, Ticket & { labels: string[] }>();
  let total = 0;
  for (const b of batches)
    for (const t of b.selected) {
      const k = id(t),
        item = distinct.get(k) ?? { ...bare(t), labels: [] as string[] };
      if (!item.labels.includes(b.label)) item.labels.push(b.label);
      distinct.set(k, item);
      total++;
    }
  if (!total) return null;
  const r = rule(g, d.date),
    items = [...distinct.values()]
      .map((t) => {
        const [n, b] = matches(t, d);
        return { ...t, n, b, prize: prizeRank(r, n, b), gross: gain(g, t, d) };
      })
      .sort((a, b) => b.n - a.n || b.b - a.b);
  const gross = items.some((t) => t.gross === null)
    ? null
    : sum(items.map((t) => t.gross!));
  const cost = r.price === null ? null : items.length * r.price;
  const common = d.nums.filter((x) => items.some((t) => t.nums.includes(x)));
  const covered = new Set(items.flatMap((t) => t.nums)).size;
  return {
    items,
    total,
    common,
    covered,
    distinct: items.length,
    plus: items.filter((t) => t.b === r.b).length,
    paid: items.filter((t) => t.prize > 0).length,
    avg: mean(items.map((t) => t.n)),
    expected: 25 / r.n,
    gross,
    cost,
    net: gross === null || cost === null ? null : gross - cost,
    distribution: Array.from(
      { length: 6 },
      (_, n) => items.filter((t) => t.n === n).length,
    ),
  };
}
export function summarize(g: Game, d: Draw, batches: Batch[]) {
  const a = review(g, d, batches);
  if (!a) return null;
  const { items, ...stats } = a;
  return {
    ...stats,
    best: [items[0].n, items[0].b],
    exact: items.some((t) => t.n === 5 && t.b === d.extra.length),
  };
}
export function refine(
  g: Game,
  rows: Draw[],
  reviews: Review[],
  target: string,
  amount = 5,
  personalSeed?: number,
) {
  const r = rule(g, target),
    config = defaults(g);
  if (
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > 500 ||
    !rows.length ||
    rows.some(
      (d, i) =>
        d.date >= target ||
        (i > 0 && rows[i - 1].date >= d.date) ||
        d.source === "Import manuel",
    )
  )
    throw Error("Historique ou taille de sélection invalide");
  const compatible = rows.filter((d) => rule(g, d.date).version === r.version);
  const prior = compatible.slice(-config.window),
    data = new Map(compatible.map((d) => [d.date, d]));
  if (!prior.length) throw Error("Aucune donnée compatible");
  const usable = reviews
    .filter(
      (x) =>
        x.game === g &&
        x.date < target &&
        data.has(x.date) &&
        (x.batches.length || x.suggestion),
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-20);
  if (new Set(usable.map((x) => x.date)).size !== usable.length)
    throw Error("Bilan dupliqué");
  const adj = new Map<Model, number>();
  for (const m of all) {
    const diffs = usable.flatMap((x) => {
      const sources = x.suggestion ? [...x.batches, x.suggestion] : x.batches;
      const batches = sources.flatMap((b) => {
        if (!onTime(g, x.date, b.created)) return [];
        if (b.model === m) return [b];
        const selected = b.origins
          ? b.selected.filter((_, i) => b.origins?.[i]?.includes(m))
          : [];
        return selected.length ? [{ ...b, selected }] : [];
      });
      if (!batches.length) return [];
      const result = review(g, data.get(x.date)!, batches)!;
      return [result.avg - result.expected];
    });
    adj.set(m, sum(diffs) / (20 + diffs.length));
  }
  const count = new Float64Array(r.n + 1),
    extra = new Float64Array(r.m + 1);
  for (const d of prior) {
    for (const x of d.nums) count[x]++;
    for (const x of d.extra) extra[x]++;
  }
  const pool = new Map<string, Ticket & { models: Model[] }>();
  const seed = personalSeed ?? config.seed;
  for (const m of all) {
    const portfolio = prepare(g, rows, target, {
      ...config,
      model: m,
      seed,
      k: 10000,
      final: 5,
    });
    for (const t of portfolio.selected) {
      const key = id(t),
        pick = pool.get(key) ?? { ...bare(t), models: [] as Model[] };
      pick.models.push(m);
      pool.set(key, pick);
    }
  }
  // Un grand portefeuille personnel peut demander davantage de quintets que les 50 sorties.
  if (new Set([...pool.values()].map((t) => rank(t.nums))).size < amount) {
    for (const i of sample(
      space(r).total,
      amount * 3,
      seed ^ Number(target.replaceAll("-", "")),
    )) {
      const t = ticket(i, r);
      if (!pool.has(id(t))) pool.set(id(t), { ...t, models: ["M0"] });
    }
  }
  const scores = [...pool.values()].map((t) => {
    const frequency = mean([
      ...t.nums.map((v) => (count[v] * r.n) / (5 * prior.length)),
      ...t.extra.map((v) => (extra[v] * r.m) / (r.b * prior.length)),
    ]);
    const adjustment = mean(t.models.map((m) => adj.get(m)!));
    return { ...t, frequency, adjustment };
  });
  const selected: Recommendation[] = [],
    used = new Set<number>(),
    stars = new Set<number>(),
    mains = new Set<number>();
  while (selected.length < amount) {
    let best: Recommendation | undefined,
      highest = -Infinity;
    for (const t of scores) {
      if (mains.has(rank(t.nums))) continue;
      const fresh = t.nums.filter((v) => !used.has(v)).length,
        newExtra = t.extra.filter((v) => !stars.has(v)).length;
      const tie = Math.min(2, t.frequency) + t.adjustment;
      const score = (2 * fresh + newExtra) * 10 + tie;
      if (score > highest) {
        best = { ...t, fresh, newExtra };
        highest = score;
      }
    }
    if (!best) throw Error("Sélection incomplète");
    selected.push(best);
    best.nums.forEach((v) => used.add(v));
    best.extra.forEach((v) => stars.add(v));
    mains.add(rank(best.nums));
  }
  return {
    seed,
    selected,
    window: prior.length,
    priorDates: usable.map((x) => x.date),
  };
}
export async function propose(
  g: Game,
  rows: Draw[],
  reviews: Review[],
  date: string,
  revision: string,
  amount = 5,
  personalSeed?: number,
  cal: Calendar = {},
  now?: Date,
): Promise<Release> {
  if (following(g, rows.at(-1)!.date, cal) !== date)
    throw Error("Le tirage précédent doit être publié");
  const generated = refine(g, rows, reviews, date, amount, personalSeed);
  const created = (now ?? new Date()).toISOString();
  if (!onTime(g, date, created, cal)) throw Error("Clôture dépassée");
  const proposal: Proposal = {
    version: "S1",
    game: g,
    date,
    created,
    asOf: rows.at(-1)!.date,
    history: await digest(rows),
    revision,
    count: amount,
    ...generated,
  };
  return { proposal, hash: await digest(proposal) };
}
export async function verifyRelease(
  g: Game,
  history: Draw[],
  target: string,
  s: Release,
  cal: Calendar = {},
  requireReceipt = true,
) {
  try {
    const p = s.proposal;
    if (
      p.game !== g ||
      p.date !== target ||
      p.version !== "S1" ||
      p.asOf !== history.at(-1)?.date ||
      p.history !== (await digest(history)) ||
      s.hash !== (await digest(p)) ||
      !onTime(g, target, p.created, cal) ||
      following(g, p.asOf, cal) !== target
    )
      return false;
    if (
      requireReceipt &&
      (!s.sha ||
        !s.received ||
        !onTime(g, target, s.received, cal) ||
        Date.parse(s.received) < Date.parse(p.created) ||
        p.count !== 5)
    )
      return false;
    if (
      p.count < 1 ||
      p.count > 500 ||
      p.selected.length !== p.count ||
      new Set(p.selected.map((t) => rank(t.nums))).size !== p.count
    )
      return false;
    for (const t of p.selected) validate(g, { ...t, date: target }, true);
    return true;
  } catch {
    return false;
  }
}
export function asBatch(s: Release): Batch {
  return {
    label: "Suggestions S1",
    selected: s.proposal.selected.map(bare),
    origins: s.proposal.selected.map((t) => t.models),
    created: s.proposal.created,
    received: s.received,
    sha: s.sha,
  };
}

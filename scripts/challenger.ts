// Seuls des paramètres numériques bornés circulent entre la proposition et le test.
import { readFileSync } from "node:fs";
import {
  ids,
  rule,
  type Game,
  type Ticket,
  matches,
} from "../packages/games/index.ts";
import { sample, space, ticket } from "../packages/combinatorics/index.ts";
import { stats, sum, mean } from "../packages/statistics/index.ts";
import { defaults } from "../packages/models/index.ts";
import { digest } from "../packages/validation/index.ts";
import { read, save } from "./ledger.ts";
const features = [
  "frequency",
  "delay",
  "sumDistance",
  "spacing",
  "adjacent",
  "birthday",
  "oddDistance",
  "pairs",
] as const;
type Term = {
  feature: (typeof features)[number];
  weight: number;
  power: 1 | 2;
};
export function guard(data: unknown) {
  const x = data as {
    terms: Term[];
    game: Game;
    hypothesis: string;
    reject: boolean;
    rationale: string;
    limitations: string;
  };
  if (
    !x ||
    !ids.includes(x.game) ||
    typeof x.reject !== "boolean" ||
    ![x.hypothesis, x.rationale, x.limitations].every(
      (v) => typeof v === "string" && v.length <= 2000,
    ) ||
    !Array.isArray(x.terms) ||
    x.terms.length > 12 ||
    (!x.reject && !x.terms.length)
  )
    throw Error("Proposition invalide");
  for (const t of x.terms)
    if (
      !features.includes(t.feature) ||
      !Number.isFinite(t.weight) ||
      Math.abs(t.weight) > 10 ||
      ![1, 2].includes(t.power)
    )
      throw Error("Terme non autorisé");
  return x;
}
export function trial(g: Game, terms: Term[]) {
  const data = read(g),
    conf = defaults(g),
    results = [];
  for (let i = data.length - 40; i < data.length; i++) {
    const date = data[i].date,
      r = rule(g, date);
    const h = data.slice(i - conf.window, i),
      s = stats(h, r.n);
    function score(t: Ticket) {
      const x = t.nums;
      let pair = 0;
      for (let a = 1; a < 5; a++)
        for (let b = 0; b < a; b++) pair += s.pairs[x[a] * (r.n + 1) + x[b]];
      const v = {
        frequency: sum(x.map((n) => s.count[n])) / h.length,
        delay: sum(x.map((n) => s.balls[n - 1].lag)) / 50,
        sumDistance: Math.abs(sum(x) - 2.5 * (r.n + 1)) / r.n,
        spacing: (x[4] - x[0]) / r.n,
        adjacent: x.filter((a, j) => a - x[j - 1] === 1).length,
        birthday: x.filter((a) => a <= 31).length / 5,
        oddDistance: Math.abs(x.filter((a) => a % 2).length - 2.5),
        pairs: pair / h.length,
      };
      return sum(terms.map((t) => t.weight * v[t.feature] ** t.power));
    }
    const a = Array.from(
      sample(
        space(r).total,
        2000,
        conf.seed ^ Number(date.replaceAll("-", "")),
      ),
      (id) => ticket(id, r),
    );
    const m0 = a.slice(0, 5),
      selected = a
        .map((t) => ({ t, score: score(t) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((x) => x.t);
    const measure = (t: Ticket[]) => mean(t.map((v) => matches(v, data[i])[0]));
    results.push({ date, m0: measure(m0), candidate: measure(selected) });
  }
  return {
    game: g,
    results,
    meanCandidate: mean(results.map((x) => x.candidate)),
    meanM0: mean(results.map((x) => x.m0)),
    decision: "Exploratoire. Aucune promotion.",
  };
}
if (process.argv[2]) {
  const p = guard(JSON.parse(readFileSync(process.argv[2], "utf8")));
  const key = (await digest({ terms: p.terms, game: p.game })).slice(0, 20);
  save("research/proposals/" + key + ".json", {
    proposal: p,
    tests: p.reject ? [] : ids.map((g) => trial(g, p.terms)),
  });
}

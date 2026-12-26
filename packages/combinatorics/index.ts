import type { Rule, Ticket } from "../games/index.ts";
export function choose(n: number, k: number) {
  if (k > n || k < 0) return 0;
  let a = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) a = (a * (n + 1 - i)) / i;
  return a;
}
export function space(r: Rule) {
  const main = choose(r.n, 5),
    bonus = choose(r.m, r.b);
  return { main, bonus, total: main * bonus };
}
export function rank(a: number[]) {
  return [...a]
    .sort((a, b) => a - b)
    .reduce((s, v, i) => s + choose(v - 1, i + 1), 0);
}
export function unrank(i: number, n: number, k: number) {
  if (!Number.isInteger(i) || i < 0 || i >= choose(n, k))
    throw Error("Indice invalide");
  const a = Array<number>(k);
  for (let j = k; j >= 1; j--) {
    let l = j - 1,
      h = n;
    while (l + 1 < h) {
      const mid = (l + h) >> 1;
      if (choose(mid, j) <= i) l = mid;
      else h = mid;
    }
    a[j - 1] = l + 1;
    i -= choose(l, j);
    n = l;
  }
  return a;
}
export function ticket(i: number, r: Rule): Ticket {
  const b = space(r).bonus;
  return {
    nums: unrank(Math.floor(i / b), r.n, 5),
    extra: unrank(i % b, r.m, r.b),
  };
}
export function index(t: Ticket, r: Rule) {
  return rank(t.nums) * space(r).bonus + rank(t.extra);
}
// Parcours colexicographique. Le tampon est réutilisé à chaque visite.
export function walk(
  n: number,
  k: number,
  visit: (a: number[], i: number) => void,
) {
  let i = 0;
  const a = Array.from({ length: k }, (_, i) => i + 1);
  while (true) {
    visit(a, i++);
    let j = 0;
    while (j < k && a[j] + 1 === (a[j + 1] ?? n + 1)) {
      a[j] = j + 1;
      j++;
    }
    if (j === k) break;
    a[j]++;
  }
  return i;
}
export function exhaustive(
  r: Rule,
  visit: (a: number[], b: number[], i: number) => void,
) {
  const bs: number[][] = [];
  walk(r.m, r.b, (a) => bs.push(a.slice()));
  let count = 0;
  walk(r.n, 5, (a) => {
    for (const b of bs) visit(a, b, count++);
  });
  return count;
}
export function random(seed: number) {
  let state = seed >>> 0;
  return (n: number) => {
    if (!Number.isSafeInteger(n) || n < 1 || n > 4294967296)
      throw Error("Borne invalide");
    const limit = 4294967296 - (4294967296 % n);
    while (true) {
      state = (state + 0x6d2b79f5) >>> 0;
      let v = state;
      v = Math.imul(v ^ (v >>> 15), v | 1);
      v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
      const x = (v ^ (v >>> 14)) >>> 0;
      if (x < limit) return x % n;
    }
  };
}
// Fisher–Yates partiel, sans tableau de taille N.
export function sample(n: number, k: number, seed: number) {
  if (!Number.isInteger(k) || k < 1 || k > n) throw Error("Volume invalide");
  const rng = random(seed),
    swaps = new Map<number, number>(),
    a = new Uint32Array(k);
  for (let i = 0; i < k; i++) {
    const j = i + rng(n - i);
    a[i] = swaps.get(j) ?? j;
    swaps.set(j, swaps.get(i) ?? i);
    swaps.delete(i);
  }
  return a;
}
export function hyper(n: number, k: number, x: number) {
  return (choose(k, x) * choose(n - k, k - x)) / choose(n, k);
}
export function fiveChance(r: Rule, k: number) {
  const { total, bonus } = space(r);
  let p = 1;
  for (let i = 0; i < bonus; i++) p *= Math.max(0, 1 - k / (total - i));
  return 1 - p;
}

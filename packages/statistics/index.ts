import type { Draw } from "../games/index.ts";
export const sum = (x: number[]) => x.reduce((s, v) => s + v, 0);
export const mean = (x: number[]) => sum(x) / x.length;
export function describe(x: number[]) {
  const a = x.slice().sort((a, b) => a - b),
    avg = mean(x),
    v = mean(x.map((t) => (t - avg) ** 2));
  const q = (p: number) => a[Math.floor(p * (a.length - 1))];
  return {
    mean: avg,
    variance: v,
    sd: Math.sqrt(v),
    q1: q(0.25),
    median: q(0.5),
    q3: q(0.75),
    min: a[0],
    max: a.at(-1),
  };
}
export function stats(
  rows: Draw[],
  n: number,
  field: "nums" | "extra" = "nums",
) {
  const count = new Uint32Array(n + 1),
    last = new Int32Array(n + 1).fill(-1),
    pairs = new Uint32Array((n + 1) ** 2);
  const triples = new Map<string, number>(),
    decades = [0, 0, 0, 0, 0],
    gaps: number[] = [],
    odd = Array(6).fill(0) as number[];
  let consecutive = 0;
  rows.forEach((d, i) => {
    const a = d[field];
    odd[a.filter((x) => x % 2).length]++;
    for (let j = 0; j < a.length; j++) {
      const x = a[j];
      count[x]++;
      last[x] = i;
      decades[Math.floor((x - 1) / 10)]++;
      if (j) {
        gaps.push(x - a[j - 1]);
        if (x - a[j - 1] === 1) consecutive++;
      }
      for (let k = 0; k < j; k++) {
        const y = a[k];
        pairs[x * (n + 1) + y]++;
        pairs[y * (n + 1) + x]++;
        for (let h = 0; h < k; h++) {
          const key = [a[h], y, x].join(" · ");
          triples.set(key, (triples.get(key) ?? 0) + 1);
        }
      }
    }
  });
  const balls = Array.from({ length: n }, (_, i) => ({
    x: i + 1,
    count: count[i + 1],
    lag: rows.length - 1 - last[i + 1],
  }));
  const top = [];
  for (let x = 1; x <= n; x++)
    for (let y = x + 1; y <= n; y++)
      top.push({ x, y, v: pairs[x * (n + 1) + y] });
  return {
    balls,
    count,
    pairs,
    top: top.sort((a, b) => b.v - a.v),
    triples: [...triples].sort((a, b) => b[1] - a[1]),
    sums: describe(rows.map((r) => sum(r[field]))),
    ranges: describe(rows.map((r) => r[field].at(-1)! - r[field][0])),
    decades,
    odd,
    gaps,
    consecutive,
  };
}
export function wilson(k: number, n: number, z = 1.959964) {
  const p = k / n,
    h = (z * z) / n,
    c = (p + h / 2) / (1 + h),
    m = (z * Math.sqrt((p * (1 - p)) / n + h / (4 * n))) / (1 + h);
  return [Math.max(0, c - m), Math.min(1, c + m)];
}
// Queue supérieure de Poisson-binomiale. L’état k absorbe tous les succès >= k.
export function tail(ps: number[], k: number) {
  if (k === 0) return 1;
  const a = new Float64Array(k + 1);
  a[0] = 1;
  for (const p of ps) {
    a[k] += a[k - 1] * p;
    for (let j = k - 1; j > 0; j--) a[j] = a[j] * (1 - p) + a[j - 1] * p;
    a[0] *= 1 - p;
  }
  return a[k];
}
export function holm(ps: number[]) {
  const result: number[] = [];
  let last = 0;
  ps.map((p, i) => ({ p, i }))
    .sort((a, b) => a.p - b.p)
    .forEach(({ p, i }, j) => {
      last = Math.max(last, Math.min(1, p * (ps.length - j)));
      result[i] = last;
    });
  return result;
}
export function anomaly(rows: Draw[], n: number) {
  const { balls } = stats(rows, n);
  return Math.min(
    1,
    n *
      Math.min(
        ...balls.map((b) =>
          tail(
            rows.map(() => 5 / n),
            b.count,
          ),
        ),
      ),
  );
}

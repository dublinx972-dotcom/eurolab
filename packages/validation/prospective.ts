import type { Draw } from "../games/index.ts";
export type Cumul = {
  date: string;
  groups: Record<
    string,
    {
      n: number;
      gross: number | null;
      cost: number | null;
      exact: number;
      meanHits: number;
    }
  >;
};
export type Evidence = {
  model: string;
  version: string;
  verified: boolean;
  gross: number | null;
  cost: number | null;
  meanHits: number;
  exact: boolean;
};
export function catchUp(rows: Draw[], last?: string) {
  if (!last) return [rows.length];
  const at = rows.findIndex((x) => x.date === last);
  if (at === -1) throw Error("Dernier tirage du registre introuvable");
  const first = Math.min(rows.length, at + 2);
  return Array.from({ length: rows.length - first + 1 }, (_, i) => first + i);
}
export function updateCumul(
  old: Cumul | null,
  date: string,
  batch: Evidence[],
) {
  if (old && date < old.date) throw Error("Retour en arrière interdit");
  if (old?.date === date) return old;
  const groups = structuredClone(old?.groups ?? {});
  const seen = new Set<string>();
  for (const e of batch) {
    if (!e.verified) continue;
    const key = e.model + " · " + e.version;
    if (seen.has(key)) throw Error("Deux relevés pour le même moteur");
    seen.add(key);
    const total = groups[key] ?? {
      n: 0,
      gross: 0,
      cost: 0,
      exact: 0,
      meanHits: 0,
    };
    total.meanHits = (total.meanHits * total.n + e.meanHits) / (total.n + 1);
    total.n++;
    total.gross =
      total.gross === null || e.gross === null ? null : total.gross + e.gross;
    total.cost =
      total.cost === null || e.cost === null ? null : total.cost + e.cost;
    total.exact += Number(e.exact);
    groups[key] = total;
  }
  return { date, groups };
}

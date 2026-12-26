import {
  type Game,
  type Draw,
  validate,
} from "../../../packages/games/index.ts";
import { all } from "../../../packages/models/index.ts";
import {
  type Batch,
  type Review,
  asBatch,
  inspectSeals,
  verifyRelease,
  onTime,
  bare,
} from "../../../packages/suggestions/index.ts";
import type { Local } from "./format.ts";

export type Personal = {
  byDate: Map<string, Batch[]>;
  history: Review[];
  excluded: number;
};
export async function collect(
  g: Game,
  rows: Draw[],
  local: Local,
  publicRows: Review[] = [],
): Promise<Personal> {
  const positions = new Map(rows.map((d, i) => [d.date, i])),
    byDate = new Map<string, Batch[]>();
  const record = (d: string, b: Batch) => {
    const a = byDate.get(d) ?? [];
    a.push(b);
    byDate.set(d, a);
  };
  let excluded = 0;
  for (const s of local.sims) {
    if (!positions.has(s.date)) continue;
    try {
      if (
        s.game !== g ||
        !onTime(g, s.date, s.created) ||
        !s.selected.length ||
        !all.includes(s.config.model)
      )
        throw Error();
      for (const t of s.selected) validate(g, { ...t, date: s.date }, true);
      record(s.date, {
        label: "Simulation " + s.config.model,
        model: s.config.model,
        created: s.created,
        selected: s.selected.map(bare),
      });
    } catch {
      excluded++;
    }
  }
  for (const s of local.proofs) {
    const i = positions.get(s.proof.date);
    if (i === undefined) continue;
    const [batch] = await inspectSeals(g, rows.slice(0, i + 1), [s]);
    if (batch)
      record(rows[i].date, { ...batch, label: "Scellée " + batch.label });
    else excluded++;
  }
  const series = new Map<string, number>();
  for (const s of [...(local.suggestions ?? [])].reverse()) {
    const date = s.proposal.date;
    const order = (series.get(date) ?? 0) + 1;
    series.set(date, order);
    const p = s.proposal,
      i = positions.get(p.date);
    if (i === undefined) continue;
    if (await verifyRelease(g, rows.slice(0, i), p.date, s, {}, false)) {
      record(p.date, {
        ...asBatch(s),
        label:
          p.revision === "auto-appareil"
            ? "Suivi automatique"
            : "Ma série " + order,
        origins: p.selected.map((t) => t.models),
      });
    } else excluded++;
  }
  const map = new Map(
    publicRows
      .filter((d) => d.game === g && positions.has(d.date))
      .map((d) => [d.date, d]),
  );
  for (const [date, personal] of byDate) {
    const existing = map.get(date);
    map.set(date, {
      game: g,
      date,
      suggestion: existing?.suggestion,
      batches: [...(existing?.batches ?? []), ...personal],
    });
  }
  return {
    byDate,
    history: [...map.values()].sort((a, b) => a.date.localeCompare(b.date)),
    excluded,
  };
}

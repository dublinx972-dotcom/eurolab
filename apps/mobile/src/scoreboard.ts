import {
  type Game,
  type Draw,
  type Ticket,
  matches,
} from "../../../packages/games/index.ts";
import {
  type Batch,
  type Review,
  onTime,
} from "../../../packages/suggestions/index.ts";

export type Source = {
  id: string;
  label: string;
  batches: Batch[];
  private?: boolean;
};

export function scoreSources(
  g: Game,
  date: string,
  review?: Review,
  mine: Batch[] = [],
): Source[] {
  const valid = (b: Batch) =>
    b.selected.length > 0 &&
    onTime(g, date, b.created) &&
    (!b.received || onTime(g, date, b.received));
  const local = mine.filter(valid);
  const r = review?.date === date && review.game === g ? review : undefined;
  const publicBatches = r?.batches.filter(valid) ?? [];
  const sources: Source[] = [];
  if (local.length)
    sources.push({
      id: "mine",
      label: "Mes grilles sur cet appareil",
      batches: local,
      private: true,
    });
  if (r?.suggestion && valid(r.suggestion))
    sources.push({
      id: "s",
      label: "Suggestions publiques",
      batches: [r.suggestion],
    });
  if (publicBatches.length)
    sources.push({
      id: "all",
      label: "Tous les moteurs · " + publicBatches.length,
      batches: publicBatches,
    });
  if (local.length > 1)
    local.forEach((b, i) =>
      sources.push({
        id: "local" + i,
        label:
          b.label +
          " · " +
          new Date(b.created).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            timeZone: "Europe/Paris",
          }),
        batches: [b],
        private: true,
      }),
    );
  publicBatches.forEach((b) =>
    sources.push({ id: b.label, label: "Moteur " + b.label, batches: [b] }),
  );
  return sources;
}

export function describeHits(g: Game, n: number, b: number) {
  const numbers =
    n === 0
      ? "Aucun bon numéro"
      : n === 1
        ? "1 bon numéro"
        : n + " bons numéros";
  const extra =
    g === "loto"
      ? b
        ? "N° Chance trouvé"
        : "N° Chance manqué"
      : b === 0
        ? "Aucune étoile"
        : b === 1
          ? "1 étoile sur 2"
          : "2 étoiles sur 2";
  return { numbers, extra };
}
export function lineScore(g: Game, t: Ticket, d: Draw) {
  const [n, b] = matches(t, d);
  return { n, b, ...describeHits(g, n, b) };
}
export function scoreboard(g: Game, d: Draw, batches: Batch[]) {
  // Garder chaque position affichée avant le tirage, y compris les doublons entre séries.
  const lines = batches.flatMap((batch, series) =>
    batch.selected.map((ticket, i) => ({
      ticket,
      position: i + 1,
      series: series + 1,
      label: batch.label,
      created: batch.created,
      ...lineScore(g, ticket, d),
    })),
  );
  if (!lines.length) return null;
  const best = lines.reduce((a, t) =>
    t.n > a.n || (t.n === a.n && t.b > a.b) ? t : a,
  );
  const ties = lines.filter((t) => t.n === best.n && t.b === best.b).length;
  return { lines, best, ties };
}

import { type Game, type Draw } from "../packages/games/index.ts";
import {
  type Cycle,
  type Review,
  type Release,
  inspectSeals,
  following,
  onTime,
  asBatch,
  verifyRelease,
  propose,
  summarize,
} from "../packages/suggestions/index.ts";
import {
  calendar,
  published,
  receipt,
  publish,
  sha,
  remote,
} from "./ledger.ts";

const key = (g: Game, d: string) => "suggestions/" + g + "/" + d + ".json";
async function original(g: Game, rows: Draw[], date: string) {
  const rec = await receipt(key(g, date));
  if (!rec) return undefined;
  const stored: Release = { ...rec.body, received: rec.received, sha: rec.sha };
  if (!(await verifyRelease(g, rows, date, stored, calendar)))
    throw Error("Suggestions non vérifiables · " + g + " " + date);
  return stored;
}
export async function buildCycle(
  g: Game,
  rows: Draw[],
  latest: boolean,
): Promise<Cycle> {
  const last = rows.at(-1)!,
    earlier = rows.slice(0, -1),
    previous = earlier.at(-1)!;
  const path = (date: string) => "cycles/" + g + "/" + date + ".json";
  const existing = (await published(path(last.date))) as Review[] | null;
  let reviews: Review[];
  if (existing) reviews = existing;
  else {
    const prior: Review[] = (await published(path(previous.date))) ?? [];
    const record = await receipt("proofs/" + g + "/" + last.date + ".json");
    const batches = record
      ? await inspectSeals(
          g,
          rows,
          record.body,
          record.received,
          record.sha,
          calendar,
        )
      : [];
    const suggestion = await original(g, earlier, last.date);
    const entry: Review = {
      date: last.date,
      game: g,
      batches,
      ...(suggestion ? { suggestion: asBatch(suggestion) } : {}),
    };
    entry.statistics = {
      motors: summarize(g, last, batches),
      suggestions: summarize(
        g,
        last,
        entry.suggestion ? [entry.suggestion] : [],
      ),
      baseline: summarize(
        g,
        last,
        batches.filter((b) => b.model === "M0"),
      ),
    };
    reviews = [...prior, entry].slice(-20);
    await publish(path(last.date), reviews);
  }
  const cycle: Cycle = { reviews, generated: new Date().toISOString() };
  if (!latest) return cycle;
  const date = following(g, last.date, calendar);
  let upcoming = await original(g, rows, date);
  if (!onTime(g, date, new Date().toISOString(), calendar)) {
    cycle.waitFor = date;
    cycle.upcoming = upcoming;
    return cycle;
  }
  if (!upcoming) {
    const s = await propose(
      g,
      rows,
      reviews,
      date,
      sha,
      5,
      undefined,
      calendar,
    );
    if (remote) {
      await publish(key(g, date), s);
      upcoming = await original(g, rows, date);
      if (!upcoming) throw Error("Publication des suggestions à vérifier");
    } else upcoming = s;
  }
  cycle.upcoming = upcoming;
  console.log(
    g,
    date,
    upcoming.sha ? "sélection signée" : "calcul local",
    reviews.at(-1)?.batches.length,
    "portefeuilles vérifiés",
  );
  return cycle;
}

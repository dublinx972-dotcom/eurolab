import {
  fold,
  schedule,
  type Job,
  type Fold,
} from "../../../packages/backtesting/index.ts";
import {
  select,
  exactTop,
  type Config,
} from "../../../packages/models/index.ts";
import { type Game, type Draw, rule } from "../../../packages/games/index.ts";
import { seal } from "../../../packages/validation/index.ts";
export type Task = {
  kind: "sim" | "full" | "back" | "seal";
  game: Game;
  config: Config;
  draws: Draw[];
  date: string;
  job?: Job;
  resume?: Fold[];
};
self.onmessage = async ({ data: t }: { data: Task }) => {
  const send = (data: unknown) => self.postMessage(data);
  try {
    const { kind, game, config, draws, date } = t;
    const r = rule(game, date);
    const history = draws.filter(
      (d) => d.date < date && rule(game, d.date).version === r.version,
    );
    if (kind === "back") {
      const tasks = schedule(draws, t.job!);
      for (let j = t.resume?.length ?? 0; j < tasks.length; j++) {
        const { i, model } = tasks[j];
        const row = fold(game, draws, i, { ...config, model }, t.job!.levels);
        send({ progress: (j + 1) / tasks.length, row });
      }
      send({ done: true });
    } else if (kind === "seal")
      send({ done: true, proof: await seal(game, draws, date, config) });
    else {
      const progress = (progress: number) => send({ progress });
      const selected =
        kind === "full"
          ? exactTop(r, history, config, progress)
          : select(r, history, config, progress).selected;
      send({
        done: true,
        sim: {
          selected,
          config,
          kind,
          game,
          date,
          created: new Date().toISOString(),
        },
      });
    }
  } catch (e) {
    send({ error: e instanceof Error ? e.message : String(e) });
  }
};

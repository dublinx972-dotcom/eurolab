import {
  type Game,
  type Draw,
  type Calendar,
  paris,
  closeTime,
  validate,
} from "../games/index.ts";
import {
  type Config,
  type Selection,
  version,
  checkConfig,
} from "../models/index.ts";
import { prepare } from "../backtesting/index.ts";
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (x && typeof x === "object")
    return (
      "{" +
      Object.keys(x)
        .sort()
        .map(
          (k) =>
            JSON.stringify(k) +
            ":" +
            canonical((x as Record<string, unknown>)[k]),
        )
        .join(",") +
      "}"
    );
  return JSON.stringify(x);
}
export async function digest(x: unknown) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(canonical(x)),
      ),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
export type Proof = {
  game: Game;
  date: string;
  created: string;
  config: Config;
  seed: number;
  version: string;
  selected: Selection[];
  history: string;
  trainEnd: string | null;
  commit: string;
};
export async function seal(
  game: Game,
  history: Draw[],
  date: string,
  config: Config,
  commit = "local",
  t = new Date(),
  cal: Calendar = {},
) {
  const wall = paris(t),
    end = closeTime(game, date, cal);
  if (!end || wall.date > date || (wall.date === date && wall.time >= end))
    throw Error("Tirage clos ou hors calendrier");
  const { selected, seed, trainEnd } = prepare(game, history, date, config);
  const proof: Proof = {
    game,
    date,
    created: t.toISOString(),
    config,
    seed,
    version,
    selected,
    history: await digest(history),
    trainEnd,
    commit,
  };
  return { proof, hash: await digest(proof) };
}
export type Sealed = Awaited<ReturnType<typeof seal>>;
export async function verify(s: Sealed, received?: string, cal: Calendar = {}) {
  try {
    const p = s.proof;
    checkConfig(p.config);
    const close = closeTime(p.game, p.date, cal);
    if (
      !close ||
      (await digest(p)) !== s.hash ||
      p.selected.length !== p.config.final ||
      (p.trainEnd && p.trainEnd >= p.date)
    )
      return false;
    if (
      new Set(p.selected.map((t) => JSON.stringify([t.nums, t.extra]))).size !==
      p.selected.length
    )
      return false;
    for (const t of p.selected) validate(p.game, { ...t, date: p.date }, true);
    for (const iso of [p.created, received].filter(Boolean) as string[]) {
      const dt = paris(new Date(iso));
      if (dt.date > p.date || (dt.date === p.date && dt.time >= close))
        return false;
    }
    return !received || Date.parse(received) >= Date.parse(p.created);
  } catch {
    return false;
  }
}

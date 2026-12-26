import { type Game, type Draw } from "../../../packages/games/index.ts";
import { type Config, type Selection } from "../../../packages/models/index.ts";
import { type Fold, type Job } from "../../../packages/backtesting/index.ts";
import { type Sealed } from "../../../packages/validation/index.ts";
export type Base = {
  rows: Draw[];
  audit: {
    source: string;
    count: number;
    first: string;
    last: string;
    seconds: number;
    missing: string[];
    unusual: string[];
    variants: Record<string, number>;
    sources: { url: string; sha256: string; file: string; retrieved: string }[];
  };
};
export type Sim = {
  game: Game;
  date: string;
  kind: string;
  selected: Selection[];
  config: Config;
  created: string;
};
export type Local = {
  suggestions?: import("../../../packages/suggestions/index.ts").Release[];
  config: Config;
  sims: Sim[];
  folds: Fold[];
  proofs: Sealed[];
  manual: Draw[];
  pending?: { job: Job; rows: Fold[]; signature: string };
};
export type Diagnostics = {
  fromDate: string;
  toDate: string;
  main: {
    count: number;
    uniformP: number;
    permutedChangeP: number;
    entropyBits: number;
    maxTP: number;
  };
  extra: { uniformP: number };
  metrics: Record<string, { mean: number; ci95: number[]; atLeastTwo: number }>;
};
export type Research = {
  cycle?: import("../../../packages/suggestions/index.ts").Cycle;
  cumul?: import("../../../packages/validation/prospective.ts").Cumul;
  remoteProof?: {
    day: string;
    received: string;
    sha: string;
    count: number;
  } | null;
  diagnostics?: Diagnostics;
  game: Game;
  date: string;
  champion: string;
  ranking: {
    model: string;
    best: number;
    meanHits: number;
    gross: number | null;
    net: number | null;
    n: number;
    adjusted: number;
  }[];
  hypothesis: string;
  decision: string;
  id: string;
  forward?: {
    model: string;
    verified: boolean;
    hits: number;
    gross: number | null;
  }[];
};
export const fmt = (n: number, d = 0) =>
  n.toLocaleString("fr-FR", {
    maximumFractionDigits: d,
    minimumFractionDigits: d,
  });
export const pct = (n: number) =>
  fmt(n * 100, n > 0 && n < 0.0001 ? 6 : n > 0 && n < 0.01 ? 4 : 2) + " %";
export const money = (v: number | null) =>
  v == null ? "N/D" : fmt(v, 2) + " €";
export const day = (date: string, long = false) =>
  new Date(date + "T12:00Z").toLocaleDateString("fr-FR", {
    weekday: long ? "long" : undefined,
    day: "numeric",
    month: long ? "long" : "short",
    year: long ? undefined : "numeric",
    timeZone: "Europe/Paris",
  });
export function download(data: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "eurolab-" + name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

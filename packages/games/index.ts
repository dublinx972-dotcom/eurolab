export type Game = "euromillions" | "loto";
export interface Ticket {
  nums: number[];
  extra: number[];
}
export interface Draw extends Ticket {
  date: string;
  gains?: (number | null)[];
  winners?: (number | null)[];
  source?: string;
  variant?: string;
  second?: { nums: number[]; gains: number[] };
}
export type Rule = {
  game: Game;
  n: number;
  m: number;
  b: number;
  price: number | null;
  version: string;
};
export type GameDefinition = {
  label: string;
  days: number[];
  extra: string;
  start: string;
  source: string;
  rules: (date: string) => Rule;
};
export const games: Record<Game, GameDefinition> = {
  euromillions: {
    label: "EuroMillions",
    days: [2, 5],
    extra: "Étoiles",
    start: "2004-02-13",
    source:
      "https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/historique",
    rules(date) {
      const m = date < "2011-05-10" ? 9 : date < "2016-09-27" ? 11 : 12;
      return {
        game: "euromillions",
        n: 50,
        m,
        b: 2,
        price: date >= "2016-09-27" ? 2.5 : null,
        version: "EM" + m,
      };
    },
  },
  loto: {
    label: "Loto",
    days: [1, 3, 6],
    extra: "Chance",
    start: "2008-10-06",
    source: "https://www.fdj.fr/jeux-de-tirage/loto/historique",
    rules(date) {
      if (date < "2008-10-06") throw Error("Ancien format du Loto");
      return {
        game: "loto",
        n: 49,
        m: 10,
        b: 1,
        price: date >= "2017-03-06" ? 2.2 : null,
        version: date < "2017-03-06" ? "L5-6" : "L5-9",
      };
    },
  },
};
export const ids = Object.keys(games) as Game[];
export function rule(g: Game, date = paris().date) {
  if (date < games[g].start) throw Error("Date hors format");
  return games[g].rules(date);
}
export function paris(t = new Date()) {
  const f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(t);
  return { date: f.slice(0, 10), time: f.slice(-5) };
}
export type Calendar = Partial<Record<Game, Record<string, string | null>>>;
export function closeTime(g: Game, date: string, cal: Calendar = {}) {
  if (Object.hasOwn(cal[g] ?? {}, date)) return cal[g]![date];
  const day = new Date(date + "T12:00Z").getUTCDay();
  return (g === "euromillions" && date < "2011-05-10"
    ? [5]
    : games[g].days
  ).includes(day)
    ? "20:15"
    : null;
}
export function nextDate(g: Game, t = new Date(), cal: Calendar = {}) {
  const now = paris(t);
  for (let i = 0; i < 32; i++) {
    const date = new Date(Date.parse(now.date + "T12:00Z") + 86400000 * i)
      .toISOString()
      .slice(0, 10);
    const close = closeTime(g, date, cal);
    if (close && (i > 0 || now.time < close)) return date;
  }
  throw Error("Calendrier indisponible");
}
export function validate(g: Game, d: Draw, prospective = false) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
    new Date(d.date + "T12:00Z").toISOString().slice(0, 10) !== d.date ||
    (!prospective && d.date > paris().date)
  )
    throw Error("Date invalide");
  const r = rule(g, d.date);
  if (d.variant && d.variant !== "principal")
    throw Error("Variante incompatible");
  for (const [a, n, k] of [
    [d.nums, r.n, 5],
    [d.extra, r.m, r.b],
  ] as const) {
    if (
      !Array.isArray(a) ||
      a.length !== k ||
      new Set(a).size !== k ||
      a.some((x) => !Number.isInteger(x) || x < 1 || x > n)
    )
      throw Error("Combinaison invalide le " + d.date);
  }
  if (
    d.gains &&
    (!Array.isArray(d.gains) ||
      d.gains.some((x) => x !== null && (!Number.isFinite(x) || x < 0)))
  )
    throw Error("Rapports invalides");
  return d;
}
export function matches(a: Ticket, b: Ticket) {
  return [
    a.nums.filter((x) => b.nums.includes(x)).length,
    a.extra.filter((x) => b.extra.includes(x)).length,
  ] as const;
}
export function prizeRank(r: Rule, n: number, b: number) {
  if (r.game === "loto")
    return r.version === "L5-9"
      ? n >= 2
        ? 12 - 2 * n - b
        : b
          ? 9
          : 0
      : n === 5
        ? 2 - b
        : n >= 2
          ? 7 - n
          : b
            ? 6
            : 0;
  const index = [
    "52",
    "51",
    "50",
    "42",
    "41",
    "32",
    "40",
    "22",
    "31",
    "30",
    "12",
    "21",
    "20",
  ].indexOf(String(n) + b);
  return index === 12 && r.m === 9 ? 0 : index + 1;
}
export function gain(g: Game, t: Ticket, d: Draw) {
  const r = rule(g, d.date),
    rank = prizeRank(r, ...matches(t, d));
  if (!rank) return 0;
  if (r.price == null || d.winners?.[rank - 1] === 0) return null;
  const v = d.gains?.[rank - 1];
  return v != null && v > 0 ? v : null;
}

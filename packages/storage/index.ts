import { type Draw, type Game, validate, closeTime } from "../games/index.ts";
export function parseManual(game: Game, raw: string, existing: Draw[]) {
  const s = raw.trim().replace(/^\uFEFF/, "");
  let input: Draw[];
  if (s.startsWith("[") || s.startsWith("{")) {
    const obj = JSON.parse(s);
    input = Array.isArray(obj) ? obj : obj.rows;
  } else {
    const [header, ...lines] = s.split(/\r?\n/);
    const sep = header.includes(";") ? ";" : ",";
    const names = header.trim().toLowerCase().split(sep);
    const columns = [
      "date",
      "n1",
      "n2",
      "n3",
      "n4",
      "n5",
      "b1",
      ...(game === "loto" ? [] : ["b2"]),
    ];
    if (names.join() != columns.join())
      throw Error("Colonnes attendues " + columns.join(";"));
    input = lines.filter(Boolean).map((line) => {
      const a = line.split(sep);
      if (a.length !== columns.length) throw Error("Ligne incomplète");
      return {
        date: a[0],
        nums: a.slice(1, 6).map(Number),
        extra: a.slice(6).map(Number),
      };
    });
  }
  if (!Array.isArray(input) || !input.length || input.length > 10000)
    throw Error("Liste de tirages attendue");
  const known = new Map(existing.map((d) => [d.date, d]));
  const seen = new Set<string>(),
    added: Draw[] = [];
  for (const d of input) {
    validate(game, d);
    if (!closeTime(game, d.date)) throw Error("Date hors calendrier " + d.date);
    if (seen.has(d.date)) throw Error("Doublon " + d.date);
    seen.add(d.date);
    d.nums.sort((x, y) => x - y);
    d.extra.sort((x, y) => x - y);
    const prior = known.get(d.date);
    if (prior) {
      if (
        prior.nums.join() !== d.nums.join() ||
        prior.extra.join() !== d.extra.join() ||
        (d.gains && JSON.stringify(d.gains) !== JSON.stringify(prior.gains))
      )
        throw Error("Conflit " + d.date);
      continue;
    }
    added.push({
      date: d.date,
      nums: d.nums,
      extra: d.extra,
      source: "Import manuel",
    });
  }
  return added;
}

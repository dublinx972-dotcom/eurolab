import { readFileSync } from "node:fs";
import { ids, games, type Game, rule, paris } from "../packages/games/index.ts";
import { all, defaults, version } from "../packages/models/index.ts";
import { compare, fold, type Fold } from "../packages/backtesting/index.ts";
import {
  read,
  save,
  sha,
  after,
  publish,
  published,
  checkHistory,
  pendingProof,
  saveProgress,
  remote,
} from "./ledger.ts";
import { fiveChance, space } from "../packages/combinatorics/index.ts";
import { wilson, tail } from "../packages/statistics/index.ts";
import { digest } from "../packages/validation/index.ts";
import {
  catchUp,
  updateCumul,
  type Cumul,
} from "../packages/validation/prospective.ts";
import { buildCycle } from "./cycle.ts";
const reports: {
  id: string;
  game: Game;
  date: string;
  ranking: ReturnType<typeof compare>;
}[] = [];
const euro = (x: number | null) =>
  x === null ? "indisponible" : x.toFixed(2).replace(".", ",") + " €";
const decision =
  "Aucune promotion. M0 reste la référence. Les résultats sont exploratoires et ne démontrent aucun avantage prédictif.";
for (const game of ids) {
  const source = read(game);
  await checkHistory(game);
  let cumul: Cumul | null = await published("progress/" + game + ".json");
  for (const end of catchUp(source, cumul?.date)) {
    const rows = source.slice(0, end),
      d = rows.at(-1)!,
      date = d.date,
      r = rule(game, date);
    const config = { ...defaults(game), k: 2000, final: 5 };
    const start = rows.length - 48;
    const hypothesis =
      "Un classement fondé sur les tirages passés augmente-t-il la conservation exacte parmi cinq grilles, par rapport à cinq grilles uniformes ?";
    const protocol = {
      game,
      version,
      config,
      models: all,
      from: rows[start].date,
      to: date,
      training: "Fenêtre glissante du même format, strictement antérieure",
      criterion:
        "Conservation complète en finale, test unilatéral contre K/N, Holm sur les dix moteurs",
      status: "exploratoire",
      finalTest: null,
    };
    const id = game + "-" + date + "-" + (await digest(protocol)).slice(0, 12);
    save("experiments/" + game + "/" + id + "/protocol.json", protocol);
    const diagnostics = JSON.parse(
      readFileSync("research/" + game + "/diagnostics.json", "utf8"),
    );
    const remoteProof = remote ? await pendingProof(game, paris().date) : null;
    const previous = await published("reports/" + game + "/" + id + ".json");
    const cycle = await buildCycle(game, rows, end === source.length);
    if (previous) {
      const next = updateCumul(cumul, date, previous.forward ?? []);
      if (next !== cumul) await saveProgress(game, next);
      cumul = next;
      const refreshed = { ...previous, diagnostics, remoteProof, cumul, cycle };
      if (end === source.length) reports.push(refreshed);
      save("apps/mobile/public/db/" + game + "-report.json", refreshed);
      save("reports/" + game + "/" + date + "-registre.json", refreshed);
      console.log(game, date, "rapport déjà archivé, calcul non répété");
      continue;
    }
    const results: Fold[] = [];
    for (let i = start; i < rows.length; i++)
      for (const model of all)
        results.push(fold(game, rows, i, { ...config, model }));
    const ranking = compare(results).sort(
      (a, b) =>
        b.steps.at(-1)!.exact.rate - a.steps.at(-1)!.exact.rate ||
        Number(a.model.slice(1)) - Number(b.model.slice(1)),
    );
    const forward = await after(game, rows);
    cumul = updateCumul(cumul, date, forward);
    const latest = results.filter((x) => x.date === date);
    const period = (first: string) =>
      compare(results.filter((x) => x.date >= first)).map((s) => ({
        model: s.model,
        n: s.n,
        mean: s.meanHits,
        net: s.net,
        exact: s.steps.at(-1)!.exact.hits,
      }));
    const monday = new Date(date + "T12:00Z");
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const week = period(monday.toISOString().slice(0, 10)),
      month = period(date.slice(0, 7) + "-01");
    const historyHash = await digest(rows);
    const report = {
      id,
      game,
      date,
      diagnostics,
      remoteProof,
      cycle,
      champion: "M0",
      hypothesis,
      protocol,
      historyHash,
      cumul,
      revision: sha,
      decision,
      ranking,
      forward,
      week,
      month,
      latest,
      official: d,
      next: "Comparer la couverture des paires de M8 et M0 sur un nouveau bloc prospectif, à taille fixe. Essais séparés sur les deux jeux.",
    };
    if (end === source.length) reports.push(report);
    save("apps/mobile/public/db/" + game + "-report.json", report);
    save("experiments/" + game + "/" + id + "/summary.json", report);
    save("experiments/" + game + "/" + id + "/folds.json", results);
    const label = games[game].label;
    const lines = [
      "# " + label + " · " + date,
      "",
      "Tirage FDJ du " +
        date +
        " · " +
        d.nums.join(" – ") +
        " + " +
        d.extra.join(" – ") +
        ".",
      "",
      hypothesis,
      "",
      "## Résultats rétrospectifs",
      "",
      "Les dix modèles reçoivent les mêmes 2 000 grilles distinctes pour chacun des 48 tirages. Chaque portefeuille en retient cinq. Les rangs sont calculés avant la révélation simulée.",
      "",
      "| Modèle | Numéros par grille | Exactes | Brut estimé | Net estimé | p de Holm |",
      "|---|---:|---:|---:|---:|---:|",
      ...ranking.map(
        (s) =>
          "| " +
          [
            s.model,
            s.meanHits.toFixed(3),
            s.steps.at(-1)!.exact.hits,
            euro(s.gross),
            euro(s.net),
            s.adjusted.toFixed(4),
          ].join(" | ") +
          " |",
      ),
      "",
      "## Dernière révélation simulée",
      "",
      "| Modèle | Meilleure finale | Meilleure candidate après coup | Première élimination |",
      "|---|---|---|---:|",
      ...latest.map(
        (f) =>
          "| " +
          [
            f.model,
            f.best.t.nums.join(" ") +
              " + " +
              f.best.t.extra.join(" ") +
              " (" +
              f.best.n +
              " + " +
              f.best.b +
              ")",
            f.bestCandidate.n +
              " + " +
              f.bestCandidate.b +
              " au rang " +
              f.bestCandidate.pos,
            f.eliminatedAt ?? "conservée",
          ].join(" | ") +
          " |",
      ),
      "",
      "## Suivi prospectif",
      "",
      ...(forward.length
        ? forward.map(
            (x) =>
              x.model +
              " · " +
              (x.verified ? "horodatage vérifié" : "exclu") +
              " · " +
              x.hits +
              (x.hits > 1 ? " numéros · " : " numéro · ") +
              euro(x.gross) +
              ".",
          )
        : [
            "Aucune sélection distante vérifiable disponible pour cette date. Aucun résultat de backtest ne compte comme preuve prospective.",
          ]),
      "",
      "## Interprétation",
      "",
      decision,
      "",
      "La probabilité uniforme en finale est de 5 sur " +
        space(r).total +
        ". La première réduction est un échantillonnage commun. Si la grille en est absente, le classement ne peut pas la récupérer. Les rapports historiques ignorent les effets de partage et les options. Les périodes n’ont pas été réservées comme test final.",
      "",
      report.next,
      "",
      "Révision " + sha + " · Expérience " + id + ".",
    ];
    save("reports/" + game + "/" + date + ".md", lines.join("\n") + "\n");
    for (const [name, series] of [
      ["semaine", week],
      ["mois", month],
    ] as const)
      save(
        "reports/" + game + "/" + name + ".md",
        [
          "# " + label + " · " + name + " en cours au " + date,
          "",
          "Résultats rétrospectifs, hors options. " + decision,
          "",
          "| Modèle | Tirages | Moyenne | Net théorique |",
          "|---|---:|---:|---:|",
          ...series.map(
            (s) =>
              "| " +
              [s.model, s.n, s.mean.toFixed(3), euro(s.net)].join(" | ") +
              " |",
          ),
        ].join("\n") + "\n",
      );
    await publish("reports/" + game + "/" + id + ".json", report);
    await saveProgress(game, cumul);
    console.log(
      game,
      date,
      ranking.map((s) => s.model + " " + s.meanHits.toFixed(3)).join(", "),
    );
  }
}
const p = fiveChance(rule("euromillions"), 50000),
  ci = wilson(46, 1950);
const audit = {
  observed: 46 / 1950,
  wilson95: ci,
  expectedFive: p,
  expectedDistinctQuintets: 50000 / 2118760,
  pUpper: tail(Array(1950).fill(p), 46),
  expectedFull: 50000 / 139838160,
};
const cross = {
  audit,
  studies: reports.map((r) => ({
    id: r.id,
    game: r.game,
    ranking: r.ranking.map((x) => ({
      model: x.model,
      relativeHits: x.meanHits / (25 / rule(r.game).n),
      net: x.net,
    })),
  })),
  decision,
};
save("reports/global/comparaison.json", cross);
save(
  "reports/global/RECHERCHE.md",
  "# Recherche transversale\n\n" +
    decision +
    "\n\n" +
    reports
      .map(
        (r) =>
          games[r.game].label +
          " · " +
          r.date +
          " · M0 a obtenu " +
          r.ranking.find((s) => s.model === "M0")!.meanHits.toFixed(3) +
          " numéro par grille en moyenne.",
      )
      .join("\n\n") +
    "\n\nLes dix méthodes ont été réévaluées sur les deux jeux. Ne pas agréger les observations. Étude suivante proposée, sans promotion, sur la couverture de M8.\n\n## Audit partiel du chiffre Excel\n\n46 / 1 950 = " +
    (audit.observed * 100).toFixed(3) +
    " %. La référence pour 50 000 grilles complètes distinctes au format actuel vaut " +
    (100 * p).toFixed(3) +
    " % pour les cinq numéros, contre " +
    (100 * audit.expectedFull).toFixed(5) +
    " % pour la grille complète. IC de Wilson à 95 % de " +
    (100 * ci[0]).toFixed(3) +
    " % à " +
    (100 * ci[1]).toFixed(3) +
    " %. Sans le VBA et les tirages originaux, la sélection et les doublons ne sont pas auditables.\n",
);
await publish(
  "reports/global/" + reports.map((x) => x.date).join("_") + ".json",
  cross,
);

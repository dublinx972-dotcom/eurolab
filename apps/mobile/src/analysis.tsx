import React, { useState } from "react";
import {
  type Game,
  type Draw,
  games,
  rule,
  paris,
} from "../../../packages/games/index.ts";
import {
  type Config,
  type Model,
  models,
  version,
  all,
  coverage,
} from "../../../packages/models/index.ts";
import {
  type Fold,
  compare,
  evaluate,
  levelsFor,
} from "../../../packages/backtesting/index.ts";
import { space } from "../../../packages/combinatorics/index.ts";
import {
  type Local,
  type Sim,
  type Research,
  fmt,
  day,
  money,
  pct,
  download,
} from "./format.ts";
import { Balls, Metric, Note } from "./visuals.tsx";
import { lineScore } from "./scoreboard.ts";
import { onTime } from "../../../packages/suggestions/index.ts";
import { sum } from "../../../packages/statistics/index.ts";
import { verify } from "../../../packages/validation/index.ts";
import { Download, ShieldCheck } from "lucide-react";
export function Parameters({
  c,
  set,
  disabled,
}: {
  c: Config;
  set: (c: Config) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="fields" disabled={disabled}>
      <label className="wide">
        Moteur
        <select
          aria-label="Moteur"
          value={c.model}
          onChange={(e) => set({ ...c, model: e.target.value as Model })}
        >
          {all.map((m) => (
            <option key={m} value={m}>
              {m} · {models[m]}
            </option>
          ))}
        </select>
      </label>
      {(
        [
          ["k", "Candidates distinctes", 1, 1000000],
          ["final", "Grilles finales", 1, 500],
          ["window", "Fenêtre historique", 10, 5000],
          ["seed", "Graine", 0, 4294967295],
        ] as const
      ).map(([k, label, min, max]) => (
        <label key={k}>
          {label}
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={c[k] || ""}
            placeholder={k === "seed" ? "0" : ""}
            onChange={(e) => set({ ...c, [k]: +e.target.value })}
          />
        </label>
      ))}
    </fieldset>
  );
}
export function Grids({ s, rows }: { s: Sim; rows: Draw[] }) {
  const c = coverage(s.selected);
  const draw = onTime(s.game, s.date, s.created)
    ? rows.find((d) => d.date === s.date)
    : undefined;
  return (
    <section className={"panel " + s.game}>
      <div className="row wrap">
        <h3>
          {s.config.model} · {models[s.config.model]}
        </h3>
        <button onClick={() => download(s, "grilles-" + s.game)}>
          <Download size={16} /> Exporter
        </button>
      </div>
      <p>
        {day(s.date, true)} ·{" "}
        {s.kind === "full"
          ? "Classement exhaustif"
          : fmt(s.config.k) + " candidates"}{" "}
        · Graine {s.config.seed}
      </p>
      <Note>
        Sélection expérimentale. Le score sert au classement interne et ne donne
        aucune probabilité de sortie.
      </Note>
      <div className="metrics">
        <Metric name="Grilles" value={s.selected.length} />
        <Metric name="Quintets distincts" value={c.main} />
        <Metric name="Numéros couverts" value={c.balls} />
      </div>
      {draw ? (
        <>
          <h4>Résultat FDJ du {day(draw.date)}</h4>
          <Balls t={draw} g={s.game} />
        </>
      ) : (
        <small>
          {onTime(s.game, s.date, s.created)
            ? "En attente du résultat FDJ du " + day(s.date)
            : "Grilles hors délai pour ce tirage."}
        </small>
      )}
      {s.selected.map((t, i) => (
        <div className="ticket" key={i}>
          <div className="row wrap">
            <small>#{i + 1}</small>
            <Balls t={t} g={s.game} draw={draw} />
            <small>
              {s.config.model === "M0"
                ? "Uniforme"
                : "Score " + fmt(t.score, 3)}
            </small>
          </div>
          {draw && (
            <div className="hitText">
              {lineScore(s.game, t, draw).numbers} ·{" "}
              {lineScore(s.game, t, draw).extra}
            </div>
          )}
          <details>
            <summary>Caractéristiques</summary>Somme {sum(t.nums)} · Amplitude{" "}
            {t.nums[4] - t.nums[0]} · {t.nums.filter((x) => x % 2 === 0).length}{" "}
            pairs · {t.nums.filter((x) => x <= 31).length} numéros ≤ 31 ·{" "}
            {games[s.game].extra} {t.extra.join(" et ")}
          </details>
        </div>
      ))}
    </section>
  );
}
export function Results({ folds, g }: { folds: Fold[]; g: Game }) {
  const summaries = compare(folds),
    [model, pick] = useState<Model>(summaries.at(-1)!.model),
    [criterion, set] = useState<"five" | "exact" | "extra">("exact");
  const s = summaries.find((t) => t.model === model) ?? summaries.at(-1)!,
    filtered = folds.filter((r) => r.model === s.model),
    m0 = summaries[0];
  const [limit, show] = useState(12);
  return (
    <>
      <section className="panel">
        <div className="row wrap">
          <h3>Validation glissante</h3>
          <button
            onClick={() => download({ summaries, folds }, "backtest-" + g)}
          >
            <Download size={16} /> Détails
          </button>
        </div>
        <p>
          {s.n} tirages · {day(s.from)} – {day(s.to)} · {s.steps.at(-1)!.k}{" "}
          grilles par tirage
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Modèle</th>
                <th>Moy. par grille</th>
                <th>Meilleure finale¹</th>
                <th>Candidate²</th>
                <th>Net estimé</th>
              </tr>
            </thead>
            <tbody>
              {summaries.map((r) => (
                <tr
                  key={r.model}
                  className={r.model === s.model ? "focus" : ""}
                >
                  <td>
                    <button onClick={() => pick(r.model)}>{r.model}</button>
                  </td>
                  <td>{fmt(r.meanHits, 3)}</td>
                  <td>{fmt(r.best, 2)}</td>
                  <td>{fmt(r.candidate, 2)}</td>
                  <td>{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="sub">
          ¹ Numéros de la grille au meilleur rang de gain parmi les finales. ²
          Maximum de numéros parmi toutes les candidates après révélation.
        </p>
        <div className="metrics">
          <Metric name="Mise théorique" value={money(s.cost)} />
          <Metric name="Brut estimé" value={money(s.gross)} />
          <Metric
            name="ROI théorique"
            value={s.roi == null ? "N/D" : pct(s.roi)}
          />
          <Metric
            name="Écart moyen à M0"
            value={fmt(s.meanHits - m0.meanHits, 4)}
          />
        </div>
        <Note>
          Rapports historiques approximatifs, hors options. Un gain ou un tarif
          non établi rend le bilan concerné indisponible. Tous ces essais
          restent exploratoires.
        </Note>
      </section>
      <section className="panel">
        <div className="row wrap">
          <h3>Réduction · {s.model}</h3>
          <select
            aria-label="Critère de conservation"
            value={criterion}
            onChange={(e) => set(e.target.value as typeof criterion)}
          >
            <option value="exact">Grille complète</option>
            <option value="five">Cinq numéros</option>
            <option value="extra">{games[g].extra}</option>
          </select>
        </div>
        <p>
          Les barres représentent le volume en échelle logarithmique. Dépliez un
          palier pour lire l’incertitude.
        </p>
        {s.steps.map((x) => {
          const a = x[criterion];
          return (
            <details className="level" key={x.k}>
              <summary>
                <div className="row">
                  <b>{fmt(x.k)}</b>
                  <span>
                    {a.hits}/{s.n} · {pct(a.rate)}
                  </span>
                </div>
                <div className="bar">
                  <i
                    style={{
                      width:
                        (100 * Math.log1p(x.k)) / Math.log1p(s.steps[0].k) +
                        "%",
                    }}
                  />
                </div>
              </summary>
              <p>
                Éliminées en moyenne · {fmt(x.initial - x.k)} (
                {pct(1 - x.k / x.initial)})
              </p>
              <p>
                Hasard · {pct(a.expected)} · Ratio {fmt(a.lift, 3)} ×
              </p>
              <p>
                IC de Wilson à 95 % · {pct(a.ci[0])} à {pct(a.ci[1])} · p brute{" "}
                {fmt(a.p, 5)}
              </p>
            </details>
          );
        })}
        <p>
          Grille exacte finale · p corrigée de Holm entre modèles{" "}
          {fmt(s.adjusted, 5)}. Les autres paliers sont descriptifs.
        </p>
      </section>
      <section className="panel">
        <h3>Journal des révélations</h3>
        {filtered
          .slice(-limit)
          .reverse()
          .map((f) => (
            <details key={f.date} className="history">
              <summary>
                {day(f.date)} · {f.best.n} + {f.best.b} en finale
              </summary>
              <p>
                Apprentissage · {f.trainCount} tirages jusqu’au{" "}
                {f.trainEnd ? day(f.trainEnd) : "début du format"} · Graine{" "}
                {f.seed}
              </p>
              <small>
                Meilleure finale rétrospective · grille {f.best.pos}
              </small>
              <Balls t={f.best.t} g={g} />
              <small>
                Candidate après révélation · rang {fmt(f.bestCandidate.pos)}
              </small>
              <Balls t={f.bestCandidate.t} g={g} />
              <p>
                Grille exacte ·{" "}
                {f.winner
                  ? "rang " + fmt(f.winner) + " (" + pct(f.percentile!) + ")"
                  : "absente de l’échantillon"}{" "}
                ·{" "}
                {f.eliminatedAt
                  ? "éliminée au palier " + fmt(f.eliminatedAt)
                  : "conservée"}
              </p>
              <p>
                Grilles antérieures au dévoilement simulé · {f.distinct}{" "}
                quintets distincts · {fmt(f.ms, 1)} ms
              </p>
            </details>
          ))}
        {filtered.length > limit && (
          <button onClick={() => show(limit + 20)}>Afficher la suite</button>
        )}
      </section>
    </>
  );
}
export function Lab({ report, g }: { report?: Research; g: Game }) {
  return (
    <>
      <section className="panel">
        <h3>Recherche · {games[g].label}</h3>
        <div className="metrics">
          <Metric name="Champion" value={report?.champion ?? "M0"} />
          <Metric name="Challengers" value={all.length - 1} />
          <Metric name="Agent Codex" value="Désactivé" />
          <Metric name="Budget API" value="0 €" />
        </div>
        <Note>
          {report?.decision ??
            "Aucune campagne publiée. La promotion automatique est désactivée."}
        </Note>
        {report && (
          <>
            <h4>Campagne au {day(report.date)}</h4>
            <p>{report.hypothesis}</p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Moteur</th>
                    <th>Tirages</th>
                    <th>N° / grille</th>
                    <th>Net estimé</th>
                    <th>p ajustée</th>
                  </tr>
                </thead>
                <tbody>
                  {report.ranking.map((r) => (
                    <tr key={r.model}>
                      <td>{r.model}</td>
                      <td>{r.n}</td>
                      <td>{fmt(r.meanHits, 3)}</td>
                      <td>{money(r.net)}</td>
                      <td>{fmt(r.adjusted, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button onClick={() => download(report, "rapport-" + g)}>
              Exporter le rapport
            </button>
          </>
        )}
      </section>
      {report?.diagnostics && (
        <section className="panel">
          <h3>Étude complémentaire des numéros</h3>
          <p>
            {day(report.diagnostics.fromDate)} –{" "}
            {day(report.diagnostics.toDate)} ·{" "}
            {fmt(report.diagnostics.main.count)} tirages du format étudié.
            Référence uniforme simulée 499 fois, sans remise.
          </p>
          <div className="metrics">
            <Metric
              name="Uniformité · p"
              value={fmt(report.diagnostics.main.uniformP, 3)}
            />
            <Metric
              name={games[g].extra + " · p"}
              value={fmt(report.diagnostics.extra.uniformP, 3)}
            />
            <Metric
              name="Rupture · p"
              value={fmt(report.diagnostics.main.permutedChangeP, 3)}
            />
            <Metric
              name="Entropie (bits)"
              value={fmt(report.diagnostics.main.entropyBits, 3)}
            />
          </div>
          <p>
            Un quintet par méthode et par tirage. Réglages sur une période
            interne, puis évaluation glissante sur trois blocs de 40 tirages.
            Les indicateurs ci-dessous excluent les compléments.
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Méthode</th>
                  <th>N° / grille</th>
                  <th>IC à 95 %</th>
                  <th>Au moins 2</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(report.diagnostics.metrics).map(([m, v]) => (
                  <tr key={m}>
                    <td>
                      {{
                        uniforme: "Hasard",
                        foret: "Forêt aléatoire",
                        logistique: "Régression",
                        gradient: "Boosting",
                        ensemble: "Ensemble",
                        optimisation: "Optimisation",
                      }[m] ?? m}
                    </td>
                    <td>{fmt(v.mean, 3)}</td>
                    <td>{v.ci95.map((x) => fmt(x, 2)).join(" – ")}</td>
                    <td>{v.atLeastTwo} / 120</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Note>
            Intervalles descriptifs par rééchantillonnage de blocs. Une
            différence observée sur cette période ne prouve aucun avantage
            futur.
          </Note>
        </section>
      )}
      <section className="panel">
        <h3>Registre · v{version}</h3>
        {all.map((m) => (
          <div key={m} className="cal row">
            <b>{m}</b>
            <span>{models[m]}</span>
          </div>
        ))}
        <p>M1 · Reproduction Excel en attente du code VBA.</p>
        <Note>
          M9 utilise une hypothèse non validée sur les dates de naissance et les
          suites. M7 pondère équilibre, popularité supposée et cooccurrences à
          50 %, 30 % et 20 %.
        </Note>
      </section>
    </>
  );
}
export function Forward({
  local,
  rows,
  launch,
  busy,
  g,
  report,
}: {
  local: Local;
  rows: Draw[];
  launch: () => void;
  busy: boolean;
  g: Game;
  report?: Research;
}) {
  const [status, set] = useState<Record<string, string>>({});
  return (
    <>
      <section className="panel">
        <h3>
          <ShieldCheck size={19} /> Engagement prospectif
        </h3>
        <p>
          La sélection sera recalculée avec le moteur {local.config.model} et
          une graine dérivée de la date. La preuve contient les paramètres, la
          version et les empreintes des données et des grilles.
        </p>
        <Note>
          Une empreinte locale détecte une modification du contenu. Seul un
          horodatage distant vérifié avant la clôture peut établir
          l’antériorité.
        </Note>
        <button className="primary" disabled={busy} onClick={launch}>
          Sceller la prochaine sélection
        </button>
      </section>
      <section className="panel">
        <h3>Preuves sur cet appareil</h3>
        {!local.proofs.length && (
          <p>Aucune sélection scellée pour {games[g].label}.</p>
        )}
        {local.proofs.map((s) => {
          const p = s.proof,
            d = rows.find((x) => x.date === p.date),
            v = d ? evaluate(g, p.selected, d) : null;
          return (
            <details className="history" key={s.hash}>
              <summary>
                {day(p.date)} · {p.config.model} · {p.selected.length} grilles
              </summary>
              <p>
                {new Date(p.created).toLocaleString("fr-FR", {
                  timeZone: "Europe/Paris",
                })}{" "}
                · Paris · v{p.version}
              </p>
              <code>{s.hash}</code>
              {p.selected.map((t) => (
                <Balls key={t.position} t={t} g={g} />
              ))}
              <p>
                {v
                  ? "Meilleure finale · " +
                    v.best.n +
                    " + " +
                    v.best.b +
                    " · " +
                    money(v.gross)
                  : "Résultat en attente"}
              </p>
              <div className="actions">
                <button
                  onClick={async () =>
                    set({
                      ...status,
                      [s.hash]: (await verify(s))
                        ? "Intégrité vérifiée"
                        : "Échec du contrôle",
                    })
                  }
                >
                  Vérifier
                </button>
                <button onClick={() => download(s, "preuve-" + g)}>
                  Exporter
                </button>
              </div>
              <p>{status[s.hash]}</p>
            </details>
          );
        })}
      </section>
      <section className="panel">
        <h3>Contrôles distants publiés</h3>
        {report?.cumul && Object.keys(report.cumul.groups).length > 0 && (
          <>
            <h4>Suivi cumulé par version</h4>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Modèle</th>
                    <th>Tirages validés</th>
                    <th>N° / grille</th>
                    <th>Exactes</th>
                    <th>Net estimé</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(report.cumul.groups).map(([m, v]) => (
                    <tr key={m}>
                      <td>{m}</td>
                      <td>{v.n}</td>
                      <td>{fmt(v.meanHits, 3)}</td>
                      <td>{v.exact}</td>
                      <td>
                        {v.cost == null || v.gross == null
                          ? "N/D"
                          : money(v.gross - v.cost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {report?.remoteProof && (
          <div className="history">
            <strong>
              {day(report.remoteProof.day)} · {report.remoteProof.count} moteurs
              enregistrés
            </strong>
            <p>
              Signature GitHub vérifiée le{" "}
              {new Date(report.remoteProof.received).toLocaleString("fr-FR", {
                timeZone: "Europe/Paris",
              })}{" "}
              à Paris.
            </p>
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://github.com/dublinx972-dotcom/eurolab/commit/" +
                report.remoteProof.sha
              }
            >
              Vérifier la publication ↗
            </a>
          </div>
        )}
        <p>
          Le registre public conserve les engagements GitHub par jeu et par
          date. Les grilles locales restent sur cet appareil.
        </p>
        <a
          href={
            "https://github.com/dublinx972-dotcom/eurolab/tree/ledger/proofs"
          }
          target="_blank"
          rel="noreferrer"
        >
          Consulter les preuves horodatées ↗
        </a>
        {report?.forward?.length ? (
          report.forward.map((f) => (
            <p key={f.model}>
              {f.model} ·{" "}
              {f.verified ? "Horodatage vérifié" : "Hors évaluation"} · {f.hits}{" "}
              numéros · {money(f.gross)}
            </p>
          ))
        ) : (
          <p>Aucune preuve distante évaluée pour le dernier tirage.</p>
        )}
      </section>
    </>
  );
}

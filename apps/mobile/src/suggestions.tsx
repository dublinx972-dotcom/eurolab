import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CheckCheck,
  ChevronDown,
  Download,
  RefreshCw,
  Shuffle,
  Smartphone,
  History,
} from "lucide-react";
import {
  type Game,
  type Draw,
  games,
  rule,
  nextDate,
} from "../../../packages/games/index.ts";
import {
  type Review,
  type Batch,
  type Release,
  review,
  following,
  onTime,
} from "../../../packages/suggestions/index.ts";
import {
  type Local,
  type Research,
  day,
  fmt,
  money,
  download,
} from "./format.ts";
import type { Personal } from "./personal.ts";
import { Balls, Metric, Note, GIcon, ResultLink } from "./visuals.tsx";
import { scoreSources, scoreboard } from "./scoreboard.ts";

const stamp = (s: string) =>
  new Date(s).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
const qty = (n: number, s: string, p = s + "s") =>
  fmt(n) + " " + (n > 1 ? p : s);
function Receipt({ sha, created }: { sha?: string; created: string }) {
  const label = stamp(created) + " · Paris";
  return sha ? (
    <a
      className="receipt"
      href={"https://github.com/dublinx972-dotcom/eurolab/commit/" + sha}
      target="_blank"
      rel="noreferrer"
    >
      <CheckCheck size={16} /> Enregistré le {label} <ArrowUpRight size={14} />
    </a>
  ) : (
    <small>Calcul du {label} · heure de l’appareil</small>
  );
}

function Picks({ s, rows }: { s: Release; rows: Draw[] }) {
  const p = s.proposal,
    g = p.game;
  const prior = useMemo(
    () =>
      rows
        .filter(
          (d) =>
            d.date <= p.asOf &&
            rule(g, d.date).version === rule(g, p.date).version,
        )
        .slice(-p.window),
    [rows, p],
  );
  const counts = (a: number[], key: "nums" | "extra") =>
    a
      .map(
        (x) =>
          x + " (" + prior.filter((d) => d[key].includes(x)).length + " fois)",
      )
      .join(" · ");
  const [limit, more] = useState(10);
  const spread = new Set(p.selected.flatMap((t) => t.nums)).size,
    special = new Set(p.selected.flatMap((t) => t.extra)).size;
  return (
    <>
      <div className="spread">
        <b>{qty(p.count, "grille")}</b>
        <span>
          {spread} numéros ·{" "}
          {g === "loto"
            ? qty(special, "n° Chance", "n° Chance")
            : qty(special, "étoile")}
        </span>
      </div>
      <div className="picks">
        {p.selected.slice(0, limit).map((t, i) => (
          <details key={i}>
            <summary aria-label={"Détail de la grille " + (i + 1)}>
              <span className="order">{String(i + 1).padStart(2, "0")}</span>
              <Balls g={g} t={t} />
              <ChevronDown size={16} />
            </summary>
            <div className="why">
              <b>{t.models.join(" · ")}</b> ·{" "}
              {qty(t.fresh, "nouveau numéro", "nouveaux numéros")} dans cette
              série,{" "}
              {qty(t.newExtra, "nouveau complément", "nouveaux compléments")}.
              <p>Sorties sur les {p.window} derniers tirages</p>
              {counts(t.nums, "nums")}
              <br />
              {games[g].extra} · {counts(t.extra, "extra")}
              <p>
                Fréquence relative moyenne × {fmt(t.frequency, 2)}. Ajustement
                des moteurs {t.adjustment > 0 ? "+" : ""}
                {fmt(t.adjustment, 3)}.
              </p>
            </div>
          </details>
        ))}
      </div>
      {limit < p.count && (
        <button onClick={() => more(limit + 20)}>Afficher la suite</button>
      )}
      <div className="row wrap pickFoot">
        <Receipt sha={s.sha} created={s.received ?? p.created} />
        <button
          className="iconBtn"
          aria-label="Exporter la sélection"
          onClick={() => download(s, g + "-" + p.date + "-suggestions")}
        >
          <Download size={17} />
        </button>
      </div>
      <details className="explain">
        <summary>Comment ces grilles sont-elles choisies ?</summary>
        <p>
          Les dix moteurs examinent les mêmes 10 000 grilles. La sélection
          privilégie les numéros et les compléments absents des grilles déjà
          retenues. Les fréquences des {p.window} derniers tirages et les
          résultats antérieurs des moteurs départagent les candidats.
        </p>
        <p>
          {p.priorDates.length
            ? qty(p.priorDates.length, "bilan") +
              " pris en compte, avec un poids limité pour les petits échantillons."
            : "Aucun bilan antérieur disponible. L’ajustement des moteurs est nul."}{" "}
          Dernier résultat pris en compte le {day(p.asOf)}. Touchez une grille
          pour voir ses fréquences.
        </p>
        {p.count > 5 && (
          <p>
            Si les sorties des moteurs ne suffisent pas, un échantillon uniforme
            complète les candidats.
          </p>
        )}
      </details>
    </>
  );
}

function Score({
  g,
  d,
  batches,
  personal,
  base,
}: {
  g: Game;
  d: Draw;
  batches: Batch[];
  personal: boolean;
  base?: Batch;
}) {
  const a = useMemo(() => review(g, d, batches), [g, d, batches]),
    [limit, more] = useState(5);
  const result = useMemo(() => scoreboard(g, d, batches), [g, d, batches]);
  const [byHits, sortByHits] = useState(false);
  if (!a || !result) return null;
  const { best, lines, ties } = result;
  const listing = byHits
    ? [...lines].sort((a, b) => b.n - a.n || b.b - a.b)
    : lines;
  const ref = base && review(g, d, [base]),
    maximum = Math.max(...a.distribution);
  return (
    <>
      <section className="whatIf" aria-live="polite">
        <small>
          Meilleur résultat si vous aviez joué{" "}
          {lines.length === 1
            ? "cette grille"
            : "ces " + fmt(lines.length) + " grilles"}
        </small>
        <strong>{best.numbers} sur 5</strong>
        <span>{best.extra}</span>
        {lines.length > 1 && (
          <small>
            {ties > 1
              ? fmt(ties) + " grilles à égalité"
              : "Meilleure grille · " + best.label + " · n° " + best.position}
          </small>
        )}
      </section>
      <div className="row wrap resultTitle">
        <h4>Résultat par grille</h4>
        {lines.length > 1 && (
          <select
            value={byHits ? "hits" : "order"}
            aria-label="Ordre des grilles"
            onChange={(e) => {
              sortByHits(e.target.value === "hits");
              more(5);
            }}
          >
            <option value="order">Ordre d’origine</option>
            <option value="hits">Meilleures d’abord</option>
          </select>
        )}
      </div>
      <small>Les bons numéros et les compléments trouvés sont en vert.</small>
      <div className="resultsList">
        {listing.slice(0, limit).map((t) => (
          <div key={t.series + "-" + t.position} className="checkedTicket">
            <div className="row wrap">
              <strong>Grille n° {t.position}</strong>
              <small>
                {t.label}
                {personal && batches.length > 1 ? " · " + stamp(t.created) : ""}
              </small>
            </div>
            <Balls t={t.ticket} g={g} draw={d} />
            <div className="hitText">
              <b>{t.numbers}</b>
              <span>{t.extra}</span>
            </div>
          </div>
        ))}
      </div>
      {limit < lines.length && (
        <button onClick={() => more(limit + 20)}>
          Voir plus de grilles ({lines.length - limit})
        </button>
      )}
      <h4>Statistiques des grilles distinctes</h4>
      <div className="statsline">
        <strong>
          {qty(a.distinct, "grille distincte", "grilles distinctes")}
        </strong>
        <small>
          {qty(a.total, "proposition")} · {qty(a.total - a.distinct, "doublon")}
        </small>
      </div>
      <div className="metrics scoremetrics">
        <Metric name="Meilleur résultat" value={best.n + " sur 5"} />
        <Metric
          name={g === "loto" ? "Avec le n° Chance" : "Avec les 2 étoiles"}
          value={a.plus + " / " + a.distinct}
        />
        <Metric name="Moyenne de bons n°" value={fmt(a.avg, 3)} />
        <Metric name="Moyenne théorique" value={fmt(a.expected, 3)} />
      </div>
      <small>
        Classement par nombre de bons numéros, puis par complément. Une même
        grille peut apparaître dans plusieurs séries et ne compte qu’une fois
        dans les statistiques.
      </small>
      <h4>Combien de bons numéros par grille ?</h4>
      <div
        className="hist"
        aria-label="Répartition des grilles par nombre de bons numéros"
      >
        {a.distribution.map((v, i) => (
          <div key={i}>
            <span>
              {i} bon{i > 1 ? "s" : ""}
            </span>
            <div>
              <i style={{ width: (100 * v) / maximum + "%" }} />
            </div>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <p className="sub">
        Sur l’ensemble des grilles, {a.common.length} des 5 numéros tirés
        étaient présents
        {a.common.length ? " (" + a.common.join(", ") + ")" : ""}.{" "}
        {ref && (
          <>
            La sélection aléatoire M0 en couvrait {ref.common.length} sur 5 avec{" "}
            {ref.distinct} grilles.
          </>
        )}
      </p>
      <details className="explain">
        <summary>Gains théoriques · {money(a.gross)}</summary>
        <p>
          {qty(a.paid, "grille primée", "grilles primées")} pour une mise
          fictive de {money(a.cost)}. Solde théorique de {money(a.net)}. Aucun
          achat. Hors options et codes additionnels.
        </p>
      </details>
      {personal ? (
        <small>Horodatage de l’appareil, sans validation externe.</small>
      ) : (
        batches[0]?.sha && (
          <Receipt
            sha={batches[0].sha}
            created={batches[0].received ?? batches[0].created}
          />
        )
      )}
    </>
  );
}

function Results({
  g,
  rows,
  reviews,
  personal,
}: {
  g: Game;
  rows: Draw[];
  reviews: Review[];
  personal?: Personal;
}) {
  const last = rows.at(-1)!,
    [target, setTarget] = useState(""),
    [source, setSource] = useState("");
  const available = [
    ...new Set([
      last.date,
      ...reviews.map((r) => r.date),
      ...(personal?.byDate.keys() ?? []),
    ]),
  ]
    .sort()
    .reverse();
  const d = rows.find((x) => x.date === target) ?? last;
  const r = reviews.find((x) => x.date === d.date),
    mine = personal?.byDate.get(d.date) ?? [];
  const sources = scoreSources(g, d.date, r, mine);
  const active = sources.find((x) => x.id === source) ?? sources[0];
  return (
    <div className="asym">
      <section className="panel results">
        <div className="row wrap">
          <h3>
            <History size={19} /> Bilan du tirage
          </h3>
          {available.length > 1 && (
            <select
              aria-label="Date du bilan"
              value={d.date}
              onChange={(e) => {
                setTarget(e.target.value);
                setSource("");
              }}
            >
              {available.map((date) => (
                <option key={date} value={date}>
                  {day(date)}
                </option>
              ))}
            </select>
          )}
        </div>
        <p className="sub">Résultat FDJ · {day(d.date)}</p>
        <Balls g={g} t={d} />
        {active ? (
          <>
            <label>
              Grilles à comparer
              <select
                aria-label="Grilles à comparer"
                value={active.id}
                onChange={(e) => setSource(e.target.value)}
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <Score
              key={d.date + active.id}
              g={g}
              d={d}
              personal={!!active.private}
              batches={active.batches}
              base={
                active.id === "s"
                  ? r?.batches.find((b) => b.model === "M0")
                  : undefined
              }
            />
          </>
        ) : (
          <Note>
            Aucune grille enregistrée avant ce tirage. Le premier bilan sera
            disponible après un tirage précédé d’une sélection.
          </Note>
        )}
      </section>
      <div className="cycleSide">
        <section className="panel">
          <h3>Suivi automatique</h3>
          <p>
            Chaque résultat FDJ est comparé aux grilles conservées avant la
            clôture. Chaque grille conserve son numéro dans sa série. Les
            doublons ne comptent qu’une fois dans les statistiques.
          </p>
          <p>
            Choisissez les suggestions, les moteurs ou vos grilles personnelles
            selon les sélections disponibles à cette date.
          </p>
          {personal?.excluded ? (
            <p>
              {qty(
                personal.excluded,
                "série locale écartée",
                "séries locales écartées",
              )}{" "}
              après contrôle de la date ou de l’intégrité.
            </p>
          ) : null}
          <a href={games[g].source} target="_blank" rel="noreferrer">
            Archives FDJ <ArrowUpRight size={14} />
          </a>
        </section>
      </div>
    </div>
  );
}

export function Suggestions({
  g,
  rows,
  local,
  personal,
  report,
  tab,
  change,
  busy,
  reload,
  generate,
}: {
  g: Game;
  rows: Draw[];
  local: Local;
  personal?: Personal;
  report?: Research;
  tab: "next" | "past";
  change: (t: "next" | "past") => void;
  busy: boolean;
  reload: () => Promise<void>;
  generate: (amount: number, history: Review[]) => void;
}) {
  const [amount, setAmount] = useState("5"),
    [which, choose] = useState(""),
    [refreshing, refresh] = useState(false);
  const last = rows.at(-1)!,
    cycle =
      report?.game === g && report.date === last.date
        ? report.cycle
        : undefined;
  const target = following(g, last.date),
    open =
      target === nextDate(g) && onTime(g, target, new Date().toISOString());
  const up = cycle?.upcoming,
    official =
      up?.proposal.date === target && up.proposal.asOf === last.date
        ? up
        : undefined;
  const saved = (local.suggestions ?? []).filter(
    (s) =>
      s.proposal.game === g &&
      s.proposal.date === target &&
      s.proposal.asOf === last.date,
  );
  const sets = [...saved, ...(official ? [official] : [])];
  const current = sets.find((x) => x.hash === which) ?? sets[0],
    first = saved[0]?.hash;
  useEffect(() => {
    choose("");
  }, [first]);
  const valid =
    Number.isInteger(Number(amount)) &&
    Number(amount) >= 1 &&
    Number(amount) <= 500;
  const title = (s: Release, i: number) =>
    s === official
      ? s.sha
        ? "Sélection publique"
        : "Sélection de test"
      : s.proposal.revision === "auto-appareil"
        ? "Mes suggestions automatiques"
        : "Mes grilles · série " +
          (saved.length - i) +
          " · " +
          stamp(s.proposal.created);
  return (
    <div className={"cycle " + g}>
      <div className="row cycleNav">
        <div className="tabs">
          <button
            className={tab === "next" ? "active" : ""}
            onClick={() => change("next")}
          >
            Prochain tirage
          </button>
          <button
            className={tab === "past" ? "active" : ""}
            onClick={() => change("past")}
          >
            Bilan
          </button>
        </div>
        <button
          aria-label="Actualiser les tirages"
          disabled={busy || refreshing}
          className="iconBtn"
          onClick={async () => {
            refresh(true);
            try {
              await reload();
            } finally {
              refresh(false);
            }
          }}
        >
          <RefreshCw size={17} className={refreshing ? "turn" : ""} />
        </button>
      </div>
      {tab === "past" ? (
        <Results
          g={g}
          rows={rows}
          reviews={cycle?.reviews ?? []}
          personal={personal}
        />
      ) : (
        <>
          <ResultLink
            g={g}
            draw={last}
            report={report}
            personal={personal}
            open={() => change("past")}
          />
          {!open && (
            <Note>
              En attente du résultat FDJ du {day(target)}. Les grilles sont
              figées jusqu’à sa publication. Le bilan et la prochaine sélection
              suivront automatiquement.
            </Note>
          )}
          <div className="asym">
            <section className="panel pickPanel">
              <div className="row">
                <h3>
                  <GIcon g={g} />
                  {games[g].label}
                </h3>
                <span className="activity">
                  {!open
                    ? "Clôturé"
                    : current === official && official?.sha
                      ? "Automatique"
                      : current
                        ? "Sur cet appareil"
                        : "En attente"}
                </span>
              </div>
              <h2>{day(target, true)}</h2>
              {sets.length > 1 && (
                <select
                  aria-label="Sélection à afficher"
                  value={current.hash}
                  onChange={(e) => choose(e.target.value)}
                >
                  {sets.map((s, i) => (
                    <option key={s.hash} value={s.hash}>
                      {title(s, i)}
                    </option>
                  ))}
                </select>
              )}
              {current ? (
                <Picks key={current.hash} s={current} rows={rows} />
              ) : (
                <p>
                  La sélection automatique sera visible après la mise à jour des
                  résultats.{" "}
                  {open
                    ? "Vous pouvez déjà générer vos grilles sur cet appareil."
                    : ""}
                </p>
              )}
            </section>
            <div className="cycleSide">
              <section className="panel">
                <h3>
                  <Smartphone size={19} /> Mes grilles
                </h3>
                <p>
                  Créez une série personnelle à partir des tirages FDJ et des
                  bilans disponibles.
                </p>
                <label>
                  Nombre de grilles
                  <input
                    aria-label="Nombre de grilles personnelles"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={500}
                    step={1}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
                {!valid && (
                  <small>Choisissez un nombre entier de 1 à 500.</small>
                )}
                <button
                  className="primary"
                  disabled={!valid || busy || !personal || !open}
                  onClick={() => generate(Number(amount), personal!.history)}
                >
                  <Shuffle size={17} />
                  Générer mes grilles
                </button>
                <small>
                  Vos grilles restent sur cet appareil. Après le tirage, ouvrez
                  l’application pour voir leur bilan et cinq nouvelles
                  suggestions personnalisées.
                </small>
              </section>
              <section className="panel recent">
                <small>Dernier résultat FDJ · {day(last.date)}</small>
                <Balls g={g} t={last} />
                <button onClick={() => change("past")}>
                  Voir le bilan <ArrowUpRight size={16} />
                </button>
              </section>
            </div>
          </div>
        </>
      )}
      <Note>
        Chaque combinaison a la même probabilité de sortir. Les statistiques
        décrivent les tirages passés et ne prédisent pas le prochain résultat.
      </Note>
    </div>
  );
}

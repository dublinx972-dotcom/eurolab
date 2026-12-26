import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { get, set } from "idb-keyval";
import {
  LayoutDashboard,
  ListChecks,
  FlaskConical,
  ChartColumn,
  ChartSpline,
  Layers3,
  Timer,
  Scale,
  Settings2,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  ChevronRight,
  Menu,
  X,
  Play,
  Pause,
  RefreshCw,
  Download,
  Database,
  WifiOff,
  Check,
} from "lucide-react";
import {
  type Game,
  type Draw,
  ids,
  games,
  paris,
  nextDate,
  rule,
} from "../../../packages/games/index.ts";
import {
  type Config,
  type Model,
  all,
  defaults,
  checkConfig,
} from "../../../packages/models/index.ts";
import {
  type Job,
  type Fold,
  standardLevels,
  schedule,
} from "../../../packages/backtesting/index.ts";
import { space } from "../../../packages/combinatorics/index.ts";
import { parseManual } from "../../../packages/storage/index.ts";
import { type Task } from "./worker.ts";
import {
  type Base,
  type Local,
  type Research,
  fmt,
  day,
  download,
} from "./format.ts";
import { Home, Statistics, Comparator, Metric, Note } from "./visuals.tsx";
import { Parameters, Grids, Results, Lab, Forward } from "./analysis.tsx";
import { Suggestions } from "./suggestions.tsx";
import { collect, type Personal } from "./personal.ts";
import {
  following,
  type Release,
} from "../../../packages/suggestions/index.ts";
import "./styles.css";
import "./suggestions.css";
function linkedGame() {
  const name = location.hash.match(
    /^#(?:suggestions|bilan)\/(loto|euromillions)$/,
  )?.[1];
  return name as Game | undefined;
}
const pages: Record<string, typeof LayoutDashboard> = {
  Accueil: LayoutDashboard,
  Suggestions: ListChecks,
  Simulation: FlaskConical,
  Grilles: Layers3,
  Statistiques: ChartColumn,
  Backtest: Timer,
  Réduction: ChartSpline,
  "Suivi prospectif": ShieldCheck,
  Laboratoire: BookOpen,
  Comparateur: Scale,
  Paramètres: Settings2,
};
const blank = (g: Game): Local => ({
  config: defaults(g),
  sims: [],
  folds: [],
  proofs: [],
  manual: [],
});
type Both<T> = Record<Game, T>;
const init: Both<Local> = {
  euromillions: blank("euromillions"),
  loto: blank("loto"),
};
type Busy = {
  task: Task;
  progress: number;
  start: number;
  paused: boolean;
  rows: Fold[];
};
function App() {
  const [scope, setScope] = useState<Game | "global">(linkedGame() ?? "global"),
    [page, setPage] = useState(linkedGame() ? "Suggestions" : "Accueil"),
    [menu, toggle] = useState(false),
    [bilan, openBilan] = useState(location.hash.startsWith("#bilan/"));
  const [bases, setBases] = useState<Both<Base>>(),
    [reports, setReports] = useState<Partial<Both<Research>>>({}),
    [local, setLocal] = useState(init);
  const [msg, say] = useState(""),
    [busy, setBusy] = useState<Busy>(),
    [time, tick] = useState(Date.now()),
    [online, connect] = useState(navigator.onLine);
  const ref = useRef<Worker | null>(null),
    mem = useRef(init);
  const [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [count, setCount] = useState(20),
    [levels, setLevels] = useState(standardLevels.join(", ")),
    [multi, setMulti] = useState(false);
  const g = scope === "global" ? "euromillions" : scope,
    L = local[g],
    c = L.config,
    base = bases?.[g],
    rows = base?.rows ?? [],
    r = rule(g);
  function save(k: Game, patch: Partial<Local>) {
    const value = { ...mem.current[k], ...patch };
    mem.current = { ...mem.current, [k]: value };
    setLocal(mem.current);
    set("eurolab-v1-" + k, value).catch(() =>
      say(
        "Stockage local indisponible. Exportez vos résultats avant de quitter.",
      ),
    );
  }
  function nav(p: string, game?: Game | "global") {
    const target = game ?? scope;
    const past = p === "Bilan";
    openBilan(past);
    if (past) p = "Suggestions";
    setScope(
      p === "Comparateur"
        ? "global"
        : p !== "Accueil" && target === "global"
          ? g
          : target,
    );
    const section =
      p === "Suggestions"
        ? (past ? "#bilan/" : "#suggestions/") +
          (target === "global" ? g : target)
        : "";
    if (location.hash !== section)
      window.history.replaceState(
        null,
        "",
        location.pathname + location.search + section,
      );
    setPage(p);
    toggle(false);
    say("");
    window.scrollTo(0, 0);
  }
  const [personal, setPersonal] = useState<Partial<Both<Personal>>>({});
  const lastLoad = useRef(0),
    loading = useRef(false),
    loaded = useRef(false);
  useEffect(() => {
    if (!bases) return;
    let cancelled = false;
    const workers: Worker[] = [];
    for (const k of ids) {
      const draws = bases[k].rows,
        value = local[k],
        date = nextDate(k);
      collect(k, draws, value, reports[k]?.cycle?.reviews)
        .then((result) => {
          if (cancelled) return;
          setPersonal((prev) => ({ ...prev, [k]: result }));
          if (
            !result.byDate.size ||
            following(k, draws.at(-1)!.date) !== date ||
            value.suggestions?.some((s) => s.proposal.date === date)
          )
            return;
          const worker = new Worker(new URL("./worker.ts", import.meta.url), {
            type: "module",
          });
          workers.push(worker);
          const failed = () => {
            worker.terminate();
            say(
              "Calcul personnel indisponible pour " +
                games[k].label +
                ". Réessayez dans Suggestions.",
            );
          };
          worker.onerror = failed;
          worker.onmessage = ({ data }) => {
            if (cancelled) return;
            if (data.error) return failed();
            if (!data.done) return;
            worker.terminate();
            const prior = mem.current[k].suggestions ?? [];
            if (!prior.some((s) => s.proposal.date === date))
              save(k, { suggestions: [data.release as Release, ...prior] });
          };
          const task: Task = {
            kind: "suggest",
            game: k,
            draws,
            date,
            history: result.history,
            config: { ...defaults(k), k: 10000, final: 5 },
            auto: true,
            localSeed: crypto.getRandomValues(new Uint32Array(1))[0],
          };
          worker.postMessage(task);
        })
        .catch(() => {
          if (!cancelled)
            say(
              "Impossible de vérifier l’historique personnel de " +
                games[k].label +
                ".",
            );
        });
    }
    return () => {
      cancelled = true;
      workers.forEach((w) => w.terminate());
    };
  }, [
    bases,
    reports,
    local.loto.sims,
    local.loto.proofs,
    local.loto.suggestions,
    local.euromillions.sims,
    local.euromillions.proofs,
    local.euromillions.suggestions,
  ]);
  async function load() {
    if (loading.current) return;
    loading.current = true;
    lastLoad.current = Date.now();
    try {
      const b = {} as Both<Base>,
        s = {} as Both<Local>,
        a: Partial<Both<Research>> = {};
      await Promise.all(
        ids.map(async (k) => {
          const res = await fetch("./db/" + k + ".json", { cache: "no-cache" });
          if (!res.ok) throw Error("Archives absentes. Exécuter l’import FDJ.");
          b[k] = await res.json();
          s[k] = loaded.current
            ? mem.current[k]
            : ((await get("eurolab-v1-" + k)) ?? blank(k));
          try {
            const rr = await fetch("./db/" + k + "-report.json", {
              cache: "no-cache",
            });
            if (rr.ok) a[k] = await rr.json();
          } catch {}
          const dates = new Map(b[k].rows.map((d) => [d.date, d]));
          const conflict = s[k].manual.some((d) => {
            const off = dates.get(d.date);
            return (
              off &&
              (d.nums.join() !== off.nums.join() ||
                d.extra.join() !== off.extra.join())
            );
          });
          if (conflict)
            say(
              "Conflit entre un import local et la FDJ. Les résultats FDJ sont prioritaires.",
            );
        }),
      );
      if (!loaded.current) {
        mem.current = s;
        setLocal(s);
        loaded.current = true;
      }
      setPersonal({});
      setBases(b);
      setReports(a);
    } catch (e) {
      say(String(e));
    } finally {
      loading.current = false;
    }
  }
  useEffect(() => {
    load();
    const refresh = () => {
      if (
        !document.hidden &&
        !ref.current &&
        navigator.onLine &&
        Date.now() - lastLoad.current > 60000
      )
        load();
    };
    const timer = setInterval(refresh, 300000);
    const hash = () => {
      const name = linkedGame();
      if (name)
        nav(
          location.hash.startsWith("#bilan/") ? "Bilan" : "Suggestions",
          name,
        );
    };
    window.addEventListener("hashchange", hash);
    document.addEventListener("visibilitychange", refresh);
    const change = () => {
      connect(navigator.onLine);
      refresh();
    };
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", hash);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
      ref.current?.terminate();
    };
  }, []);
  useEffect(() => {
    if (!busy) return;
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, [!!busy]);
  useEffect(() => {
    setTo("");
    setFrom("");
    setMulti(false);
  }, [g]);
  function start(t: Task) {
    if (ref.current) return;
    say("");
    try {
      checkConfig(t.config);
      const k = t.game,
        a = t.resume?.slice() ?? [],
        signature = JSON.stringify(
          t.draws.map((d) => [d.date, d.nums, d.extra, d.gains]),
        );
      if (t.job) {
        const n = schedule(t.draws, t.job).length;
        if (n * t.config.k > 100_000_000)
          throw Error(
            "Plus de 100 millions d’évaluations locales. Réduisez la période ou le volume par tirage.",
          );
        if (
          t.resume &&
          mem.current[k].pending &&
          signature !== mem.current[k].pending?.signature
        )
          throw Error("Les données ont changé. Relancez un backtest complet.");
      }
      const worker = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
      });
      ref.current = worker;
      const begin = Date.now();
      tick(begin);
      setBusy({ task: t, progress: 0, start: begin, paused: false, rows: a });
      const stop = () => {
        worker.terminate();
        ref.current = null;
        setBusy(undefined);
      };
      worker.onerror = (e) => {
        stop();
        say("Calcul interrompu · " + e.message);
      };
      worker.onmessage = ({ data }) => {
        if (ref.current !== worker) return;
        if (data.error) {
          stop();
          say(data.error);
          return;
        }
        if (data.row) {
          a.push(data.row);
          if (a.length <= 3 || a.length % 5 === 0 || data.progress === 1)
            save(k, { pending: { job: t.job!, rows: a.slice(), signature } });
        }
        if (data.progress != null)
          setBusy({
            task: t,
            progress: data.progress,
            start: begin,
            paused: false,
            rows: a,
          });
        if (data.done) {
          stop();
          if (data.release) {
            save(k, {
              suggestions: [
                data.release,
                ...(mem.current[k].suggestions ?? []),
              ],
            });
            nav("Suggestions", k);
            say(
              "Grilles enregistrées sur cet appareil. Leur bilan apparaîtra après la publication FDJ.",
            );
          } else if (data.sim) {
            save(k, { sims: [data.sim, ...mem.current[k].sims] });
            nav("Grilles", k);
          } else if (data.proof) {
            save(k, { proofs: [data.proof, ...mem.current[k].proofs] });
            nav("Suivi prospectif", k);
            say("Sélection scellée sur cet appareil.");
          } else {
            save(k, { folds: a, pending: undefined });
            nav("Backtest", k);
            say("Backtest terminé. Le détail est enregistré sur cet appareil.");
          }
        }
      };
      worker.postMessage(t);
    } catch (e) {
      say(String(e));
    }
  }
  function run(kind: Task["kind"], previous?: Local["pending"]) {
    const manual = L.manual.filter((d) => !rows.some((x) => x.date === d.date));
    const draws = [...rows, ...manual].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
    const date = nextDate(g);
    if (kind === "seal" && manual.length) {
      say(
        "Les données manuelles sont exclues des preuves. Seule la base FDJ sera utilisée.",
      );
    }
    const job: Job = previous?.job ?? {
      game: g,
      from: from || rows[0].date,
      to: to || rows.at(-1)!.date,
      count,
      config: c,
      models: multi ? all : [c.model],
      levels: levels.split(",").map(Number),
    };
    if (
      kind === "back" &&
      job.levels.some((x) => !Number.isInteger(x) || x <= 0)
    ) {
      say("Paliers entiers positifs séparés par des virgules.");
      return;
    }
    if (
      kind === "seal" &&
      L.proofs.some(
        (s) => s.proof.date === date && s.proof.config.model === c.model,
      )
    ) {
      say("Une sélection existe déjà pour ce moteur et cette date.");
      return;
    }
    start({
      kind,
      game: g,
      config: kind === "back" ? job.config : c,
      draws: kind === "seal" ? rows : draws,
      date,
      job: kind === "back" ? job : undefined,
      resume: previous?.rows,
    });
  }
  function halt(pause: boolean) {
    if (!busy) return;
    const { task, rows: done } = busy;
    ref.current?.terminate();
    ref.current = null;
    if (task.job)
      save(task.game, {
        pending: pause
          ? {
              job: task.job,
              rows: done.slice(),
              signature: JSON.stringify(
                task.draws.map((d) => [d.date, d.nums, d.extra, d.gains]),
              ),
            }
          : undefined,
      });
    setBusy(pause ? { ...busy, paused: true } : undefined);
  }
  if (!bases || !base)
    return (
      <div className="loading">
        <img src="./icon.svg" width="56" />
        <h2>EuroLab</h2>
        {msg || "Vérification des archives…"}
        {msg && <button onClick={load}>Réessayer</button>}
      </div>
    );
  const elapsed = busy ? Math.max(0, (time - busy.start) / 1000) : 0;
  const params = (
    <Parameters c={c} set={(config) => save(g, { config })} disabled={!!busy} />
  );
  return (
    <div className="shell">
      {menu && (
        <button
          className="scrim"
          onClick={() => toggle(false)}
          aria-label="Fermer"
        />
      )}
      <aside className={menu ? "open" : ""}>
        <button className="brand" onClick={() => nav("Accueil", "global")}>
          <img src="./icon.svg" alt="" />
          Euro<span>Lab</span>
        </button>
        <nav>
          {Object.entries(pages).map(([p, Icon], i) => (
            <React.Fragment key={p}>
              {[0, 6, 10].includes(i) && (
                <small>
                  {i === 0
                    ? "ESPACE DE TRAVAIL"
                    : i === 6
                      ? "RECHERCHE"
                      : "SYSTÈME"}
                </small>
              )}
              <button
                onClick={() => nav(p)}
                className={p === page ? "active" : ""}
              >
                <Icon size={18} />
                {p}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="sidefoot">
          <p>
            <i /> Calcul local
          </p>
          EuroLab · v0.2.1
        </div>
      </aside>
      <main>
        <header>
          <div className="headtitle">
            <button
              aria-label="Menu"
              className="hamb"
              onClick={() => toggle(true)}
            >
              <Menu size={22} />
            </button>
            <h1>{page === "Accueil" ? "Vue d’ensemble" : page}</h1>
          </div>
          <div className="tabs gamebar">
            {(["global", ...ids] as const).map((k) => (
              <button
                key={k}
                className={scope === k ? "active" : ""}
                onClick={() =>
                  nav(
                    k === "global" || page === "Comparateur"
                      ? "Accueil"
                      : bilan
                        ? "Bilan"
                        : page,
                    k,
                  )
                }
              >
                {k === "global" ? "Vue globale" : games[k].label}
              </button>
            ))}
          </div>
        </header>
        <div className="content">
          {!online && (
            <Note>
              <WifiOff size={16} /> Mode hors connexion · archives en cache
            </Note>
          )}
          {msg && (
            <div role="status" className="notice row">
              <span>{msg}</span>
              <button aria-label="Masquer" onClick={() => say("")}>
                <X size={15} />
              </button>
            </div>
          )}
          {busy && (
            <section className="panel">
              <div className="row wrap">
                <h3>
                  {busy.paused ? "En pause" : "Calcul en cours"} ·{" "}
                  {games[busy.task.game].label}
                </h3>
                <b>{fmt(busy.progress * 100)} %</b>
              </div>
              <div className="bar">
                <i style={{ width: busy.progress * 100 + "%" }} />
              </div>
              <p>
                {busy.paused
                  ? busy.task.job
                    ? busy.rows.length + " évaluations sauvegardées"
                    : "Reprise déterministe depuis la graine"
                  : fmt(elapsed, 1) +
                    " s écoulées · " +
                    (busy.progress > 0
                      ? "environ " +
                        fmt(elapsed * (1 / busy.progress - 1)) +
                        " s restantes"
                      : "estimation en cours")}
              </p>
              <div className="actions">
                {busy.paused ? (
                  <button
                    onClick={() => start({ ...busy.task, resume: busy.rows })}
                  >
                    <Play size={16} />
                    Reprendre
                  </button>
                ) : (
                  <button onClick={() => halt(true)}>
                    <Pause size={16} />
                    Pause
                  </button>
                )}
                <button onClick={() => halt(false)}>Annuler</button>
              </div>
            </section>
          )}
          {page === "Accueil" && (
            <Home
              scope={scope}
              bases={bases}
              local={local}
              research={reports}
              personal={personal}
              go={nav}
            />
          )}
          {page === "Suggestions" && (
            <Suggestions
              key={g}
              g={g}
              personal={personal[g]}
              tab={bilan ? "past" : "next"}
              change={(tab) => nav(tab === "past" ? "Bilan" : "Suggestions", g)}
              rows={rows}
              local={L}
              report={reports[g]}
              busy={!!busy}
              reload={load}
              generate={(amount, history) =>
                start({
                  kind: "suggest",
                  game: g,
                  draws: rows,
                  date: nextDate(g),
                  config: { ...defaults(g), k: 10000, final: amount },
                  history,
                  localSeed: crypto.getRandomValues(new Uint32Array(1))[0],
                })
              }
            />
          )}
          {page === "Comparateur" && (
            <Comparator local={local} research={reports} />
          )}
          {page === "Statistiques" && <Statistics g={g} rows={rows} key={g} />}
          {page === "Laboratoire" && <Lab report={reports[g]} g={g} />}
          {page === "Suivi prospectif" && (
            <Forward
              g={g}
              local={L}
              rows={rows}
              launch={() => run("seal")}
              busy={!!busy}
              report={reports[g]}
            />
          )}
          {page === "Simulation" && (
            <>
              <section className="panel">
                <h3>Construire un portefeuille</h3>
                <p>
                  {games[g].label} · Prochain tirage habituel le{" "}
                  {day(nextDate(g), true)}
                </p>
                {params}
                <div className="actions">
                  <button
                    disabled={!!busy}
                    className="primary"
                    onClick={() => run("sim")}
                  >
                    <Play size={16} /> Lancer la simulation
                  </button>
                  {!["M0", "M8"].includes(c.model) && (
                    <button disabled={!!busy} onClick={() => run("full")}>
                      Classement exhaustif
                    </button>
                  )}
                </div>
                <p>
                  La simulation échantillonne sans remise entre 1 et 1 000 000
                  de grilles. Le classement exhaustif, disponible pour les
                  scores séparables, ignore la taille d’échantillon et considère
                  tout l’espace. Les égalités suivent l’ordre combinatoire.
                </p>
              </section>
              <section className="panel">
                <h3>Univers du jeu</h3>
                <div className="metrics">
                  <Metric name="Quintets" value={fmt(space(r).main)} />
                  <Metric name={games[g].extra} value={space(r).bonus} />
                  <Metric
                    name="Grilles complètes"
                    value={fmt(space(r).total)}
                  />
                </div>
                <Note>
                  La référence M0 attribue la même chance à chaque grille. Les
                  scores des autres modèles restent expérimentaux.
                </Note>
              </section>
            </>
          )}
          {page === "Grilles" &&
            (L.sims.length ? (
              <>
                <Grids s={L.sims[0]} rows={rows} />
                {L.sims.slice(1).map((s) => (
                  <details key={s.created} className="panel">
                    <summary>
                      {new Date(s.created).toLocaleString("fr-FR", {
                        timeZone: "Europe/Paris",
                      })}{" "}
                      · {s.config.model}
                    </summary>
                    <Grids s={s} rows={rows} />
                  </details>
                ))}
              </>
            ) : (
              <section className="panel">
                <h3>Portefeuille vide</h3>
                <p>Les simulations de ce jeu apparaîtront ici.</p>
                <button className="primary" onClick={() => nav("Simulation")}>
                  Ouvrir la simulation <ArrowRight size={16} />
                </button>
              </section>
            ))}
          {page === "Backtest" && (
            <section className="panel">
              <h3>Validation chronologique</h3>
              <p>
                Sélectionnez une période et un moteur. M0 est toujours inclus.
                Les tirages les plus récents de l’intervalle sont évalués dans
                l’ordre.
              </p>
              {params}
              <div className="fields">
                <label>
                  Du
                  <input
                    type="date"
                    value={from || rows[0].date}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                </label>
                <label>
                  Au
                  <input
                    type="date"
                    value={to || rows.at(-1)!.date}
                    onChange={(e) => setTo(e.target.value)}
                  />
                </label>
                <label>
                  Tirages à tester
                  <input
                    type="number"
                    value={count || ""}
                    onChange={(e) => setCount(+e.target.value)}
                  />
                </label>
                <label>
                  Moteurs
                  <select
                    value={multi ? "all" : "one"}
                    onChange={(e) => setMulti(e.target.value === "all")}
                  >
                    <option value="one">Sélection et M0</option>
                    <option value="all">Tous les moteurs</option>
                  </select>
                </label>
                <label className="wide">
                  Paliers de réduction
                  <input
                    value={levels}
                    onChange={(e) => setLevels(e.target.value)}
                  />
                </label>
              </div>
              <div className="actions">
                <button
                  className="primary"
                  disabled={!!busy}
                  onClick={() => run("back")}
                >
                  <Play size={16} /> Lancer le backtest
                </button>
                {L.pending && !busy && (
                  <button onClick={() => run("back", L.pending)}>
                    Reprendre · {L.pending.rows.length} étapes
                  </button>
                )}
              </div>
              <p>
                Le dernier backtest complet remplace le précédent dans cette
                vue. Exportez-le pour le conserver séparément.
              </p>
            </section>
          )}
          {["Backtest", "Réduction"].includes(page) &&
            (L.folds.length ? (
              <Results folds={L.folds} g={g} key={g} />
            ) : page === "Réduction" ? (
              <section className="panel">
                <h3>Mesurer la conservation</h3>
                <p>
                  Un backtest permet de mesurer à quel palier chaque combinaison
                  est éliminée.
                </p>
                <button onClick={() => nav("Backtest")}>
                  Configurer un backtest
                </button>
              </section>
            ) : null)}
          {page === "Paramètres" && (
            <>
              <section className="panel">
                <h3>Paramètres · {games[g].label}</h3>
                {params}
                <p>
                  Enregistrement local automatique. Les paramètres des deux jeux
                  sont indépendants.
                </p>
                <button
                  onClick={() => save(g, { config: defaults(g) })}
                  disabled={!!busy}
                >
                  Rétablir les paramètres du jeu
                </button>
              </section>
              <section className="panel">
                <h3>
                  <Database size={18} /> Archives et contrôles
                </h3>
                <p>
                  {fmt(base.audit.count)} tirages principaux · du{" "}
                  {day(base.audit.first)} au {day(base.audit.last)}
                </p>
                <p>
                  {base.audit.sources.length} archives ZIP ·{" "}
                  {base.audit.seconds} seconds tirages ·{" "}
                  {Object.entries(base.audit.variants)
                    .filter(([k]) => k !== "principal")
                    .map(([k, v]) => k + " " + fmt(v))
                    .join(" · ")}
                </p>
                <Note>
                  {base.audit.missing.length
                    ? "Dates habituelles absentes · " +
                      base.audit.missing.join(", ")
                    : "Aucune date habituelle manquante dans la période couverte."}
                </Note>
                <div className="actions">
                  <a href={games[g].source} target="_blank" rel="noreferrer">
                    Archives FDJ ↗
                  </a>
                  <button onClick={() => download(base.audit, "sources-" + g)}>
                    Empreintes
                  </button>
                  <button
                    disabled={!!busy}
                    onClick={async () => {
                      try {
                        await navigator.serviceWorker
                          ?.getRegistration()
                          .then((r) => r?.update());
                        await load();
                        say("Dernière livraison du site chargée.");
                      } catch {
                        say("Mise à jour indisponible");
                      }
                    }}
                  >
                    <RefreshCw size={16} /> Actualiser
                  </button>
                </div>
              </section>
              <section className="panel">
                <h3>Importer et exporter</h3>
                <p>
                  CSV avec en-tête date;n1;n2;n3;n4;n5;b1
                  {g === "euromillions" ? ";b2" : ""} ou tableau JSON. Dates
                  AAAA-MM-JJ. Les ajouts manuels sont réservés aux simulations
                  et backtests, avec priorité à la FDJ.
                </p>
                <label>
                  Ajouter des tirages ({L.manual.length} locaux)
                  <input
                    disabled={!!busy}
                    type="file"
                    accept=".csv,.json"
                    onChange={async (e) => {
                      const el = e.currentTarget,
                        file = el.files?.[0];
                      if (!file) return;
                      try {
                        if (file.size > 8000000)
                          throw Error("Fichier trop volumineux");
                        const added = parseManual(g, await file.text(), [
                          ...rows,
                          ...L.manual,
                        ]);
                        save(g, { manual: [...L.manual, ...added] });
                        say(added.length + " tirages ajoutés.");
                      } catch (err) {
                        say(String(err));
                      }
                      el.value = "";
                    }}
                  />
                </label>
                <div className="actions">
                  <button onClick={() => download(L, "sauvegarde-" + g)}>
                    <Download size={16} /> Sauvegarde locale
                  </button>
                  <button onClick={() => download(rows, "historique-" + g)}>
                    Historique JSON
                  </button>
                </div>
              </section>
            </>
          )}
          <footer>
            EuroLab · Études statistiques et simulations · Heure de Paris
            <br />
            Les jeux d’argent comportent des risques. Aucun achat ni pari dans
            l’application.
          </footer>
        </div>
      </main>
      <div className="bottom">
        {["Accueil", "Suggestions", "Simulation", "Statistiques", "Menu"].map(
          (p) => {
            const Icon = pages[p] ?? Menu;
            return (
              <button
                key={p}
                className={page === p ? "active" : ""}
                onClick={() => (p === "Menu" ? toggle(true) : nav(p))}
              >
                <Icon size={20} />
                {p}
              </button>
            );
          },
        )}
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(console.error);

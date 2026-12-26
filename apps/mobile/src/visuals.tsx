import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Orbit,
  Star,
  Clover,
  Info,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  type Game,
  type Ticket,
  type Draw,
  games,
  ids,
  rule,
  nextDate,
  paris,
} from "../../../packages/games/index.ts";
import { stats, sum, mean } from "../../../packages/statistics/index.ts";
import { space } from "../../../packages/combinatorics/index.ts";
import { compare } from "../../../packages/backtesting/index.ts";
import { scoreboard, scoreSources } from "./scoreboard.ts";
import type { Personal } from "./personal.ts";
import {
  type Base,
  type Local,
  type Research,
  day,
  fmt,
  pct,
  money,
} from "./format.ts";
export const GIcon = ({ g }: { g: Game }) =>
  g === "loto" ? <Clover size={20} /> : <Star size={20} />;
export function Balls({ t, g, draw }: { t: Ticket; g: Game; draw?: Ticket }) {
  return (
    <div className={"balls " + g + (draw ? " compared" : "")}>
      {t.nums.map((n) => (
        <b key={n} className={draw?.nums.includes(n) ? "match" : ""}>
          {n}
        </b>
      ))}
      <i />
      {t.extra.map((n) => (
        <b
          key={"x" + n}
          className={"special" + (draw?.extra.includes(n) ? " match" : "")}
        >
          {g === "euromillions" && <Star />}
          <span>{n}</span>
        </b>
      ))}
    </div>
  );
}
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="note">
      <Info size={17} />
      <div>{children}</div>
    </div>
  );
}
export function Metric({
  name,
  value,
}: {
  name: string;
  value: React.ReactNode;
}) {
  return (
    <div className="metric">
      <span>{name}</span>
      <strong>{value}</strong>
    </div>
  );
}
function Sphere() {
  return (
    <svg className="sphere" viewBox="0 0 450 210" aria-hidden="true">
      <defs>
        <radialGradient id="halo">
          <stop stopColor="#31eac1" stopOpacity=".24" />
          <stop offset="1" stopColor="#34c8ae" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wire">
          <stop stopColor="#5befcc" stopOpacity=".1" />
          <stop offset=".62" stopColor="#74f6d2" stopOpacity=".8" />
          <stop offset="1" stopColor="#4a8dff" stopOpacity=".35" />
        </linearGradient>
      </defs>
      <circle cx="265" cy="111" r="160" fill="url(#halo)" />
      <g
        transform="translate(267 108) rotate(-23)"
        stroke="url(#wire)"
        fill="none"
        strokeWidth=".7"
      >
        {Array.from({ length: 19 }, (_, i) => (
          <ellipse
            key={i}
            rx={Math.max(0.5, Math.abs(93 * Math.cos(i * 0.083)))}
            ry="93"
          />
        ))}
        {Array.from({ length: 15 }, (_, i) => {
          const a = (i - 7) / 8;
          return (
            <ellipse
              key={i}
              cy={a * 90}
              rx={93 * Math.sqrt(1 - a * a)}
              ry={16 * Math.sqrt(1 - a * a)}
            />
          );
        })}
        <ellipse rx="159" ry="40" strokeWidth="1.2" />
        <ellipse rx="194" ry="61" strokeDasharray="2 5" />
        <ellipse rx="132" ry="48" transform="rotate(58)" />
        {[
          [159, 0],
          [-132, 22],
          [69, -36],
          [-54, -37],
          [112, 45],
          [-7, -93],
        ].map(([x, y], i) => (
          <g key={i}>
            <circle
              cx={x}
              cy={y}
              r={i % 2 ? 7 : 10}
              fill="#60efce"
              opacity=".14"
            />
            <circle cx={x} cy={y} r={i % 2 ? 3 : 4} fill="#a3ffe6" />
          </g>
        ))}
      </g>
    </svg>
  );
}
export function Chart({ rows, g }: { rows: Draw[]; g: Game }) {
  const [length, setLength] = useState(50),
    [pos, setPos] = useState<number>();
  const recent = rows.slice(-length),
    values = recent.map((d) => sum(d.nums));
  const center = (5 * (rule(g).n + 1)) / 2,
    y = (v: number) => 133 - ((v - 10) / 240) * 123;
  const pts = values.map((v, i) => [
    (i * 600) / (values.length - 1 || 1),
    y(v),
  ]);
  const line = pts.map((p) => p.join(",")).join(" "),
    j = Math.min(pos ?? values.length - 1, values.length - 1);
  return (
    <section className={"panel chart " + g}>
      <div className="row">
        <h3>Somme des numéros</h3>
        <select
          aria-label="Période de la courbe"
          value={length}
          onChange={(e) => {
            setLength(+e.target.value);
            setPos(undefined);
          }}
        >
          {[20, 50, 100, 250].map((k) => (
            <option key={k} value={k}>
              {k} tirages
            </option>
          ))}
        </select>
      </div>
      <div className="row sub">
        <span>
          {day(recent[j].date)} · <b>{values[j]}</b>
        </span>
        <span>Moy. observée {fmt(mean(values), 1)}</span>
      </div>
      <svg
        role="img"
        aria-label="Somme des cinq numéros, par tirage"
        viewBox="-4 0 608 148"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setPos(
            Math.max(
              0,
              Math.round(
                ((e.clientX - box.left) / box.width) * (values.length - 1),
              ),
            ),
          );
        }}
      >
        <defs>
          <linearGradient id={"fill" + g} x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".33" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[50, 100, 150, 200].map((v) => (
          <path key={v} d={"M0 " + y(v) + "h600"} stroke="#ffffff13" />
        ))}
        <polygon
          points={"0,140 " + line + " 600,140"}
          fill={"url(#fill" + g + ")"}
        />
        <path
          d={"M0 " + y(center) + "h600"}
          stroke="#bbc7d0"
          strokeDasharray="5 6"
          opacity=".7"
        />
        <polyline
          points={line}
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="2.4"
        />
        <path
          d={"M" + pts[j][0] + " 5v135"}
          stroke="currentColor"
          opacity=".45"
        />
        <circle cx={pts[j][0]} cy={pts[j][1]} r="4" fill="currentColor" />
      </svg>
      <div className="row sub">
        <span>{day(recent[0].date)}</span>
        <span>┄ Espérance {fmt(center, 1)}</span>
        <span>{day(recent.at(-1)!.date)}</span>
      </div>
    </section>
  );
}
export function ResultLink({
  g,
  draw,
  report,
  personal,
  open,
}: {
  g: Game;
  draw: Draw;
  report?: Research;
  personal?: Personal;
  open: () => void;
}) {
  const result = useMemo(() => {
    const entry = report?.cycle?.reviews.find((x) => x.date === draw.date);
    const source = scoreSources(
      g,
      draw.date,
      entry,
      personal?.byDate.get(draw.date),
    )[0];
    if (!source) return null;
    const score = scoreboard(g, draw, source.batches);
    return score && { ...score, source };
  }, [g, draw, report, personal]);
  if (!result || !personal) return null;
  const { source, best, lines } = result;
  return (
    <button
      className="outcomeLink"
      onClick={open}
      aria-label={"Résultats par grille · " + games[g].label}
    >
      <span>
        <small>
          {source.private
            ? "Mes grilles"
            : source.id === "s"
              ? "Suggestions publiques"
              : "Moteurs publics"}{" "}
          · {day(draw.date)}
        </small>
        <strong>
          {best.numbers} · {best.extra}
        </strong>
        <span>
          {lines.length === 1
            ? "Voir ma grille"
            : "Meilleur résultat sur " + fmt(lines.length) + " grilles"}{" "}
          · Détail
        </span>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}
export function Home({
  scope,
  bases,
  local,
  research,
  personal,
  go,
}: {
  scope: Game | "global";
  bases: Record<Game, Base>;
  local: Record<Game, Local>;
  research: Partial<Record<Game, Research>>;
  personal: Partial<Record<Game, Personal>>;
  go: (p: string, g: Game) => void;
}) {
  const list = scope === "global" ? ids : [scope],
    total = sum(list.map((g) => space(rule(g)).total));
  const [chart, setChart] = useState<Game>("euromillions"),
    cg = scope === "global" ? chart : scope;
  const today = paris().date;
  return (
    <>
      <section className="hero">
        <Sphere />
        <div className="heroInner">
          <small>
            <Orbit size={16} /> ESPACE COMBINATOIRE{" "}
            {scope === "global" ? "GLOBAL" : ""}
          </small>
          <div className="big">{fmt(total)}</div>
          <p>
            combinaisons complètes<span className="sep"> · </span>
            <span className="archiveCount">
              {fmt(sum(list.map((g) => bases[g].rows.length)))} tirages archivés
            </span>
          </p>
        </div>
      </section>
      <div className={"grid " + (list.length === 1 ? "single" : "")}>
        {list.map((g) => {
          const d = bases[g].rows.at(-1)!,
            sp = space(rule(g));
          return (
            <section key={g} className={"panel gamecard " + g}>
              <div className="row">
                <h2>
                  <i className="gameicon">
                    <GIcon g={g} />
                  </i>
                  {games[g].label}
                </h2>
                <button
                  className="square"
                  aria-label={"Statistiques " + games[g].label}
                  onClick={() => go("Statistiques", g)}
                >
                  <ArrowUpRight size={19} />
                </button>
              </div>
              <p className="sub">Dernier tirage FDJ · {day(d.date)}</p>
              <Balls t={d} g={g} />
              <ResultLink
                g={g}
                draw={d}
                report={research[g]}
                personal={personal[g]}
                open={() => go("Bilan", g)}
              />
              <div className="row division">
                <div>
                  <small>Prochain tirage habituel</small>
                  <strong>{day(nextDate(g), true)}</strong>
                </div>
                <div className="right">
                  <small>Combinaisons</small>
                  <strong>{fmt(sp.total)}</strong>
                </div>
              </div>
              <button
                className="suggestLink"
                onClick={() => go("Suggestions", g)}
              >
                <span>Grilles suggérées et bilan</span>
                <ChevronRight size={17} />
              </button>
              <button className="link" onClick={() => go("Simulation", g)}>
                Lancer une simulation <ChevronRight size={16} />
              </button>
            </section>
          );
        })}
      </div>
      <div className="asym">
        <div className="panel trend">
          {scope === "global" && (
            <div className="tabs mini">
              {ids.map((g) => (
                <button
                  key={g}
                  className={cg === g ? "active" : ""}
                  onClick={() => setChart(g)}
                >
                  {games[g].label}
                </button>
              ))}
            </div>
          )}
          <Chart g={cg} rows={bases[cg].rows} />
        </div>
        <section className="panel calendar">
          <h3>
            <CalendarDays size={18} /> Calendrier
          </h3>
          <p className="sub">Sept prochains jours · Paris</p>
          {Array.from({ length: 7 }, (_, i) => {
            const dayDate = new Date(
                Date.parse(today + "T12:00Z") + 86400000 * i,
              ),
              g = list.find((k) => games[k].days.includes(dayDate.getUTCDay()));
            return (
              <div key={i} className="row cal">
                <span>
                  {i === 0
                    ? "Aujourd’hui"
                    : day(dayDate.toISOString().slice(0, 10), true)}
                </span>
                {g ? (
                  <b className={g}>
                    <i />
                    {games[g].label}
                  </b>
                ) : (
                  <span>—</span>
                )}
              </div>
            );
          })}
        </section>
      </div>
      <section className="panel">
        <h3>
          <ChartNoAxesCombined size={19} /> État de la recherche
        </h3>
        {list.map((g) => (
          <button
            className="researchrow"
            key={g}
            onClick={() => go("Laboratoire", g)}
          >
            <b>{games[g].label}</b>
            <span>
              {fmt(bases[g].rows.length)} tirages · {local[g].sims.length}{" "}
              simulations locales · {research[g]?.champion ?? "M0"} en référence
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        <Note>
          Aucun avantage prédictif démontré. Les modèles expérimentaux sont
          comparés à des sélections uniformes de même taille.
        </Note>
      </section>
    </>
  );
}
export function Statistics({ rows, g }: { rows: Draw[]; g: Game }) {
  const [count, setCount] = useState(100),
    [field, setField] = useState<"nums" | "extra">("nums"),
    [pick, setPick] = useState(1);
  const r = rule(g),
    n = field === "extra" ? r.m : r.n;
  const current =
    field === "extra" ? rows.filter((d) => rule(g, d.date).m === r.m) : rows;
  const data = useMemo(
    () => stats(current.slice(-count), n, field),
    [rows, g, count, field],
  );
  const max = Math.max(...data.count),
    sel = data.balls[pick - 1] ?? data.balls[0];
  return (
    <>
      <section className={"panel " + g}>
        <div className="row wrap">
          <h3>Fréquence de sortie</h3>
          <div className="tabs mini">
            {(["nums", "extra"] as const).map((f) => (
              <button
                key={f}
                className={field === f ? "active" : ""}
                onClick={() => {
                  setField(f);
                  setPick(1);
                }}
              >
                {f === "nums" ? "Numéros" : games[g].extra}
              </button>
            ))}
          </div>
          <select
            aria-label="Fenêtre des tirages"
            value={count}
            onChange={(e) => setCount(+e.target.value)}
          >
            {[30, 100, 250, 500, 5000].map((x) => (
              <option key={x} value={x}>
                {x === 5000 ? "Tout le format" : x + " tirages"}
              </option>
            ))}
          </select>
        </div>
        <p className="sub">
          {fmt(Math.min(current.length, count))} tirages · Sélectionnez une case
          pour voir le retard.
        </p>
        <div className="heat">
          {data.balls.map((b) => (
            <button
              key={b.x}
              className={sel.x === b.x ? "chosen" : ""}
              style={{
                background:
                  "color-mix(in srgb, var(--game) " +
                  (8 + (60 * b.count) / max) +
                  "%, #101924)",
              }}
              onClick={() => setPick(b.x)}
            >
              {b.x}
            </button>
          ))}
        </div>
        <div className="metrics">
          <Metric name={"N° " + sel.x} value={sel.count + " sorties"} />
          <Metric
            name="Retard"
            value={(sel.count ? "" : "≥ ") + sel.lag + " tirages"}
          />
          <Metric
            name="Fréquence"
            value={pct(sel.count / Math.min(current.length, count))}
          />
        </div>
      </section>
      <div className="grid">
        <section className="panel">
          <h3>Paires les plus observées</h3>
          {data.top.length ? (
            data.top.slice(0, 5).map((x) => (
              <div className="cal row" key={x.x + "-" + x.y}>
                <b>
                  {x.x} · {x.y}
                </b>
                <span>{x.v} fois</span>
              </div>
            ))
          ) : (
            <p>Un seul numéro Chance par tirage.</p>
          )}
        </section>
        <section className="panel">
          <h3>Distribution des sommes</h3>
          {Object.entries({
            Moyenne: data.sums.mean,
            "Écart type": data.sums.sd,
            "Premier quartile": data.sums.q1,
            Médiane: data.sums.median,
            "Troisième quartile": data.sums.q3,
            "Amplitude moyenne des grilles": data.ranges.mean,
          }).map(([k, v]) => (
            <div className="row cal" key={k}>
              {k}
              <b>{fmt(v, 1)}</b>
            </div>
          ))}
        </section>
      </div>
      {field === "nums" && (
        <section className="panel">
          <h3>Structure des grilles</h3>
          <p>Nombre de tirages par quantité de numéros impairs</p>
          {data.odd.map((v, i) => (
            <div className="cal row" key={i}>
              <span>
                {i} impair{i !== 1 ? "s" : ""}
              </span>
              <b>{fmt(v)}</b>
            </div>
          ))}
          <details>
            <summary>Dizaines, suites et triplets</summary>
            <p>
              {data.consecutive} écarts de 1 entre deux numéros consécutifs.
            </p>
            {data.decades.map((v, i) => (
              <div className="cal row" key={i}>
                <span>
                  De {10 * i + 1} à {Math.min(n, 10 * (i + 1))}
                </span>
                <b>{fmt(v)} sorties</b>
              </div>
            ))}
            <p>Triplets les plus fréquents</p>
            {data.triples.slice(0, 8).map(([k, v]) => (
              <div className="row cal" key={k}>
                {k}
                <b>{v} fois</b>
              </div>
            ))}
          </details>
        </section>
      )}
      <Chart g={g} rows={rows} />
      <section className="panel">
        <h3>Historique des tirages</h3>
        <details>
          <summary>Consulter les {fmt(rows.length)} tirages</summary>
          <History rows={rows} g={g} />
        </details>
      </section>
    </>
  );
}
function History({ rows, g }: { rows: Draw[]; g: Game }) {
  const [limit, set] = useState(15);
  return (
    <>
      {rows
        .slice(-limit)
        .reverse()
        .map((d) => (
          <div className="history" key={d.date}>
            <div className="row wrap">
              <span>{day(d.date)}</span>
              <Balls g={g} t={d} />
            </div>
            <details>
              <summary>Rapports et résultats complémentaires</summary>
              <p>{d.source} · Rapports par rang en euros</p>
              {d.gains?.map((v, i) => (
                <div className="cal row" key={i}>
                  Rang {i + 1} · {d.winners?.[i] ?? "N/D"} gagnants{" "}
                  <b>{money(v)}</b>
                </div>
              ))}
              {d.second && <p>Second tirage · {d.second.nums.join(" · ")}</p>}
            </details>
          </div>
        ))}
      {limit < rows.length && (
        <button onClick={() => set(limit + 25)}>Voir la suite</button>
      )}
    </>
  );
}
export function Comparator({
  local,
  research,
}: {
  local: Record<Game, Local>;
  research: Partial<Record<Game, Research>>;
}) {
  return (
    <>
      <Note>
        Chaque taux est rapporté à l’univers de son jeu. Les résultats restent
        séparés. Une comparaison directe exige les mêmes périodes et paramètres.
      </Note>
      <div className="grid">
        {ids.map((g) => {
          const r = rule(g),
            sp = space(r),
            a = local[g].folds;
          return (
            <section className={"panel " + g} key={g}>
              <h2>
                <GIcon g={g} />
                {games[g].label}
              </h2>
              <Metric
                name="Probabilité exacte pour cinq grilles"
                value={pct(5 / sp.total)}
              />
              <p>Espérance par grille · {fmt(25 / r.n, 3)} numéro</p>
              {a.length ? (
                compare(a).map((s) => (
                  <div className="history" key={s.model}>
                    <b>
                      {s.model} · {s.n} tests
                    </b>
                    <p>
                      {day(s.from)} – {day(s.to)}
                    </p>
                    <p>
                      Correspondances / espérance ·{" "}
                      {fmt(s.meanHits / (25 / r.n), 3)} ×
                    </p>
                    <p>
                      Conservation exacte / hasard ·{" "}
                      {fmt(s.steps.at(-1)!.exact.lift, 2)} ×
                    </p>
                    <p>Net théorique · {money(s.net)}</p>
                  </div>
                ))
              ) : (
                <p>Aucun backtest local pour ce jeu.</p>
              )}
              {research[g]?.ranking.map((s) => (
                <div key={s.model} className="cal row">
                  <span>{s.model} · campagne</span>
                  <strong>{fmt(s.meanHits / (25 / r.n), 3)} ×</strong>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </>
  );
}

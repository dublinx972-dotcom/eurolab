import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import {
  type Game,
  type Draw,
  type Calendar,
  paris,
  ids,
  closeTime,
} from "../packages/games/index.ts";
import { defaults, all } from "../packages/models/index.ts";
import {
  type Sealed,
  seal,
  verify,
  digest,
} from "../packages/validation/index.ts";
import { evaluate } from "../packages/backtesting/index.ts";
export const calendar: Calendar = JSON.parse(
  readFileSync("calendar.json", "utf8"),
);
export const read = (g: Game): Draw[] =>
  JSON.parse(readFileSync("data/" + g + "/principal.json", "utf8"));
export const sha = execFileSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).trim();
export const remote =
  process.env.EUROLAB_LEDGER === "1" &&
  process.env.GITHUB_ACTIONS === "true" &&
  process.env.GITHUB_REF === "refs/heads/main";
export function save(path: string, obj: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(
    path,
    typeof obj === "string" ? obj : JSON.stringify(obj, null, 2) + "\n",
  );
}
const inspectPublic = !remote && process.env.EUROLAB_PUBLIC_READ === "1";
const apiRoot =
  "https://api.github.com/repos/" +
  (inspectPublic ? "dublinx972-dotcom/eurolab" : process.env.GITHUB_REPOSITORY);
async function api(path: string, body?: object) {
  if (!remote && (!inspectPublic || body))
    throw Error("Écriture distante interdite en local");
  const response = await fetch(apiRoot + path, {
    method: body ? "PUT" : "GET",
    headers: {
      Accept: "application/vnd.github+json",
      ...(remote ? { Authorization: "Bearer " + process.env.GH_TOKEN } : {}),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  });
  if (response.status === 404 && !body) return null;
  if (!response.ok)
    throw Error("Échec GitHub " + path + " · HTTP " + response.status);
  return response.json();
}
export async function published(path: string) {
  if (!remote) return null;
  const old = await api("/contents/" + path + "?ref=ledger");
  return old
    ? JSON.parse(Buffer.from(old.content, "base64").toString("utf8"))
    : null;
}
export async function publish(path: string, value: unknown) {
  if (!remote) return;
  const uri = "/contents/" + path;
  if (await api(uri + "?ref=ledger")) return;
  await api(uri, {
    branch: "ledger",
    message: "EuroLab · " + path,
    content: Buffer.from(JSON.stringify(value)).toString("base64"),
  });
}
export async function receipt(path: string) {
  if (!remote && !inspectPublic) return null;
  const commits = await api(
    "/commits?sha=ledger&per_page=2&path=" + encodeURIComponent(path),
  );
  if (!commits?.length) return null;
  if (commits.length !== 1) throw Error("Preuve modifiée " + path);
  const rec = await api("/commits/" + commits[0].sha);
  const content = await api("/contents/" + path + "?ref=" + rec.sha);
  const signed = rec.commit.verification;
  if (
    !signed.verified ||
    !signed.verified_at ||
    !rec.files.some(
      (f: { filename: string; status: string }) =>
        f.filename === path && f.status === "added",
    )
  )
    return null;
  const body = JSON.parse(
    Buffer.from(content.content, "base64").toString("utf8"),
  );
  return { body, received: signed.verified_at, sha: rec.sha };
}
export async function before(g: Game, now = new Date()) {
  const { date, time } = paris(now),
    close = closeTime(g, date, calendar);
  if (!close || time >= close) {
    console.log(g, "hors fenêtre");
    return;
  }
  const history = read(g);
  const existing = await receipt("proofs/" + g + "/" + date + ".json");
  if (existing) {
    console.log(g, date, "déjà enregistré", existing.sha);
    return;
  }
  if (history.at(-1)!.date >= date) throw Error("Résultat déjà connu");
  const batch: Sealed[] = [];
  for (const model of all)
    batch.push(
      await seal(
        g,
        history,
        date,
        { ...defaults(g), model, k: 10000 },
        sha,
        new Date(),
        calendar,
      ),
    );
  const path = "proofs/" + g + "/" + date + ".json";
  save(".tmp/" + path, batch);
  await publish(path, batch);
  if (remote && !(await receipt(path)))
    throw Error("Signature serveur à contrôler");
  console.log(g, date, batch.length, "sélections calculées");
}
export async function pendingProof(g: Game, day: string) {
  const rec = await receipt("proofs/" + g + "/" + day + ".json");
  if (!rec) return null;
  const seals = rec.body as Sealed[];
  if (
    !(
      await Promise.all(seals.map((s) => verify(s, rec.received, calendar)))
    ).every(Boolean)
  )
    return null;
  return { day, received: rec.received, sha: rec.sha, count: seals.length };
}
export async function after(g: Game, rows: Draw[]) {
  const d = rows.at(-1)!,
    path = "proofs/" + g + "/" + d.date + ".json",
    record = await receipt(path);
  if (!record) return [];
  const expected = await digest(rows.slice(0, -1)),
    out = [];
  for (const s of record.body as Sealed[]) {
    const p = s.proof,
      verified =
        p.date === d.date &&
        p.game === g &&
        p.history === expected &&
        (await verify(s, record.received, calendar));
    const v = evaluate(g, p.selected, d);
    out.push({
      model: p.config.model,
      verified,
      hits: v.best.n,
      gross: v.gross,
      cost: v.cost,
      exact: v.exact,
      meanHits: v.meanHits,
      version: p.version,
      received: record.received,
      receipt: record.sha,
      hash: s.hash,
    });
  }
  return out;
}
export async function saveProgress(g: Game, record: unknown) {
  if (!remote) return;
  const uri = "/contents/progress/" + g + ".json";
  const old = await api(uri + "?ref=ledger");
  await api(uri, {
    branch: "ledger",
    sha: old?.sha,
    message: "Bilan prospectif · " + g,
    content: Buffer.from(JSON.stringify(record)).toString("base64"),
  });
}
export async function checkHistory(g: Game) {
  if (!remote) return;
  const rows = read(g),
    path = "integrity/" + g + ".json",
    uri = "/contents/" + path;
  const old = await api(uri + "?ref=ledger");
  if (old) {
    const previous = JSON.parse(
      Buffer.from(old.content, "base64").toString("utf8"),
    );
    if (
      previous.count > rows.length ||
      previous.hash !== (await digest(rows.slice(0, previous.count)))
    )
      throw Error("Correction FDJ à auditer pour " + g);
    if (previous.count === rows.length) return;
  }
  const hash = await digest(rows);
  await api(uri, {
    branch: "ledger",
    message: "Contrôle de la série " + g,
    sha: old?.sha,
    content: Buffer.from(JSON.stringify({ count: rows.length, hash })).toString(
      "base64",
    ),
  });
}
if (process.argv.includes("--before"))
  for (const game of ids) await before(game);

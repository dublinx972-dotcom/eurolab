// Tests de l’application compilée, dans un profil Chromium éphémère.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const port = 4783;
const server = spawn(process.execPath, ["scripts/serve.mjs"], {
  env: { ...process.env, PORT: String(port) },
  stdio: ["ignore", "pipe", "inherit"],
  windowsHide: true,
});
const url = process.env.QA_SITE || "http://127.0.0.1:" + port + "/";
const out = process.env.QA_DIR || ".tmp";
fs.mkdirSync(out, { recursive: true });
async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const errors = [];
    const ctx = await browser.newContext({
      viewport: { width: 393, height: 852 },
      deviceScaleFactor: 1,
      hasTouch: true,
      isMobile: true,
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(String(e)));
    const click = async (name) =>
      p
        .getByRole("button", { name, exact: true })
        .filter({ visible: true })
        .last()
        .click();
    const show = async (t) =>
      p.getByText(t, { exact: false }).first().waitFor({ state: "visible" });
    const mobile = async (label) => {
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
        true,
        label + " déborde",
      );
      console.log("OK", label);
    };
    await p.goto(url);
    await show("combinaisons complètes");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await mobile("accueil");
    await p.screenshot({ path: out + "/mobile.png" });
    await p.locator(".gamebar").getByText("Loto", { exact: true }).click();
    await click("Grilles suggérées et bilan");
    await show("Générer mes grilles");
    await mobile("suggestions Loto");
    await p.screenshot({ path: out + "/suggestions.png", fullPage: true });
    await click("Bilan");
    await show("Bilan du tirage");
    await mobile("bilan Loto");
    await p.screenshot({ path: out + "/bilan.png", fullPage: true });
    await click("Prochain tirage");
    if (
      await p.getByRole("button", { name: "Générer mes grilles" }).isEnabled()
    ) {
      await p.getByLabel("Nombre de grilles personnelles").fill("3");
      await click("Générer mes grilles");
      await show("Grilles enregistrées sur cet appareil");
      assert.equal(await p.locator(".picks details").count(), 3);
      await p.reload();
      await show("Générer mes grilles");
      assert.equal(await p.locator(".picks details").count(), 3);
      await p.locator(".picks summary").first().click();
      await show("Fréquence relative moyenne");
      await mobile("sélection personnelle sauvegardée");
    }
    await p
      .locator(".gamebar")
      .getByText("EuroMillions", { exact: true })
      .click();
    await show("Générer mes grilles");
    assert.equal(new URL(p.url()).hash, "#suggestions/euromillions");
    assert.equal((await p.locator(".picks details").count()) === 3, false);
    await mobile("suggestions EuroMillions");
    await p.screenshot({ path: out + "/em.png", fullPage: true });
    await p.locator(".gamebar").getByText("Loto", { exact: true }).click();
    await click("Simulation");
    await show("Loto · Prochain");
    await p.locator("fieldset select").selectOption("M3");
    await click("Lancer la simulation");
    await show("Quintets distincts");
    await mobile("grilles");
    await click("Menu");
    await p.locator("nav").getByText("Backtest", { exact: true }).click();
    await p.getByLabel("Tirages à tester").fill("15");
    await click("Lancer le backtest");
    await click("Pause");
    await show("En pause");
    await click("Reprendre");
    await show("Journal des révélations");
    await mobile("backtest");
    await p.screenshot({ path: out + "/backtest.png" });
    await click("Statistiques");
    await show("Fréquence de sortie");
    await mobile("statistiques");
    await click("Menu");
    await p.locator("nav").getByText("Suivi prospectif").click();
    await click("Sceller la prochaine sélection");
    await show("Sélection scellée sur cet appareil");
    await p.locator("details.history summary").first().click();
    await click("Vérifier");
    await show("Intégrité vérifiée");
    await mobile("preuve");
    await click("Accueil");
    await p
      .locator(".gamebar")
      .getByText("EuroMillions", { exact: true })
      .click();
    await click("Simulation");
    assert.equal(await p.locator("fieldset select").inputValue(), "M0");
    await ctx.setOffline(true);
    await p.reload();
    await show("combinaisons complètes");
    await show("Mode hors connexion");
    await click("Simulation");
    await click("Lancer la simulation");
    await show("Quintets distincts");
    await mobile("hors connexion et worker");
    await ctx.setOffline(false);
    await p.setViewportSize({ width: 1440, height: 960 });
    await p.getByRole("button", { name: "Vue globale", exact: true }).click();
    await show("combinaisons complètes");
    await p.screenshot({ path: out + "/desktop.png" });
    await mobile("bureau");
    await p.getByRole("button", { name: "Laboratoire", exact: true }).click();
    await show("Campagne au");
    await p.getByRole("button", { name: "Comparateur", exact: true }).click();
    await show("Espérance par grille");
    await mobile("comparateur");
    if (!process.env.QA_SITE)
      for (const g of ["loto", "euromillions"]) {
        const isolated = await browser.newContext({
          viewport: { width: 320, height: 740 },
          hasTouch: true,
          isMobile: true,
          locale: "fr-FR",
          timezoneId: "Europe/Paris",
          serviceWorkers: "block",
        });
        const q = await isolated.newPage();
        q.on("pageerror", (e) => errors.push(String(e)));
        q.setDefaultTimeout(13000);
        const db = JSON.parse(
            fs.readFileSync("dist/db/" + g + ".json", "utf8"),
          ),
          date = db.rows.at(-1).date;
        let published = false;
        // L’horloge Playwright ne s’applique pas aux Web Workers.
        let instant = date + "T12:00:00Z";
        await q.clock.setFixedTime(new Date(instant));
        await q.route("**/assets/worker-*.js", async (route) => {
          const res = await route.fetch();
          const clock =
            "globalThis.Date=class extends Date{constructor(...a){super(...(a.length?a:[" +
            JSON.stringify(instant) +
            "]))} static now(){return this.parse(" +
            JSON.stringify(instant) +
            ")}};\n";
          await route.fulfill({
            response: res,
            body: clock + (await res.text()),
          });
        });
        await q.route("**/db/" + g + ".json", (route) =>
          route.fulfill({
            json: { ...db, rows: published ? db.rows : db.rows.slice(0, -1) },
          }),
        );
        await q.goto(url + "#suggestions/" + g);
        const generate = q.getByRole("button", { name: "Générer mes grilles" });
        await q.getByLabel("Nombre de grilles personnelles").fill("3");
        await generate.click();
        await q
          .getByText("Grilles enregistrées sur cet appareil", { exact: false })
          .waitFor()
          .catch(async (e) => {
            console.log(
              (await q.locator("main").innerText()).slice(0, 600),
              errors,
            );
            throw e;
          });
        const picks = q.locator(".picks .balls");
        const original = await picks.allTextContents();
        assert.equal(original.length, 3);
        const numbers = await picks.evaluateAll((rows) =>
          rows.map((r) =>
            Array.from(r.querySelectorAll("b"), (b) => Number(b.textContent)),
          ),
        );
        const expected = numbers.map((a) => [
          a.slice(0, 5).filter((v) => db.rows.at(-1).nums.includes(v)).length,
          a.slice(5).filter((v) => db.rows.at(-1).extra.includes(v)).length,
        ]);
        instant = date + "T21:40:00Z";
        await q.clock.setFixedTime(new Date(instant));
        await q.reload();
        await q
          .getByText("En attente du résultat FDJ", { exact: false })
          .waitFor();
        assert.ok(await generate.isDisabled());
        assert.deepEqual(await picks.allTextContents(), original);
        published = true;
        await q.reload();
        await q
          .locator(".pickPanel")
          .getByText("Sur cet appareil", { exact: true })
          .waitFor();
        await picks.nth(4).waitFor();
        const automatic = await picks.allTextContents();
        assert.equal(automatic.length, 5);
        assert.ok(
          await q.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        );
        await q.getByRole("button", { name: "Bilan", exact: true }).click();
        await q.locator(".resultsList .balls").nth(2).waitFor();
        assert.equal(
          await q.getByLabel("Grilles à comparer").inputValue(),
          "mine",
        );
        assert.equal(new URL(q.url()).hash, "#bilan/" + g);
        const lines = q.locator(".resultsList .checkedTicket");
        assert.deepEqual(
          await lines.locator(".balls").allTextContents(),
          original,
        );
        for (const [j, [n, b]] of expected.entries()) {
          const t = lines.nth(j);
          assert.equal(
            await t.locator(".row strong").textContent(),
            "Grille n° " + (j + 1),
          );
          assert.equal(await t.locator(".match:not(.special)").count(), n);
          assert.equal(await t.locator(".match.special").count(), b);
          assert.equal(
            await t.locator(".hitText b").textContent(),
            n === 0
              ? "Aucun bon numéro"
              : n === 1
                ? "1 bon numéro"
                : n + " bons numéros",
          );
          assert.equal(
            await t.locator(".hitText span").textContent(),
            g === "loto"
              ? b
                ? "N° Chance trouvé"
                : "N° Chance manqué"
              : b === 0
                ? "Aucune étoile"
                : b === 1
                  ? "1 étoile sur 2"
                  : "2 étoiles sur 2",
          );
        }
        assert.ok(
          await q.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        );
        await q.screenshot({
          path: out + "/private-" + g + ".png",
          fullPage: true,
        });
        await q.getByLabel("Ordre des grilles").selectOption("hits");
        const best = [...expected].sort(
          (a, b) => b[0] - a[0] || b[1] - a[1],
        )[0];
        assert.equal(
          await lines.first().locator(".match:not(.special)").count(),
          best[0],
        );
        assert.equal(
          await lines.first().locator(".special.match").count(),
          best[1],
        );
        await q.reload();
        await q.locator(".whatIf").waitFor();
        await q
          .locator(".bottom")
          .getByText("Accueil", { exact: true })
          .click();
        await q.locator(".gamecard." + g + " .outcomeLink").click();
        await q.locator(".resultsList .balls").nth(2).waitFor();
        assert.deepEqual(
          await lines.locator(".balls").allTextContents(),
          original,
        );
        await q
          .getByRole("button", { name: "Prochain tirage", exact: true })
          .click();
        await q.reload();
        await q
          .locator(".pickPanel")
          .getByText("Sur cet appareil", { exact: true })
          .waitFor();
        assert.deepEqual(await picks.allTextContents(), automatic);
        assert.ok(
          (await q
            .getByLabel("Sélection à afficher")
            .locator("option")
            .count()) <= 2,
        );
        console.log(
          "OK",
          g,
          "génération avant clôture, attente, bilan privé, renouvellement automatique unique à 320 px",
        );
        await isolated.close();
      }
    assert.deepEqual(errors, []);
    console.log("Tests d’intégration réussis");
  } finally {
    await browser.close();
  }
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.kill());

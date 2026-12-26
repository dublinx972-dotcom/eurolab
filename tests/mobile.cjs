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
const url = "http://127.0.0.1:" + port + "/";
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
    await click("Simulation");
    await show("Loto · Prochain");
    await p.locator("fieldset select").selectOption("M3");
    await click("Lancer la simulation");
    await show("Quintets distincts");
    await mobile("grilles");
    await click("Backtest");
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

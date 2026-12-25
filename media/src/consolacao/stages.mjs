// What this film photographs on the demo association: the losers' brackets from the rules to the podium.
import { EVENT, MELEE, createEvents, fillMelee, fillTeams, finish, play, reset, step } from "./demo.mjs";
import { ZOOM, lift, openTournament, sheet } from "../shared/stage.mjs";

const COURT = `/events/${EVENT.slug}/torneio`;
const tab = async (k, name) => { await k.page.getByRole("tab", { name: new RegExp("^" + name) }).click(); await k.pause(1200); };
/** The venue screen has no menu: the right arrow moves to the next picture. */
async function tvTo(k, title) {
  for (let i = 0; i < 14; i++) {
    if (await k.page.getByText(title, { exact: true }).first().isVisible().catch(() => false)) return;
    await k.page.keyboard.press("ArrowRight"); await k.pause(900);
  }
  throw new Error(`The venue screen never showed "${title}".`);
}

export const STAGES = {
  reset: { async run() { await reset(); await createEvents(); await fillMelee(); } },

  create: {
    admin: true, screen: ZOOM,
    async run(k) {
      const { page } = k;
      await openTournament(k, EVENT.title);
      await page.getByRole("radio", { name: /^Petanca/ }).first().click(); await k.pause(500);
      await page.getByRole("radio", { name: /^Séries de 4/ }).click(); await k.pause(500);
      await page.getByLabel(/Quantas pistas/).fill("6"); await k.pause(300);
      await lift(k, page.getByText("Como se joga este torneio?"), 60);
      await k.still("create-format");
      await page.getByRole("button", { name: "Preparar o torneio" }).click(); await k.pause(2500);
      await tab(k, "Regras");
      await page.getByLabel(/^Complementar/).check(); await page.getByLabel(/^3\.º e 4\.º lugar também/).check();
      await lift(k, page.getByText("E quem perde?"), 200);
      await k.still("rules-sides");
      await page.getByRole("button", { name: "Guardar regras" }).first().click(); await k.pause(1500);
      await fillTeams();
    },
  },

  draw: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      await step("generate", { random: true, avoidSameClub: true });
      await play({ stages: ["group"] });
      await openTournament(k, EVENT.title);
      await tab(k, "Classificação");
      const go = page.getByRole("button", { name: "Gerar fase final" });
      await lift(k, go, 480); await k.still("draw-ready");
      await go.click(); await k.pause(6000);
      await tab(k, "Quadro");
      await k.still("draw-done");
      await play({ stages: ["consolation"], round: 1 });
      await tab(k, "Jogos");
      const third = page.getByRole("button", { name: "Sortear a complementar" });
      await lift(k, third, 480); await k.still("third-ready");
      await third.click(); await k.pause(1500);
      await k.still("third-done");
      await play({ round: 1 });
    },
  },

  public: {
    phone: true,
    async run(k) {
      const { page } = k;
      await page.goto(k.BASE + COURT); await k.pause(3000);
      await k.still("public-top");
      for (const [title, name] of [["Principal", "public-main"], ["Consolação", "public-consolation"], ["Complementar", "public-complementary"]]) {
        await lift(k, page.getByRole("heading", { name: title, exact: true }), 90); await k.still(name);
      }
    },
  },

  tv: {
    screen: ZOOM,
    async run(k) {
      await play({ round: 2 });
      await k.page.goto(`${k.BASE}${COURT}?ecra=1`); await k.pause(3500);
      for (const [title, name] of [["Quadro principal", "tv-main"], ["Quadro da consolação", "tv-consolation"], ["Quadro da complementar", "tv-complementary"]]) { await tvTo(k, title); await k.still(name); }
    },
  },

  melee: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      await openTournament(k, MELEE.title); await tab(k, "Equipas");
      const go = page.getByRole("button", { name: "Formar equipas à sorte" });
      await lift(k, go, 330); await k.still("melee-ready");
      await go.click(); await k.pause(700);
      await page.getByRole("dialog").getByRole("button", { name: "Formar equipas" }).click(); await k.pause(6000);
      await lift(k, page.getByText("Parceiros à sorte (à mêlée)"), 90);
      await k.still("melee-done");
    },
  },

  final: {
    admin: true, screen: ZOOM,
    async run(k) {
      const { page } = k;
      await play(); await finish();
      await openTournament(k, EVENT.title);
      const print = async (name) => { await page.getByRole("button", { name: /^Imprimir/ }).first().click(); await k.pause(500); return page.getByRole("menuitem", { name }); };
      const how = await print(/^Como se joga/);
      await sheet(k, () => how.click(), "sheet-how", { width: 1000, height: 1414 });
      await (await print(/Certificados/)).click(); await k.pause(900);
      await k.still("certificates");
      await sheet(k, () => page.getByRole("dialog").getByRole("button", { name: /^Imprimir/ }).click(), "certificate-all", { width: 1414, height: 1000 });
      const papers = page.context().pages().at(-1);
      for (const side of ["Consolação", "Complementar"]) {
        const paper = papers.locator(".cert", { hasText: side }).first();
        await paper.screenshot({ path: `${k.OUT}/stills/certificate-${side === "Consolação" ? "consolation" : "complementary"}.png` });
      }
      await papers.locator(".cert").first().screenshot({ path: `${k.OUT}/stills/certificate-main.png` });
      const tv = await k.also({ screen: ZOOM });
      await tv.page.goto(`${k.BASE}${COURT}?ecra=1`); await k.pause(3500);
      for (let i = 0; i < 3; i++) { await tv.still(`tv-end-${i}`); await tv.page.keyboard.press("ArrowRight"); await k.pause(900); }
    },
  },
};

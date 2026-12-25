// The petanca film's story: one stage per moment, on the demo association's petanca club.
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CLUB, EVENT, GUEST, HELPER, RAFFLE, admin, advance, createEvent, createRaffle, raffle, removeHelper, reset, sellMore, signUpPairs, tournament } from "./demo.mjs";

// A smaller window at a higher density: the interface reads well once it is framed in the film
const ZOOM = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 };
const COURT = `/events/${EVENT.slug}/torneio`;

async function nav(k, tab) {
  const button = k.page.locator("aside button", { hasText: new RegExp("^" + tab) }).first();
  const box = await button.boundingBox().catch(() => null);
  if (!box || box.x < 0) { await k.page.getByRole("button", { name: "Abrir menu" }).click(); await k.pause(500); }
  await button.click(); await k.pause(1500);
}
async function openTournament(k) {
  await nav(k, "Torneios");
  const pick = k.page.locator("main select").first();
  const value = await pick.evaluate((el, t) => [...el.options].find((o) => o.text.includes(t))?.value, EVENT.title);
  await pick.selectOption(value); await k.pause(1500);
}
/** The tournament's picture, drawn by artwork.html. */
async function artwork(k) {
  const { page } = await k.also({ screen: { viewport: { width: 1600, height: 1200 } } });
  await page.goto(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "artwork.html")).href);
  await page.waitForFunction(() => window.ready);
  return page.screenshot({ type: "jpeg", quality: 90 });
}
/** Puts an element near the top of the screen, `gap` pixels down. */
const lift = async (k, locator, gap = 90) => {
  await locator.evaluate((el, gap) => {
    let box = el.parentElement;
    while (box && !(box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    (box ?? window).scrollBy({ top: el.getBoundingClientRect().top - (box ? Math.max(0, box.getBoundingClientRect().top) : 0) - gap, behavior: "instant" });
  }, gap);
  await k.pause(500);
};
/** Prints open in a window of their own: keep the print dialog away and photograph the sheet. */
async function sheet(k, click, name, size) {
  await k.page.evaluate(() => { const open = window.open.bind(window); window.open = (...a) => { const w = open(...a); if (w) w.print = () => {}; return w; }; });
  const [page] = await Promise.all([k.page.context().waitForEvent("page"), click()]);
  await page.setViewportSize(size); await k.pause(1500);
  await page.screenshot({ path: join(k.OUT, "stills", `${name}.png`) });
  console.log("  still", name);
}

export const STAGES = {
  reset: { run: () => reset() },

  create: {
    admin: true, screen: ZOOM,
    async run(k) {
      const { page } = k;
      await createEvent(await artwork(k));
      await openTournament(k);
      await lift(k, page.getByRole("radiogroup", { name: "Modalidade" }), 130);
      await k.still("create-game");
      await page.getByRole("radio", { name: /^Petanca/ }).first().click(); await k.pause(500);
      await lift(k, page.getByText("Como se joga este torneio?"), 60);
      await page.getByLabel(/Quantas pistas/).fill("4"); await k.pause(400);
      await k.still("create-how");
      await page.getByRole("button", { name: "Preparar o torneio" }).click(); await k.pause(2500);
    },
  },

  club: {
    screen: ZOOM,
    async run(k) {
      const { page } = k;
      await page.goto(`${k.BASE}/clubes/${CLUB}`); await k.pause(3500);
      await k.still("club-top");
      await page.screenshot({ path: join(k.OUT, "stills", "club-full.png"), fullPage: true });
      await lift(k, page.getByText("Ranking da época").first(), 110);
      await k.still("club-ranking");
    },
  },
  clubPhone: {
    phone: true,
    async run(k) {
      await k.page.goto(`${k.BASE}/clubes/${CLUB}`); await k.pause(3500);
      await k.still("club-phone");
      await lift(k, k.page.getByText("Ranking da época").first(), 110);
      await k.still("club-phone-ranking");
    },
  },

  access: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      await removeHelper();
      await nav(k, "Acessos");
      await page.getByRole("button", { name: /Dar acesso/ }).first().click(); await k.pause(900);
      const d = page.getByRole("dialog");
      await d.locator('input[type="email"]').fill(HELPER.email);
      await d.locator('input:not([type="email"]):not([type="radio"]):not([type="checkbox"])').first().fill(HELPER.name);
      await d.getByText("Eventos e torneios", { exact: true }).click(); await k.pause(400);
      await page.evaluate(() => document.activeElement?.blur());
      await k.still("access-profile");
      await d.getByText("Só alguns clubes").click(); await k.pause(300);
      await d.getByText("Clube de Petanca").click(); await k.pause(300);
      await lift(k, d.getByText("Clube de Petanca"), 330);
      await k.still("access-club");
      await d.getByRole("button", { name: "Dar acesso" }).click(); await d.getByText("Palavra-passe temporária").waitFor();
      // The password never reaches a frame
      await d.locator("p.font-mono").evaluate((el) => { el.textContent = "••••••••"; });
      await k.pause(500);
      await k.still("access-invite");
    },
  },

  promo: {
    admin: true, screen: ZOOM,
    async run(k) {
      const { page } = k;
      await nav(k, "Eventos");
      await page.getByRole("button", { name: `Divulgar: ${EVENT.title}` }).first().click(); await k.pause(2500);
      await k.still("promo-dialog");
      const d = page.getByRole("dialog");
      for (const [label, name] of [["Cartaz A4", "a4"], ["História", "story"], ["Quadrado", "square"], ["Publicação", "post"]]) {
        await d.getByText(label, { exact: true }).click(); await k.pause(1800);
        const [file] = await Promise.all([page.waitForEvent("download"), d.getByRole("button", { name: "Descarregar", exact: true }).click()]);
        await file.saveAs(join(k.OUT, "stills", `promo-${name}.png`));
        console.log("  still", `promo-${name}`, file.suggestedFilename());
      }
    },
  },

  signUp: {
    phone: true,
    async run(k) {
      const { page } = k;
      await page.goto(`${k.BASE}/events/${EVENT.slug}`); await k.pause(3000);
      await k.still("sign-event");
      await page.getByRole("button", { name: /Inscrever equipa/ }).click(); await k.pause(1000);
      await k.typeSeq(page.getByLabel(/O seu nome/), GUEST.name, "sign-name");
      await page.getByLabel(/^Email/).fill(GUEST.email);
      await page.getByLabel(/^Telemóvel/).fill(GUEST.phone);
      await page.getByLabel(/^Nome da equipa/).fill(GUEST.team);
      await page.getByLabel(/^Jogador 2/).fill(GUEST.mate); await k.pause(400);
      await k.still("sign-form");
      await page.getByRole("button", { name: "Enviar inscrição" }).click(); await k.pause(2500);
      await k.still("sign-sent");
    },
  },

  draw: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      const a = await admin();
      await signUpPairs();
      const regs = await a.q("registrations:list", { eventId: (await tournament()).tournament.eventId });
      for (const r of regs.filter((r) => r.status === "pending")) await a.m("registrations:updateStatus", { id: r._id, status: "confirmed" });
      const id = (await tournament()).tournament._id;
      await a.m("tournamentTeams:importRegistrations", { tournamentId: id });
      await a.m("tournaments:updateSettings", { id, showPlayers: true });
      await openTournament(k);
      await page.getByRole("tab", { name: /Jogos/ }).click(); await k.pause(1500);
      const button = page.getByRole("button", { name: "Fazer o sorteio" });
      await lift(k, button, 560);
      await k.still("draw-ready");
      await button.click(); await k.pause(2500);
      await k.still("draw-done");
    },
  },

  calls: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      await advance({ round: 2 });
      await openTournament(k);
      await page.getByRole("tab", { name: /Jogos/ }).click(); await k.pause(1500);
      const panel = page.getByRole("region", { name: /agora$/ });
      await lift(k, panel, 80);
      await k.still("calls-ready");
      await page.getByRole("button", { name: /^Chamar os próximos/ }).click(); await k.pause(6000);
      await lift(k, panel, 80);
      await k.still("calls-playing");
      await panel.getByRole("button", { name: /Ganhou/ }).first().click(); await k.pause(700);
      await k.still("score-pad");
      await page.getByRole("dialog").getByRole("button", { name: "13 a 8" }).click(); await k.pause(6000);
      await lift(k, panel, 80);
      await k.still("score-saved");
    },
  },

  tv: {
    screen: { ...ZOOM, timezoneId: "Atlantic/Azores" },
    async run(k) {
      const { page } = k;
      await (await admin()).m("tournamentCourts:callNext", { tournamentId: (await tournament()).tournament._id }).catch(() => {});
      await page.goto(`${k.BASE}${COURT}?ecra=1`); await k.pause(3500);
      await k.record("tv-calls", 4, 4);
      for (let i = 1; i < 4; i++) { await page.keyboard.press("ArrowRight"); await k.pause(1500); await k.still(`tv-${i}`); }
    },
  },

  final: {
    admin: true, screen: ZOOM,
    async run(k) {
      const { page } = k;
      await advance({ until: (t) => t.matches.filter((m) => m.stage === "knockout" && m.status === "played").length >= 6 });
      const tv = await k.also({ screen: ZOOM });
      await tv.page.goto(`${k.BASE}${COURT}?ecra=1`); await k.pause(3500);
      for (let i = 0; i < 8 && !(await tv.page.getByText("Quadro", { exact: true }).first().isVisible().catch(() => false)); i++) { await tv.page.keyboard.press("ArrowRight"); await k.pause(1500); }
      await tv.still("tv-bracket");
      await advance();
      await openTournament(k);
      await page.getByRole("button", { name: /Terminar torneio/ }).first().click(); await k.pause(900);
      await k.still("finish-confirm");
      await page.getByRole("button", { name: /pódio/ }).last().click(); await k.pause(2500);
      await tv.page.goto(`${k.BASE}${COURT}?ecra=1`); await k.pause(4000);
      await tv.still("tv-podium");
      await page.getByRole("button", { name: /^Imprimir/ }).first().click(); await k.pause(500);
      await page.getByRole("menuitem", { name: /Certificados/ }).click(); await k.pause(900);
      await k.still("certificates");
      await sheet(k, () => page.getByRole("dialog").getByRole("button", { name: /^Imprimir/ }).click(), "certificate", { width: 1414, height: 1000 });
    },
  },

  raffleSell: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      if (!(await (await admin()).q("raffles:list")).some((r) => r.title === RAFFLE.title)) await createRaffle();
      await nav(k, "Sorteios");
      await page.getByRole("button", { name: `Abrir: ${RAFFLE.title}` }).locator("visible=true").first().click(); await k.pause(1500);
      await lift(k, page.getByRole("tablist", { name: "Secções do sorteio" }), 80);
      for (const n of [5, 6, 7]) await page.getByRole("button", { name: `Número ${n}, livre` }).click();
      await k.pause(500);
      await k.still("raffle-pick");
      await page.getByRole("button", { name: "Vender", exact: true }).last().click(); await k.pause(900);
      const d = page.getByRole("dialog");
      await d.getByLabel(/^Nome de quem comprou/).fill("Alice Pires");
      await d.getByLabel(/^Telemóvel/).fill("910 000 000"); await k.pause(300);
      await page.evaluate(() => document.activeElement?.blur());
      await k.still("raffle-sell");
      await d.getByRole("button", { name: "Vender", exact: true }).click(); await k.pause(1800);
      await k.still("raffle-sold");
    },
  },
  raffleDraw: {
    admin: true, phone: true,
    async run(k) {
      const { page } = k;
      if ((await raffle()).soldCount < 60) await sellMore();
      const tv = await k.also({ screen: ZOOM });
      await tv.page.goto(`${k.BASE}/sorteios/${RAFFLE.slug}?ecra=1`); await k.pause(3000);
      await nav(k, "Sorteios");
      await page.getByRole("button", { name: `Abrir: ${RAFFLE.title}` }).locator("visible=true").first().click(); await k.pause(1500);
      await page.getByRole("tab", { name: /^Sorteio/ }).click(); await k.pause(900);
      const button = page.getByRole("button", { name: `Sortear: ${RAFFLE.prizes[0].name}` });
      await lift(k, button, 380);
      await k.still("raffle-draw");
      await button.click(); await k.pause(700);
      await k.still("raffle-confirm");
      await tv.record("raffle-tv", 7, 8, () => page.getByRole("button", { name: "Sortear agora" }).click());
      await tv.still("raffle-winner");
    },
  },

  cleanup: { run: () => removeHelper() },
};

// The film's story, one stage per moment. Each stage gets a fresh page (signed in when `admin`).
import { convex } from "./lib.mjs";

export const EVENT = {
  title: "Torneio de Sueca de Natal",
  slug: "torneio-de-sueca-de-natal",
  date: "2026-12-20T15:00",
  place: "Salão da sede",
  price: "10",
  places: "16",
  description: "A tarde mais disputada do ano volta à sede. Duplas de Sueca, jogos a 600 pontos e um lanche no intervalo.\nInscreva a sua dupla aqui no site ou na secretaria.",
};
export const NEWS = {
  title: "Inscrições abertas para o Torneio de Sueca de Natal",
};
// Pairs added in bulk (as if they came over the phone and the counter); two more join on screen.
export const PAIRS = [
  ["Manuel Ferreira", "Joaquim Santos"], ["Rosa Almeida", "Fernanda Lopes"], ["António Costa", "José Ribeiro"],
  ["Luísa Martins", "Conceição Dias"], ["Fernando Gomes", "Carlos Pereira"], ["Isabel Rocha", "Graça Nunes"],
];

/** The venue screen, one still per slide (the arrow key moves on). */
async function tv(k, name, slides) {
  await k.page.goto(k.BASE + `/events/${EVENT.slug}/torneio?ecra=1`); await k.pause(3500);
  for (let i = 0; i < slides; i++) {
    await k.still(slides > 1 ? `${name}-${i}` : name);
    await k.page.keyboard.press("ArrowRight"); await k.pause(1600);
  }
}

/** Results for whole rounds through the API: the film shows a few typed, the rest just happen. */
async function scoreRounds(from, to) {
  const event = (convex("events:listAll") ?? []).find((e) => e.slug === EVENT.slug);
  const data = convex("tournaments:forEvent", { eventId: event._id });
  // Fixed, varied scores: the same film every time it is rendered
  const scores = [330, 250, 380, 290, 310, 360, 240, 340, 300, 270, 400, 320];
  let n = 0;
  for (const m of data.matches.filter((m) => m.round >= from && m.round <= to && m.status === "scheduled" && m.teamA && m.teamB)) {
    const a = scores[(m.round * 7 + m.slot * 3 + n++) % scores.length];
    convex("tournamentMatches:recordResult", { id: m._id, scoreA: a, scoreB: 600 - a });
  }
}

async function openTournament(k) {
  await nav(k, "Torneios");
  const pick = k.page.locator("select").first();
  const value = await pick.evaluate((el, t) => [...el.options].find((o) => o.text.includes(t))?.value, EVENT.title);
  await pick.selectOption(value); await k.pause(1500);
}
const nav = async (k, tab) => { await k.page.goto(k.BASE + "/admin"); await k.pause(1200); await k.page.getByRole("button", { name: new RegExp("^" + tab + "( |$)") }).first().click(); await k.pause(1200); };

export const STAGES = {
  reset: {
    async run() {
      const events = convex("events:listAll") ?? [];
      for (const e of events.filter((e) => e.slug?.startsWith(EVENT.slug) || e.slug === "teste-casos-limite")) convex("events:remove", { id: e._id });
      const posts = convex("posts:listAll") ?? [];
      for (const p of posts.filter((p) => p.title === NEWS.title)) convex("posts:remove", { id: p._id });
      console.log("  reset done");
    },
  },

  event: {
    admin: true,
    async run(k) {
      const { page } = k;
      await nav(k, "Eventos");
      await k.still("admin-eventos");
      await page.getByRole("button", { name: /Novo evento/i }).first().click(); await k.pause(1000);
      const dialog = page.getByRole("dialog");
      await k.typeSeq(dialog.getByLabel(/^Título/), EVENT.title, "event-title");
      await dialog.getByLabel(/^Categoria/).selectOption({ label: "Desporto" });
      await dialog.getByLabel(/^Data/).fill(EVENT.date);
      await dialog.getByRole("button", { name: "Colar link" }).click(); await k.pause(300);
      const poster = (convex("events:list") ?? []).find((e) => e.slug === "torneio-sueca-ano-novo");
      await dialog.getByLabel("Endereço da imagem").fill(poster?.imageUrl ?? poster?.externalImage ?? "");
      await dialog.locator('[contenteditable="true"]').first().click();
      await page.keyboard.type(EVENT.description.split("\n")[0]); await page.keyboard.press("Enter");
      await page.keyboard.type(EVENT.description.split("\n")[1]);
      await dialog.getByLabel(/^Local/).fill(EVENT.place);
      await dialog.getByLabel(/^É um torneio/).check();
      await dialog.getByLabel(/^Modalidade/).fill("Sueca"); await k.pause(500);
      await k.still("event-form-1");
      await dialog.getByText("Aceitar inscrições pelo site").click(); await k.pause(500);
      await dialog.getByRole("radio", { name: "Uma equipa" }).or(dialog.getByRole("button", { name: "Uma equipa" })).first().click(); await k.pause(400);
      await dialog.getByLabel(/^Jogadores por equipa/).fill("2");
      await dialog.getByLabel(/^Equipas disponíveis/).fill(EVENT.places);
      await dialog.getByLabel(/Preço por/i).fill(EVENT.price);
      await k.pause(400);
      await dialog.getByText("Cada inscrição é de").scrollIntoViewIfNeeded();
      await k.still("event-form-2");
      await dialog.getByRole("button", { name: "Guardar" }).click(); await k.pause(2000);
      await k.still("event-saved");
    },
  },

  news: {
    admin: true,
    async run(k) {
      const { page } = k;
      await nav(k, "Notícias");
      await page.getByRole("button", { name: /Nova notícia/i }).first().click(); await k.pause(1000);
      const dialog = page.getByRole("dialog");
      await k.typeSeq(dialog.getByLabel(/^Título/), NEWS.title, "news-title", 2);
      await dialog.getByLabel(/^Categoria/).selectOption({ label: "Desporto" });
      await dialog.getByRole("button", { name: "Colar link" }).click();
      const poster = (convex("events:list") ?? []).find((e) => e.slug === EVENT.slug);
      await dialog.getByLabel("Endereço da imagem").fill(poster?.imageUrl ?? "");
      await dialog.locator('[contenteditable="true"]').first().click();
      await page.keyboard.type("Já pode inscrever a sua dupla no Torneio de Sueca de Natal, a 20 de dezembro no salão da sede.");
      await page.keyboard.press("Enter");
      await page.keyboard.type("A inscrição faz-se no site, em dois minutos, ou na secretaria. No dia, a classificação segue ao vivo no televisor e no telemóvel.");
      await k.pause(500);
      await k.still("news-form");
      await dialog.getByRole("button", { name: "Guardar" }).click(); await k.pause(2000);
      await k.still("news-saved");
    },
  },

  phone: {
    phone: true,
    async run(k) {
      const { page } = k;
      await page.goto(k.BASE + "/"); await k.pause(2500);
      await k.still("phone-home");
      await page.goto(k.BASE + "/blog"); await k.pause(2500);
      await k.still("phone-news");
      await page.goto(k.BASE + "/events/" + EVENT.slug); await k.pause(2500);
      await k.still("phone-event");
      await page.getByRole("button", { name: /Inscrever equipa/ }).click(); await k.pause(1000);
      await k.typeSeq(page.getByLabel(/O seu nome/), "Helena Vieira", "phone-name", 1);
      await page.getByLabel(/^Email/).fill("helena.vieira@exemplo.pt");
      await page.getByLabel(/^Telemóvel/).fill("912 345 678");
      await page.getByLabel(/^Nome da equipa/).fill("As Imbatíveis");
      await page.getByLabel(/^Jogador 2/).fill("Teresa Moura");
      await k.pause(400);
      await k.still("phone-form");
      await page.getByRole("button", { name: "Enviar inscrição" }).click(); await k.pause(2000);
      await k.still("phone-sent");
    },
  },

  bulk: {
    async run() {
      const event = (convex("events:listAll") ?? []).find((e) => e.slug === EVENT.slug);
      for (const [a, b] of PAIRS) convex("registrations:addByAdmin", { eventId: event._id, name: a, teamMembers: [b] });
      console.log("  added", PAIRS.length, "pairs");
    },
  },
  registrations: {
    admin: true,
    async run(k) {
      const { page } = k;
      await nav(k, "Inscrições");
      const pick = page.locator("select").first();
      const value = await pick.evaluate((el, t) => [...el.options].find((o) => o.text.includes(t))?.value, EVENT.title);
      await pick.selectOption(value); await k.pause(1500);
      await k.still("reg-pending");
      await page.getByRole("button", { name: "Confirmar pendentes" }).click(); await k.pause(800);
      const confirm = page.getByRole("dialog").getByRole("button", { name: /Confirmar/ }).last();
      if (await confirm.isVisible().catch(() => false)) { await confirm.click(); await k.pause(1500); }
      await page.getByRole("button", { name: "Adicionar", exact: true }).click(); await k.pause(1000);
      const dialog = page.getByRole("dialog");
      await k.typeSeq(dialog.getByLabel(/^Nome do contacto/), "Albertina Sousa", "reg-add-name", 1);
      await dialog.getByLabel(/^Telem/).fill("244 123 456").catch(() => {});
      await dialog.getByLabel(/^Jogador 2/).fill("Rosa Almeida").catch(() => {});
      await k.pause(1200);
      await k.still("reg-add-duplicate");
      await dialog.getByLabel(/^Jogador 2/).fill("Ermelinda Sousa").catch(() => {});
      await k.pause(1200);
      await k.still("reg-add");
      await dialog.getByRole("button", { name: "Guardar", exact: true }).click(); await k.pause(1500);
      await k.still("reg-list");
    },
  },


  prepare: {
    admin: true,
    async run(k) {
      const { page } = k;
      await openTournament(k);
      await k.still("tour-prepare");
      await page.getByRole("button", { name: "Preparar o torneio" }).click(); await k.pause(2500);
    },
  },

  teams: {
    admin: true,
    async run(k) {
      const { page } = k;
      await openTournament(k);
      await page.getByRole("tab", { name: /^Equipas/ }).click(); await k.pause(800);
      await page.getByRole("button", { name: "Importar inscrições" }).click(); await k.pause(2500);
      await k.still("teams-imported");
      for (let i = 0; i < 6; i++) { await page.getByRole("button", { name: /^Marcar .* como paga$/ }).first().click(); await k.pause(700); }
      await k.pause(800);
      await page.mouse.wheel(0, 420); await k.pause(700);
      await k.still("teams-paid");
    },
  },

  rules: {
    admin: true,
    async run(k) {
      const { page } = k;
      await openTournament(k);
      await page.getByRole("tab", { name: "Regras" }).click(); await k.pause(1200);
      await k.still("rules");
      await page.mouse.wheel(0, 900); await k.pause(600);
      await page.getByLabel(/^Mesas ou campos/).fill("4");
      await page.getByText("Mostrar nomes dos jogadores no site").click();
      await k.pause(400);
      await k.still("rules-2");
      await page.getByRole("button", { name: "Guardar regras" }).click(); await k.pause(1500);
    },
  },

  tvWelcome: {
    async run(k) {
      await tv(k, "tv-welcome", 1);
    },
  },

  draw: {
    admin: true,
    async run(k) {
      const { page } = k;
      await openTournament(k);
      await page.getByRole("button", { name: /Ir para o sorteio/ }).click(); await k.pause(1200);
      await page.getByText("Sorteio aleatório", { exact: true }).click(); await k.pause(400);
      await k.still("draw-panel");
      await page.getByRole("button", { name: "Fazer o sorteio" }).click(); await k.pause(2500);
      await k.still("draw-done");
    },
  },

  print: {
    admin: true,
    async run(k) {
      const { page } = k;
      // The sheets open in a new window that calls print(); keep the dialog away from the capture
      await page.addInitScript(() => {
        const open = window.open.bind(window);
        window.open = (...a) => { const w = open(...a); if (w) w.print = () => {}; return w; };
      });
      await openTournament(k);
      await page.getByRole("button", { name: /^Imprimir/ }).click(); await k.pause(500);
      const [sheet] = await Promise.all([page.context().waitForEvent("page"), page.getByText("Folhas das jornadas", { exact: true }).click()]);
      await sheet.setViewportSize({ width: 1000, height: 1414 }); await k.pause(1500);
      await sheet.screenshot({ path: k.OUT + "/stills/print-sheet.png" });
      console.log("  still print-sheet");
    },
  },

  phoneDrawn: {
    phone: true,
    async run(k) {
      await k.page.goto(k.BASE + `/events/${EVENT.slug}/torneio`); await k.pause(3000);
      await k.still("phone-drawn");
    },
  },

  results: {
    admin: true,
    async run(k) {
      const { page } = k;
      await openTournament(k);
      await page.getByRole("tab", { name: /^Jogos e resultados/ }).click(); await k.pause(1200);
      await k.still("results-empty");
      const first = page.locator('input[data-score="A"]').first();
      await k.typeSeq(first, "350", "results-type", 1);
      await k.pause(300);
      await k.still("results-typed");
      await first.press("Enter"); await k.pause(1500);
      for (const v of ["270", "390", "310"]) { const box = page.locator('input[data-score="A"]').first(); await box.fill(v); await box.press("Enter"); await k.pause(1200); }
      await k.still("results-round1");
      await scoreRounds(2, 5);
      await page.getByRole("tab", { name: /^Classificação/ }).click(); await k.pause(1500);
      await k.still("standings-admin");
    },
  },

  live: {
    async run(k) {
      await tv(k, "tv-live", 3);
    },
  },

  phoneLive: {
    phone: true,
    async run(k) {
      await k.page.goto(k.BASE + `/events/${EVENT.slug}/torneio`); await k.pause(3000);
      await k.still("phone-live");
      await k.page.mouse.wheel(0, 600); await k.pause(800);
      await k.still("phone-live-2");
    },
  },

  finish: {
    admin: true,
    async run(k) {
      const { page } = k;
      await scoreRounds(6, 7);
      await openTournament(k);
      await page.getByRole("button", { name: /Terminar torneio/ }).click(); await k.pause(800);
      await k.still("finish-confirm");
      await page.getByRole("button", { name: "Terminar e mostrar o pódio" }).click(); await k.pause(2000);
      await k.still("finished");
    },
  },

  podium: {
    async run(k) {
      await tv(k, "tv-podium", 1);
    },
  },

  phonePodium: {
    phone: true,
    async run(k) {
      await k.page.goto(k.BASE + `/events/${EVENT.slug}/torneio`); await k.pause(3000);
      await k.still("phone-podium");
    },
  },

  access: {
    admin: true,
    async run(k) {
      await nav(k, "Acessos");
      await k.still("access");
    },
  },
};

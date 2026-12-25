// The petanca film's own records on the demo association, and a signed-in client to write them:
// some of the server's rules need a real session, which the CLI identity of lib.mjs does not have.
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

export const CLUB = "clube-de-petanca";
export const EVENT = {
  title: "Torneio de Petanca dos Reis",
  slug: "torneio-de-petanca-dos-reis",
  date: "2027-01-03T09:30",
  location: "Campo de jogos",
  description: "<p>Dupletes, cinco jogos para todos e fase final com as oito melhores. Almoço no salão da sede.</p>",
};
export const RAFFLE = {
  title: "Cabaz dos Reis",
  slug: "cabaz-dos-reis",
  description: "O valor ajuda a comprar bolas novas para a escola de petanca.",
  ticketPrice: 1, firstNumber: 1, ticketCount: 100, drawDate: "2027-01-03T17:00",
  prizes: [{ name: "Cabaz com produtos da terra" }, { name: "Almoço para duas pessoas" }, { name: "Conjunto de bolas de petanca" }],
};
export const HELPER = { name: "Helena Dias", email: "helena.dias@acrvilanova.example" };

// Eleven pairs signed up at the counter; the twelfth signs up on screen
export const PAIRS = [
  ["Os do Largo", "Manuel Ferreira", "Rosa Almeida"], ["Bola na Mão", "António Costa", "Luísa Martins"],
  ["Trinca Ferro", "Fernando Gomes", "Isabel Rocha"], ["As Andorinhas", "Joaquim Santos", "Graça Nunes"],
  ["Ponto Certo", "Carlos Lopes", "Amélia Dias"], ["Os Vizinhos", "Pedro Vaz", "Lurdes Reis"],
  ["Boa Pontaria", "Nuno Matos", "Sílvia Neves"], ["Ribeira Velha", "Jorge Faria", "Paula Brito"],
  ["Dupla Calma", "Vítor Leal", "Dulce Ramos"], ["Quase Lá", "Mário Antunes", "Alice Pires"],
  ["Os Reguilas", "Hugo Marques", "Inês Tavares"],
];
export const GUEST = { name: "Teresa Moura", email: "teresa.moura@acrvilanova.example", phone: "910 000 000", team: "Terra Batida", mate: "Rui Pinto" };
const BUYERS = ["Manuel Ferreira", "Rosa Almeida", "António Costa", "Luísa Martins", "Fernando Gomes", "Isabel Rocha", "Joaquim Santos", "Graça Nunes"];

const fn = (path) => { const [m, f] = path.split(":"); return anyApi[m][f]; };
let session;
/** One signed-in client per run: `q` for queries, `m` for mutations. */
export function admin() {
  session ??= (async () => {
    const url = process.env.CP_CONVEX_URL;
    if (!url) throw new Error("Set CP_CONVEX_URL to the demo deployment (https://….convex.cloud).");
    const http = new ConvexHttpClient(url);
    const params = { email: process.env.CP_EMAIL ?? "direcao@acrvilanova.pt", password: process.env.CP_PASSWORD, flow: "signIn" };
    http.setAuth((await http.action(anyApi.auth.signIn, { provider: "password", params })).tokens.token);
    return { q: (p, a = {}) => http.query(fn(p), a), m: (p, a = {}) => http.mutation(fn(p), a) };
  })();
  return session;
}

/** Deletes only what this film creates, by exact name. */
export async function reset() {
  const a = await admin();
  for (const e of await a.q("events:listAll")) if (e.slug === EVENT.slug) await a.m("events:remove", { id: e._id });
  for (const r of await a.q("raffles:list")) if (r.title === RAFFLE.title) await a.m("raffles:remove", { id: r._id, discardTickets: true, reason: "Limpeza da demonstração" });
  await removeHelper();
}
export async function removeHelper() {
  const a = await admin();
  for (const u of await a.q("access:list")) if (u.email === HELPER.email) await a.m("access:remove", { userId: u.id ?? u._id });
}

/** Stores a picture like the backoffice does; it leaves the storage with the event that uses it. */
async function upload(jpeg) {
  const a = await admin();
  const res = await fetch(await a.m("files:generateUploadUrl"), { method: "POST", headers: { "content-type": "image/jpeg" }, body: jpeg });
  return a.m("files:getUrl", { storageId: (await res.json()).storageId });
}
export async function createEvent(picture) {
  const a = await admin();
  const club = (await a.q("clubs:listAll")).find((c) => c.slug === CLUB);
  const category = (await a.q("categories:list")).find((c) => c.name === "Desporto");
  await a.m("events:create", {
    ...EVENT, categoryId: category._id, clubId: club._id, externalImage: await upload(picture),
    status: "published", registrationOpen: true, allowGuestRegistration: true, currentParticipants: 0, maxParticipants: 16,
    isTournament: true, tournamentType: "Petanca", teamSize: 2, entryPrice: 10,
  });
}
export async function eventId() {
  return (await (await admin()).q("events:listAll")).find((e) => e.slug === EVENT.slug)._id;
}
export async function signUpPairs() {
  const a = await admin(), id = await eventId();
  if ((await a.q("registrations:list", { eventId: id })).length >= PAIRS.length) return;
  for (const [teamName, name, mate] of PAIRS) await a.m("registrations:addByAdmin", { eventId: id, name, teamName, teamMembers: [mate] });
}
export async function tournament() {
  return (await admin()).q("tournaments:forEvent", { eventId: await eventId() });
}

/** Fixed, varied scores, so the film tells the same day each time. The favourites tend to win. */
const LOST = [7, 4, 11, 9, 2, 6, 8, 5, 10, 3, 12, 1];
async function playOpen(round = Infinity) {
  const a = await admin(), t = await tournament();
  let n = 0;
  for (const m of t.matches.filter((m) => m.status === "scheduled" && m.teamA && m.teamB && m.round <= round)) {
    const lost = Math.min(LOST[(m.round * 5 + m.slot * 3 + n) % 12], target(t, m) - 1), aWins = String(m.teamA) < String(m.teamB);
    await a.m("tournamentMatches:recordResult", { id: m._id, scoreA: aWins ? target(t, m) : lost, scoreB: aWins ? lost : target(t, m) });
    n++;
  }
  return n;
}
const target = (t, m) => (m.stage === "league" ? 13 : 11);

/** Plays and draws up to a round, until the predicate says stop, or to the end. */
export async function advance({ until = () => false, round } = {}) {
  const a = await admin();
  for (let i = 0; i < 30; i++) {
    const t = await tournament();
    if (until(t)) return;
    if (await playOpen(round)) continue;
    if (round && t.matches.some((m) => m.round > round || (m.round === round && m.status === "played"))) return;
    let moved = false;
    for (const f of ["drawNextRound", "startKnockout", "drawKnockoutRound"]) {
      try { await a.m(`tournamentMatches:${f}`, { tournamentId: t.tournament._id }); moved = true; break; } catch { /* not the next step yet */ }
    }
    if (!moved) return;
  }
}

export async function createRaffle() {
  const a = await admin();
  const { slug, ...fields } = RAFFLE;
  const club = (await a.q("clubs:listAll")).find((c) => c.slug === CLUB);
  const id = await a.m("raffles:create", { slug, fields: { ...fields, clubId: club._id } });
  await a.m("raffles:setStatus", { id, status: "open" });
  const taken = [3, 4, 8, 11, 12, 13, 19, 20, 22, 25, 26, 31, 32, 33, 38, 40, 41, 42, 45, 47, 50];
  for (const [i, buyerName] of BUYERS.slice(0, 7).entries()) {
    await a.m("raffleTickets:sell", { raffleId: id, pick: { kind: "numbers", numbers: taken.slice(i * 3, i * 3 + 3) }, buyerName, paid: i !== 4 });
  }
}
export async function raffle() {
  const a = await admin();
  const row = (await a.q("raffles:list")).find((r) => r.title === RAFFLE.title);
  return a.q("raffles:get", { id: row._id });
}
export async function sellMore() {
  const a = await admin(), r = await raffle();
  for (const [i, buyerName] of BUYERS.entries()) await a.m("raffleTickets:sell", { raffleId: r._id, pick: { kind: "random", count: 6 }, buyerName, paid: i !== 5 });
}

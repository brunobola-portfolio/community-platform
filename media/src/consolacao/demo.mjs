// The tournament this film follows, on the demo association: sixteen pairs from four fictional clubs,
// pools of four, main bracket, consolation and complementary. Writes with the petanca film's client.
import { admin, CLUB } from "../petanca/demo.mjs";

export { admin };
export const EVENT = { title: "Torneio Aberto de Petanca", slug: "torneio-aberto-de-petanca", date: "2027-03-06T09:00", location: "Campo de jogos",
  description: "<p>Dupletes, com equipas de quatro clubes. Séries de 4, quadro principal, consolação e complementar.</p>" };
export const MELEE = { title: "Petanca de Domingo", slug: "petanca-de-domingo", date: "2027-03-14T15:00", location: "Campo de jogos",
  description: "<p>Venha sozinho: os pares sorteiam-se na hora.</p>" };
const TEAMS = ["Os do Largo", "Bola na Mão", "Trinca Ferro", "As Andorinhas", "Ponto Certo", "Terra Batida", "Os Vizinhos", "Boa Pontaria", "Ribeira Velha", "Dupla Calma", "Quase Lá", "Os Reguilas", "Cochonete", "Vale do Rio", "Os Teimosos", "Mão Certa"];
const FIRST = "Manuel Rosa António Luísa Fernando Isabel Joaquim Graça Carlos Helena Rui Teresa Pedro Lurdes Nuno Sílvia Jorge Paula Vítor Dulce Mário Alice Hugo Inês Amílcar Célia Duarte Olga Raul Sónia Tomás Vera".split(" ");
const LAST = "Ferreira Almeida Costa Martins Gomes Rocha Santos Nunes Lopes Dias Pinto Moura Vaz Reis Matos Neves".split(" ");
const CLUBS = ["Vila Nova", "Ribeira", "Monte Alto", "Casal Novo"];
const person = (i) => `${FIRST[i % 32]} ${LAST[(i * 5 + 3) % 16]}`;

const eventOf = async (slug) => (await (await admin()).q("events:listAll")).find((e) => e.slug === slug);
export async function view(slug = EVENT.slug) {
  return (await admin()).q("tournaments:forEvent", { eventId: (await eventOf(slug))._id });
}
/** Deletes only what this film creates, by exact address. */
export async function reset() {
  const a = await admin();
  for (const e of await a.q("events:listAll")) if (e.slug === EVENT.slug || e.slug === MELEE.slug) await a.m("events:remove", { id: e._id });
}
async function createEvent(event, max) {
  const a = await admin();
  const club = (await a.q("clubs:listAll")).find((c) => c.slug === CLUB), category = (await a.q("categories:list")).find((c) => c.name === "Desporto");
  return a.m("events:create", { ...event, categoryId: category._id, clubId: club._id, status: "published", registrationOpen: false, allowGuestRegistration: true,
    currentParticipants: 0, maxParticipants: max, isTournament: true, tournamentType: "Petanca", teamSize: 2, entryPrice: 10 });
}
export const createEvents = async () => { await createEvent(EVENT, 16); await createEvent(MELEE, 12); };
export async function fillTeams() {
  const a = await admin(), { _id: id, scoring } = (await view()).tournament;
  await a.m("tournaments:updateSettings", { id, showPlayers: true, scoring: { ...scoring, targetScoreBarrage: 11 } });
  for (const [i, name] of TEAMS.entries()) await a.m("tournamentTeams:add", { tournamentId: id, name, players: [person(i * 2), person(i * 2 + 1)], club: CLUBS[i % 4], paid: true });
}
export async function fillMelee() {
  const a = await admin(), id = await a.m("tournaments:create", { eventId: (await eventOf(MELEE.slug))._id, preset: "petanca", tables: 4 });
  for (let i = 0; i < 12; i++) await a.m("tournamentTeams:add", { tournamentId: id, name: person(i * 2 + (i % 2)), players: [person(i * 2 + (i % 2))], paid: true });
}
/** The same scores every time; one result in four goes against the favourite. */
const LOST = [7, 4, 11, 9, 2, 6, 8, 5, 10, 3, 12, 1];
export async function play({ stages, round = Infinity } = {}) {
  const a = await admin();
  let n = 0;
  for (;;) {
    const t = await view(), code = (id) => t.teams.find((x) => x._id === id).code;
    const open = t.matches.filter((m) => m.status === "scheduled" && m.teamA && m.teamB && m.round <= round && (!stages || stages.includes(m.stage)));
    if (!open.length) return;
    for (const m of open) {
      const top = m.stage === "group" && m.round === 3 ? 11 : 13, low = Math.min(LOST[n++ % 12], top - 1), first = (code(m.teamA) < code(m.teamB)) !== (n % 4 === 0);
      await a.m("tournamentMatches:recordResult", { id: m._id, scoreA: first ? top : low, scoreB: first ? low : top });
    }
  }
}
export async function step(name, extra = {}) {
  const a = await admin();
  return a.m(`tournamentMatches:${name}`, { tournamentId: (await view()).tournament._id, ...extra });
}
export async function finish() {
  const a = await admin();
  await a.m("tournaments:setFinished", { id: (await view()).tournament._id, finished: true });
}

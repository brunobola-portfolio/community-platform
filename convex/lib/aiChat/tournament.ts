/** The public tournament page in a few lines: state, table, next matches, podium. */

import { currentRound, isPending, podium, progress, publicPhase, roundsOf, sideResults, tables, teamIndex, type PodiumPlace, type ViewMatch, type ViewTeam, type ViewTournament } from "../../../utils/tournamentView";
import { howToPlay } from "../../../utils/tournamentHowTo";
import { poolName } from "../../../utils/tournamentText";
import { eventDateText } from "./dates";
import { compact, eventPath, plain, tournamentPath } from "./shape";

const PHASE = { setup: "ainda sem sorteio", drawn: "sorteio feito, por começar", live: "a decorrer", finished: "terminado" } as const;
const MAX_ROWS = 16;
const MAX_MATCHES = 12;

/** What tournamentPublic.byEventSlug returns; that query already hides what the board chose to hide. */
export interface PublicTournament {
  event: { title: string; slug: string; date: string; modality?: string };
  tournament: ViewTournament | null;
  teams?: ViewTeam[];
  matches?: ViewMatch[];
}

function matchText(match: ViewMatch, nameOf: (id?: string) => string): string {
  const table = match.table ? ` (mesa/campo ${match.table})` : "";
  const score = match.scoreA !== undefined && match.scoreB !== undefined ? ` ${match.scoreA}–${match.scoreB} ` : " contra ";
  return `${nameOf(match.teamA)}${score}${nameOf(match.teamB)}${table}`;
}

export function tournamentSummary(data: PublicTournament) {
  const { event, tournament, teams = [], matches = [] } = data;
  const base = { torneio: plain(event.title, 120), modalidade: event.modality, quando: eventDateText(event.date), evento: eventPath(event.slug) };
  if (!tournament) return compact({ ...base, estado: "resultados não publicados no site" });
  const byId = teamIndex(teams);
  const nameOf = (id?: string) => plain(id ? byId.get(id)?.name : undefined, 60) || "por definir";
  const done = progress(matches);
  const round = currentRound(roundsOf(matches, teams));
  const finished = tournament.status === "finished";
  const placeText = ({ team: t, place }: PodiumPlace) => `${place}.º ${plain(t.name, 60)}${t.players.length ? ` (${plain(t.players.join(", "), 120)})` : ""}`;
  return compact({
    ...base,
    pagina: tournamentPath(event.slug),
    estado: PHASE[publicPhase(tournament.status, done.played)],
    equipas: teams.length || undefined,
    jogos: done.total ? `${done.played} de ${done.total} jogados` : undefined,
    como_se_joga: howToPlay(tournament).map(({ title, text }) => `${title}: ${text}`),
    podio: podium(tournament, teams, matches).map(placeText),
    outros_quadros: sideResults(teams, matches).map(({ label, places }) => ({ quadro: label, lugares: places.map(placeText) })),
    classificacao: tables(tournament, teams, matches).map((t) => compact({
      grupo: t.group && poolName(tournament, t.group),
      lugares: t.rows.slice(0, MAX_ROWS).map((r) => `${r.rank}.º ${plain(r.name, 60)}: ${r.points} pontos, ${r.played} jogos, ${r.won} vitórias`),
    })),
    ronda_atual: finished ? undefined : round?.label,
    proximos_jogos: finished ? undefined : round?.matches.filter(isPending).slice(0, MAX_MATCHES).map((m) => matchText(m, nameOf)),
    ultimos_resultados: matches.filter((m) => m.status === "played").slice(-6).map((m) => matchText(m, nameOf)),
  });
}

import { drawFinalIfReady, drawFirst, drawKnockoutRound, drawNextRound, drawSideBracket, startKnockout, type DrawOptions } from '../../convex/lib/tournament/draw';
import { recordResult } from '../../convex/lib/tournament/engine';
import { isPending, type MatchState, type TournamentState } from '../../convex/lib/tournament/model';
import { cutoffTies } from '../../convex/lib/tournament/qualify';
import { tournamentTables } from '../../convex/lib/tournament/tables';
import { setWithdrawn } from '../../convex/lib/tournament/withdrawal';
import { phaseOf } from '../../convex/lib/tournament/phase';
import { findPreset, presetRules, matchTarget, needsWinner, type FormatRules } from '../../convex/lib/tournament/rules';
import { teamCode } from '../../convex/lib/tournament/schedule';

/** A repeatable source of chance (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const names = (n: number) => Array.from({ length: n }, (_, i) => teamCode(i));

export function rulesOf(preset: string, extra: Partial<FormatRules> = {}): FormatRules {
  return { ...presetRules(findPreset(preset)), ...extra };
}

export function newState(rules: FormatRules, n: number, clubs: (string | undefined)[] = []): TournamentState {
  return { rules, teams: names(n).map((id, i) => ({ _id: id, name: `Equipa ${id}`, club: clubs[i] })), matches: [] };
}

export function drawn(rules: FormatRules, n: number, random: () => number, options: Partial<DrawOptions> = {}, clubs: (string | undefined)[] = []): TournamentState {
  const state = newState(rules, n, clubs);
  drawFirst(state, state.teams.map((t) => t._id), { random: true, ...options }, random);
  return state;
}

/** A believable result for a match, drawn when the rules allow it. */
export function anyResult(rules: FormatRules, match: MatchState, random: () => number) {
  const target = matchTarget(rules.scoring, match);
  if (rules.scoring.fixedTotal !== undefined) {
    const scoreA = Math.floor(random() * (rules.scoring.fixedTotal / 2));
    return { scoreA, scoreB: rules.scoring.fixedTotal - scoreA };
  }
  const high = target ?? 1 + Math.floor(random() * 6);
  const low = Math.floor(random() * high);
  if (target === undefined && rules.scoring.allowDraws && !needsWinner(rules, match.stage) && random() < 0.2) return { scoreA: low, scoreB: low };
  return random() < 0.5 ? { scoreA: high, scoreB: low } : { scoreA: low, scoreB: high };
}

/** The choice a board would make of the teams level across the last place: the last ones listed. */
export const anyPicks = (state: TournamentState) => cutoffTies(state.rules, tournamentTables(state.rules, state.teams, state.matches)).flatMap((t) => t.teams.slice(-t.places).map((x) => x.teamId));

export function play(state: TournamentState, match: MatchState, random: () => number) {
  recordResult(state, match._id, anyResult(state.rules, match, random));
  drawFinalIfReady(state, random);
}

export interface SimOptions {
  /** Chance that a team leaves after each match. */
  leave?: number;
  onStep?: (state: TournamentState) => void;
}

/** Plays a drawn tournament until nothing is left to play or to draw. */
export function playAll(state: TournamentState, random: () => number, { leave = 0, onStep }: SimOptions = {}): TournamentState {
  for (let guard = 0; guard < 5000; guard++) {
    onStep?.(state);
    const playable = state.matches.filter((m) => isPending(m) && m.teamA && m.teamB);
    if (playable.length) {
      play(state, playable[Math.floor(random() * playable.length)], random);
      const inside = state.teams.filter((t) => !t.withdrawn);
      if (leave && inside.length > 2 && random() < leave) {
        setWithdrawn(state, inside[Math.floor(random() * inside.length)]._id, true);
        drawFinalIfReady(state, random);
      }
      continue;
    }
    const phase = phaseOf(state);
    const draw = phase.draws[0];
    if (!draw) {
      if (!phase.canFinish) throw new Error(`stuck with ${phase.pending} matches nobody can play`);
      return state;
    }
    if (draw.kind === 'round') drawNextRound(state, random);
    else if (draw.kind === 'knockout') startKnockout(state, random, anyPicks(state));
    else if (draw.kind === 'knockoutRound') drawKnockoutRound(state, random);
    else drawSideBracket(state, draw.kind, random);
  }
  throw new Error('never ended');
}

/** The given team wins its match; every other one is won by side A. */
export const win = (state: TournamentState, m: MatchState, winner = m.teamA, low = 5) => {
  const high = m.stage === 'league' || m.stage === 'group' ? state.rules.scoring.targetScore : state.rules.scoring.targetScoreKnockout;
  return recordResult(state, m._id, winner === m.teamA ? { scoreA: high ?? 3, scoreB: low } : { scoreA: low, scoreB: high ?? 3 });
};

/** Drawn in the order of the list, so a test knows who meets whom. */
export const ordered = (preset: string, n: number, extra = {}) => drawn(rulesOf(preset, extra), n, seeded(1), { random: false });

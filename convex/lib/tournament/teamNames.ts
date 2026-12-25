import { validateMaxLength } from "../validation";
import { MAX_TEAM_PLAYERS } from "./rules";

/**
 * Names of teams and players, shared by the tournament modules and by the
 * registration editor, so a team looks the same however it was written.
 */

export function cleanPlayers(players: string[]): string[] {
    const out = players.map((p) => p.trim()).filter(Boolean).slice(0, MAX_TEAM_PLAYERS);
    for (const p of out) validateMaxLength(p, "nome do jogador", 100);
    return out;
}

/** The name the system gives a team nobody named: first names ("Ana & Rui"), else "Equipa C". */
export function autoTeamName(players: string[], code: string): string {
    const firsts = players.map((p) => p.trim().split(/\s+/)[0]).filter(Boolean);
    return firsts.length ? firsts.join(" & ") : `Equipa ${code}`;
}

export function cleanTeamName(name: string, players: string[], code: string): string {
    const trimmed = name.trim();
    validateMaxLength(trimmed, "nome da equipa", 80);
    return trimmed || autoTeamName(players, code);
}

/** True when the stored name is the one the system made from these players. */
export function isAutoName(name: string, players: string[], code: string): boolean {
    return name === autoTeamName(players, code);
}

/** "Ana  Silva", "ana silva" and "Âna Silva" are the same person for a duplicate check. */
export function playerKey(name: string): string {
    return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** The name the public reads: one that names a player gives way to the letter while players are hidden. */
export function publicTeamName(team: { name: string; players: string[]; code: string }, showPlayers: boolean): string {
    if (showPlayers) return team.name;
    const naming = isAutoName(team.name, team.players, team.code) || team.players.some((p) => playerKey(p) === playerKey(team.name));
    return naming ? `Equipa ${team.code}` : team.name;
}

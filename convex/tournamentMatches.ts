import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireAdmin } from "./lib/auth";
import { resultError, resultSide } from "./lib/tournament/rules";
import { MAX_MATCHES, assignTables, groupName, groupsError, roundRobin, roundRobinMatchCount, shuffle, splitIntoGroups } from "./lib/tournament/schedule";
import { buildBracket, seedFromGroups } from "./lib/tournament/bracket";
import { computeStandings } from "./lib/tournament/standings";
import { getTournament, hasKnockout, matchesOf, propagate, teamsOf, touch, type Match, type Team, type Tournament } from "./lib/tournament/store";

/**
 * The draw and the results. Generating is only allowed on an empty schedule
 * and resetting asks for an explicit yes when results would be lost — the old
 * spreadsheet app wiped a whole afternoon of scores with one button.
 */

type TeamId = Id<"tournamentTeams">;

function seededOrder(teams: Team[], random: boolean): Team[] {
    if (random) return shuffle(teams);
    return [...teams].sort((a, b) => (a.seed ?? 999) - (b.seed ?? 999) || a.createdAt - b.createdAt);
}

async function insertKnockout(ctx: MutationCtx, tournament: Tournament, seeded: TeamId[]) {
    const now = Date.now();
    const bracket = buildBracket(seeded, tournament.thirdPlace);
    const firstRoundTables = assignTables(bracket.filter((m) => m.round === 1 && !m.bye).length, tournament.tables);
    let tableIndex = 0;
    for (const m of bracket) {
        const playable = m.round === 1 && !m.bye;
        await ctx.db.insert("tournamentMatches", {
            tournamentId: tournament._id,
            stage: "knockout",
            round: m.round,
            slot: m.slot,
            table: playable ? firstRoundTables[tableIndex++] : undefined,
            teamA: m.teamA as TeamId | undefined,
            teamB: m.teamB as TeamId | undefined,
            winner: m.bye ? ((m.teamA ?? m.teamB) as TeamId | undefined) : undefined,
            status: m.bye ? "bye" : "scheduled",
            thirdPlace: m.thirdPlace || undefined,
            updatedAt: now,
        });
    }
}

async function insertRoundRobin(ctx: MutationCtx, tournament: Tournament, groups: { name?: string; ids: TeamId[] }[]) {
    const now = Date.now();
    const perGroup = groups.map((g) => ({ name: g.name, rounds: roundRobin(g.ids, tournament.legs === 2 ? 2 : 1) }));
    const roundTotal = Math.max(0, ...perGroup.map((g) => g.rounds.length));
    for (let r = 0; r < roundTotal; r++) {
        const pairs = perGroup.flatMap((g) => (g.rounds[r]?.pairs ?? []).map((p) => ({ ...p, group: g.name })));
        const tables = assignTables(pairs.length, tournament.tables);
        for (let i = 0; i < pairs.length; i++) {
            await ctx.db.insert("tournamentMatches", {
                tournamentId: tournament._id,
                stage: pairs[i].group ? "group" : "league",
                round: r + 1,
                group: pairs[i].group,
                slot: i,
                table: tables[i],
                teamA: pairs[i].a as TeamId,
                teamB: pairs[i].b as TeamId,
                status: "scheduled",
                updatedAt: now,
            });
        }
    }
}

/** Group results are what the final stage was seeded from; once it exists they stay put. */
async function assertGroupsOpen(ctx: MutationCtx, match: Match) {
    if (hasKnockout(await matchesOf(ctx, match.tournamentId, "knockout"))) {
        throw new ConvexError("A fase final já foi gerada a partir destes resultados. Para os mudar, refaça o sorteio.");
    }
}

/** Draws the matches. "random" shuffles the teams; otherwise the seed order is kept. */
export const generate = mutation({
    args: { tournamentId: v.id("tournaments"), random: v.boolean() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const tournament = await getTournament(ctx, args.tournamentId);
        if (tournament.status !== "setup" || (await matchesOf(ctx, tournament._id)).length) {
            throw new ConvexError("O sorteio já foi feito. Para o repetir, use «Refazer sorteio».");
        }
        const teams = (await teamsOf(ctx, tournament._id)).filter((t) => !t.withdrawn);
        if (teams.length < 2) throw new ConvexError("São precisas pelo menos 2 equipas para sortear os jogos.");
        const order = seededOrder(teams, args.random);
        const ids = order.map((t) => t._id);
        if (tournament.format !== "knockout") {
            const count = roundRobinMatchCount(teams.length, tournament.format === "groups" ? tournament.groupCount ?? 2 : 1, tournament.legs);
            if (count > MAX_MATCHES) throw new ConvexError(`Este sorteio daria ${count} jogos (máximo ${MAX_MATCHES}). Use mais grupos ou uma eliminatória.`);
        }
        if (tournament.format === "league") {
            await insertRoundRobin(ctx, tournament, [{ ids }]);
        } else if (tournament.format === "groups") {
            const groupCount = tournament.groupCount ?? 2;
            const problem = groupsError(teams.length, groupCount, tournament.qualifiersPerGroup ?? 2);
            if (problem) throw new ConvexError(problem);
            const groups = splitIntoGroups(ids, groupCount).map((g, i) => ({ name: groupName(i), ids: g }));
            for (const g of groups) for (const id of g.ids) await ctx.db.patch(id, { group: g.name });
            await insertRoundRobin(ctx, tournament, groups);
        } else {
            await insertKnockout(ctx, tournament, ids);
        }
        await ctx.db.patch(tournament._id, { status: "running", updatedAt: Date.now() });
    },
});

/** Deletes every match and goes back to setup. With results, only after an explicit yes. */
export const reset = mutation({
    args: { tournamentId: v.id("tournaments"), discardResults: v.boolean() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const tournament = await getTournament(ctx, args.tournamentId);
        const matches = await matchesOf(ctx, tournament._id);
        const results = matches.filter((m) => m.status === "played").length;
        if (results && !args.discardResults) throw new ConvexError(`Há ${results} ${results === 1 ? "resultado lançado" : "resultados lançados"}. Confirme que os quer apagar.`);
        for (const m of matches) await ctx.db.delete(m._id);
        for (const t of await teamsOf(ctx, tournament._id)) {
            if (t.group || t.withdrawn) await ctx.db.patch(t._id, { group: undefined, withdrawn: undefined });
        }
        await ctx.db.patch(tournament._id, { status: "setup", updatedAt: Date.now() });
        return results;
    },
});

/** Records or corrects a result. A knockout winner moves on to the next round at once. */
export const recordResult = mutation({
    args: { id: v.id("tournamentMatches"), scoreA: v.number(), scoreB: v.number(), winner: v.optional(v.union(v.literal("A"), v.literal("B"))) },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const match = await ctx.db.get(args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        const tournament = await getTournament(ctx, match.tournamentId);
        if (tournament.status === "finished") throw new ConvexError("O torneio está terminado. Carregue em «Reabrir» para corrigir.");
        if (match.status === "bye" || match.status === "void") throw new ConvexError("Este jogo não se disputa (folga, desistência ou «Não se joga»).");
        if (!match.teamA || !match.teamB) throw new ConvexError("Ainda não se sabe quem joga este jogo.");
        const knockout = match.stage === "knockout";
        if (!knockout) await assertGroupsOpen(ctx, match);
        const problem = resultError(tournament.scoring, args, knockout);
        if (problem) throw new ConvexError(problem);
        const side = resultSide(args);
        const winner = side === "A" ? match.teamA : side === "B" ? match.teamB : undefined;
        if (knockout) {
            const loser = winner === match.teamA ? match.teamB : match.teamA;
            if (winner !== match.winner || match.status !== "played") {
                await propagate(ctx, await matchesOf(ctx, tournament._id, "knockout"), match, winner, loser);
            }
        }
        await ctx.db.patch(args.id, {
            scoreA: args.scoreA,
            scoreB: args.scoreB,
            winner: knockout ? winner : undefined,
            status: "played",
            updatedAt: Date.now(),
        });
        await touch(ctx, tournament);
    },
});

/** Takes a result back; a knockout result whose next match was already played is refused. */
export const clearResult = mutation({
    args: { id: v.id("tournamentMatches") },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const match = await ctx.db.get(args.id);
        if (!match || match.status !== "played") return;
        const tournament = await getTournament(ctx, match.tournamentId);
        if (tournament.status === "finished") throw new ConvexError("O torneio está terminado. Carregue em «Reabrir» para corrigir.");
        if (match.stage !== "knockout") await assertGroupsOpen(ctx, match);
        if (match.stage === "knockout") await propagate(ctx, await matchesOf(ctx, tournament._id, "knockout"), match, undefined, undefined);
        await ctx.db.patch(args.id, { scoreA: undefined, scoreB: undefined, winner: undefined, status: "scheduled", updatedAt: Date.now() });
        await touch(ctx, tournament);
    },
});

/**
 * "Não se joga": a league or group match that will not take place counts for
 * nobody, so the tournament can still be finished. A knockout match always
 * needs a winner (a result or a withdrawal), so it cannot be skipped.
 */
export const setVoid = mutation({
    args: { id: v.id("tournamentMatches"), voided: v.boolean() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const match = await ctx.db.get(args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        const tournament = await getTournament(ctx, match.tournamentId);
        if (tournament.status === "finished") throw new ConvexError("O torneio está terminado. Carregue em «Reabrir» para corrigir.");
        if (match.stage === "knockout") throw new ConvexError("Um jogo da fase final precisa de um vencedor: lance o resultado ou registe a desistência.");
        await assertGroupsOpen(ctx, match);
        if (args.voided) {
            if (match.status !== "scheduled" && match.status !== "postponed") throw new ConvexError("Só um jogo por disputar pode ficar como «Não se joga».");
            await ctx.db.patch(args.id, { status: "void", updatedAt: Date.now() });
        } else {
            if (match.status !== "void") return;
            const teams = await Promise.all([match.teamA, match.teamB].map((t) => (t ? ctx.db.get(t) : null)));
            if (teams.some((t) => t?.withdrawn)) throw new ConvexError("Uma das equipas desistiu. Para repor o jogo, desfaça primeiro a desistência em Equipas.");
            await ctx.db.patch(args.id, { status: "scheduled", updatedAt: Date.now() });
        }
        await touch(ctx, tournament);
    },
});

/** "Jogo adiado": stays in the round, out of the way until it is played. */
export const setPostponed = mutation({
    args: { id: v.id("tournamentMatches"), postponed: v.boolean() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const match = await ctx.db.get(args.id);
        if (!match) throw new ConvexError("Jogo não encontrado.");
        if (match.status !== "scheduled" && match.status !== "postponed") throw new ConvexError("Só um jogo por disputar pode ser adiado.");
        await ctx.db.patch(args.id, { status: args.postponed ? "postponed" : "scheduled", updatedAt: Date.now() });
    },
});

export const setTable = mutation({
    args: { id: v.id("tournamentMatches"), table: v.number() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        if (!Number.isInteger(args.table) || args.table < 0 || args.table > 200) throw new ConvexError("A mesa vai de 1 a 200.");
        await ctx.db.patch(args.id, { table: args.table || undefined, updatedAt: Date.now() });
    },
});

/** Groups are over: the top teams of each group go to the knockout bracket. */
export const startKnockout = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const tournament = await getTournament(ctx, args.tournamentId);
        if (tournament.format !== "groups") throw new ConvexError("Este torneio não tem fase de grupos.");
        if (tournament.status !== "running") throw new ConvexError("Reabra o torneio antes de gerar a fase final.");
        const matches = await matchesOf(ctx, tournament._id);
        if (matches.some((m) => m.stage === "knockout")) throw new ConvexError("A fase final já foi gerada.");
        const pending = matches.filter((m) => m.status === "scheduled" || m.status === "postponed").length;
        if (pending) throw new ConvexError(`Ainda ${pending === 1 ? "falta 1 jogo" : `faltam ${pending} jogos`} da fase de grupos.`);
        const teams = await teamsOf(ctx, tournament._id);
        const names = [...new Set(teams.map((t) => t.group).filter((g): g is string => Boolean(g)))].sort();
        const qualifiers = tournament.qualifiersPerGroup ?? 2;
        const ties: string[] = [];
        const tables = names.map((g) => {
            const groupTeams = teams.filter((t) => t.group === g).map((t) => ({ id: t._id as string, name: t.name, withdrawn: t.withdrawn }));
            const rows = computeStandings(groupTeams, matches.filter((m) => m.group === g), tournament.scoring).filter((r) => !r.withdrawn);
            // Level on every criterion across the qualifying line: the board should know the name decided it
            const [inside, outside] = [rows[qualifiers - 1], rows[qualifiers]];
            if (inside && outside && inside.rank === outside.rank) ties.push(`Grupo ${g}: ${inside.name} e ${outside.name}`);
            return rows.map((r) => r.teamId);
        });
        const seeded = seedFromGroups(tables, qualifiers) as TeamId[];
        if (seeded.length < 2) throw new ConvexError("Não há equipas apuradas suficientes para a fase final.");
        await insertKnockout(ctx, tournament, seeded);
        await touch(ctx, tournament);
        return { count: seeded.length, ties };
    },
});


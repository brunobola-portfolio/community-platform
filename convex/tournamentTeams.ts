import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireAdmin } from "./lib/auth";
import { validateMaxLength } from "./lib/validation";
import { MAX_TEAMS } from "./lib/tournament/rules";
import { cleanPlayers, cleanTeamName as cleanName, isAutoName } from "./lib/tournament/teamNames";
import { nextFreeCode } from "./lib/tournament/schedule";
import { assertSetup, getTournament, hasKnockout, matchesOf, settleWalkover, teamsOf, touch, type Tournament } from "./lib/tournament/store";

/**
 * Teams of a tournament: brought in from the event's confirmed registrations
 * in one click, or written down by hand for whoever turns up at the door.
 */

async function assertRoom(ctx: MutationCtx, tournament: Tournament, adding: number) {
    const count = (await teamsOf(ctx, tournament._id)).length;
    if (count + adding > MAX_TEAMS) throw new ConvexError(`Um torneio tem no máximo ${MAX_TEAMS} equipas.`);
}

/**
 * Adds every confirmed registration of the event that is not a team yet.
 * Running it twice adds nothing twice, so the board can press it again after
 * confirming late registrations.
 */
export const importRegistrations = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const tournament = await getTournament(ctx, args.tournamentId);
        assertSetup(tournament, "Importar inscrições");
        const registrations = await ctx.db
            .query("registrations")
            .withIndex("by_event", (q) => q.eq("eventId", tournament.eventId))
            .collect();
        const teams = await teamsOf(ctx, tournament._id);
        const linked = new Set(teams.map((t) => t.registrationId).filter(Boolean));
        const fresh = registrations
            .filter((r) => r.status === "confirmed" && !linked.has(r._id))
            .sort((a, b) => a.timestamp - b.timestamp);
        await assertRoom(ctx, tournament, fresh.length);
        const codes = teams.map((t) => t.code);
        for (const r of fresh) {
            const code = nextFreeCode(codes);
            codes.push(code);
            const players = cleanPlayers([r.name, ...(r.teamMembers ?? [])]);
            await ctx.db.insert("tournamentTeams", {
                tournamentId: tournament._id,
                code,
                name: cleanName(r.teamName ?? "", players, code),
                players,
                registrationId: r._id,
                phone: r.phone,
                paid: false,
                createdAt: Date.now(),
            });
        }
        const pending = registrations.filter((r) => r.status === "pending").length;
        await touch(ctx, tournament);
        return { added: fresh.length, pending };
    },
});

export const add = mutation({
    args: { tournamentId: v.id("tournaments"), name: v.string(), players: v.array(v.string()), phone: v.optional(v.string()), paid: v.optional(v.boolean()) },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const tournament = await getTournament(ctx, args.tournamentId);
        assertSetup(tournament, "Acrescentar equipas");
        await assertRoom(ctx, tournament, 1);
        const players = cleanPlayers(args.players);
        if (!players.length) throw new ConvexError("Escreva o nome de pelo menos um jogador.");
        if (args.phone) validateMaxLength(args.phone, "telemóvel", 40);
        const code = nextFreeCode((await teamsOf(ctx, tournament._id)).map((t) => t.code));
        const id = await ctx.db.insert("tournamentTeams", {
            tournamentId: tournament._id,
            code,
            name: cleanName(args.name, players, code),
            players,
            phone: args.phone?.trim() || undefined,
            paid: args.paid ?? false,
            createdAt: Date.now(),
        });
        await touch(ctx, tournament);
        return id;
    },
});

/** Name, players, phone, payment and seed can be fixed at any time; nothing here touches results. */
export const update = mutation({
    args: {
        id: v.id("tournamentTeams"),
        name: v.optional(v.string()),
        players: v.optional(v.array(v.string())),
        phone: v.optional(v.string()),
        paid: v.optional(v.boolean()),
        seed: v.optional(v.number()),
    },
    handler: async (ctx, { id, ...args }) => {
        await requireAdmin(ctx);
        const team = await ctx.db.get(id);
        if (!team) throw new ConvexError("Equipa não encontrada.");
        const players = args.players !== undefined ? cleanPlayers(args.players) : team.players;
        if (!players.length) throw new ConvexError("Escreva o nome de pelo menos um jogador.");
        if (args.phone) validateMaxLength(args.phone, "telemóvel", 40);
        if (args.seed !== undefined && (!Number.isInteger(args.seed) || args.seed < 0 || args.seed > 999)) throw new ConvexError("A posição de cabeça de série vai de 1 a 999.");
        // A name the system made from the players follows them when they change
        const wasAuto = isAutoName(team.name, team.players, team.code);
        const keepsAuto = args.name === undefined || args.name.trim() === team.name;
        const name = wasAuto && keepsAuto ? cleanName("", players, team.code) : args.name !== undefined ? cleanName(args.name, players, team.code) : undefined;
        await ctx.db.patch(id, {
            ...(name !== undefined ? { name } : {}),
            ...(args.players !== undefined ? { players } : {}),
            ...(args.phone !== undefined ? { phone: args.phone.trim() || undefined } : {}),
            ...(args.paid !== undefined ? { paid: args.paid } : {}),
            ...(args.seed !== undefined ? { seed: args.seed || undefined } : {}),
        });
    },
});

/** Removing is for mistakes before the draw; after it, a team that leaves withdraws. */
export const remove = mutation({
    args: { id: v.id("tournamentTeams") },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const team = await ctx.db.get(args.id);
        if (!team) return;
        const tournament = await getTournament(ctx, team.tournamentId);
        assertSetup(tournament, "Apagar equipas");
        await ctx.db.delete(args.id);
        await touch(ctx, tournament);
    },
});

/**
 * A team leaves mid-tournament. Its league and group matches still to play are
 * void (they count for nobody, the old results stay); in a knockout its
 * opponent goes through, now or as soon as the opponent is known. Coming back
 * restores the void league matches, until the final stage has been drawn.
 */
export const setWithdrawn = mutation({
    args: { id: v.id("tournamentTeams"), withdrawn: v.boolean() },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const team = await ctx.db.get(args.id);
        if (!team) throw new ConvexError("Equipa não encontrada.");
        const tournament = await getTournament(ctx, team.tournamentId);
        if (tournament.status === "setup") throw new ConvexError("Antes do sorteio, apague a equipa em vez de registar a desistência.");
        if (tournament.status === "finished") throw new ConvexError("O torneio está terminado. Carregue em «Reabrir» para corrigir.");
        const matches = await matchesOf(ctx, tournament._id);
        const mine = matches.filter((m) => m.teamA === args.id || m.teamB === args.id);
        const knockout = matches.filter((m) => m.stage === "knockout");
        const now = Date.now();
        if (!args.withdrawn && hasKnockout(matches) && mine.some((m) => m.status === "void")) {
            throw new ConvexError("A fase final já foi gerada a partir destes resultados: a equipa não pode voltar.");
        }
        // Marked first: the walkovers below look the team up to know who goes through
        await ctx.db.patch(args.id, { withdrawn: args.withdrawn || undefined });
        for (const m of mine) {
            if (args.withdrawn) {
                if (m.status !== "scheduled" && m.status !== "postponed") continue;
                if (m.stage === "knockout") await settleWalkover(ctx, knockout, m._id);
                else await ctx.db.patch(m._id, { status: "void", updatedAt: now });
            } else if (m.status === "void" && m.stage !== "knockout") {
                const other = await ctx.db.get((m.teamA === args.id ? m.teamB : m.teamA) as Id<"tournamentTeams">);
                if (!other?.withdrawn) await ctx.db.patch(m._id, { status: "scheduled", updatedAt: now });
            }
        }
        await touch(ctx, tournament);
    },
});

import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { dealTeams, isAlone, joinedTeam, partedTeam } from "./lib/tournament/melee";
import { nextFreeCode, teamCode } from "./lib/tournament/schedule";
import { autoTeamName, isAutoName } from "./lib/tournament/teamNames";
import { assertSetup, requireTournament, teamsOf, touch, type Tournament } from "./lib/tournament/store";

/** Drawing the partners of people who signed up alone ("à mêlée"), and taking that back. */

/** A, B, C… again without gaps; nothing is printed before the draw, so letters may still move. */
async function reletter(ctx: MutationCtx, tournament: Tournament) {
    const teams = (await teamsOf(ctx, tournament._id)).sort((a, b) => a.createdAt - b.createdAt || a.code.length - b.code.length || a.code.localeCompare(b.code));
    for (const [i, team] of teams.entries()) {
        const code = teamCode(i);
        if (team.code === code) continue;
        const auto = isAutoName(team.name, team.players, team.code);
        await ctx.db.patch(team._id, { code, ...(auto ? { name: autoTeamName(team.players, code) } : {}) });
    }
}

/** Puts everyone who is alone into teams at random. One team may be short of a player. */
export const formTeams = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertSetup(tournament, "Formar equipas à sorte");
        const alone = (await teamsOf(ctx, tournament._id)).filter((t) => isAlone(t, tournament.teamSize));
        if (alone.length < 2) throw new ConvexError("São precisas pelo menos duas pessoas sem parceiro.");
        const dealt = dealTeams(alone, tournament.teamSize, Math.random).filter((people) => people.length > 1);
        for (const [first, ...others] of dealt) {
            const team = joinedTeam([first, ...others]);
            await ctx.db.patch(first._id, {
                ...team,
                name: autoTeamName(team.players, first.code),
                registrationId: team.registrationId as Id<"registrations"> | undefined,
                melee: team.melee.map((m) => ({ ...m, registrationId: m.registrationId as Id<"registrations"> | undefined })),
                seed: undefined,
            });
            for (const other of others) await ctx.db.delete(other._id);
        }
        await reletter(ctx, tournament);
        await touch(ctx, tournament);
        const placed = dealt.reduce((sum, people) => sum + people.length, 0);
        const short = dealt.filter((people) => people.length < tournament.teamSize).length + (alone.length - placed);
        return { teams: dealt.length, short };
    },
});

/** Everybody on their own again, to draw a second time or to add who came late. */
export const undoTeams = mutation({
    args: { tournamentId: v.id("tournaments") },
    handler: async (ctx, args) => {
        const tournament = await requireTournament(ctx, args.tournamentId);
        assertSetup(tournament, "Desfazer as equipas");
        const teams = await teamsOf(ctx, tournament._id);
        const codes = teams.map((t) => t.code);
        let people = 0;
        for (const team of teams.filter((t) => t.melee)) {
            for (const [i, member] of partedTeam(team).entries()) {
                const code = i === 0 ? team.code : nextFreeCode(codes);
                if (i > 0) codes.push(code);
                const row = {
                    code,
                    name: autoTeamName([member.player], code),
                    players: [member.player],
                    registrationId: member.registrationId as Id<"registrations"> | undefined,
                    phone: member.phone,
                    club: member.club,
                    paid: member.paid,
                    createdAt: member.since ?? Date.now(),
                    melee: undefined,
                };
                if (i === 0) await ctx.db.patch(team._id, row);
                else await ctx.db.insert("tournamentTeams", { ...row, tournamentId: tournament._id });
                people++;
            }
        }
        await reletter(ctx, tournament);
        await touch(ctx, tournament);
        return people;
    },
});

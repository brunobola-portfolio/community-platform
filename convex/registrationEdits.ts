import { mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireAdmin } from "./lib/auth";
import { validateEmail, validateMaxLength } from "./lib/validation";
import { cleanAnswers, cleanTeam, normalizeEmail } from "./lib/registrationRules";
import { autoTeamName, cleanPlayers, isAutoName } from "./lib/tournament/teamNames";

type Answers = Record<string, string | number | boolean>;

/**
 * Only the answers sent change: an empty one is cleared, the rest keep their
 * type, and answers to questions the event no longer asks stay on record.
 */
function mergeAnswers(stored: Answers | undefined, cleaned: Answers | undefined, sent: Answers | undefined): Answers | undefined {
    const out: Answers = { ...(stored ?? {}) };
    for (const key of Object.keys(sent ?? {})) delete out[key];
    Object.assign(out, cleaned ?? {});
    return Object.keys(out).length ? out : undefined;
}

/**
 * The board corrects a registration: a misspelt partner, a phone number given
 * later, the email someone dictated wrong. Status and the event stay as they
 * are; a team already brought into the tournament gets the same players.
 */
export const updateByAdmin = mutation({
    args: {
        id: v.id("registrations"),
        name: v.string(),
        email: v.optional(v.string()),
        phone: v.optional(v.string()),
        teamName: v.optional(v.string()),
        teamMembers: v.optional(v.array(v.string())),
        customData: v.optional(v.record(v.string(), v.union(v.string(), v.number(), v.boolean()))),
    },
    handler: async (ctx, args) => {
        await requireAdmin(ctx);
        const row = await ctx.db.get(args.id);
        if (!row) throw new ConvexError("Inscrição não encontrada.");
        const event = await ctx.db.get(row.eventId);
        if (!event) throw new ConvexError("Evento não encontrado.");

        const name = args.name.trim();
        if (!name) throw new ConvexError("O nome é obrigatório.");
        validateMaxLength(name, "nome", 200);
        const email = normalizeEmail(args.email ?? "");
        if (email && !validateEmail(email)) throw new ConvexError("Formato de email inválido.");
        // A member's email is their account's; only registrations without an account change it
        if (row.userId && email !== row.email) throw new ConvexError("O email de um sócio com conta não se altera aqui.");
        if (email && email !== row.email) {
            const same = await ctx.db
                .query("registrations")
                .withIndex("by_event_email", (q) => q.eq("eventId", row.eventId).eq("email", email))
                .collect();
            if (same.some((r) => r._id !== row._id && r.status !== "cancelled")) throw new ConvexError("Já existe uma inscrição com este email para este evento.");
        }
        const phone = args.phone?.trim() || undefined;
        if (phone) validateMaxLength(phone, "telefone", 40);
        const team = cleanTeam(event, args.teamName, args.teamMembers, true);

        await ctx.db.patch(args.id, {
            name,
            email,
            phone,
            teamName: team.teamName,
            teamMembers: team.teamMembers,
            customData: mergeAnswers(row.customData, cleanAnswers(event, args.customData, true), args.customData),
        });

        const linked = await ctx.db
            .query("tournamentTeams")
            .withIndex("by_registration", (q) => q.eq("registrationId", args.id))
            .first();
        if (linked) {
            const players = cleanPlayers([name, ...(team.teamMembers ?? [])]);
            // The team's name follows the registration only where nobody renamed it in the tournament
            const followed = linked.name === row.teamName || isAutoName(linked.name, linked.players, linked.code);
            const nextName = followed ? team.teamName ?? autoTeamName(players, linked.code) : linked.name;
            await ctx.db.patch(linked._id, { players, phone, name: nextName });
        }
    },
});

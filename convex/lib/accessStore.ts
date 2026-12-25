import { ConvexError, v } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { getSessionUserId } from "./auth";
import { describeAccess, resolveAccess, roleChangeProblem, sameAccess, type AccessChoice, type ResolvedAccess } from "./accessRules";

/** Database side of account management, shared by the mutations and actions of convex/access.ts. */

export type ClubChoice = AccessChoice<Id<"clubs">>;
export type StoredAccess = ResolvedAccess<Id<"clubs">>;

/** `profile` and `clubIds` are optional so calls from before profiles existed keep working. */
export const accessArgs = {
    role: v.union(v.literal("admin"), v.literal("staff"), v.literal("user")),
    profile: v.optional(v.union(v.literal("direcao"), v.literal("eventos"), v.literal("comunicacao"), v.literal("tesouraria"))),
    clubIds: v.optional(v.array(v.id("clubs"))),
};

const CLI_NAME = "Linha de comandos";

/** The access to store for a choice, or an error the administrator can act on. */
export async function checkChoice(ctx: QueryCtx, choice: ClubChoice): Promise<StoredAccess> {
    const result = resolveAccess(choice);
    if ("problem" in result) throw new ConvexError(result.problem);
    for (const id of result.access.clubIds ?? []) {
        if (!(await ctx.db.get(id))) throw new ConvexError("Um dos clubes escolhidos já não existe. Escolha de novo.");
    }
    return result.access;
}

async function accessText(ctx: QueryCtx, subject: Pick<Doc<"users">, "role" | "profile" | "clubIds">): Promise<string> {
    if (subject.role !== "staff" || subject.clubIds === undefined) return describeAccess(subject);
    const clubs = await Promise.all(subject.clubIds.map((id) => ctx.db.get(id)));
    return describeAccess(subject, clubs.filter((c) => c !== null).map((c) => c.name));
}

const personOf = (user: Pick<Doc<"users">, "email" | "name">) => user.email ?? user.name ?? "conta sem email";

/** One line in the activity log. Written on the server: the browser cannot skip it, and no password reaches it. */
async function logAccess(ctx: MutationCtx, actorId: Id<"users"> | null, action: "create" | "update" | "delete", description: string) {
    const actor = actorId ? await ctx.db.get(actorId) : null;
    await ctx.db.insert("activityLogs", {
        action,
        target: "Acesso",
        description,
        user: actorId ? personOf(actor ?? {}) : CLI_NAME,
        timestamp: Date.now(),
    });
}

export async function adminCount(ctx: MutationCtx): Promise<number> {
    return (await ctx.db.query("users").withIndex("by_role", (q) => q.eq("role", "admin")).take(50)).length;
}

/** Changes what an account may do. `actorId` is null only for the operator's command line. */
export async function changeAccess(ctx: MutationCtx, actorId: Id<"users"> | null, targetId: Id<"users">, choice: ClubChoice): Promise<"updated" | "unchanged"> {
    const target = await ctx.db.get(targetId);
    if (!target) throw new ConvexError("Esta conta já não existe.");
    const next = await checkChoice(ctx, choice);
    if (sameAccess(target, next)) return "unchanged";
    const problem = roleChangeProblem({ actorId, targetId, targetRole: target.role, nextRole: next.role, adminCount: await adminCount(ctx) });
    if (problem) throw new ConvexError(problem);
    const before = await accessText(ctx, target);
    await ctx.db.patch(targetId, next);
    await logAccess(ctx, actorId, "update", `Acesso de ${personOf(target)} mudou de ${before} para ${await accessText(ctx, next)}`);
    return "updated";
}

export async function logNewAccount(ctx: MutationCtx, actorId: Id<"users"> | null, email: string) {
    const user = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).first();
    if (user) await logAccess(ctx, actorId, "create", `Acesso dado a ${email}: ${await accessText(ctx, user)}`);
}

const accountsOf = (ctx: MutationCtx, userId: Id<"users">) =>
    ctx.db.query("authAccounts").withIndex("userIdAndProvider", (q) => q.eq("userId", userId)).collect();

/**
 * Forgets the wrong tries of one account. The library counts them under the
 * account's id and would refuse even the new password for some minutes.
 */
async function clearSignInLock(ctx: MutationCtx, accountId: Id<"authAccounts">) {
    const locks = await ctx.db.query("authRateLimits").withIndex("identifier", (q) => q.eq("identifier", accountId)).collect();
    for (const lock of locks) await ctx.db.delete(lock._id);
}

/** The password just became a temporary one: the backoffice stays closed until its owner replaces it. */
export async function markTemporaryPassword(ctx: MutationCtx, actorId: Id<"users">, targetId: Id<"users">) {
    const target = await ctx.db.get(targetId);
    if (!target) throw new ConvexError("Esta conta já não existe.");
    await ctx.db.patch(targetId, { mustChangePassword: true });
    for (const account of await accountsOf(ctx, targetId)) await clearSignInLock(ctx, account._id);
    await logAccess(ctx, actorId, "update", `Nova palavra-passe temporária para ${personOf(target)}`);
}

export async function renameAccount(ctx: MutationCtx, actorId: Id<"users">, targetId: Id<"users">, name: string) {
    const target = await ctx.db.get(targetId);
    if (!target) throw new ConvexError("Esta conta já não existe.");
    if ((target.name ?? "") === name) return;
    await ctx.db.patch(targetId, { name: name || undefined });
    await logAccess(ctx, actorId, "update", `Nome da conta ${personOf(target)} alterado`);
}

/** Removes an account with its sign-in records and sessions; the person can no longer enter. */
export async function removeAccount(ctx: MutationCtx, actorId: Id<"users"> | null, target: Doc<"users">) {
    const problem = roleChangeProblem({ actorId, targetId: target._id, targetRole: target.role, nextRole: "removed", adminCount: await adminCount(ctx) });
    if (problem) throw new ConvexError(problem);
    const kind = await accessText(ctx, target);
    await deleteAccount(ctx, target._id);
    await logAccess(ctx, actorId, "delete", `Acesso retirado a ${personOf(target)} (${kind})`);
}

async function deleteAccount(ctx: MutationCtx, userId: Id<"users">) {
    for (const account of await accountsOf(ctx, userId)) {
        await clearSignInLock(ctx, account._id);
        const codes = await ctx.db.query("authVerificationCodes").withIndex("accountId", (q) => q.eq("accountId", account._id)).collect();
        for (const code of codes) await ctx.db.delete(code._id);
        await ctx.db.delete(account._id);
    }
    const sessions = await ctx.db.query("authSessions").withIndex("userId", (q) => q.eq("userId", userId)).collect();
    for (const session of sessions) {
        const tokens = await ctx.db.query("authRefreshTokens").withIndex("sessionId", (q) => q.eq("sessionId", session._id)).collect();
        for (const token of tokens) await ctx.db.delete(token._id);
        await ctx.db.delete(session._id);
    }
    await ctx.db.delete(userId);
}

/** Administrators first, then the board's profiles, then members; newest first within each. */
const ROLE_ORDER = { admin: 0, staff: 1, user: 2 } as const;

export async function listAccounts(ctx: QueryCtx) {
    const selfId = await getSessionUserId(ctx);
    const users = await ctx.db.query("users").take(1000);
    return users
        .map((u) => ({
            id: u._id,
            email: u.email ?? "",
            name: u.name ?? "",
            role: u.role ?? ("user" as const),
            profile: u.profile ?? null,
            clubIds: u.clubIds ?? null,
            mustChangePassword: u.mustChangePassword ?? false,
            lastSeenAt: u.lastSeenAt ?? null,
            createdAt: u._creationTime,
            isSelf: u._id === selfId,
        }))
        .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || b.createdAt - a.createdAt);
}

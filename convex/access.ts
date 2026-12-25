/**
 * Backoffice access management: who can sign in, and what each person may run.
 *
 * Passwords never travel by email, so an admin creates the account with a
 * temporary password shown once, and passes it on; the backoffice stays closed
 * until the person replaces it (changeOwnPassword). Resetting a forgotten
 * password works the same way and signs the person out everywhere.
 */
import { action, internalAction, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { ConvexError, v, type ObjectType } from "convex/values";
import {
    createAccount,
    getAuthSessionId,
    getAuthUserId,
    invalidateSessions,
    modifyAccountCredentials,
    retrieveAccount,
} from "@convex-dev/auth/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import type { ActionCtx } from "./_generated/server";
import { getAccess, isAdmin, requireAdmin } from "./lib/auth";
import { accessProblem, inClubScope } from "./lib/permissions";
import { validateEmail, validateMaxLength } from "./lib/validation";
import { normalizeEmail, passwordProblem, temporaryPassword } from "./lib/accessRules";
import {
    accessArgs, changeAccess, checkChoice, listAccounts, logNewAccount, markTemporaryPassword, removeAccount, renameAccount,
    type StoredAccess,
} from "./lib/accessStore";

export const list = query({
    args: {},
    handler: async (ctx) => ((await isAdmin(ctx)) ? listAccounts(ctx) : []),
});

/** Clubs the caller may choose from, in menu order: every one, or only those they are limited to. */
export const clubOptions = query({
    args: {},
    handler: async (ctx) => {
        const access = await getAccess(ctx, "events");
        if (!access) return [];
        const clubs = await ctx.db.query("clubs").withIndex("by_order").take(200);
        return clubs.filter((c) => inClubScope(access.clubIds, c._id)).map((c) => ({ id: c._id, name: c.name }));
    },
});

// ── Internal helpers for the actions (actions cannot read the database) ──────

export const actor = internalQuery({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) return null;
        const user = await ctx.db.get(userId);
        if (!user) return null;
        // A sign-in token outlives its session by up to an hour, so a reset is only felt here
        const sessionId = await getAuthSessionId(ctx);
        const sessionOpen = sessionId !== null && (await ctx.db.get(sessionId)) !== null;
        return { id: user._id, email: user.email ?? "", adminProblem: accessProblem(user, "admin"), mustChangePassword: user.mustChangePassword ?? false, sessionOpen };
    },
});

export const findByEmail = internalQuery({
    args: { email: v.string() },
    handler: async (ctx, { email }) => {
        const user = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", email)).first();
        return user ? { id: user._id, name: user.name ?? "" } : null;
    },
});

export const userEmail = internalQuery({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => (await ctx.db.get(userId))?.email ?? null,
});

export const checkedChoice = internalQuery({
    args: accessArgs,
    handler: async (ctx, choice): Promise<StoredAccess> => checkChoice(ctx, choice),
});

const optionalActor = v.optional(v.id("users"));

export const setRoleInternal = internalMutation({
    args: { actorId: optionalActor, targetId: v.id("users"), ...accessArgs },
    handler: async (ctx, { actorId, targetId, ...choice }) => changeAccess(ctx, actorId ?? null, targetId, choice),
});

export const logCreated = internalMutation({
    args: { actorId: optionalActor, email: v.string() },
    handler: async (ctx, { actorId, email }) => logNewAccount(ctx, actorId ?? null, email),
});

export const markTemporary = internalMutation({
    args: { actorId: v.id("users"), targetId: v.id("users") },
    handler: async (ctx, { actorId, targetId }) => markTemporaryPassword(ctx, actorId, targetId),
});

export const clearTemporary = internalMutation({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => ctx.db.patch(userId, { mustChangePassword: undefined }),
});

async function requireAdminActor(ctx: ActionCtx) {
    const me = await ctx.runQuery(internal.access.actor, {});
    if (!me) throw new ConvexError("A sessão expirou. Volte a entrar.");
    if (me.adminProblem) throw new ConvexError(me.adminProblem);
    await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: "access:manage", userId: me.id });
    return me;
}

// ── Public API ────────────────────────────────────────────────────────────────

const grantArgs = { email: v.string(), name: v.optional(v.string()), ...accessArgs };
type GrantResult = { status: "created"; password: string } | { status: "updated" | "unchanged" };

function cleanName(raw: string | undefined): string {
    const name = (raw ?? "").trim();
    validateMaxLength(name, "nome", 80);
    return name;
}

/**
 * Gives someone access. A new email gets an account with a temporary password
 * (returned once, never stored in clear); an existing account just changes what
 * it may do. `actorId` is undefined only for the operator CLI, where no session exists.
 */
async function grantAccess(ctx: ActionCtx, actorId: Id<"users"> | undefined, args: ObjectType<typeof grantArgs>): Promise<GrantResult> {
    const { email: rawEmail, name: rawName, ...choice } = args;
    const email = normalizeEmail(rawEmail);
    if (!validateEmail(email)) throw new ConvexError("O email não parece válido. Confirme se está bem escrito.");
    const name = cleanName(rawName);
    // Before the account exists: a refused choice must not leave a half-made one behind
    const access: StoredAccess = await ctx.runQuery(internal.access.checkedChoice, choice);

    const existing = await ctx.runQuery(internal.access.findByEmail, { email });
    if (existing) {
        const status: "updated" | "unchanged" = await ctx.runMutation(internal.access.setRoleInternal, { actorId, targetId: existing.id, ...access });
        return { status };
    }
    const password = temporaryPassword();
    await createAccount(ctx, {
        provider: "password",
        account: { id: email, secret: password },
        profile: { email, ...access, mustChangePassword: true, ...(name ? { name } : {}) },
    });
    await ctx.runMutation(internal.access.logCreated, { actorId, email });
    return { status: "created", password };
}

export const grant = action({
    args: grantArgs,
    handler: async (ctx, args): Promise<GrantResult> => {
        const me = await requireAdminActor(ctx);
        return grantAccess(ctx, me.id, args);
    },
});

/**
 * Operator fallback when nobody can sign in to the backoffice:
 * npx convex run --prod access:grantFromCli '{"email":"x@y.pt","role":"admin"}'
 * A profile works too: '{"email":"x@y.pt","role":"staff","profile":"eventos"}'
 */
export const grantFromCli = internalAction({
    args: grantArgs,
    handler: async (ctx, args): Promise<GrantResult> => grantAccess(ctx, undefined, args),
});

/** New temporary password for someone who forgot theirs; signs them out everywhere. */
export const resetPassword = action({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }): Promise<{ password: string }> => {
        const me = await requireAdminActor(ctx);
        // Would replace the password without asking for the current one
        if (me.id === userId) throw new ConvexError("Para a sua conta, use «Alterar palavra-passe» no fundo do menu.");
        const email = await ctx.runQuery(internal.access.userEmail, { userId });
        if (!email) throw new ConvexError("Esta conta não tem email associado.");
        const password = temporaryPassword();
        await modifyAccountCredentials(ctx, { provider: "password", account: { id: email, secret: password } });
        // Sessions end before the mark: only someone who enters with the new password may skip it
        await invalidateSessions(ctx, { userId });
        await ctx.runMutation(internal.access.markTemporary, { actorId: me.id, targetId: userId });
        return { password };
    },
});

/** Changes the kind of access: administrator, a staff profile (maybe limited to clubs) or member. */
export const setRole = mutation({
    args: { userId: v.id("users"), ...accessArgs },
    handler: async (ctx, { userId, ...choice }) => {
        const { user } = await requireAdmin(ctx);
        return changeAccess(ctx, user._id, userId, choice);
    },
});

/** The name shown in the greeting and on the member card; empty clears it. */
export const rename = mutation({
    args: { userId: v.id("users"), name: v.string() },
    handler: async (ctx, { userId, name }) => {
        const { user } = await requireAdmin(ctx);
        await renameAccount(ctx, user._id, userId, cleanName(name));
    },
});

/** Deletes an account and its sign-in data; the person can no longer enter. */
export const remove = mutation({
    args: { userId: v.id("users") },
    handler: async (ctx, { userId }) => {
        const { user } = await requireAdmin(ctx);
        const target = await ctx.db.get(userId);
        if (target) await removeAccount(ctx, user._id, target);
    },
});

/**
 * The CLI counterpart of grantFromCli: removes an account by email, e.g. a
 * temporary one used for a check in production. Refuses the last admin.
 */
export const removeFromCli = internalMutation({
    args: { email: v.string() },
    handler: async (ctx, { email }) => {
        const user = await ctx.db.query("users").withIndex("email", (q) => q.eq("email", normalizeEmail(email))).first();
        if (!user) return { status: "not_found" as const };
        await removeAccount(ctx, null, user);
        return { status: "removed" as const };
    },
});

async function secretMatches(ctx: ActionCtx, email: string, secret: string): Promise<boolean> {
    try {
        await retrieveAccount(ctx, { provider: "password", account: { id: email, secret } });
        return true;
    } catch {
        return false;
    }
}

/**
 * Anyone signed in: replace the password, keeping this session and ending the
 * others. With a temporary password `current` may be left out: a reset ends
 * every session, so whoever has one open has just typed it.
 */
export const changeOwnPassword = action({
    args: { current: v.optional(v.string()), next: v.string() },
    handler: async (ctx, { current, next }) => {
        const me = await ctx.runQuery(internal.access.actor, {});
        if (!me || !me.email) throw new ConvexError("A sessão expirou. Volte a entrar.");
        await ctx.runMutation(internal.lib.rateLimit.checkAndConsume, { key: "access:password", userId: me.id });
        const problem = passwordProblem(next);
        if (problem) throw new ConvexError(problem);
        if (current === undefined) {
            if (!me.mustChangePassword) throw new ConvexError("Escreva a palavra-passe atual.");
            if (!me.sessionOpen) throw new ConvexError("A sessão terminou. Entre de novo com a palavra-passe temporária.");
            if (await secretMatches(ctx, me.email, next)) throw new ConvexError("Essa é a palavra-passe temporária. Escolha uma só sua.");
        } else {
            if (next === current) throw new ConvexError("A nova palavra-passe tem de ser diferente da atual.");
            if (!(await secretMatches(ctx, me.email, current))) throw new ConvexError("A palavra-passe atual não está correta.");
        }
        await modifyAccountCredentials(ctx, { provider: "password", account: { id: me.email, secret: next } });
        const sessionId = await getAuthSessionId(ctx);
        await invalidateSessions(ctx, { userId: me.id, except: sessionId ? [sessionId] : [] });
        await ctx.runMutation(internal.access.clearTemporary, { userId: me.id });
    },
});

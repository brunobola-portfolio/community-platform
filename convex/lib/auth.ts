import { ConvexError } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { QueryCtx, MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { areasFor, canUse, inClubScope, type Area } from "./permissions";

/**
 * Extended user type with optional role field.
 * The role field is declared in the schema (users table override) and set by patch.
 */
export interface UserWithRole {
  role?: string;
  email?: string;
  name?: string;
}

/**
 * Get the current authenticated user, or null if not logged in.
 * Use in queries that optionally personalize content.
 */
export async function getCurrentUser(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"users"> | null> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;
  return await ctx.db.get(userId);
}

/**
 * Require authentication. Throws if not logged in.
 * Use in mutations that require any authenticated user.
 */
export async function requireAuth(
  ctx: QueryCtx | MutationCtx
): Promise<{ userId: string; user: Doc<"users"> }> {
  const userId = await getAuthUserId(ctx);
  if (!userId) {
    throw new ConvexError("Autenticação necessária. Faz login para continuar.");
  }
  const user = await ctx.db.get(userId);
  if (!user) {
    throw new ConvexError("Utilizador não encontrado.");
  }
  return { userId: userId as string, user };
}

/**
 * Check if the current user is an admin without throwing.
 * Returns true if admin, false otherwise. Use in queries that
 * need to return [] for non-admins instead of throwing.
 */
export async function isAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<boolean> {
  const userId = await getAuthUserId(ctx);
  if (!userId) return false;
  const user = await ctx.db.get(userId);
  if (!user) return false;
  const userWithRole = user as unknown as UserWithRole;
  return userWithRole.role === "admin" && !user.mustChangePassword;
}

/**
 * Require admin role. Throws if not logged in or not admin.
 * Use in ALL CMS/admin mutations.
 */
export async function requireAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<{ userId: string; user: Doc<"users"> }> {
  const { userId, user } = await requireAuth(ctx);
  // The user document may have a 'role' field added via patch
  const userWithRole = user as unknown as UserWithRole;
  if (userWithRole.role !== "admin") {
    throw new ConvexError("Acesso negado. Permissões de administrador necessárias.");
  }
  assertPasswordChanged(user);
  return { userId, user };
}

/** A temporary password opens nothing until its owner replaces it. */
function assertPasswordChanged(user: Doc<"users">) {
  if (user.mustChangePassword) {
    throw new ConvexError("Defina primeiro a sua palavra-passe para começar a usar o backoffice.");
  }
}

export interface Access {
  userId: Id<"users">;
  user: Doc<"users">;
  /** Clubs this person is limited to; undefined = no limit. */
  clubIds: Id<"clubs">[] | undefined;
}

function toAccess(user: Doc<"users">): Access {
  const limited = user.role === "staff" && user.clubIds !== undefined;
  return { userId: user._id, user, clubIds: limited ? user.clubIds : undefined };
}

/**
 * The caller's access to one backoffice area, or null. For queries that answer
 * [] or null to everyone else; pass "any" when any backoffice profile will do.
 */
export async function getAccess(ctx: QueryCtx | MutationCtx, area: Area | "any"): Promise<Access | null> {
  const user = await getCurrentUser(ctx);
  if (!user || user.mustChangePassword) return null;
  const allowed = area === "any" ? areasFor(user).length > 0 : canUse(user, area);
  return allowed ? toAccess(user) : null;
}

/** First line of every backoffice mutation: throws unless the caller may use the area. */
export async function requireArea(ctx: QueryCtx | MutationCtx, area: Area | "any"): Promise<Access> {
  const { user } = await requireAuth(ctx);
  const allowed = area === "any" ? areasFor(user).length > 0 : canUse(user, area);
  if (!allowed) throw new ConvexError("Acesso negado. O seu perfil não inclui esta área.");
  assertPasswordChanged(user);
  return toAccess(user);
}

/** Refuses a record outside the clubs the caller is limited to. */
export function assertClubScope(access: Access, clubId: Id<"clubs"> | undefined) {
  if (!inClubScope(access.clubIds, clubId)) {
    throw new ConvexError("Acesso negado. O seu acesso está limitado a outros clubes.");
  }
}

/**
 * Events of the clubs someone is limited to, newest first. Read by club: a
 * window over every event would hide a small club behind the busy ones.
 */
export async function eventsOfClubs(ctx: QueryCtx, clubIds: Id<"clubs">[]): Promise<Doc<"events">[]> {
  const perClub = await Promise.all(
    clubIds.map((id) => ctx.db.query("events").withIndex("by_club", (q) => q.eq("clubId", id)).order("desc").take(200)),
  );
  return perClub.flat().sort((a, b) => b.date.localeCompare(a.date));
}

/** Area "events" plus the club limit, for anything that hangs from an event. */
export async function requireEventAccess(ctx: QueryCtx | MutationCtx, eventId: Id<"events">): Promise<Access> {
  const access = await requireArea(ctx, "events");
  if (access.clubIds !== undefined) assertClubScope(access, (await ctx.db.get(eventId))?.clubId);
  return access;
}

/** The same check for queries: null instead of an error. */
export async function getEventAccess(ctx: QueryCtx | MutationCtx, eventId: Id<"events">): Promise<Access | null> {
  const access = await getAccess(ctx, "events");
  if (!access || access.clubIds === undefined) return access;
  return inClubScope(access.clubIds, (await ctx.db.get(eventId))?.clubId) ? access : null;
}

import { ConvexError } from "convex/values";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { usesElsewhere } from "./fileUse";

/**
 * Ledger of stored files, and the only place that deletes one.
 *
 * Records hold a file by its storage id (gallery photos) or by its plain URL in the external*
 * fields (MediaStudio, image AI), so without a ledger nothing knows which file a URL points to.
 * Each row counts the records that use the file: saving a record retains it, replacing or
 * deleting releases it. A duplicated record simply holds a second reference. Rows nobody
 * retained are abandoned uploads (a form closed without saving) and the daily sweep removes them.
 *
 * The count can be wrong for records older than the ledger, and people with different areas share
 * the storage. So a count that reaches zero is only a candidate: before any file goes, every table
 * that may hold one is read (convex/lib/fileUse.ts), and a file still in use stays.
 */

/** How long an upload may wait for a save before the sweep treats it as abandoned. */
export const ABANDONED_UPLOAD_MS = 48 * 3600 * 1000;

/** A file counts as the caller's own upload only for this long. */
const FRESH_UPLOAD_MS = 15 * 60 * 1000;

interface UploadRow { _id: Id<"uploads">; storageId: Id<"_storage">; url: string; refs: number }

/** Who is letting go of a file: the ids of the records, and what each one will hold afterwards. */
export interface Release {
  leaving?: readonly unknown[];
  staying?: readonly unknown[];
}

async function findByUrl(ctx: MutationCtx, url: string) {
  return await ctx.db.query("uploads").withIndex("by_url", (q) => q.eq("url", url)).first();
}

/**
 * Refuses a storage id that is not a recent upload. Public queries show the ids
 * of every record's file: without this, someone who only runs events could adopt
 * the photo of a news item or of another club.
 */
export async function assertFreshUpload(ctx: MutationCtx, storageId: Id<"_storage">) {
  const meta = await ctx.db.system.get(storageId);
  if (!meta || Date.now() - meta._creationTime > FRESH_UPLOAD_MS) {
    throw new ConvexError("Este ficheiro já não é um carregamento recente. Carregue-o de novo.");
  }
}

/**
 * A record is about to hold this storage id. Only a recent upload that no other
 * record took first; a second record uses the file through its URL (retainUrl).
 */
export async function claimUpload(ctx: MutationCtx, storageId: unknown) {
  if (!storageId) return;
  const id = storageId as Id<"_storage">;
  await assertFreshUpload(ctx, id);
  const url = await ctx.storage.getUrl(id);
  if (!url) throw new ConvexError("Este ficheiro já não existe. Carregue-o de novo.");
  const row = await findByUrl(ctx, url);
  if (row && row.refs > 0) throw new ConvexError("Este ficheiro já está a ser usado noutro registo. Carregue-o de novo.");
  if (row) await ctx.db.patch(row._id, { refs: 1 });
  else await ctx.db.insert("uploads", { storageId: id, url, refs: 1, createdAt: Date.now() });
}

/** Idempotent: registering a URL twice must not reset the references a record already holds. */
export async function registerUpload(ctx: MutationCtx, storageId: Id<"_storage">, url: string) {
  if (await findByUrl(ctx, url)) return;
  await ctx.db.insert("uploads", { storageId, url, refs: 0, createdAt: Date.now() });
}

interface Candidate { storageId: Id<"_storage">; url: string | null; row: UploadRow | null }

/** Deletes the candidates no record uses. One still in use stays, with its count put right. Returns how many went. */
async function dropUnused(ctx: MutationCtx, candidates: Candidate[], { leaving = [], staying = [] }: Release = {}): Promise<number> {
  if (!candidates.length) return 0;
  const uses = await usesElsewhere(ctx, candidates, leaving, staying);
  let dropped = 0;
  for (const [i, { storageId, url, row }] of candidates.entries()) {
    if (uses[i] > 0) {
      if (row) await ctx.db.patch(row._id, { refs: uses[i] });
      // Files older than the ledger: from here on, the last record to go takes the file with it
      else if (url) await ctx.db.insert("uploads", { storageId, url, refs: uses[i], createdAt: Date.now() });
      continue;
    }
    try { await ctx.storage.delete(storageId); } catch (e) { console.error("Failed to delete storage:", e); }
    if (row) await ctx.db.delete(row._id);
    dropped += 1;
  }
  return dropped;
}

/** Takes one reference off each file and returns those left without any. */
async function takeReferences(ctx: MutationCtx, storageIds: readonly unknown[], urls: readonly unknown[]): Promise<Candidate[]> {
  const candidates = new Map<string, Candidate>();
  const take = async (url: string | null, storageId: Id<"_storage"> | null) => {
    const row = url ? await findByUrl(ctx, url) : null;
    if (row && row.refs > 1) { await ctx.db.patch(row._id, { refs: row.refs - 1 }); return; }
    const id = row?.storageId ?? storageId;
    // Without a row, a URL is a typed link or a file older than the ledger that its own record will release
    if (id) candidates.set(id, { storageId: id, url, row });
  };
  for (const id of storageIds) if (id) await take(await ctx.storage.getUrl(id as Id<"_storage">), id as Id<"_storage">);
  for (const url of urls) if (typeof url === "string" && url) await take(url, null);
  return [...candidates.values()];
}

/** Records stopped using these files; each goes with its last use. Call it once per mutation, with every file. */
export async function releaseFiles(
  ctx: MutationCtx,
  { storageIds = [], urls = [], ...release }: Release & { storageIds?: readonly unknown[]; urls?: readonly unknown[] }
) {
  await dropUnused(ctx, await takeReferences(ctx, storageIds, urls), release);
}

/** A record now uses `url`. URLs that are not uploads (typed links, legacy files) are ignored. */
export async function retainUrl(ctx: MutationCtx, url: unknown) {
  if (typeof url !== "string" || !url) return;
  const row = await findByUrl(ctx, url);
  if (row) await ctx.db.patch(row._id, { refs: row.refs + 1 });
}

/** A record moves from one URL to another. Retain before release, so a swap never deletes the new file. */
export async function swapUrl(ctx: MutationCtx, previousUrl: unknown, nextUrl: unknown, release: Release) {
  if (previousUrl === nextUrl) return;
  await retainUrl(ctx, nextUrl);
  await releaseFiles(ctx, { urls: [previousUrl], ...release });
}

/**
 * Drops an upload no record holds yet: the heavy original of an image the browser
 * re-optimised, or a reference picture that only fed the AI. A retained URL is
 * left alone, so a stale call can never delete a file a record uses.
 */
export async function discardUnretained(ctx: MutationCtx, url: string): Promise<boolean> {
  const row = await findByUrl(ctx, url);
  if (!row || row.refs > 0) return false;
  return (await dropUnused(ctx, [{ storageId: row.storageId, url, row }])) > 0;
}

/** Remove uploads nobody saved within the grace period. Returns how many it settled. */
export async function sweepAbandonedUploads(ctx: MutationCtx, now: number, limit = 200) {
  const stale = await ctx.db
    .query("uploads")
    .withIndex("by_refs_created", (q) => q.eq("refs", 0).lt("createdAt", now - ABANDONED_UPLOAD_MS))
    .take(limit);
  await dropUnused(ctx, stale.map((row) => ({ storageId: row.storageId, url: row.url, row })));
  return stale.length;
}

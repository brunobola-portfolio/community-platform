import { MutationCtx } from "../_generated/server";
import { Id } from "../_generated/dataModel";
import { claimUpload, releaseFiles, retainUrl } from "./uploads";

/**
 * Delete an event and all related registrations + storage.
 */
export async function cascadeDeleteEvent(ctx: MutationCtx, eventId: Id<"events">) {
  const event = await ctx.db.get(eventId);
  if (!event) return;

  // Delete related registrations
  const registrations = await ctx.db
    .query("registrations")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .collect();
  for (const reg of registrations) {
    await ctx.db.delete(reg._id);
  }

  const tournament = await ctx.db
    .query("tournaments")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .first();
  if (tournament) await cascadeDeleteTournament(ctx, tournament._id);

  // A prize draw outlives the event it was announced with
  const raffles = await ctx.db
    .query("raffles")
    .withIndex("by_event", (q) => q.eq("eventId", eventId))
    .collect();
  for (const raffle of raffles) await ctx.db.patch(raffle._id, { eventId: undefined });

  // Clean up storage
  await cleanupStorageOnDelete(ctx, event, ["image"], ["externalImage"]);

  await ctx.db.delete(eventId);
}

/** Delete a tournament with its teams and matches; the event and its registrations stay. */
export async function cascadeDeleteTournament(ctx: MutationCtx, tournamentId: Id<"tournaments">) {
  const matches = await ctx.db
    .query("tournamentMatches")
    .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
    .collect();
  for (const match of matches) await ctx.db.delete(match._id);
  const teams = await ctx.db
    .query("tournamentTeams")
    .withIndex("by_tournament", (q) => q.eq("tournamentId", tournamentId))
    .collect();
  for (const team of teams) await ctx.db.delete(team._id);
  await ctx.db.delete(tournamentId);
}

/**
 * Delete an album and all its gallery images + storage.
 */
export async function cascadeDeleteAlbum(ctx: MutationCtx, albumId: Id<"albums">) {
  const album = await ctx.db.get(albumId);
  if (!album) return;

  const images = await ctx.db
    .query("galleryImages")
    .withIndex("by_album", (q) => q.eq("albumId", albumId))
    .collect();
  await releaseFiles(ctx, {
    storageIds: [...images.map((img) => img.storageId), album.coverId],
    urls: [...images.map((img) => img.externalUrl), album.externalCover],
    leaving: [albumId, ...images.map((img) => img._id)],
  });
  for (const img of images) await ctx.db.delete(img._id);

  await ctx.db.delete(albumId);
}

/**
 * Release the files of a record that is about to be deleted. Pass the fields
 * that hold storage ids and the ones that hold URLs.
 */
export async function cleanupStorageOnDelete(
  ctx: MutationCtx,
  doc: Record<string, unknown>,
  storageFields: string[],
  externalFields: string[] = []
) {
  await releaseFiles(ctx, {
    storageIds: storageFields.map((field) => doc[field]),
    urls: externalFields.map((field) => doc[field]),
    leaving: [doc._id],
  });
}

/**
 * Keep an entity's image pair coherent on update. Reads prefer the storage id over the
 * external URL, so a new URL (or '' to remove the image) has to release the stored file,
 * otherwise the save succeeds and the old picture keeps showing. A new storage id releases
 * the previous one, and an uploaded URL that is replaced is released from the ledger
 * (convex/lib/uploads.ts). The admin form echoes the raw fields it loaded, so values equal to the
 * stored ones count as untouched. Mutates `updates` so the caller patches once.
 */
export async function reconcileImageUpdate(
  ctx: MutationCtx,
  existingDoc: Record<string, unknown> | null,
  updates: Record<string, unknown>,
  storageField: string,
  externalField: string
) {
  if (!existingDoc) return;
  const stored = existingDoc[storageField];
  const nextStored = updates[storageField];
  const storageChanged = nextStored !== undefined && nextStored !== stored;
  const nextExternal = updates[externalField];
  const urlChanged = nextExternal !== undefined && nextExternal !== existingDoc[externalField];
  if (!storageChanged && !urlChanged) return;

  // New files first: a refused one must leave everything as it was
  if (storageChanged) await claimUpload(ctx, nextStored);
  if (urlChanged) await retainUrl(ctx, nextExternal);
  // undefined in a patch removes the field
  if (!storageChanged && stored) updates[storageField] = undefined;
  await releaseFiles(ctx, {
    storageIds: [stored],
    urls: urlChanged ? [existingDoc[externalField]] : [],
    leaving: [existingDoc._id],
    staying: [{ ...existingDoc, ...updates }],
  });
}

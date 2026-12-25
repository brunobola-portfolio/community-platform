import type { TableNames } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

/**
 * Tables whose records can hold a stored file, by id or by its URL (also inside
 * the text of a news item). A new table with a file goes here: until then, a
 * file it shares with another record could be deleted under it. The test
 * `fileUse` fails when the schema has one that is missing.
 */
export const FILE_TABLES = [
  "events", "clubs", "raffles", "posts", "members", "sponsors", "documents",
  "albums", "galleryImages", "actionAreas", "milestones", "settings",
] as const satisfies readonly TableNames[];

/** One stored file, by the two names a record may know it by. */
export interface StoredFile {
  storageId: string;
  url: string | null;
}

/** How many of these records mention each file, in the order given. Ids and URLs are unique, so plain text is enough. */
export function countUses(files: readonly StoredFile[], records: Iterable<unknown>): number[] {
  const counts = files.map(() => 0);
  for (const record of records) {
    const text = JSON.stringify(record);
    files.forEach((file, i) => {
      if (text.includes(file.storageId) || (file.url && text.includes(file.url))) counts[i] += 1;
    });
  }
  return counts;
}

/**
 * Records that would still use each file. `leaving` are the records letting go
 * of it (about to be deleted or patched) and `staying` what will be left of
 * them. It reads every table that may hold a file, which only happens when one
 * is about to be deleted.
 */
export async function usesElsewhere(
  ctx: MutationCtx,
  files: readonly StoredFile[],
  leaving: readonly unknown[],
  staying: readonly unknown[]
): Promise<number[]> {
  const gone = new Set(leaving.filter(Boolean).map(String));
  const tables = await Promise.all(FILE_TABLES.map((table) => ctx.db.query(table).collect()));
  const others = tables.flat().filter((doc) => !gone.has(String(doc._id)));
  return countUses(files, [...others, ...staying]);
}

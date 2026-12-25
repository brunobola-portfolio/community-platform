import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Id } from '../convex/_generated/dataModel';
import { cascadeDeleteAlbum, cascadeDeleteEvent, cleanupStorageOnDelete, reconcileImageUpdate } from '../convex/lib/cascade';
import { countUses, FILE_TABLES } from '../convex/lib/fileUse';
import { ABANDONED_UPLOAD_MS, claimUpload, discardUnretained, registerUpload, retainUrl, sweepAbandonedUploads } from '../convex/lib/uploads';
import { fakeStorageCtx } from './fakeStorageCtx';

const event = (id: string, extra: Record<string, unknown> = {}) => ({ _id: id, title: id, ...extra });
const removeEvent = (ctx: Parameters<typeof cascadeDeleteEvent>[0], id: string) => cascadeDeleteEvent(ctx, id as Id<'events'>);

describe('countUses', () => {
  it('finds a file by id, by URL and inside a text', () => {
    const file = { storageId: 'f1', url: 'https://s/f1' };
    const records = [{ image: 'f1' }, { externalImage: 'https://s/f1' }, { content: '<img src="https://s/f1">' }, { image: 'f2' }, { image: null }];
    expect(countUses([file, { storageId: 'f3', url: null }], records)).toEqual([3, 0]);
  });
});

describe('FILE_TABLES', () => {
  it('has every table of the schema that can hold a file', () => {
    const schema = readFileSync('convex/schema.ts', 'utf8');
    const tables = schema.split(/^ {2}(?=\w+: defineTable\()/m).slice(1);
    // The ledger itself does not use the files it counts
    const holders = tables.filter(t => /v\.id\("_storage"\)|\bexternal\w+: |\w+(Image|logo)Url: /.test(t)).map(t => t.split(':')[0]).filter(t => t !== 'uploads');
    expect(holders.length).toBeGreaterThan(8);
    expect(FILE_TABLES).toEqual(expect.arrayContaining(holders));
  });
});

describe('claiming a storage id', () => {
  it('takes a new upload, registered before or not', async () => {
    const { ctx, ledger } = fakeStorageCtx();
    await registerUpload(ctx, 'known' as Id<'_storage'>, 'https://s/known');
    await claimUpload(ctx, 'known');
    await claimUpload(ctx, 'photo');
    await claimUpload(ctx, undefined);
    expect(ledger()).toEqual({ known: 1, photo: 1 });
  });

  it('refuses the file another record has just taken', async () => {
    const { ctx } = fakeStorageCtx();
    await claimUpload(ctx, 'f1');
    await expect(claimUpload(ctx, 'f1')).rejects.toThrow(/noutro registo/);
    await registerUpload(ctx, 'f2' as Id<'_storage'>, 'https://s/f2');
    await retainUrl(ctx, 'https://s/f2');
    await expect(claimUpload(ctx, 'f2')).rejects.toThrow(/noutro registo/);
  });

  it('refuses an old file, and an update that tries it changes nothing', async () => {
    const { ctx, deleted, age, ledger } = fakeStorageCtx();
    age('theirs');
    await expect(claimUpload(ctx, 'theirs')).rejects.toThrow(/recente/);
    await expect(reconcileImageUpdate(ctx, event('e1', { image: 'mine' }), { image: 'theirs' }, 'image', 'externalImage')).rejects.toThrow(/recente/);
    expect(deleted).toEqual([]);
    expect(ledger()).toEqual({});
  });
});

describe('a file someone else still uses', () => {
  it('survives the deletion of a record that holds the same id', async () => {
    const { ctx, deleted } = fakeStorageCtx({ events: [event('mine', { image: 'f1' })], posts: [event('theirs', { coverImage: 'f1' })] });
    await removeEvent(ctx, 'mine');
    expect(deleted).toEqual([]);
  });

  it('survives the replacement of the image in a record that holds the same id', async () => {
    const mine = event('mine', { image: 'f1' });
    const { ctx, deleted } = fakeStorageCtx({ events: [mine], sponsors: [event('theirs', { logo: 'f1' })] });
    await reconcileImageUpdate(ctx, mine, { externalImage: '' }, 'image', 'externalImage');
    expect(deleted).toEqual([]);
  });

  it('survives a wrong count in the ledger, which is put right', async () => {
    // A document linked to a poster before links were counted
    const { ctx, deleted, ledger } = fakeStorageCtx({
      documents: [event('doc', { externalUrl: 'https://s/f1' })],
      events: [event('poster', { externalImage: 'https://s/f1' })],
      uploads: [{ _id: 'u1', storageId: 'f1', url: 'https://s/f1', refs: 1, createdAt: 0 }],
    });
    await cleanupStorageOnDelete(ctx, event('doc', { externalUrl: 'https://s/f1' }), ['fileId'], ['externalUrl']);
    expect(deleted).toEqual([]);
    expect(ledger()).toEqual({ f1: 1 });
  });

  it('survives the daily sweep and a discard', async () => {
    const { ctx, deleted, ledger } = fakeStorageCtx({
      galleryImages: [event('photo', { externalUrl: 'https://s/f1' }), event('photo2', { externalUrl: 'https://s/f2' })],
      uploads: ['f1', 'f2'].map(id => ({ _id: `u_${id}`, storageId: id, url: `https://s/${id}`, refs: 0, createdAt: 0 })),
    });
    expect(await discardUnretained(ctx, 'https://s/f1')).toBe(false);
    await sweepAbandonedUploads(ctx, ABANDONED_UPLOAD_MS + 1);
    expect(deleted).toEqual([]);
    expect(ledger()).toEqual({ f1: 1, f2: 1 });
  });
});

describe('duplicated records', () => {
  it('a copy keeps the picture of an old original, and the last one to go takes the file', async () => {
    // The copy carries the URL the form was showing; the original holds the storage id
    const { ctx, deleted } = fakeStorageCtx({ events: [event('original', { image: 'f1' }), event('copy', { externalImage: 'https://s/f1' })] });
    await removeEvent(ctx, 'original');
    expect(deleted).toEqual([]);
    await removeEvent(ctx, 'copy');
    expect(deleted).toEqual(['f1']);
  });

  it('a record that swaps the id for the URL of the same file keeps it', async () => {
    const mine = event('mine', { image: 'f1' });
    const { ctx, deleted } = fakeStorageCtx({ events: [mine] });
    await reconcileImageUpdate(ctx, mine, { externalImage: 'https://s/f1' }, 'image', 'externalImage');
    expect(deleted).toEqual([]);
  });
});

describe('deleting an album', () => {
  it('takes every photo and the cover once, except what is used outside', async () => {
    const photo = (id: string, extra: Record<string, unknown>) => ({ _id: id, albumId: 'a1', ...extra });
    const { ctx, deleted, rows } = fakeStorageCtx({
      albums: [{ _id: 'a1', coverId: 'f1' }],
      galleryImages: [photo('p1', { storageId: 'f1' }), photo('p2', { storageId: 'f2' }), photo('p3', { storageId: 'f3' })],
      posts: [event('news', { content: '<img src="https://s/f3">' })],
    });
    await cascadeDeleteAlbum(ctx, 'a1' as Id<'albums'>);
    expect(deleted.sort()).toEqual(['f1', 'f2']);
    expect(rows('galleryImages')).toEqual([]);
    expect(rows('albums')).toEqual([]);
  });
});

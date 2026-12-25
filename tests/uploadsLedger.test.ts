import { describe, expect, it } from 'vitest';
import type { MutationCtx } from '../convex/_generated/server';
import type { Id } from '../convex/_generated/dataModel';
import {
  ABANDONED_UPLOAD_MS,
  discardUnretained,
  registerUpload,
  releaseFiles,
  retainUrl,
  swapUrl,
  sweepAbandonedUploads,
} from '../convex/lib/uploads';
import { reconcileImageUpdate } from '../convex/lib/cascade';
import { fakeStorageCtx } from './fakeStorageCtx';

const releaseUrl = (ctx: MutationCtx, url: string) => releaseFiles(ctx, { urls: [url] });
const urls = (rows: Record<string, unknown>[]) => rows.map(r => r.url);

const file = (id: string) => id as Id<'_storage'>;

describe('uploads ledger', () => {
  it('the file goes with the last record that used it, so a duplicate keeps its picture', async () => {
    const { ctx, deleted } = fakeStorageCtx();
    await registerUpload(ctx, file('f1'), 'https://s/a');
    await retainUrl(ctx, 'https://s/a');
    await retainUrl(ctx, 'https://s/a');
    await releaseUrl(ctx, 'https://s/a');
    expect(deleted).toEqual([]);
    await releaseUrl(ctx, 'https://s/a');
    expect(deleted).toEqual(['f1']);
  });

  it('swapping keeps the new file and releases the old one', async () => {
    const { ctx, deleted, rows } = fakeStorageCtx();
    await registerUpload(ctx, file('old'), 'https://s/old');
    await retainUrl(ctx, 'https://s/old');
    await registerUpload(ctx, file('new'), 'https://s/new');
    await swapUrl(ctx, 'https://s/old', 'https://s/new', {});
    expect(deleted).toEqual(['old']);
    expect(rows('uploads').map(r => [r.url, r.refs])).toEqual([['https://s/new', 1]]);
  });

  it('swapping a URL for itself never deletes the file', async () => {
    const { ctx, deleted } = fakeStorageCtx();
    await registerUpload(ctx, file('f1'), 'https://s/a');
    await retainUrl(ctx, 'https://s/a');
    await swapUrl(ctx, 'https://s/a', 'https://s/a', {});
    expect(deleted).toEqual([]);
  });

  it('typed links and legacy files are none of its business', async () => {
    const { ctx, deleted, rows } = fakeStorageCtx();
    await retainUrl(ctx, 'https://unsplash.com/x.jpg');
    await releaseUrl(ctx, 'https://unsplash.com/x.jpg');
    await releaseUrl(ctx, '');
    expect(deleted).toEqual([]);
    expect(rows('uploads')).toEqual([]);
  });

  it('the sweep removes only uploads nobody saved within the grace period', async () => {
    const { ctx, deleted, rows } = fakeStorageCtx();
    await registerUpload(ctx, file('abandoned'), 'https://s/abandoned');
    await registerUpload(ctx, file('saved'), 'https://s/saved');
    await retainUrl(ctx, 'https://s/saved');
    const now = Date.now();
    expect(await sweepAbandonedUploads(ctx, now)).toBe(0);
    expect(await sweepAbandonedUploads(ctx, now + ABANDONED_UPLOAD_MS + 1)).toBe(1);
    expect(deleted).toEqual(['abandoned']);
    expect(urls(rows('uploads'))).toEqual(['https://s/saved']);
  });

  it('replacing an uploaded image on a record releases the previous upload', async () => {
    const { ctx, deleted } = fakeStorageCtx();
    await registerUpload(ctx, file('first'), 'https://s/first');
    await retainUrl(ctx, 'https://s/first');
    await registerUpload(ctx, file('second'), 'https://s/second');
    const updates: Record<string, unknown> = { externalPhoto: 'https://s/second' };
    await reconcileImageUpdate(ctx, { externalPhoto: 'https://s/first' }, updates, 'photo', 'externalPhoto');
    expect(deleted).toEqual(['first']);
  });

  it('discarding drops an unsaved upload at once but never one a record holds', async () => {
    const { ctx, deleted } = fakeStorageCtx();
    await registerUpload(ctx, file('heavy'), 'https://s/heavy');
    await registerUpload(ctx, file('saved'), 'https://s/saved');
    await retainUrl(ctx, 'https://s/saved');
    expect(await discardUnretained(ctx, 'https://s/heavy')).toBe(true);
    expect(await discardUnretained(ctx, 'https://s/saved')).toBe(false);
    expect(await discardUnretained(ctx, 'https://elsewhere/x.jpg')).toBe(false);
    expect(deleted).toEqual(['heavy']);
  });
});

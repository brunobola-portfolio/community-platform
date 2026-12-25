import { describe, expect, it } from 'vitest';
import type { MutationCtx } from '../convex/_generated/server';
import type { Doc, Id } from '../convex/_generated/dataModel';
import { getAccess, getCurrentUser, requireArea, requireAuth } from '../convex/lib/auth';
import { markTemporaryPassword, removeAccount } from '../convex/lib/accessStore';
import { fakeStorageCtx } from './fakeStorageCtx';

const HOUR = 60 * 60 * 1000;
const ANA = { _id: 'users_ana', role: 'admin', email: 'ana@exemplo.pt' };
const RUI = { _id: 'users_rui', role: 'user', email: 'rui@exemplo.pt' };
const open = { _id: 'authSessions_1', userId: ANA._id, expirationTime: Date.now() + HOUR };

/** A caller whose token says `subject`, on a database with these session rows. */
function caller(subject: string | null, sessions: (typeof open)[] = [open]) {
  const fake = fakeStorageCtx({ users: [ANA, RUI], authSessions: sessions });
  const ctx = {
    ...fake.ctx,
    auth: { getUserIdentity: async () => (subject ? { subject } : null) },
    db: { ...fake.ctx.db, normalizeId: (table: string, id: string) => (id.startsWith(`${table}_`) ? id : null) },
  } as unknown as MutationCtx;
  return ctx;
}

async function expectShut(ctx: MutationCtx) {
  expect(await getCurrentUser(ctx)).toBeNull();
  expect(await getAccess(ctx, 'events')).toBeNull();
  await expect(requireAuth(ctx)).rejects.toThrow();
  await expect(requireArea(ctx, 'events')).rejects.toThrow();
}

describe('a token is only good while its session is open', () => {
  it('lets an open session in', async () => {
    const ctx = caller(`${ANA._id}|${open._id}`);
    expect((await getCurrentUser(ctx))?._id).toBe(ANA._id);
    expect((await requireAuth(ctx)).userId).toBe(ANA._id);
    await expect(requireArea(ctx, 'events')).resolves.toBeTruthy();
  });

  it('refuses a session closed by a new password, a reset or a removal', () => expectShut(caller(`${ANA._id}|${open._id}`, [])));

  it('refuses an expired session', () => expectShut(caller(`${ANA._id}|${open._id}`, [{ ...open, expirationTime: Date.now() - 1 }])));

  it("refuses somebody else's session", () => expectShut(caller(`${ANA._id}|${open._id}`, [{ ...open, userId: RUI._id }])));

  it('refuses an identity made up without a session, and visitors', async () => {
    await expectShut(caller(`${ANA._id}|film`));
    await expectShut(caller(ANA._id));
    await expectShut(caller(null));
  });
});

describe('wrong tries of one account', () => {
  const account = (user: { _id: string }) => ({ _id: `authAccounts_${user._id}`, userId: user._id, provider: 'password' });
  const lock = (user: { _id: string }) => ({ _id: `authRateLimits_${user._id}`, identifier: account(user)._id, attemptsLeft: 0 });
  const locked = () => fakeStorageCtx({ users: [ANA, RUI], authAccounts: [account(ANA), account(RUI)], authRateLimits: [lock(ANA), lock(RUI)] });

  it('a reset forgets those of that account only', async () => {
    const { ctx, rows } = locked();
    await markTemporaryPassword(ctx, ANA._id as Id<'users'>, RUI._id as Id<'users'>);
    expect(rows('authRateLimits').map(r => r._id)).toEqual([lock(ANA)._id]);
  });

  it('a removal leaves none behind', async () => {
    const { ctx, rows } = locked();
    await removeAccount(ctx, ANA._id as Id<'users'>, RUI as unknown as Doc<'users'>);
    expect(rows('authRateLimits').map(r => r._id)).toEqual([lock(ANA)._id]);
  });
});

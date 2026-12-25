import { describe, expect, it } from 'vitest';
import { describeAccess, normalizeEmail, passwordChecks, passwordProblem, resolveAccess, roleChangeProblem, sameAccess, temporaryPassword } from '../convex/lib/accessRules';

describe('temporary passwords', () => {
  it('always satisfy the sign-up rule and read as three groups of four', () => {
    for (let i = 0; i < 500; i++) {
      const password = temporaryPassword();
      expect(password).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
      expect(passwordProblem(password)).toBeNull();
    }
  });

  it('never use characters that are confused when dictated', () => {
    const sample = Array.from({ length: 200 }, () => temporaryPassword()).join('');
    expect(sample).not.toMatch(/[0O1lI]/);
  });

  it('still hold the rule when the random source is degenerate', () => {
    expect(passwordProblem(temporaryPassword(() => 0))).toBeNull();
  });
});

describe('password rule', () => {
  it('matches the provider: 10+ chars with upper, lower and a digit', () => {
    expect(passwordProblem('curta1A')).toMatch(/10 caracteres/);
    expect(passwordProblem('semnumerosAA')).toMatch(/maiúsculas/);
    expect(passwordProblem('ValeAlto2026')).toBeNull();
  });
});

describe('password checklist', () => {
  it('is all ticked exactly when the rule accepts the password', () => {
    for (const password of ['', 'curta1A', 'semnumerosAA', 'SOMAIUSCULAS1', 'sominusculas1', 'ValeAlto2026', temporaryPassword()]) {
      expect(passwordChecks(password).every(c => c.ok)).toBe(passwordProblem(password) === null);
    }
  });
});

describe('choosing an access', () => {
  it('asks for a profile when the person is staff', () => {
    expect(resolveAccess({ role: 'staff' })).toEqual({ problem: expect.stringMatching(/perfil/) });
    expect(resolveAccess({ role: 'staff', profile: 'chefe' })).toEqual({ problem: expect.stringMatching(/perfil/) });
  });

  it('clears profile and clubs when the person is no longer staff', () => {
    for (const role of ['admin', 'user'] as const) {
      expect(resolveAccess({ role, profile: 'eventos', clubIds: ['a'] })).toEqual({ access: { role, profile: undefined, clubIds: undefined } });
    }
  });

  it('accepts the calls made before profiles existed', () => {
    expect(resolveAccess({ role: 'admin' })).toEqual({ access: { role: 'admin', profile: undefined, clubIds: undefined } });
  });

  it('limits to clubs only the profiles that allow it', () => {
    expect(resolveAccess({ role: 'staff', profile: 'eventos', clubIds: ['a', 'b', 'a'] })).toEqual({ access: { role: 'staff', profile: 'eventos', clubIds: ['a', 'b'] } });
    expect(resolveAccess({ role: 'staff', profile: 'eventos' })).toEqual({ access: { role: 'staff', profile: 'eventos', clubIds: undefined } });
    expect(resolveAccess({ role: 'staff', profile: 'tesouraria', clubIds: ['a'] })).toEqual({ problem: expect.stringMatching(/não se limita/) });
  });

  it('never stores an empty limit, which would look like access and open nothing', () => {
    expect(resolveAccess({ role: 'staff', profile: 'eventos', clubIds: [] })).toEqual({ problem: expect.stringMatching(/pelo menos um clube/) });
  });

  it('sees a real change only when role, profile or clubs differ', () => {
    expect(sameAccess({}, { role: 'user' })).toBe(true);
    expect(sameAccess({ role: 'staff', profile: 'eventos', clubIds: ['a', 'b'] }, { role: 'staff', profile: 'eventos', clubIds: ['b', 'a'] })).toBe(true);
    expect(sameAccess({ role: 'staff', profile: 'eventos' }, { role: 'staff', profile: 'eventos', clubIds: ['a'] })).toBe(false);
    expect(sameAccess({ role: 'staff', profile: 'eventos' }, { role: 'staff', profile: 'direcao' })).toBe(false);
  });

  it('is described in plain words in the activity log', () => {
    expect(describeAccess({ role: 'user' })).toBe('Sócio');
    expect(describeAccess({ role: 'staff', profile: 'eventos' })).toBe('Eventos e torneios');
    expect(describeAccess({ role: 'staff', profile: 'eventos' }, ['Petanca'])).toBe('Eventos e torneios (só Petanca)');
    expect(describeAccess({ role: 'staff', profile: 'eventos' }, ['Petanca', 'Sueca', 'Teatro'])).toBe('Eventos e torneios (só Petanca, Sueca e Teatro)');
  });
});

describe('role changes', () => {
  const base = { actorId: 'a', targetId: 'b', adminCount: 2 } as const;

  it('nobody removes their own access', () => {
    expect(roleChangeProblem({ ...base, targetId: 'a', targetRole: 'admin', nextRole: 'user' })).toMatch(/próprio/);
    expect(roleChangeProblem({ ...base, targetId: 'a', targetRole: 'admin', nextRole: 'removed' })).toMatch(/próprio/);
  });

  it('the last admin cannot be demoted or removed', () => {
    expect(roleChangeProblem({ ...base, adminCount: 1, targetRole: 'admin', nextRole: 'user' })).toMatch(/pelo menos um/);
    expect(roleChangeProblem({ ...base, adminCount: 1, targetRole: 'admin', nextRole: 'removed' })).toMatch(/pelo menos um/);
  });

  it('the command line has no account of its own, but still keeps the last admin', () => {
    expect(roleChangeProblem({ ...base, actorId: null, targetRole: 'admin', nextRole: 'user' })).toBeNull();
    expect(roleChangeProblem({ ...base, actorId: null, adminCount: 1, targetRole: 'admin', nextRole: 'staff' })).toMatch(/pelo menos um/);
  });

  it('becoming staff counts as leaving administration', () => {
    expect(roleChangeProblem({ ...base, targetId: 'a', targetRole: 'admin', nextRole: 'staff' })).toMatch(/próprio/);
    expect(roleChangeProblem({ ...base, adminCount: 1, targetRole: 'admin', nextRole: 'staff' })).toMatch(/pelo menos um/);
    expect(roleChangeProblem({ ...base, adminCount: 1, targetRole: 'staff', nextRole: 'user' })).toBeNull();
  });

  it('promoting, and demoting one of several admins, are allowed', () => {
    expect(roleChangeProblem({ ...base, targetRole: 'user', nextRole: 'admin' })).toBeNull();
    expect(roleChangeProblem({ ...base, targetRole: 'admin', nextRole: 'user' })).toBeNull();
  });
});

it('emails compare without case or spaces', () => {
  expect(normalizeEmail('  Nome.Apelido@Example.com ')).toBe('nome.apelido@example.com');
});

import type { MutationCtx } from '../convex/_generated/server';

type Row = Record<string, unknown> & { _id: string };
type Filter = [string, 'eq' | 'lt', unknown];

const HOUR = 60 * 60 * 1000;

/**
 * Just enough of Convex for the file rules: tables in memory, the index shapes
 * the code uses, and files whose URL is `https://s/<id>`.
 */
export function fakeStorageCtx(records: Record<string, Row[]> = {}) {
  const tables = new Map<string, Map<string, Row>>();
  const table = (name: string) => {
    if (!tables.has(name)) tables.set(name, new Map());
    return tables.get(name)!;
  };
  for (const [name, rows] of Object.entries(records)) rows.forEach(row => table(name).set(row._id, row));
  const tableOf = (id: string) => [...tables.values()].find(rows => rows.has(id))!;

  const deleted: string[] = [];
  const oldFiles = new Set<string>();
  let next = 0;

  const query = (name: string) => {
    const rows = (filters: Filter[] = []) => [...table(name).values()].filter(row =>
      filters.every(([field, op, value]) => (op === 'eq' ? row[field] === value : (row[field] as number) < (value as number))));
    return {
      collect: async () => rows(),
      withIndex: (_index: string, build: (q: unknown) => unknown) => {
        const filters: Filter[] = [];
        const q = {
          eq: (field: string, value: unknown) => { filters.push([field, 'eq', value]); return q; },
          lt: (field: string, value: unknown) => { filters.push([field, 'lt', value]); return q; },
        };
        build(q);
        return {
          first: async () => rows(filters)[0] ?? null,
          take: async (n: number) => rows(filters).slice(0, n),
          collect: async () => rows(filters),
        };
      },
    };
  };

  const ctx = {
    db: {
      query,
      get: async (id: string) => tableOf(id)?.get(id) ?? null,
      insert: async (name: string, doc: Record<string, unknown>) => { const _id = `${name}_${next++}`; table(name).set(_id, { _id, ...doc }); return _id; },
      patch: async (id: string, patch: Record<string, unknown>) => { tableOf(id).set(id, { ...tableOf(id).get(id)!, ...patch }); },
      delete: async (id: string) => { tableOf(id)?.delete(id); },
      system: { get: async (id: string) => (deleted.includes(id) ? null : { _creationTime: Date.now() - (oldFiles.has(id) ? HOUR : 0) }) },
    },
    storage: {
      getUrl: async (id: string) => (deleted.includes(id) ? null : `https://s/${id}`),
      delete: async (id: string) => { deleted.push(id); },
    },
  } as unknown as MutationCtx;

  return {
    ctx,
    deleted,
    /** Marks a file as uploaded long ago. */
    age: (id: string) => { oldFiles.add(id); },
    rows: (name: string) => [...table(name).values()],
    ledger: () => Object.fromEntries([...table('uploads').values()].map(row => [row.storageId as string, row.refs as number])),
  };
}

/**
 * The largest possible set of pairs in a graph (Edmonds' blossom algorithm).
 * The Swiss draw uses it to know, before settling on a pair, whether everyone
 * left can still meet someone new; guessing instead would sooner or later
 * leave the last two teams with a match they had already played.
 */

const NONE = -1;

/** For each vertex, the one it is paired with, or -1. `adjacent` must be symmetric. */
export function maximumMatching(adjacent: boolean[][]): number[] {
    const n = adjacent.length;
    const match: number[] = Array(n).fill(NONE);
    for (let root = 0; root < n; root++) {
        if (match[root] !== NONE) continue;
        let end = augmentingPath(adjacent, match, root);
        while (end.at !== NONE) {
            const before = end.parent[end.at];
            const next = match[before];
            match[end.at] = before;
            match[before] = end.at;
            end = { ...end, at: next };
        }
    }
    return match;
}

/** Breadth-first search for a free vertex reachable from `root`, folding odd cycles into one vertex. */
function augmentingPath(adjacent: boolean[][], match: number[], root: number): { at: number; parent: number[] } {
    const n = adjacent.length;
    const parent: number[] = Array(n).fill(NONE);
    const base = Array.from({ length: n }, (_, i) => i);
    const seen: boolean[] = Array(n).fill(false);
    const queue = [root];
    seen[root] = true;
    for (let head = 0; head < queue.length; head++) {
        const v = queue[head];
        for (let to = 0; to < n; to++) {
            if (!adjacent[v][to] || base[v] === base[to] || match[v] === to) continue;
            if (to === root || (match[to] !== NONE && parent[match[to]] !== NONE)) {
                foldCycle({ match, parent, base, seen, queue }, v, to);
            } else if (parent[to] === NONE) {
                parent[to] = v;
                if (match[to] === NONE) return { at: to, parent };
                seen[match[to]] = true;
                queue.push(match[to]);
            }
        }
    }
    return { at: NONE, parent };
}

interface Search { match: number[]; parent: number[]; base: number[]; seen: boolean[]; queue: number[] }

function foldCycle({ match, parent, base, seen, queue }: Search, v: number, to: number) {
    const top = commonBase(match, parent, base, v, to);
    const inCycle: boolean[] = Array(base.length).fill(false);
    const mark = (start: number, child: number) => {
        let at = start;
        let from = child;
        while (base[at] !== top) {
            inCycle[base[at]] = true;
            inCycle[base[match[at]]] = true;
            parent[at] = from;
            from = match[at];
            at = parent[match[at]];
        }
    };
    mark(v, to);
    mark(to, v);
    for (let i = 0; i < base.length; i++) {
        if (!inCycle[base[i]]) continue;
        base[i] = top;
        if (!seen[i]) {
            seen[i] = true;
            queue.push(i);
        }
    }
}

function commonBase(match: number[], parent: number[], base: number[], a: number, b: number): number {
    const onPath = new Set<number>();
    let at = a;
    for (;;) {
        at = base[at];
        onPath.add(at);
        if (match[at] === NONE) break;
        at = parent[match[at]];
    }
    at = b;
    for (;;) {
        at = base[at];
        if (onPath.has(at)) return at;
        at = parent[match[at]];
    }
}

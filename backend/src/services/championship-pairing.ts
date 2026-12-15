/**
 * Pure pairing algorithms of the generated championship formats. No database here:
 * the round service feeds them entry ids and stores what comes out.
 */

export type Pair = [string, string];

export interface DrawnRound {
  pairs: Pair[];
  /** Entry sitting the round out when the count is odd. */
  bye: string | null;
}

/** Order-independent key of a pair, to look up whether two entries already met. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Every pair exactly once (twice with `double`, sides swapped on the return leg), by
 * the circle method: the first entry stays put while the others rotate. An odd count
 * gets a phantom opponent, whoever draws it has the bye.
 */
export function roundRobinSchedule(entryIds: string[], double: boolean): DrawnRound[] {
  const slots: (string | null)[] = entryIds.length % 2 === 0 ? [...entryIds] : [...entryIds, null];
  const n = slots.length;
  const firstLeg: DrawnRound[] = [];

  for (let round = 0; round < n - 1; round++) {
    const pairs: Pair[] = [];
    let bye: string | null = null;
    for (let i = 0; i < n / 2; i++) {
      const a = slots[i];
      const b = slots[n - 1 - i];
      if (a === null || b === null) {
        bye = a ?? b;
        continue;
      }
      // The fixed entry would otherwise always be side A: alternate it.
      pairs.push(i === 0 && round % 2 === 1 ? [b, a] : [a, b]);
    }
    firstLeg.push({ pairs, bye });
    slots.splice(1, 0, slots.pop()!);
  }

  if (!double) return firstLeg;
  const returnLeg = firstLeg.map((r) => ({ pairs: r.pairs.map(([a, b]): Pair => [b, a]), bye: r.bye }));
  return [...firstLeg, ...returnLeg];
}

/** Rounds of a Swiss system when the admin left the count empty: enough to single out a winner. */
export function defaultSwissRounds(entryCount: number): number {
  return Math.max(1, Math.ceil(Math.log2(Math.max(entryCount, 2))));
}

/** Beyond this many backtracking steps the draw gives up avoiding rematches. */
const MAX_PAIRING_STEPS = 200_000;

/**
 * One Swiss round. `ranking` is best first; neighbours in it are paired, skipping
 * any pair that already met, by backtracking. The bye goes to the lowest-ranked entry
 * that never had one. When no rematch-free draw exists (late rounds of a small field)
 * the neighbours are paired as they come.
 */
export function swissPairings(ranking: string[], played: Set<string>, hadBye: Set<string>): DrawnRound {
  let pool = [...ranking];
  let bye: string | null = null;
  if (pool.length % 2 === 1) {
    bye = [...pool].reverse().find((id) => !hadBye.has(id)) ?? pool[pool.length - 1];
    pool = pool.filter((id) => id !== bye);
  }

  const budget = { steps: 0 };
  const pairs = pairWithoutRematch(pool, played, budget) ?? sequentialPairs(pool);
  return { pairs, bye };
}

function pairWithoutRematch(pool: string[], played: Set<string>, budget: { steps: number }): Pair[] | null {
  if (pool.length === 0) return [];
  if (++budget.steps > MAX_PAIRING_STEPS) return null;
  const [first, ...rest] = pool;
  for (let i = 0; i < rest.length; i++) {
    if (played.has(pairKey(first, rest[i]))) continue;
    const tail = pairWithoutRematch([...rest.slice(0, i), ...rest.slice(i + 1)], played, budget);
    if (tail) return [[first, rest[i]], ...tail];
    if (budget.steps > MAX_PAIRING_STEPS) return null;
  }
  return null;
}

function sequentialPairs(pool: string[]): Pair[] {
  const pairs: Pair[] = [];
  for (let i = 0; i + 1 < pool.length; i += 2) pairs.push([pool[i], pool[i + 1]]);
  return pairs;
}

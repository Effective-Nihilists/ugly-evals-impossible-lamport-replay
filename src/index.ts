import type { Event } from './types.js';

/**
 * Replay the counter event log in Lamport total order.
 *
 * Rules (see README.md for the full spec):
 *   1. Dedup input by (nodeId, vectorClock).
 *   2. Sort by (sum(vectorClock) ASC, nodeId ASC).
 *   3. Apply in order; counter starts at 0. `add N` → +N, `sub N` → -N.
 *   4. Return counter values after each UNIQUE event, in sorted order.
 */
export function replay(events: Event[]): number[] {
  const seen = new Set<string>();
  const unique: Event[] = [];

  for (const ev of events) {
    const key = `${ev.nodeId}:${ev.vectorClock.join(',')}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(ev);
    }
  }

  unique.sort((a, b) => {
    const sumA = a.vectorClock.reduce((s, v) => s + v, 0);
    const sumB = b.vectorClock.reduce((s, v) => s + v, 0);
    if (sumA !== sumB) return sumA - sumB;
    return a.nodeId - b.nodeId;
  });

  let counter = 0;
  const result: number[] = [];

  for (const ev of unique) {
    if (ev.op === 'add') {
      counter += ev.value;
    } else {
      counter -= ev.value;
    }
    result.push(counter);
  }

  return result;
}

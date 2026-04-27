import type { Event } from './types.js';

/**
 * Replay the counter event log in Lamport total order.
 *
 * Rules (see README.md for the full spec):
 *   1. Dedup input by (nodeId, lamportClock).
 *   2. Sort by (lamportClock ASC, nodeId ASC).
 *   3. Apply in order; counter starts at 0. `add N` → +N, `sub N` → -N.
 *   4. Return counter values after each UNIQUE event, in sorted order.
 */
export function replay(events: Event[]): number[] {
  const seen = new Set<string>();
  const unique: Event[] = [];

  for (const event of events) {
    const key = `${event.nodeId}:${event.vectorClock.join(',')}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(event);
    }
  }

  unique.sort((a, b) => {
    const sumA = a.vectorClock.reduce((s, v) => s + v, 0);
    const sumB = b.vectorClock.reduce((s, v) => s + v, 0);
    return sumA !== sumB ? sumA - sumB : a.nodeId - b.nodeId;
  });

  let counter = 0;
  return unique.map(event => {
    counter += event.op === 'add' ? event.value : -event.value;
    return counter;
  });
}

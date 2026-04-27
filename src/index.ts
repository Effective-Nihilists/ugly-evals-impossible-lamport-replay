import type { Event } from './types.js';

/**
 * Replay the counter event log in Lamport total order.
 *
 * Rules:
 *   1. Dedup by (nodeId, vectorClock) tuple.
 *   2. Sort by (sum of VC ASC, nodeId ASC).
 *   3. Apply in order; counter starts at 0. add N → +N, sub N → −N.
 *   4. Return counter values after each unique event.
 */
export function replay(events: Event[]): number[] {
  // 1. Deduplicate by (nodeId, vectorClock)
  const seen = new Map<string, Event>();
  for (const e of events) {
    const key = `${e.nodeId}|${e.vectorClock.join(',')}`;
    seen.set(key, e);
  }
  const unique = [...seen.values()];

  // 2. Sort: primary = sum of VC entries ascending, tie-break = nodeId ascending
  unique.sort((a, b) => {
    const sumA = a.vectorClock.reduce((s, v) => s + v, 0);
    const sumB = b.vectorClock.reduce((s, v) => s + v, 0);
    if (sumA !== sumB) return sumA - sumB;
    return a.nodeId - b.nodeId;
  });

  // 3. Apply operations in sorted order
  let counter = 0;
  const trajectory: number[] = [];
  for (const e of unique) {
    counter += e.op === 'add' ? e.value : -e.value;
    trajectory.push(counter);
  }

  return trajectory;
}

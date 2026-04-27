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
export function replay(_events: Event[]): number[] {
  throw new Error('replay: not implemented');
}

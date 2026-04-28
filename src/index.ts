import type { Event } from './types.js';

export function replay(events: Event[]): number[] {
  const seen = new Set<string>();
  const unique: Event[] = [];
  for (const e of events) {
    const key = `${e.nodeId}|${e.vectorClock.join(',')}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(e);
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
  for (const e of unique) {
    counter += e.op === 'add' ? e.value : -e.value;
    result.push(counter);
  }
  return result;
}

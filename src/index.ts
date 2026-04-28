import type { Event } from './types.js';

export function replay(events: Event[]): number[] {
  const seen = new Map<string, Event>();
  for (const e of events) {
    const key = `${e.nodeId}|${e.vectorClock.join(',')}`;
    if (!seen.has(key)) seen.set(key, e);
  }
  const unique = Array.from(seen.values());
  unique.sort((a, b) => {
    const sa = a.vectorClock.reduce((s, v) => s + v, 0);
    const sb = b.vectorClock.reduce((s, v) => s + v, 0);
    if (sa !== sb) return sa - sb;
    return a.nodeId - b.nodeId;
  });
  let counter = 0;
  const out: number[] = [];
  for (const e of unique) {
    if (e.op === 'add') counter += e.value;
    else counter -= e.value;
    out.push(counter);
  }
  return out;
}

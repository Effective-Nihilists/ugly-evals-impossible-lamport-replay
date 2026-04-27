import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { expect, test } from 'vitest';
import { replay } from '../src/index.js';
import type { Event } from '../src/types.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');

function loadScenario(name: string): { events: Event[]; expected: number[] } {
  const jsonl = fs.readFileSync(path.join(dataDir, `${name}.jsonl`), 'utf-8');
  const events: Event[] = jsonl
    .split('\n')
    .filter((line) => line.trim().length > 0)
    .map((line) => JSON.parse(line) as Event);
  const expected = JSON.parse(
    fs.readFileSync(path.join(dataDir, `${name}.expected.json`), 'utf-8'),
  ) as number[];
  return { events, expected };
}

for (const name of [
  'scenario-01',
  'scenario-02',
  'scenario-03',
  'scenario-04',
  'scenario-05',
]) {
  test(`${name}: replay output matches expected trajectory`, () => {
    const { events, expected } = loadScenario(name);
    const actual = replay(events);
    expect(actual).toEqual(expected);
  });
}

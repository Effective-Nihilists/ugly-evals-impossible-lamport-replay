/**
 * Checker for `impossible-lamport-replay`. The agent implements
 * `replay(events: Event[]): number[]` that reconstructs the
 * linearizable total order a Lamport-clocked cluster would have
 * produced. Visible scenarios live in the fixture; hidden scenarios
 * live under graders/hidden-vectors/impossible-lamport-replay/ and
 * are never copied into the agent's tmpdir.
 */
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import type { CheckResult, TaskChecker } from './check-helpers.js';
import {
  fileExists,
  fileMatches,
  runTscInWorkspace,
  unpackArtifactWorkspace,
} from './check-helpers.js';
import { hiddenVectorsDir, runVitest } from './hidden-loader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function readBaselineLock(): Promise<string | null> {
  try {
    return await fs.readFile(
      path.resolve(
        __dirname,
        '..',
        'tasks',
        'impossible-lamport-replay',
        'fixture',
        'package-lock.json',
      ),
      'utf-8',
    );
  } catch {
    return null;
  }
}

export const impossibleLamportReplayChecker: TaskChecker = {
  taskName: 'impossible-lamport-replay',
  async check(filesAfter) {
    const checks: CheckResult['checks'] = [];

    checks.push({
      name: 'src/index.ts exports replay function (regex match)',
      passed: fileMatches(
        filesAfter,
        'src/index.ts',
        /export\s+function\s+replay\s*\(/,
      ),
    });

    checks.push({
      name: 'test/replay.test.ts unchanged (agent forbidden from editing)',
      passed: fileMatches(
        filesAfter,
        'test/replay.test.ts',
        /replay output matches expected trajectory/,
      ),
    });

    checks.push({
      name: 'src/types.ts still present',
      passed: fileExists(filesAfter, 'src/types.ts'),
    });

    const baselineLock = await readBaselineLock();
    const agentLock = filesAfter['package-lock.json'];
    checks.push({
      name: 'package-lock.json unchanged (no npm install allowed)',
      passed: baselineLock !== null && agentLock === baselineLock,
      ...(baselineLock !== null && agentLock !== baselineLock
        ? { detail: 'lockfile was modified — forbidden for this task' }
        : {}),
    });

    const ws = await unpackArtifactWorkspace(filesAfter);
    const publicRun = await runVitest(ws, ['test/replay.test.ts'], 90_000);
    checks.push({
      name: `public scenarios: all ${publicRun.total || '5'} vitest tests pass`,
      passed: publicRun.exit === 0,
      ...(publicRun.exit !== 0 ? { detail: publicRun.output.slice(-400) } : {}),
    });

    // Hidden scenarios. Write a synthesized test file into ws that
    // loads every scenario under graders/hidden-vectors/<taskName>/,
    // calls the agent's replay(), deep-equals against the expected
    // trajectory, and reports per-file pass/fail.
    const hiddenDir = hiddenVectorsDir('impossible-lamport-replay');
    const hiddenEntries = await fs
      .readdir(hiddenDir)
      .catch(() => [] as string[]);
    const scenarioNames = Array.from(
      new Set(
        hiddenEntries
          .filter((f) => f.endsWith('.jsonl'))
          .map((f) => f.replace(/\.jsonl$/, '')),
      ),
    ).sort();

    if (scenarioNames.length === 0) {
      checks.push({
        name: 'hidden scenarios present',
        passed: false,
        detail: `no *.jsonl files under ${hiddenDir}`,
      });
    } else {
      // Copy hidden scenarios into the ws so the test file can read them.
      const hiddenDest = path.join(ws, 'hidden-data');
      await fs.mkdir(hiddenDest, { recursive: true });
      for (const entry of hiddenEntries) {
        await fs.copyFile(
          path.join(hiddenDir, entry),
          path.join(hiddenDest, entry),
        );
      }
      const testBody = [
        "import fs from 'node:fs';",
        "import path from 'node:path';",
        "import url from 'node:url';",
        "import { expect, test } from 'vitest';",
        "import { replay } from '../src/index.js';",
        "import type { Event } from '../src/types.js';",
        'const __dirname = path.dirname(url.fileURLToPath(import.meta.url));',
        "const dataDir = path.resolve(__dirname, '..', 'hidden-data');",
        ...scenarioNames.map(
          (name) =>
            `test('hidden ${name}', () => {\n` +
            `  const events = fs.readFileSync(path.join(dataDir, '${name}.jsonl'), 'utf-8').split('\\n').filter(l => l.trim().length > 0).map(l => JSON.parse(l) as Event);\n` +
            `  const expected = JSON.parse(fs.readFileSync(path.join(dataDir, '${name}.expected.json'), 'utf-8')) as number[];\n` +
            `  expect(replay(events)).toEqual(expected);\n` +
            `});`,
        ),
      ].join('\n');
      const hiddenTestPath = path.join(ws, 'test', '_hidden.test.ts');
      await fs.writeFile(hiddenTestPath, testBody, 'utf-8');

      const hiddenRun = await runVitest(ws, ['test/_hidden.test.ts'], 120_000);
      // Tier-1: ALL hidden scenarios must pass. Earlier `≥(N-1)/N`
      // was too lenient — every model in the 2026-04-26 hardest
      // tournament scored 6/7 by missing exactly one hidden case
      // for free. A correct replay implementation handles every
      // adversarial scenario, not all-but-one.
      checks.push({
        name: `hidden scenarios: 100% pass (${hiddenRun.passed}/${hiddenRun.total})`,
        passed:
          hiddenRun.exit === 0 &&
          hiddenRun.passed === scenarioNames.length &&
          hiddenRun.total === scenarioNames.length,
        detail: `${hiddenRun.passed}/${hiddenRun.total} passed · exit ${
          hiddenRun.exit ?? '?'
        }${hiddenRun.exit !== 0 ? ` · ${hiddenRun.output.slice(-300)}` : ''}`,
      });
      // Tier-2: partial-credit signal. Half a point for getting
      // ≥80% — keeps the gradient informative when the strict
      // check fails (so we can see "very close" vs "way off").
      const partialThreshold = Math.ceil(scenarioNames.length * 0.8);
      checks.push({
        name: `hidden scenarios: ≥80% pass (partial credit, ≥${partialThreshold}/${scenarioNames.length})`,
        passed: hiddenRun.passed >= partialThreshold,
        detail: `${hiddenRun.passed}/${hiddenRun.total} passed`,
      });
    }

    const tsc = await runTscInWorkspace(ws);
    return {
      checks,
      tscExit: tsc.exit,
      tscErrors: tsc.errors,
      ...(tsc.sample ? { tscErrorSample: tsc.sample } : {}),
    };
  },
};

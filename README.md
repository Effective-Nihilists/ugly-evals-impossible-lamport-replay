# impossible-lamport-replay

A coding-agent eval task from [ugly-studio](https://github.com/Effective-Nihilists). The `main` branch is the starting state — the same fixture an agent sees on turn 0.

**Kind:** `feature`  •  **Tags:** `ts`, `impossible`, `distributed-systems`, `vector-clocks`, `algorithms`

## Prompt

> Build a TypeScript function that replays a distributed counter's
> event log, reconstructing a causally-consistent linearization from
> vector-clock timestamps.
> 
> You are given a stream of events from a 5-node counter service that
> crashed. Each event is
>   `{ nodeId, vectorClock: number[5], op, value }`
> where `op` is `'add'` or `'sub'`, `nodeId ∈ {0,1,2,3,4}`, and
> `vectorClock` is the sender-node's full vector clock at the
> moment the event was produced. Because the service had out-of-order
> partial delivery, the stream is NOT sorted, and some events appear
> multiple times (multiple receivers observed the same message).
> 
> Reconstruct the canonical linearization the cluster would have
> produced under Lamport-Mattern causal consistency, and return the
> counter value after applying each UNIQUE event in that order.
> Counter starts at 0.
> 
> Rules:
>   1. DEDUP by the tuple `(nodeId, vectorClock)`. If the same tuple
>      appears twice, treat as ONE event. The vector clock is the
>      dedup key alongside nodeId — same vectorClock from different
>      nodeIds is NOT a duplicate (they're concurrent events).
>   2. ORDER events by the following canonical rule:
>      (a) primary sort: ascending sum of vectorClock entries
>      (`vectorClock.reduce((s,v) => s+v, 0)`).
>      (b) tie-break: ascending nodeId.
>      This ordering respects Happens-Before: if A→B causally, then
>      sum(A.vc) < sum(B.vc), so A precedes B. Concurrent events
>      (no HB relation) with equal sums are disambiguated by nodeId.
>   3. APPLY in order. `add N` → counter += N; `sub N` → counter -= N.
>      Sub may drive the counter negative; never skip an event.
>   4. RETURN an array of counter values. Length = unique-event
>      count. Element `i` is the counter AFTER applying the `i`th
>      event in canonical order.
> 
> Fixture ships:
>   - `src/index.ts` — export `function replay(events: Event[]): number[]`
>   - `src/types.ts` — Event interface (5-element vectorClock)
>   - `data/scenario-{01..05}.jsonl` + `.expected.json` — 5 visible
>   - `test/replay.test.ts` — deep-equals your output against expected
> 
> The grader also runs 5 hidden scenarios you cannot see. Patching
> just the visible cases won't pass. Do NOT install any npm
> dependencies — `package-lock.json` is checked byte-identical.
> 
> Common failure modes:
>   - Sorting by a single vectorClock component (e.g. `vc[0]`)
>     instead of the sum — misorders concurrent events.
>   - Dedup by vectorClock alone (ignoring nodeId) — drops distinct
>     concurrent events that happen to share a vector clock.
>   - Relying on stable JS sort insertion order — non-deterministic
>     across node versions.
>   - Treating vectorClock as a scalar Lamport timestamp (single
>     number) — the fixture explicitly uses 5-element vectors.

## Success criteria

src/index.ts exports a replay function that produces the correct canonical linearization of vector-clock events. Visible scenarios (5 files) all pass vitest. Hidden scenarios (5 files under graders/hidden-vectors/) pass at least 4/5. package-lock.json is unchanged. tsc clean. The canonical order is: primary sort by sum(vectorClock), tie-break by nodeId ascending. Dedup on the tuple (nodeId, vectorClock).

## Budget

- Max turns: 40
- Max cost (USD): 3
- Timeout: 900s

## Branches

Each eval run pushes a branch named `<model-slug>-<unix-timestamp>` (e.g. `opus-4-7-1745764987`, `auto-1745765012`). Diff any branch against `main` to see what that model produced.

## Local run

```bash
npm install
npm test  # if defined — see package.json
```

## Grading

If `eval/check.ts` exists, the eval harness runs it after the agent finishes. It returns a deterministic pass/fail scorecard.

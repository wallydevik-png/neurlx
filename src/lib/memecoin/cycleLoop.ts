export interface CyclePassResult {
  skipped?: string;
  exits?: string[];
  entries?: string[];
  notes?: string[];
  scan?: { universe: number; verdicts: { snipe: number } } | null;
  scanned?: number;
}

export interface CycleLoopResult {
  passes: number;
  skipped?: string;
  exits: string[];
  entries: string[];
  notes: string[];
  scan: CyclePassResult["scan"];
  scanned: number;
}

export async function runBoundedCycleLoop(
  pass: () => Promise<CyclePassResult>,
  deadlineMs: number,
  minGapMs = 4000,
  now: () => number = Date.now,
  wait: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
): Promise<CycleLoopResult> {
  const aggregate: CycleLoopResult = { passes: 0, exits: [], entries: [], notes: [], scan: null, scanned: 0 };
  while (now() < deadlineMs) {
    const result = await pass();
    aggregate.passes += 1;
    aggregate.exits.push(...(result.exits ?? []));
    aggregate.entries.push(...(result.entries ?? []));
    aggregate.notes.push(...(result.notes ?? []));
    aggregate.scan = result.scan ?? aggregate.scan;
    aggregate.scanned = result.scanned ?? aggregate.scanned;
    if (result.skipped) {
      aggregate.skipped = result.skipped;
      break;
    }
    const remaining = deadlineMs - now();
    if (remaining < minGapMs) break;
    await wait(minGapMs);
  }
  return aggregate;
}

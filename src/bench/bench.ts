import { Chess, SQUARES } from 'chess.js';
import type { Square } from 'chess.js';

export const SCENARIOS = ['S1', 'S2', 'S3', 'S4', 'S5'] as const;
export const VARIANTS = ['stock', 'optimized', 'drag', 'handlers'] as const;
export const REPEATS = 3;

export type BenchScenario = (typeof SCENARIOS)[number];
export type BenchVariant = (typeof VARIANTS)[number];
export type BenchTrial = { scenario: BenchScenario; variant: BenchVariant; repeat: number };
export type BenchFrame =
  | { kind: 'position'; position: string }
  | { kind: 'parent'; counter: number; inlineOptions: boolean }
  | { kind: 'highlight'; square: Square };

type Summary = { median: number; p95: number; max: number };
export type BenchSample = { workTimes: number[]; frameTimes: number[]; longFrames: number | null };
export type BenchRow = Pick<BenchTrial, 'scenario' | 'variant'> &
  Pick<BenchSample, 'longFrames'> & { work: Summary; frameMedian: number };

// Kasparov vs. Topalov, Wijk aan Zee 1999, the first 30 moves of the reference game.
const REPLAY_PGN = `
1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5
7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7
12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6
17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4
22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5
27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 *
`.trim();

export const DRAG_PATH = ['e2', 'e3', 'd3', 'c3', 'c4', 'd4', 'e4'] as const;
export const DRAG_REPEATS = 10;
export const DROP_POSITION = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

export function framesFor(scenario: Exclude<BenchScenario, 'S5'>): BenchFrame[] {
  if (scenario === 'S1') {
    const chess = new Chess();
    chess.loadPgn(REPLAY_PGN, { strict: true });
    return chess.history({ verbose: true }).map(({ after }) => ({ kind: 'position', position: after }));
  }
  if (scenario === 'S4') {
    return SQUARES.slice(0, 50).map((square) => ({ kind: 'highlight', square }));
  }
  return Array.from({ length: 100 }, (_, index) => ({
    kind: 'parent',
    counter: index + 1,
    inlineOptions: scenario === 'S3',
  }));
}

export function summarizeTimes(times: readonly number[]): Summary {
  const sorted = [...times].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle];
  const lower = sorted[middle - 1];
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
  const max = sorted.at(-1);
  if (upper === undefined || p95 === undefined || max === undefined) throw new Error('No timing samples');
  const median = sorted.length % 2 === 0 && lower !== undefined ? (lower + upper) / 2 : upper;
  return { median, p95, max };
}

/**
 * Finish one scenario at a time, alternating builds so each has the same number of samples. Each repeat starts one
 * build later (A B C D, B C D A, …): on a phone that heats up, a fixed order made the last builds slower.
 */
export async function runBenchmark(
  scenarios: readonly BenchScenario[],
  measure: (trial: BenchTrial) => Promise<BenchSample>,
  onRow: (row: BenchRow) => void,
): Promise<string | null> {
  for (const scenario of scenarios) {
    const samples: Record<BenchVariant, BenchSample[]> = { stock: [], optimized: [], drag: [], handlers: [] };
    try {
      for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
        const shift = (repeat - 1) % VARIANTS.length;
        for (const variant of [...VARIANTS.slice(shift), ...VARIANTS.slice(0, shift)]) {
          samples[variant].push(await measure({ scenario, variant, repeat }));
        }
      }
      for (const variant of VARIANTS) {
        const finished = samples[variant];
        const work = summarizeTimes(finished.flatMap(({ workTimes }) => workTimes));
        const { median: frameMedian } = summarizeTimes(finished.flatMap(({ frameTimes }) => frameTimes));
        const longFrames = finished.reduce<number | null>(
          (total, run) => (total === null || run.longFrames === null ? null : total + run.longFrames),
          0,
        );
        onRow({ scenario, variant, work, frameMedian, longFrames });
      }
    } catch (error) {
      return `Scenario ${scenario} failed. ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  return null;
}

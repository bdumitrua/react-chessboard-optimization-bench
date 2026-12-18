import { Chess, SQUARES } from 'chess.js';
import { columnIndexToChessColumn, fenStringToPositionObject } from 'react-chessboard-stock';
import type { PositionDataType } from 'react-chessboard-stock';

export const BOARD_SIZES = [8, 16] as const;
export const SCENARIOS = ['S1', 'S2', 'S3', 'S4', 'S5'] as const;
/** The builds the browser benchmark can compare: stock and both changes, before and after review. */
export const VARIANTS = ['stock', 'optimized', 'handlers', 'optimizedReviewed', 'handlersReviewed', 'simple'] as const;
export const REPEATS = 3;

export type BoardSize = (typeof BOARD_SIZES)[number];
export type BenchScenario = (typeof SCENARIOS)[number];
export type BenchVariant = (typeof VARIANTS)[number];
export type BenchTrial = { scenario: BenchScenario; variant: BenchVariant; repeat: number };
export type BenchFrame =
  | { kind: 'position'; position: string | PositionDataType }
  | { kind: 'parent'; counter: number; inlineOptions: boolean }
  | { kind: 'highlight'; square: string };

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

const START_POSITION = new Chess().fen();

/** The start position copied into the three quadrants outside a1-h8. */
function startCopies(): PositionDataType {
  const copies: PositionDataType = {};
  for (const [square, piece] of Object.entries(fenStringToPositionObject(START_POSITION, 8, 8))) {
    const column = square.charCodeAt(0) - 'a'.charCodeAt(0);
    const rightFile = columnIndexToChessColumn(column + 8, 16, 'white');
    const lowerRank = Number(square.slice(1));
    const upperRank = lowerRank + 8;
    copies[`${rightFile}${lowerRank}`] = piece;
    copies[`${square[0]}${upperRank}`] = piece;
    copies[`${rightFile}${upperRank}`] = piece;
  }
  return copies;
}

const START_COPIES = startCopies();

/** Only the a1-h8 quadrant plays, so each move changes one piece as on 8×8; the copies keep the board full. */
function largePosition(fen: string): PositionDataType {
  return { ...START_COPIES, ...fenStringToPositionObject(fen, 8, 8) };
}

const LARGE_START_POSITION = largePosition(START_POSITION);
const LARGE_DROP_POSITION = largePosition(DROP_POSITION);

export function dragPositionFor(size: BoardSize, didDrop: boolean): string | PositionDataType {
  if (size === 8) return didDrop ? DROP_POSITION : START_POSITION;
  return didDrop ? LARGE_DROP_POSITION : LARGE_START_POSITION;
}

function highlightSquares(size: BoardSize): string[] {
  if (size === 8) return SQUARES.slice(0, 50);
  // Advancing five squares at a time visits every rank and file in 50 steps.
  return Array.from({ length: 50 }, (_, index) => {
    const offset = index * 5;
    const file = columnIndexToChessColumn(offset % size, size, 'white');
    return `${file}${Math.floor(offset / size) + 1}`;
  });
}

export function framesFor(scenario: Exclude<BenchScenario, 'S5'>, size: BoardSize = 8): BenchFrame[] {
  if (scenario === 'S1') {
    const chess = new Chess();
    chess.loadPgn(REPLAY_PGN, { strict: true });
    return chess.history({ verbose: true }).map(({ after }) => ({
      kind: 'position',
      position: size === 16 ? largePosition(after) : after,
    }));
  }
  if (scenario === 'S4') {
    return highlightSquares(size).map((square) => ({ kind: 'highlight', square }));
  }
  return Array.from({ length: 100 }, (_, index) => ({
    kind: 'parent',
    counter: index + 1,
    inlineOptions: scenario === 'S3',
  }));
}

export type BenchResults = Record<BoardSize, BenchRow[]>;

/**
 * The builds a run compares unless the page picks others: all five on 8×8; on 16×16, stock and the full optimization
 * before and after review, to show how the cost scales with the number of squares.
 */
export function defaultVariants(size: BoardSize): readonly BenchVariant[] {
  return size === 16 ? ['stock', 'handlers', 'handlersReviewed'] : VARIANTS;
}

function rowOrder({ scenario, variant }: BenchRow): number {
  return SCENARIOS.indexOf(scenario) * VARIANTS.length + VARIANTS.indexOf(variant);
}

/** A finished scenario replaces only its own rows, so results of earlier runs stay in the table. */
export function mergeRow(rows: readonly BenchRow[], row: BenchRow): BenchRow[] {
  const others = rows.filter(({ scenario, variant }) => scenario !== row.scenario || variant !== row.variant);
  return [...others, row].sort((first, second) => rowOrder(first) - rowOrder(second));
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
 * build later (A B C, B C A, C A B): on a phone that heats up, a fixed order made the last builds slower. Builds run
 * in the order given.
 */
export async function runBenchmark(
  scenarios: readonly BenchScenario[],
  measure: (trial: BenchTrial) => Promise<BenchSample>,
  onRow: (row: BenchRow) => void,
  size: BoardSize = 8,
  variants: readonly BenchVariant[] = defaultVariants(size),
): Promise<string | null> {
  for (const scenario of scenarios) {
    const samples = new Map<BenchVariant, BenchSample[]>(variants.map((variant) => [variant, []]));
    try {
      for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
        const shift = (repeat - 1) % variants.length;
        for (const variant of [...variants.slice(shift), ...variants.slice(0, shift)]) {
          samples.get(variant)?.push(await measure({ scenario, variant, repeat }));
        }
      }
      for (const variant of variants) {
        const finished = samples.get(variant) ?? [];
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

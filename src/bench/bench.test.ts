import { Chess } from 'chess.js';
import { describe, expect, it, vi } from 'vitest';

import {
  DRAG_PATH,
  DEFAULT_VARIANTS,
  DRAG_REPEATS,
  VARIANTS,
  dragPositionFor,
  framesFor,
  mergeRow,
  runBenchmark,
  summarizeTimes,
  type BenchRow,
  type BenchTrial,
} from './bench.ts';
import { measurePaints } from './paint.ts';
import { boardBenchReport, scenarioBands } from './report.ts';

const THREE_BUILDS = ['stock', 'optimized', 'handlers'] as const;

// First 60 plies of Kasparov vs. Topalov (1999), in UCI notation.
const REFERENCE_MOVES = [
  'e2e4', 'd7d6', 'd2d4', 'g8f6', 'b1c3', 'g7g6', 'c1e3', 'f8g7', 'd1d2', 'c7c6',
  'f2f3', 'b7b5', 'g1e2', 'b8d7', 'e3h6', 'g7h6', 'd2h6', 'c8b7', 'a2a3', 'e7e5',
  'e1c1', 'd8e7', 'c1b1', 'a7a6', 'e2c1', 'e8c8', 'c1b3', 'e5d4', 'd1d4', 'c6c5',
  'd4d1', 'd7b6', 'g2g3', 'c8b8', 'b3a5', 'b7a8', 'f1h3', 'd6d5', 'h6f4', 'b8a7',
  'h1e1', 'd5d4', 'c3d5', 'b6d5', 'e4d5', 'e7d6', 'd1d4', 'c5d4', 'e1e7', 'a7b6',
  'f4d4', 'b6a5', 'b2b4', 'a5a4', 'd4c3', 'd6d5', 'e7a7', 'a8b7', 'a7b7', 'd5c4',
];

describe('board benchmark', () => {
  it('rotates the starting build on each repeat', async () => {
    const variants: string[] = [];
    const rows: string[] = [];
    const error = await runBenchmark(['S5'], async ({ variant }) => {
      variants.push(variant);
      return { workTimes: [1], frameTimes: [16], longFrames: null };
    }, ({ variant }) => rows.push(variant), ['stock', 'handlers', 'handlersReviewed']);

    expect(error).toBeNull();
    expect(variants).toEqual([
      'stock', 'handlers', 'handlersReviewed',
      'handlers', 'handlersReviewed', 'stock',
      'handlersReviewed', 'stock', 'handlers',
    ]);
    expect(rows).toEqual(['stock', 'handlers', 'handlersReviewed']);
  });

  it('ticks stock and the final version by default and runs only the chosen builds, in the given order', async () => {
    expect(DEFAULT_VARIANTS).toEqual(['stock', 'simple']);
    expect(DEFAULT_VARIANTS.at(-1)).toBe(VARIANTS.at(-1));
    const chosen: string[] = [];
    const error = await runBenchmark(['S2'], async ({ variant }) => {
      chosen.push(variant);
      return { workTimes: [1], frameTimes: [16], longFrames: null };
    }, () => {}, ['handlersReviewed', 'stock']);

    expect(error).toBeNull();
    expect(chosen).toEqual(['handlersReviewed', 'stock', 'stock', 'handlersReviewed', 'handlersReviewed', 'stock']);
  });

  it('replays all 60 plies in the a1-h8 quadrant while the other quadrants keep the start position', () => {
    const frames = framesFor('S1', 16);
    expect(frames).toHaveLength(60);
    const first = frames[0];
    const afterCapture = frames[15];
    const last = frames[59];
    if (first?.kind !== 'position' || afterCapture?.kind !== 'position' || last?.kind !== 'position') {
      throw new Error('Expected replay positions');
    }
    expect(Object.keys(first.position)).toHaveLength(128);
    expect(first.position).toMatchObject({
      e4: { pieceType: 'wP' }, m2: { pieceType: 'wP' },
      e10: { pieceType: 'wP' }, m10: { pieceType: 'wP' },
      h8: { pieceType: 'bR' }, p16: { pieceType: 'bR' },
    });
    for (const square of ['e2', 'm4', 'e12', 'm12']) expect(first.position).not.toHaveProperty(square);
    expect(Object.keys(afterCapture.position)).toHaveLength(127);
    expect(afterCapture.position).toMatchObject({ h6: { pieceType: 'bB' }, p15: { pieceType: 'bP' } });
    for (const square of ['p6', 'h14', 'p14']) expect(afterCapture.position).not.toHaveProperty(square);
    expect(last.position).toMatchObject({ c4: { pieceType: 'bQ' }, l16: { pieceType: 'bQ' } });
    for (const square of ['k4', 'c12', 'k12']) expect(last.position).not.toHaveProperty(square);
  });

  it.each([
    { scenario: 'S2' as const, inlineOptions: false },
    { scenario: 'S3' as const, inlineOptions: true },
  ])('keeps 100 parent updates in $scenario on 16x16', ({ scenario, inlineOptions }) => {
    const frames = framesFor(scenario, 16);
    expect(frames).toHaveLength(100);
    expect(frames[0]).toEqual({ kind: 'parent', counter: 1, inlineOptions });
    expect(frames[99]).toEqual({ kind: 'parent', counter: 100, inlineOptions });
  });

  it('visits 50 distinct highlights across all 16 ranks and files in fixed order', () => {
    const squares = framesFor('S4', 16).flatMap((frame) => frame.kind === 'highlight' ? [frame.square] : []);
    expect(squares).toEqual([
      'a1', 'f1', 'k1', 'p1', 'e2', 'j2', 'o2', 'd3', 'i3', 'n3',
      'c4', 'h4', 'm4', 'b5', 'g5', 'l5', 'a6', 'f6', 'k6', 'p6',
      'e7', 'j7', 'o7', 'd8', 'i8', 'n8', 'c9', 'h9', 'm9', 'b10',
      'g10', 'l10', 'a11', 'f11', 'k11', 'p11', 'e12', 'j12', 'o12', 'd13',
      'i13', 'n13', 'c14', 'h14', 'm14', 'b15', 'g15', 'l15', 'a16', 'f16',
    ]);
  });

  it('moves only the e2 pawn when the large board drag lands on e4', () => {
    const start = dragPositionFor(16, false);
    const end = dragPositionFor(16, true);
    expect(start).toMatchObject({ e2: { pieceType: 'wP' }, m2: { pieceType: 'wP' } });
    expect(start).not.toHaveProperty('e4');
    expect(end).toMatchObject({ e4: { pieceType: 'wP' }, m2: { pieceType: 'wP' }, e10: { pieceType: 'wP' } });
    expect(end).not.toHaveProperty('e2');
    expect(Object.keys(end)).toHaveLength(128);
  });

  it('BNCH-2 shifts the order of the three builds each repeat and aggregates all three repeats per variant', async () => {
    const trials: BenchTrial[] = [];
    const rows: BenchRow[] = [];
    const error = await runBenchmark(
      ['S2', 'S3'],
      async (trial) => {
        trials.push(trial);
        return {
          workTimes: [trial.repeat, trial.repeat + 1],
          frameTimes: [16, 16 + trial.repeat],
          longFrames: 1,
        };
      },
      (row) => rows.push(row),
      THREE_BUILDS,
    );

    expect(error).toBeNull();
    expect(trials.map(({ scenario, variant, repeat }) => [scenario, variant, repeat])).toEqual([
      ['S2', 'stock', 1],
      ['S2', 'optimized', 1],
      ['S2', 'handlers', 1],
      ['S2', 'optimized', 2],
      ['S2', 'handlers', 2],
      ['S2', 'stock', 2],
      ['S2', 'handlers', 3],
      ['S2', 'stock', 3],
      ['S2', 'optimized', 3],
      ['S3', 'stock', 1],
      ['S3', 'optimized', 1],
      ['S3', 'handlers', 1],
      ['S3', 'optimized', 2],
      ['S3', 'handlers', 2],
      ['S3', 'stock', 2],
      ['S3', 'handlers', 3],
      ['S3', 'stock', 3],
      ['S3', 'optimized', 3],
    ]);
    expect(rows).toEqual([
      { scenario: 'S2', variant: 'stock', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
      { scenario: 'S2', variant: 'optimized', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
      { scenario: 'S2', variant: 'handlers', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
      { scenario: 'S3', variant: 'stock', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
      { scenario: 'S3', variant: 'optimized', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
      { scenario: 'S3', variant: 'handlers', work: { median: 2.5, p95: 4, max: 4 }, frameMedian: 16.5, longFrames: 3 },
    ]);
  });

  it('BNCH-2 scripts 100 stable and inline parent updates, 50 moving highlights, and ten six-square drags', () => {
    const stable = framesFor('S2');
    const inline = framesFor('S3');
    const highlights = framesFor('S4');
    expect(stable).toHaveLength(100);
    expect(stable[0]).toEqual({ kind: 'parent', counter: 1, inlineOptions: false });
    expect(stable[99]).toEqual({ kind: 'parent', counter: 100, inlineOptions: false });
    expect(inline).toEqual(stable.map((frame) => ({ ...frame, inlineOptions: true })));
    expect(highlights).toHaveLength(50);
    expect(new Set(highlights.map((frame) => (frame.kind === 'highlight' ? frame.square : null))).size).toBe(50);
    expect(DRAG_PATH).toEqual(['e2', 'e3', 'd3', 'c3', 'c4', 'd4', 'e4']);
    expect(DRAG_REPEATS).toBe(10);
  });

  it.each([
    { times: [7], summary: { median: 7, p95: 7, max: 7 } },
    { times: [4, 1, 3, 2], summary: { median: 2.5, p95: 4, max: 4 } },
    { times: [9, 1, 2], summary: { median: 2, p95: 9, max: 9 } },
    {
      times: [20, 19, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18],
      summary: { median: 10.5, p95: 19, max: 20 },
    },
  ])('BNCH-3 calculates the median and nearest-rank p95 of $times', ({ times, summary }) => {
    expect(summarizeTimes(times)).toEqual(summary);
  });

  it('BNCH-3 rejects an empty set of step times', () => {
    expect(() => summarizeTimes([])).toThrow('No timing samples');
  });

  it('BNCH-3 counts work the change schedules for a later task, separately from the wait for paint', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const requestedFrame = new Promise<FrameRequestCallback>((resolve) => {
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
        resolve(callback);
        return 1;
      });
    });
    try {
      const measurement = measurePaints((step) =>
        step(() => {
          vi.advanceTimersByTime(3);
          // Like a React render that an effect starts: queued as a task before the measurement looks.
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            vi.advanceTimersByTime(2);
            channel.port1.close();
            channel.port2.close();
          };
          channel.port2.postMessage(null);
        }),
      );
      const renderFrame = await requestedFrame;
      vi.advanceTimersByTime(15);
      renderFrame(performance.now());

      const sample = await measurement;
      expect(sample.workTimes).toEqual([5]);
      expect(sample.frameTimes).toEqual([20]);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it('BNCH-4 replays the first 60 plies of Kasparov vs. Topalov in order', () => {
    const chess = new Chess();
    const expected = REFERENCE_MOVES.map((move) => {
      chess.move({ from: move.slice(0, 2), to: move.slice(2, 4) });
      return { kind: 'position', position: chess.fen() };
    });
    const frames = framesFor('S1');
    expect(frames).toHaveLength(60);
    expect(frames).toEqual(expected);
  });

  it('BNCH-8 stops on the failed trial and preserves every finished row', async () => {
    const trials: BenchTrial[] = [];
    const rows: BenchRow[] = [];
    const error = await runBenchmark(
      ['S1', 'S4', 'S5'],
      async (trial) => {
        trials.push(trial);
        if (trial.scenario === 'S4' && trial.variant === 'optimized' && trial.repeat === 3) throw new Error('Example error');
        return { workTimes: [1], frameTimes: [16], longFrames: null };
      },
      (row) => rows.push(row),
      THREE_BUILDS,
    );

    expect(error).toBe('Scenario S4 failed. Example error');
    expect(trials.at(-1)).toEqual({ scenario: 'S4', variant: 'optimized', repeat: 3 });
    expect(rows).toEqual([
      { scenario: 'S1', variant: 'stock', work: { median: 1, p95: 1, max: 1 }, frameMedian: 16, longFrames: null },
      { scenario: 'S1', variant: 'optimized', work: { median: 1, p95: 1, max: 1 }, frameMedian: 16, longFrames: null },
      { scenario: 'S1', variant: 'handlers', work: { median: 1, p95: 1, max: 1 }, frameMedian: 16, longFrames: null },
    ]);
  });

  it('BNCH-6 includes work, frame and long-frame measurements for every build and nothing about the device', () => {
    const rows: BenchRow[] = [
      { scenario: 'S1', variant: 'stock', work: { median: 3.25, p95: 10, max: 21 }, frameMedian: 18.18, longFrames: 0 },
      {
        scenario: 'S1',
        variant: 'optimized',
        work: { median: 2, p95: 4.78, max: 18 },
        frameMedian: 17,
        longFrames: null,
      },
      { scenario: 'S1', variant: 'handlers', work: { median: 0.01, p95: 1, max: 3 }, frameMedian: 16.6, longFrames: 2 },
    ];
    const large: BenchRow[] = [
      { scenario: 'S5', variant: 'handlers', work: { median: 1, p95: 2, max: 3 }, frameMedian: 16, longFrames: 0 },
    ];

    const [markdown, json, tail] = boardBenchReport({ 8: rows, 16: large }).split('```');
    if (json === undefined || markdown === undefined) throw new Error('The report is missing its JSON block.');
    expect(markdown.split('\n')[0]).toBe('Board size: 8×8');
    expect(markdown).toContain('| S1 | stock | 3.25 | 10.00 | 21.00 | 18.18 | 0 |');
    expect(markdown).toContain('| S1 | optimized | 2.00 | 4.78 | 18.00 | 17.00 | N/A |');
    expect(markdown).toContain('| S1 | handlers | 0.01 | 1.00 | 3.00 | 16.60 | 2 |');
    expect(markdown).toContain('Board size: 16×16');
    expect(markdown).toContain('| S5 | handlers | 1.00 | 2.00 | 3.00 | 16.00 | 0 |');
    expect(json).toMatch(/^json\n/);
    expect(JSON.parse(json.slice(5))).toEqual({
      results: [
        { boardSize: 8, rows },
        { boardSize: 16, rows: large },
      ],
    });
    expect(tail).toBe('\n');
  });

  it('leaves a board size without results out of the report', () => {
    const large: BenchRow[] = [
      { scenario: 'S2', variant: 'stock', work: { median: 1, p95: 1, max: 1 }, frameMedian: 16, longFrames: 0 },
    ];
    const report = boardBenchReport({ 8: [], 16: large });
    expect(report.split('\n')[0]).toBe('Board size: 16×16');
    expect(report).not.toContain('8×8');
  });

  it('replaces only the rerun scenario and build, keeping scenario and build order', () => {
    const row = (scenario: BenchRow['scenario'], variant: BenchRow['variant'], median: number): BenchRow => ({
      scenario,
      variant,
      work: { median, p95: median, max: median },
      frameMedian: 16,
      longFrames: 0,
    });
    const rows = [row('S1', 'stock', 1), row('S1', 'handlers', 2), row('S5', 'stock', 3), row('S5', 'handlers', 4)];

    expect(mergeRow(rows, row('S5', 'stock', 9))).toEqual([
      row('S1', 'stock', 1),
      row('S1', 'handlers', 2),
      row('S5', 'stock', 9),
      row('S5', 'handlers', 4),
    ]);
    expect(mergeRow(rows, row('S3', 'optimized', 7))).toEqual([
      row('S1', 'stock', 1),
      row('S1', 'handlers', 2),
      row('S3', 'optimized', 7),
      row('S5', 'stock', 3),
      row('S5', 'handlers', 4),
    ]);
    expect(mergeRow([], row('S2', 'handlers', 5))).toEqual([row('S2', 'handlers', 5)]);
  });

  it('alternates the band per scenario and marks the first row of each scenario', () => {
    const row = (scenario: BenchRow['scenario'], variant: BenchRow['variant']): BenchRow => ({
      scenario,
      variant,
      work: { median: 1, p95: 1, max: 1 },
      frameMedian: 16,
      longFrames: 0,
    });
    expect(
      scenarioBands([row('S1', 'stock'), row('S1', 'handlers'), row('S3', 'stock'), row('S5', 'stock'), row('S5', 'handlers')]),
    ).toEqual([
      { isAlternate: false, isFirst: true },
      { isAlternate: false, isFirst: false },
      { isAlternate: true, isFirst: true },
      { isAlternate: false, isFirst: true },
      { isAlternate: false, isFirst: false },
    ]);
    expect(scenarioBands([])).toEqual([]);
  });
});

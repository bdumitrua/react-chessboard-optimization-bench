import { SCENARIOS, VARIANTS, type BenchScenario, type BenchVariant } from './bench.ts';
import { VARIANT_LABELS } from './report.ts';

const SCENARIO_DETAILS: Record<BenchScenario, { what: string; checks: string }> = {
  S1: {
    what: 'Replay the first 60 plies of Kasparov vs. Topalov (1999), one ply at a time, as when stepping through a game in analysis.',
    checks: 'The cost of displaying a new position. On the 16×16 board, the game plays in the a1-h8 quadrant and the other three keep the start position.',
  },
  S2: {
    what: 'Update a counter above the board 100 times while passing the same options object. This simulates updates to clocks, the move list, or the engine evaluation.',
    checks: 'Whether updates around the board cause it to render again when its inputs stay the same.',
  },
  S3: {
    what: 'Repeat S2 with a new options object and new canDragPiece and onPieceClick functions on each update, as with inline props.',
    checks: 'The cost of passing new functions whose behavior stays the same.',
  },
  S4: {
    what: 'Move a highlight across 50 squares using squareStyles. On the 16×16 board, it visits every file and rank.',
    checks: 'The cost of changing square styles. Only the previous and next highlighted squares need to render again.',
  },
  S5: {
    what: 'Drag the pawn from e2 through e3, d3, c3, c4, and d4 to e4 ten times. The time spent waiting for the library to register e4 before release is excluded.',
    checks: 'The cost of starting a drag, crossing each square, and releasing. Drag start and release typically account for the slowest steps.',
  },
};

const BUILD_DETAILS: Record<BenchVariant, string> = {
  stock: 'react-chessboard 5.12.4 from npm.',
  optimized: 'Splits board context and memoizes squares so square and piece rendering follows changes to their own inputs. As first proposed, before review.',
  handlers: 'Also stabilizes callbacks passed to the board and updates squareStyles only on squares whose styles changed. Before review.',
  optimizedReviewed: 'The split context change after review.',
  handlersReviewed: 'Both changes after review.',
  simple: 'A smaller alternative to both changes in one branch: a structurally shared context, a store for handlers and drag permission, and squares that get their own data as props.',
};

const METRICS = [
  ['Work', 'Time from the input to the next posted task. Includes synchronous React work and tasks the change queues ahead of the timing marker.'],
  ['Frame', 'Time from the input through the next browser rendering update, including React work, style, layout, paint, and time waiting for the frame.'],
  ['Long frames', 'Browser-reported animation frames longer than 50 ms. N/A indicates the browser lacks this measurement.'],
  ['Median, p95, max', 'The middle, 95th-percentile, and slowest step times, pooled across all three repeats for one build and scenario.'],
] as const;

export default function BoardBenchGuide() {
  return (
    <details className="guide">
      <summary>What the benchmark measures</summary>
      <p>
        The 8×8 board runs all five builds unless you choose fewer. The 16×16 board compares stock and the full
        optimization, before and after review, to show how the cost scales from 64 to 256 squares. Each scenario runs
        three times per build. The starting build rotates each repeat to reduce the effect of warming up the device.
      </p>
      <section>
        <h2>Scenarios</h2>
        <dl>
          {SCENARIOS.map((scenario) => (
            <div key={scenario}>
              <dt>{scenario}</dt>
              <dd>{SCENARIO_DETAILS[scenario].what}</dd>
              <dd>{SCENARIO_DETAILS[scenario].checks}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2>Builds</h2>
        <dl>
          {VARIANTS.map((variant) => (
            <div key={variant}>
              <dt>{VARIANT_LABELS[variant]}</dt>
              <dd>{BUILD_DETAILS[variant]}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h2>Results</h2>
        <dl>
          {METRICS.map(([name, meaning]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </details>
  );
}

import { SQUARES } from 'chess.js';
import { useRef, useState, type ProfilerOnRenderCallback } from 'react';
import { type ChessboardOptions } from 'react-chessboard';
import { flushSync } from 'react-dom';

import { DRAG_PATH, DRAG_REPEATS, DROP_POSITION, framesFor, type BenchScenario } from '../src/bench/bench.ts';
import { afterPaint } from '../src/bench/paint.ts';
import { boardColors } from '../src/boardColors.ts';

type Measurement = {
  commits: number;
  actualDuration: number;
  peakSquareRenders?: number;
};
type Point = { x: number; y: number };

const baseOptions: ChessboardOptions = {
  ...boardColors,
  id: 'render-counts',
  showAnimations: false,
  allowAutoScroll: false,
  allowDrawingArrows: false,
  clearArrowsOnClick: false,
  canDragPiece: () => true,
  onPieceClick: () => {},
};

function dispatchDragEvent(
  target: EventTarget,
  phase: 'down' | 'move' | 'up',
  { x, y }: Point,
) {
  const options = {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
    buttons: phase === 'up' ? 0 : 1,
  };
  // Match the browser's event sequence for either dnd-kit mouse activator.
  target.dispatchEvent(
    new PointerEvent(`pointer${phase}`, {
      ...options,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
    }),
  );
  target.dispatchEvent(new MouseEvent(`mouse${phase}`, options));
}

async function dragAcrossBoard(
  board: HTMLElement,
  step: (change: () => void, targetSquare?: string) => Promise<void>,
) {
  const [source, ...targets] = DRAG_PATH.map((square) => {
    const cell = board.querySelector(`[data-square="${square}"]`);
    if (!cell) throw new Error(`Square ${square} was not found.`);
    return cell;
  });
  const piece = source?.querySelector('[data-piece]');
  if (!source || !piece) throw new Error('The pawn on e2 was not found.');

  function center(element: Element): Point {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  }

  const start = center(source);
  const points = targets.map(center);
  const document = board.ownerDocument;
  await step(() => {
    dispatchDragEvent(piece, 'down', start);
    // The first move past the activation distance starts the drag.
    dispatchDragEvent(document, 'move', { x: start.x + 2, y: start.y });
  }, DRAG_PATH[0]);
  for (const [index, point] of points.entries()) {
    await step(
      () => dispatchDragEvent(document, 'move', point),
      DRAG_PATH[index + 1],
    );
  }
  const destination = points.at(-1);
  if (!destination) throw new Error('The drag path has no destination.');
  await step(() => dispatchDragEvent(document, 'up', destination));
}

export function useRenderCounts() {
  const board = useRef<HTMLDivElement>(null);
  const measurement = useRef<Measurement | null>(null);
  const [running, setRunning] = useState<BenchScenario | null>(null);
  const [runNumber, setRunNumber] = useState(0);
  const [counter, setCounter] = useState(0);
  const [options, setOptions] = useState(baseOptions);
  const [results, setResults] = useState<
    Partial<Record<BenchScenario, Measurement>>
  >({});
  const [error, setError] = useState<string | null>(null);

  const onRender: ProfilerOnRenderCallback = (_, __, actualDuration) => {
    if (measurement.current) {
      measurement.current.commits++;
      measurement.current.actualDuration += actualDuration;
    }
  };

  async function step(change: () => void) {
    if (!board.current) throw new Error('The story was closed.');
    change();
    await afterPaint();
  }

  async function run(scenario: BenchScenario) {
    const root = board.current;
    if (running || !root) return;

    const sample: Measurement = { commits: 0, actualDuration: 0 };
    let didDrop = false;
    let squareRenders = 0;
    let hoveredSquare: string | null = null;
    const dragOptions: ChessboardOptions = {
      ...baseOptions,
      squareRenderer: ({ children }) => {
        squareRenders++;
        return <div style={{ width: '100%', height: '100%' }}>{children}</div>;
      },
      onMouseOverSquare: ({ square }) => {
        hoveredSquare = square;
      },
      onPieceDrop: ({ sourceSquare, targetSquare }) => {
        didDrop = sourceSquare === 'e2' && targetSquare === 'e4';
        if (didDrop) setOptions({ ...dragOptions, position: DROP_POSITION });
        return didDrop;
      },
    };

    try {
      await step(() =>
        flushSync(() => {
          setRunning(scenario);
          setError(null);
          setCounter(0);
          setRunNumber((previous) => previous + 1);
          setOptions(scenario === 'S5' ? dragOptions : baseOptions);
        }),
      );
      root.scrollIntoView({ block: 'nearest' });
      measurement.current = sample;

      if (scenario === 'S1') {
        for (const frame of framesFor('S1')) {
          if (frame.kind !== 'position') continue;
          const { position } = frame;
          await step(() =>
            flushSync(() => setOptions({ ...baseOptions, position })),
          );
        }
      } else if (scenario === 'S2' || scenario === 'S3') {
        for (let update = 1; update <= 100; update++) {
          await step(() => flushSync(() => setCounter(update)));
        }
      } else if (scenario === 'S4') {
        for (const square of SQUARES.slice(0, 50)) {
          await step(() =>
            flushSync(() =>
              setOptions({
                ...baseOptions,
                squareStyles: {
                  [square]: { boxShadow: 'inset 0 0 0 4px #646cff' },
                },
              }),
            ),
          );
        }
      } else {
        for (let repeat = 0; repeat < DRAG_REPEATS; repeat++) {
          didDrop = false;
          hoveredSquare = null;
          await dragAcrossBoard(root, async (change, targetSquare) => {
            const before = squareRenders;
            await step(change);
            if (!targetSquare) return;

            // React can commit the hover update after the first paint.
            for (
              let frame = 0;
              frame < 10 && hoveredSquare !== targetSquare;
              frame++
            ) {
              await afterPaint();
            }
            if (hoveredSquare !== targetSquare) {
              throw new Error(`The drag did not hover over ${targetSquare}.`);
            }
            if (targetSquare !== DRAG_PATH[0]) {
              sample.peakSquareRenders = Math.max(
                sample.peakSquareRenders ?? 0,
                squareRenders - before,
              );
            }
          });
          if (!didDrop) throw new Error('The pawn did not drop on e4.');

          // Exclude the position reset between drags from the profile.
          measurement.current = null;
          await step(() => flushSync(() => setOptions(dragOptions)));
          measurement.current = sample;
        }
      }
      setResults((previous) => ({ ...previous, [scenario]: sample }));
    } catch (failure) {
      if (board.current) {
        setError(`${scenario} failed. ${String(failure)}`);
      }
    } finally {
      measurement.current = null;
      if (board.current) setRunning(null);
    }
  }

  const boardOptions =
    running === 'S3'
      ? { ...baseOptions, canDragPiece: () => true, onPieceClick: () => {} }
      : options;

  return { board, boardOptions, counter, error, onRender, results, run, runNumber, running };
}

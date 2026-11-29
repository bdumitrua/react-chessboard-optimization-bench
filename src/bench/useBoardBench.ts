import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { dragAcrossBoard } from './drag.ts';
import {
  DRAG_PATH,
  DRAG_REPEATS,
  DROP_POSITION,
  type BenchFrame,
  type BenchRow,
  type BenchScenario,
  type BenchTrial,
  framesFor,
  runBenchmark,
} from './bench.ts';
import { afterPaint, measurePaints } from './paint.ts';
import type { BenchDevice } from './report.ts';

type Drop = { sourceSquare: string; targetSquare: string | null };
type Board = BenchTrial & { onDrop?: (drop: Drop) => boolean };

export function useBoardBench() {
  const root = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [frame, setFrame] = useState<BenchFrame | null>(null);
  const [device, setDevice] = useState<BenchDevice | null>(null);
  const [rows, setRows] = useState<BenchRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  async function measure(trial: BenchTrial) {
    const container = root.current;
    if (!container) throw new Error('The board was closed');
    const { scenario } = trial;
    const frames = scenario === 'S5' ? null : framesFor(scenario);
    let didDrop = false;
    let droppedOn: string | null = null;
    function handleDrop({ sourceSquare, targetSquare }: Drop) {
      droppedOn = targetSquare;
      didDrop = sourceSquare === DRAG_PATH[0] && targetSquare === DRAG_PATH.at(-1);
      if (didDrop) setFrame({ kind: 'position', position: DROP_POSITION });
      return didDrop;
    }
    flushSync(() => {
      setFrame(null);
      setBoard(scenario === 'S5' ? { ...trial, onDrop: handleDrop } : trial);
    });
    await afterPaint();
    return measurePaints(async (step) => {
      if (frames) {
        for (const next of frames) {
          if (!root.current) throw new Error('The board was closed');
          await step(() => flushSync(() => setFrame(next)));
        }
      } else {
        for (let repeat = 0; repeat < DRAG_REPEATS; repeat += 1) {
          if (!root.current) throw new Error('The board was closed');
          didDrop = false;
          droppedOn = null;
          const release = await dragAcrossBoard(container, step);
          if (!didDrop) {
            throw new Error(
              `The piece dropped on ${droppedOn ?? 'a point outside the board'}. Expected e4 (build ${trial.variant}, drag ${repeat + 1}, ${release}).`,
            );
          }
          flushSync(() => setFrame(null));
          await afterPaint();
        }
      }
    });
  }

  async function start(scenarios: readonly BenchScenario[]) {
    setRows([]);
    setError(null);
    setDevice({
      userAgent: navigator.userAgent,
      hardwareConcurrency: navigator.hardwareConcurrency,
      devicePixelRatio: window.devicePixelRatio,
    });
    setIsRunning(true);
    if (root.current) root.current.scrollIntoView({ block: 'center', behavior: 'instant' });
    const failure = await runBenchmark(scenarios, measure, (row) => setRows((current) => [...current, row]));
    if (!root.current) return;
    setError(failure);
    setIsRunning(false);
  }

  return { root, board, frame, device, rows, error, isRunning, start };
}

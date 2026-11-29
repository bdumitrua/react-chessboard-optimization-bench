import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { dragAcrossBoard } from './drag.ts';
import {
  DRAG_PATH,
  DRAG_REPEATS,
  REPEATS,
  SCENARIOS,
  type BenchFrame,
  type BenchRow,
  type BenchScenario,
  type BenchTrial,
  type BoardSize,
  dragPositionFor,
  framesFor,
  runBenchmark,
} from './bench.ts';
import { afterPaint, measurePaints } from './paint.ts';
import { boardBenchReport, deviceLine, VARIANT_LABELS, type BenchDevice } from './report.ts';
import { copyText } from './clipboard.ts';

type Drop = { sourceSquare: string; targetSquare: string | null };
type Board = BenchTrial & { size: BoardSize; onDrop?: (drop: Drop) => boolean };

export function useBoardBench() {
  const root = useRef<HTMLDivElement>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [frame, setFrame] = useState<BenchFrame | null>(null);
  const [device, setDevice] = useState<BenchDevice | null>(null);
  const [rows, setRows] = useState<BenchRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [size, setSize] = useState<BoardSize>(8);
  const [selected, setSelected] = useState<readonly BenchScenario[]>(SCENARIOS);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  async function measure(trial: BenchTrial, size: BoardSize) {
    const container = root.current;
    if (!container) throw new Error('The board was closed');
    const { scenario } = trial;
    const frames = scenario === 'S5' ? null : framesFor(scenario, size);
    let didDrop = false;
    let droppedOn: string | null = null;
    function handleDrop({ sourceSquare, targetSquare }: Drop) {
      droppedOn = targetSquare;
      didDrop = sourceSquare === DRAG_PATH[0] && targetSquare === DRAG_PATH.at(-1);
      if (didDrop) setFrame({ kind: 'position', position: dragPositionFor(size, true) });
      return didDrop;
    }
    flushSync(() => {
      setFrame(null);
      setBoard({ ...trial, size, onDrop: scenario === 'S5' ? handleDrop : undefined });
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

  function toggleScenario(scenario: BenchScenario) {
    setSelected((current) => SCENARIOS.filter((item) => item === scenario ? !current.includes(item) : current.includes(item)));
  }

  async function start() {
    setRows([]);
    setError(null);
    setCopyStatus('idle');
    setDevice({
      userAgent: navigator.userAgent,
      hardwareConcurrency: navigator.hardwareConcurrency,
      devicePixelRatio: window.devicePixelRatio,
    });
    setIsRunning(true);
    if (root.current) root.current.scrollIntoView({ block: 'center', behavior: 'instant' });
    const failure = await runBenchmark(
      selected,
      (trial) => measure(trial, size),
      (row) => setRows((current) => [...current, row]),
      size,
    );
    if (!root.current) return;
    setError(failure);
    setIsRunning(false);
  }

  async function copyReport() {
    if (!device || !board) return;
    try {
      await copyText(boardBenchReport(device, rows, board.size));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  const runStatus = isRunning && board
    ? `${board.size}×${board.size} · ${board.scenario} · ${VARIANT_LABELS[board.variant]} · Repeat ${board.repeat} of ${REPEATS}`
    : (error ?? (device ? 'Done.' : ''));
  const parentCounter = board?.scenario === 'S2' || board?.scenario === 'S3'
    ? `Parent updates: ${frame?.kind === 'parent' ? frame.counter : 0}`
    : '';

  return {
    root, board, frame, rows, isRunning, start, selected, toggleScenario, size, setSize, copyStatus, copyReport,
    runStatus, parentCounter, deviceDetails: device ? deviceLine(device) : null,
    canRun: !isRunning && selected.length > 0,
    canCopy: !isRunning && rows.length > 0,
    missingLongFrames: rows.some(({ longFrames }) => longFrames === null),
  };
}

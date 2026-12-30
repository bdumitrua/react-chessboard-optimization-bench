import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { dragAcrossBoard } from './drag.ts';
import { withoutRealPointer } from './realPointer.ts';
import {
  DRAG_PATH,
  DRAG_REPEATS,
  REPEATS,
  SCENARIOS,
  VARIANTS,
  type BenchFrame,
  type BenchResults,
  type BenchScenario,
  type BenchTrial,
  type BenchVariant,
  type BoardSize,
  DEFAULT_VARIANTS,
  dragPositionFor,
  framesFor,
  mergeRow,
  runBenchmark,
} from './bench.ts';
import { afterPaint, measurePaints } from './paint.ts';
import { boardBenchReport, VARIANT_LABELS } from './report.ts';
import { copyText } from './clipboard.ts';

type Drop = { sourceSquare: string; targetSquare: string | null };
type Board = BenchTrial & { size: BoardSize; onDrop?: (drop: Drop) => boolean };
type RunState = 'idle' | 'running' | 'stopping' | 'stopped' | 'done';

export function useBoardBench() {
  const root = useRef<HTMLDivElement>(null);
  const stopRequest = useRef<AbortController | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [frame, setFrame] = useState<BenchFrame | null>(null);
  const [results, setResults] = useState<BenchResults>({ 8: [], 16: [] });
  const [error, setError] = useState<string | null>(null);
  const [runState, setRunState] = useState<RunState>('idle');
  const [size, setSize] = useState<BoardSize>(8);
  const [selected, setSelected] = useState<readonly BenchScenario[]>(SCENARIOS);
  const [builds, setBuilds] = useState<Record<BoardSize, readonly BenchVariant[]>>({
    8: DEFAULT_VARIANTS,
    16: DEFAULT_VARIANTS,
  });
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const isRunning = runState === 'running' || runState === 'stopping';

  async function measure(trial: BenchTrial, size: BoardSize, signal: AbortSignal) {
    const container = root.current;
    if (!container) throw new Error('The board was closed');
    // Checked before every measured change, so Stop ends the run within one frame or one drag step.
    function ensureActive() {
      if (signal.aborted) throw new Error('Stopped');
      if (!root.current) throw new Error('The board was closed');
    }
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
    ensureActive();
    flushSync(() => {
      setFrame(null);
      setBoard({ ...trial, size, onDrop: scenario === 'S5' ? handleDrop : undefined });
    });
    await afterPaint();
    return measurePaints(async (step) => {
      const guardedStep = async (change: () => void) => {
        ensureActive();
        await step(change);
      };
      if (frames) {
        for (const next of frames) {
          await guardedStep(() => flushSync(() => setFrame(next)));
        }
      } else {
        for (let repeat = 0; repeat < DRAG_REPEATS; repeat += 1) {
          ensureActive();
          didDrop = false;
          droppedOn = null;
          const release = await dragAcrossBoard(container, guardedStep);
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

  // Each board size keeps its own choice of builds.
  function toggleBuild(variant: BenchVariant) {
    setBuilds((current) => ({
      ...current,
      [size]: VARIANTS.filter((item) => (item === variant ? !current[size].includes(item) : current[size].includes(item))),
    }));
  }

  async function start() {
    const controller = new AbortController();
    stopRequest.current = controller;
    setError(null);
    setCopyStatus('idle');
    setRunState('running');
    if (root.current) root.current.scrollIntoView({ block: 'center', behavior: 'instant' });
    const failure = await withoutRealPointer(() =>
      runBenchmark(
        selected,
        (trial) => measure(trial, size, controller.signal),
        (row) => setResults((current) => ({ ...current, [size]: mergeRow(current[size], row) })),
        builds[size],
      ),
    );
    stopRequest.current = null;
    if (!root.current) return;
    if (controller.signal.aborted) {
      // Unmount the board so a drag cut off halfway does not stay active.
      setBoard(null);
      setFrame(null);
      setRunState('stopped');
      return;
    }
    setError(failure);
    setRunState('done');
  }

  // Also bound to pointerdown: dnd-kit swallows every click while a drag is active, so in the middle of a scripted drag
  // the click never comes.
  function stop() {
    if (!stopRequest.current || stopRequest.current.signal.aborted) return;
    stopRequest.current.abort();
    setRunState('stopping');
  }

  async function copyReport() {
    try {
      await copyText(boardBenchReport(results));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  const runStatus = (() => {
    if (runState === 'stopping') return 'Stopping…';
    if (runState === 'stopped') return 'Stopped. Scenarios that did not finish keep their earlier results.';
    if (runState === 'running' && board) {
      return `${board.size}×${board.size} · ${board.scenario} · ${VARIANT_LABELS[board.variant]} · Repeat ${board.repeat} of ${REPEATS}`;
    }
    if (runState === 'done') return error ?? 'Done.';
    return '';
  })();
  const parentCounter = isRunning && (board?.scenario === 'S2' || board?.scenario === 'S3')
    ? `Parent updates: ${frame?.kind === 'parent' ? frame.counter : 0}`
    : '';

  return {
    root, board, frame, results, isRunning, start, stop, selected, toggleScenario, size, setSize, copyStatus,
    copyReport, runStatus, parentCounter, builds: builds[size], toggleBuild,
    canRun: !isRunning && selected.length > 0 && builds[size].length > 0,
    canStop: runState === 'running',
    canCopy: !isRunning && (results[8].length > 0 || results[16].length > 0),
    missingLongFrames: [...results[8], ...results[16]].some(({ longFrames }) => longFrames === null),
  };
}

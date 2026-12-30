import { Chess } from 'chess.js';
import { useEffect, useRef, useState, type ProfilerOnRenderCallback } from 'react';
import { flushSync } from 'react-dom';
import type { ChessboardOptions } from 'react-chessboard-stock';

import { DRAG_PATH, DROP_POSITION, type BenchFrame } from '../bench/bench.ts';
import { dragAcrossBoard } from '../bench/drag.ts';
import { withoutRealPointer } from '../bench/realPointer.ts';
import { afterPaint } from '../bench/paint.ts';
import { copyText } from '../bench/clipboard.ts';
import { readDragStates } from '../board/probe.ts';
import { turnOf, wrongDragPermissions, wrongLockPermissions, type DragState } from '../board/squares.ts';
import { BUILDS, type BuildId } from '../builds.ts';
import { arrowDrawingActions, clickActions } from '../input/mouse.ts';
import { onCommit } from './commits.ts';
import { CountScope } from './CountBoard.tsx';
import { categoryOf, renderedInScope, type FiberLike } from './fiberCounts.ts';
import { COUNT_BUILDS, countsReport, mergeCountRow, type CountRow, type DragCheck } from './report.ts';
import { COUNT_SCENARIOS, isLockFlip, planFor, type CountPlan, type CountScenario } from './scenarios.ts';
import { StepTally } from './tally.ts';

export type CountRunBoard = Pick<ChessboardOptions, 'canDragPiece' | 'onPieceDrop'> & {
  key: number;
  scenario: CountScenario;
  build: BuildId;
  plan: CountPlan;
};
type RunState = 'idle' | 'running' | 'stopping' | 'stopped' | 'done';

/** The builds ticked when the page opens: the library and the final version, the last one in the list. */
const DEFAULT_BUILDS: readonly BuildId[] = ['stock', 'fixed'];

function isCountScope(fiber: FiberLike): boolean {
  return fiber.type === CountScope;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function describeWrong(context: string, wrong: readonly DragState[]): string | null {
  const first = wrong[0];
  if (!first) return null;
  return `${context}: ${wrong.length} pieces wrong, e.g. ${first.pieceType} on ${first.square} ${first.draggable ? 'can' : 'cannot'} be dragged`;
}

function describeTurnFailure(ply: number, fen: string, root: HTMLElement): string | null {
  const turn = turnOf(fen);
  const side = turn === 'w' ? 'White' : 'Black';
  return describeWrong(`ply ${ply}, ${side} to move`, wrongDragPermissions(readDragStates(root), turn));
}

function describeLockFailure(update: number, locked: boolean, root: HTMLElement): string | null {
  return describeWrong(`update ${update}, ${locked ? 'locked' : 'unlocked'}`, wrongLockPermissions(readDragStates(root), locked));
}

function record(check: DragCheck, failure: string | null) {
  check.checks += 1;
  if (!failure) return;
  check.failedSteps += 1;
  check.firstFailure ??= failure;
}

export function useCountsRun() {
  const root = useRef<HTMLDivElement>(null);
  const stopRequest = useRef<AbortController | null>(null);
  const tally = useRef<StepTally | null>(null);
  const profile = useRef<{ commits: number; duration: number } | null>(null);
  const nextKey = useRef(0);
  const [board, setBoard] = useState<CountRunBoard | null>(null);
  const [frame, setFrame] = useState<BenchFrame | null>(null);
  const [rows, setRows] = useState<CountRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [runState, setRunState] = useState<RunState>('idle');
  const [scenarios, setScenarios] = useState<readonly CountScenario[]>(COUNT_SCENARIOS);
  const [builds, setBuilds] = useState<readonly BuildId[]>(DEFAULT_BUILDS);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const isRunning = runState === 'running' || runState === 'stopping';

  useEffect(
    () =>
      onCommit((fiberRoot) => {
        const current = tally.current;
        if (!current?.isOpen) return;
        for (const fiber of renderedInScope(fiberRoot.current, isCountScope)) current.add(categoryOf(fiber));
      }),
    [],
  );

  const onRender: ProfilerOnRenderCallback = (_id, _phase, actualDuration) => {
    if (!tally.current?.isOpen || !profile.current) return;
    profile.current.commits += 1;
    profile.current.duration += actualDuration;
  };

  async function measure(scenario: CountScenario, build: BuildId, signal: AbortSignal): Promise<CountRow> {
    function ensureActive() {
      if (signal.aborted) throw new Error('Stopped');
      if (!root.current) throw new Error('The board was closed');
    }
    const plan = planFor(scenario);
    const game = new Chess();
    // P13: the lock the page's canDragPiece reads; the run flips it without a new function or position.
    const lock = { locked: false };
    let didDrop = false;
    const extras: Pick<ChessboardOptions, 'canDragPiece' | 'onPieceDrop'> = {};
    if (plan.setup.turnBasedDrag) {
      // Made once per run, like a useCallback with no dependencies: only the game in the ref changes.
      extras.canDragPiece = ({ piece }) => piece.pieceType[0] === game.turn();
    }
    if (plan.setup.lockedDrag) {
      extras.canDragPiece = () => !lock.locked;
    }
    if (plan.setup.drop) {
      extras.onPieceDrop = ({ sourceSquare, targetSquare }) => {
        didDrop = sourceSquare === DRAG_PATH[0] && targetSquare === DRAG_PATH.at(-1);
        if (didDrop) setFrame({ kind: 'position', position: DROP_POSITION });
        return didDrop;
      };
    }

    ensureActive();
    nextKey.current += 1;
    flushSync(() => {
      setFrame(null);
      setBoard({ key: nextKey.current, scenario, build, plan, ...extras });
    });
    await afterPaint();
    const container = root.current;
    if (!container) throw new Error('The board was closed');

    const counts = new StepTally();
    const sample = { commits: 0, duration: 0 };
    tally.current = counts;
    profile.current = sample;
    // Renders that effects start after a change land a task or two later; both frames belong to the step.
    const step = async (change: () => void) => {
      ensureActive();
      counts.begin();
      try {
        change();
        if (plan.settleMs > 0) await sleep(plan.settleMs);
        await afterPaint();
        await afterPaint();
      } finally {
        counts.end();
      }
    };

    let check: DragCheck | null = null;
    try {
      const { script } = plan;
      if (script.kind === 'frames') {
        if (plan.check) check = { checks: 0, failedSteps: 0, firstFailure: null };
        for (const [index, next] of script.frames.entries()) {
          const update = index + 1;
          const flips = plan.check === 'lock' && isLockFlip(update);
          await step(() => {
            if (plan.setup.turnBasedDrag && next.kind === 'position' && typeof next.position === 'string') {
              game.load(next.position);
            }
            if (flips) lock.locked = !lock.locked;
            flushSync(() => setFrame(next));
          });
          if (check && plan.check === 'turn' && next.kind === 'position' && typeof next.position === 'string') {
            record(check, describeTurnFailure(update, next.position, container));
          }
          if (check && flips) record(check, describeLockFailure(update, lock.locked, container));
        }
      } else if (script.kind === 'drag') {
        for (let repeat = 0; repeat < script.repeats; repeat += 1) {
          didDrop = false;
          await dragAcrossBoard(container, step);
          if (!didDrop) throw new Error(`The pawn did not drop on e4 (drag ${repeat + 1}).`);
          // The reset between drags is not counted.
          flushSync(() => setFrame(null));
          await afterPaint();
        }
      } else {
        const actions =
          script.kind === 'arrow' ? arrowDrawingActions(container, script.path) : clickActions(container, script.squares);
        for (const action of actions) await step(action);
      }
    } finally {
      tally.current = null;
      profile.current = null;
    }

    return {
      scenario,
      build,
      steps: counts.steps,
      commits: sample.commits,
      renderMs: sample.duration,
      counts: counts.summary(),
      check,
    };
  }

  /** Runs every chosen scenario on every chosen build and stops at the first failure, which it returns. */
  async function runAll(signal: AbortSignal): Promise<string | null> {
    for (const scenario of scenarios) {
      for (const build of inBuildOrder(builds)) {
        try {
          const row = await measure(scenario, build, signal);
          setRows((current) => mergeCountRow(current, row));
        } catch (caught) {
          if (signal.aborted) return null;
          return `${scenario} on ${BUILDS[build].label} failed. ${caught instanceof Error ? caught.message : String(caught)}`;
        }
      }
    }
    return null;
  }

  async function start() {
    const controller = new AbortController();
    stopRequest.current = controller;
    setError(null);
    setCopyStatus('idle');
    setRunState('running');
    root.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    const failure = await withoutRealPointer(() => runAll(controller.signal));
    stopRequest.current = null;
    if (!root.current) return;
    // Unmount the board so a drag cut off halfway does not stay active.
    setBoard(null);
    setFrame(null);
    if (controller.signal.aborted) {
      setRunState('stopped');
      return;
    }
    setError(failure);
    setRunState('done');
  }

  function stop() {
    if (!stopRequest.current || stopRequest.current.signal.aborted) return;
    stopRequest.current.abort();
    setRunState('stopping');
  }

  function toggleScenario(scenario: CountScenario) {
    setScenarios((current) =>
      COUNT_SCENARIOS.filter((item) => (item === scenario ? !current.includes(item) : current.includes(item))),
    );
  }

  function toggleBuild(build: BuildId) {
    setBuilds((current) => COUNT_BUILDS.filter((item) => (item === build ? !current.includes(item) : current.includes(item))));
  }

  async function copyReport() {
    try {
      await copyText(countsReport(rows));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  const runStatus = (() => {
    if (runState === 'stopping') return 'Stopping…';
    if (runState === 'stopped') return 'Stopped. Rows that finished are kept.';
    if (runState === 'running' && board) return `${board.scenario} · ${BUILDS[board.build].label}`;
    if (runState === 'done') return error ?? 'Done.';
    return '';
  })();

  return {
    root, board, frame, rows, onRender, start, stop, isRunning, scenarios, toggleScenario, builds, toggleBuild,
    copyReport, copyStatus, runStatus,
    canRun: !isRunning && scenarios.length > 0 && builds.length > 0,
    canStop: runState === 'running',
    canCopy: !isRunning && rows.length > 0,
  };
}

function inBuildOrder(selected: readonly BuildId[]): BuildId[] {
  return COUNT_BUILDS.filter((build) => selected.includes(build));
}

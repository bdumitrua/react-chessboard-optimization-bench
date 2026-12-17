import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { fenStringToPositionObject } from 'react-chessboard-stock';
import type { Arrow, ChessboardOptions, PositionDataType } from 'react-chessboard-stock';

import { afterPaint } from '../bench/paint.ts';
import type { PositionMap } from '../board/squares.ts';
import { BUILDS, type BuildId } from '../builds.ts';
import { useStoreValue, type LogStore } from './store.ts';

export type DemoProps = { build: BuildId; boardId: string };

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
export const AFTER_E5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A scripted step: apply the input, then let React and the browser finish the frame. */
export async function paintedStep(change: () => void) {
  change();
  await afterPaint();
}

export function positionMap(position: string | PositionDataType, rows = 8, columns = 8): PositionMap {
  const object = typeof position === 'string' ? fenStringToPositionObject(position, rows, columns) : position;
  return Object.fromEntries(Object.entries(object).map(([square, { pieceType }]) => [square, pieceType]));
}

export function formatSquare(square: string | null | undefined): string {
  if (square === undefined) return 'not called yet';
  return square === null ? 'null' : `'${square}'`;
}

export function formatArrows(arrows: readonly Arrow[]): string {
  return `[${arrows.map(({ startSquare, endSquare }) => `${startSquare}→${endSquare}`).join(', ')}]`;
}

/** The library's default animationDurationInMs: pages that slow moves down say so. */
export const DEFAULT_DURATION = 300;

const VISIBLE_STEP_MS = 180;

/** A scripted step slow enough to follow by eye: apply the input, paint, then pause. */
export async function visibleStep(change: () => void) {
  change();
  await afterPaint();
  await sleep(VISIBLE_STEP_MS);
}

/** Only White's pieces can be dragged: Black's moves come from the page's buttons, as an opponent's would. */
export function whitePiecesOnly({ piece }: { piece: { pieceType: string } }): boolean {
  return piece.pieceType.startsWith('w');
}

/** Runs one script at a time for a board and writes a failure to its log. The promise ends with the script. */
export function useBusy(log: LogStore): [boolean, (task: () => Promise<void>) => Promise<void>] {
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  function run(task: () => Promise<void>): Promise<void> {
    if (busy) return Promise.resolve();
    setBusy(true);
    return task()
      .catch((error: unknown) => log.write(`Script failed: ${error instanceof Error ? error.message : String(error)}`))
      .finally(() => {
        if (mounted.current) setBusy(false);
      });
  }
  return [busy, run];
}

/** Timeouts a demo schedules, cleared when it restarts or unmounts so a reply never lands on the next run. */
export function useTimers() {
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
    };
  }, []);
  return {
    later(callback: () => void, ms: number) {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        callback();
      }, ms);
      timers.current.add(timer);
    },
    clear() {
      for (const timer of timers.current) clearTimeout(timer);
      timers.current.clear();
    },
  };
}

type DemoBoardProps = {
  build: BuildId;
  options: ChessboardOptions;
  boardRef: Ref<HTMLDivElement>;
  style?: CSSProperties;
};

export function DemoBoard({ build, options, boardRef, style }: DemoBoardProps) {
  const { Chessboard } = BUILDS[build].module;
  return (
    <div ref={boardRef} className="board" style={style}>
      <Chessboard options={options} />
    </div>
  );
}

export function EventLog({ store }: { store: LogStore }) {
  const entries = useStoreValue(store);
  return (
    <div className="event-log-panel">
      <h3>Log</h3>
      {entries.length === 0 ? (
        <p className="muted">Nothing yet.</p>
      ) : (
        <ol className="event-log" role="log">
          {entries.map(({ id, time, text }) => (
            <li key={id}>
              <span className="log-time">+{Math.round(time)} ms</span> {text}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** A result line: "bad" marks what the bug looks like, "ok" what a working board shows. */
export function Verdict({ state, children }: { state: 'ok' | 'bad' | 'neutral'; children: ReactNode }) {
  return <p className={`verdict ${state}`}>{children}</p>;
}

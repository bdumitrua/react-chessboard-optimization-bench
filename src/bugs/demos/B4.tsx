import { memo, useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { fenStringToPositionObject } from 'react-chessboard-stock';
import type { Arrow } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { countArrows, readPieces } from '../../board/probe.ts';
import { settledPosition } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import type { BuildId } from '../../builds.ts';
import { arrowDrawingActions } from '../../input/mouse.ts';
import {
  AFTER_E4,
  DEFAULT_DURATION,
  DemoBoard,
  EventLog,
  formatArrows,
  sleep,
  START_FEN,
  useBusy,
  Verdict,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStore, useStoreValue, type LogStore, type Store } from '../store.ts';

/** A blitz clock shows tenths of a second, so the component that holds it renders ten times a second. */
const TICK_MS = 100;
const ARROW_WAIT = 600;

type AppControls = { play: () => void };

type AppProps = {
  build: BuildId;
  boardId: string;
  boardRef: RefObject<HTMLDivElement | null>;
  controls: Ref<AppControls>;
  log: LogStore;
  clockRunning: boolean;
  asFen: boolean;
  onPlayed: () => void;
};

function formatClock(tenths: number): string {
  const seconds = Math.floor(tenths / 10);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}.${tenths % 10}`;
}

/**
 * A small chess app: a clock and a board in one component, the position built from the game while rendering. Memoized
 * so that only the clock and its own moves re-render it, never the demo's buttons.
 */
const ChessApp = memo(function ChessApp({ build, boardId, boardRef, controls, log, clockRunning, asFen, onPlayed }: AppProps) {
  const [fen, setFen] = useState(START_FEN);
  const [tenths, setTenths] = useState(3000);

  useEffect(() => {
    if (!clockRunning) return;
    const timer = setInterval(() => setTenths((current) => Math.max(0, current - 1)), TICK_MS);
    return () => clearInterval(timer);
  }, [clockRunning]);

  const onArrowsChange = useCallback(
    ({ arrows }: { arrows: Arrow[] }) => log.write(`onArrowsChange(${formatArrows(arrows)})`),
    [log],
  );

  useImperativeHandle(controls, () => ({
    play() {
      log.write('The app plays 1. e4 (a 0.3 s move)');
      setFen(AFTER_E4);
      onPlayed();
    },
  }));

  // Every render builds a new object with the same pieces, as an app does when it converts its game state inline.
  const position = asFen ? fen : fenStringToPositionObject(fen, 8, 8);
  return (
    <>
      <p className="clock">White&apos;s clock: {formatClock(tenths)}{clockRunning ? '' : ' (stopped)'}</p>
      <DemoBoard
        build={build}
        boardRef={boardRef}
        options={{ ...boardColors, id: boardId, position, allowDragging: false, onArrowsChange }}
      />
    </>
  );
});

function ArrowResult({ arrows }: { arrows: Store<number | null> }) {
  const count = useStoreValue(arrows);
  if (count === null) return <Verdict state="neutral">Arrow: start the clock, then draw an arrow.</Verdict>;
  return (
    <Verdict state={count > 0 ? 'ok' : 'bad'}>
      {count > 0
        ? `Arrow: still on the board ${ARROW_WAIT / 1000} s later.`
        : 'Arrow: erased by a clock tick, although nothing moved.'}
    </Verdict>
  );
}

function SlideResult({ landedAfter }: { landedAfter: Store<number | null> }) {
  const ms = useStoreValue(landedAfter);
  if (ms === null) return <Verdict state="neutral">Move: start the clock, then press Play 1. e4.</Verdict>;
  const cut = ms < DEFAULT_DURATION * 0.8;
  return (
    <Verdict state={cut ? 'bad' : 'ok'}>
      {cut
        ? `Move: the pawn jumped to e4 after ${Math.round(ms)} ms of a ${DEFAULT_DURATION} ms move, at the next clock tick.`
        : `Move: the pawn slid to e4 in ${Math.round(ms)} ms, the full move.`}
    </Verdict>
  );
}

export default function B4Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const controls = useRef<AppControls>(null);
  const log = useLog();
  const arrows = useStore<number | null>(() => null);
  const landedAfter = useStore<number | null>(() => null);
  const [busy, run] = useBusy(log);
  const [app, setApp] = useState({ key: 0, clockRunning: false, asFen: false, played: false });

  // Polls each frame until the pawn stands on e4, to time the move.
  const onPlayed = useCallback(() => {
    const started = performance.now();
    landedAfter.update(() => null);
    const poll = () => {
      const element = root.current;
      if (!element) return;
      const elapsed = performance.now() - started;
      if (settledPosition(readPieces(element)).e4 === 'wP') landedAfter.update(() => elapsed);
      else if (elapsed < DEFAULT_DURATION + 2000) requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }, [landedAfter]);

  function setClock(clockRunning: boolean) {
    setApp((current) => ({ ...current, clockRunning }));
    log.write(clockRunning ? 'Clock started: the app re-renders every 0.1 s' : 'Clock stopped');
  }

  function play() {
    setApp((current) => ({ ...current, played: true }));
    controls.current?.play();
  }

  function reset(asFen = app.asFen) {
    flushSync(() => setApp((current) => ({ key: current.key + 1, clockRunning: false, asFen, played: false })));
    arrows.update(() => null);
    landedAfter.update(() => null);
    log.restart();
  }

  async function drawArrow() {
    const element = root.current;
    if (!element) throw new Error('The board was closed');
    log.write('Draw an arrow e2 → e4 with the right button');
    for (const action of arrowDrawingActions(element, ['e2', 'e3', 'e4'])) {
      action();
      await afterPaint();
    }
    await sleep(ARROW_WAIT);
    arrows.update(() => countArrows(element));
  }

  const runAll = () =>
    run(async () => {
      reset();
      await afterPaint();
      setClock(true);
      await sleep(500);
      await drawArrow();
      play();
      await sleep(DEFAULT_DURATION + 700);
      setClock(false);
    });
  usePageRun(boardId, 'run', runAll);

  return (
    <>
      <ChessApp
        key={app.key}
        build={build}
        boardId={boardId}
        boardRef={root}
        controls={controls}
        log={log}
        clockRunning={app.clockRunning}
        asFen={app.asFen}
        onPlayed={onPlayed}
      />
      <label className="scenario">
        <input type="checkbox" checked={app.asFen} disabled={busy} onChange={(event) => reset(event.target.checked)} />
        <span>Pass the position as a FEN string instead of an object</span>
      </label>
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={() => setClock(!app.clockRunning)}>
          {app.clockRunning ? 'Stop the clock' : 'Start the clock'}
        </button>
        <button type="button" className="control" disabled={busy} onClick={() => run(drawArrow)}>Draw arrow e2 → e4</button>
        <button type="button" className="control" disabled={busy || app.played} onClick={play}>Play 1. e4</button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run all</button>
        <button type="button" className="control secondary" disabled={busy} onClick={() => reset()}>Reset</button>
      </div>
      <ArrowResult arrows={arrows} />
      <SlideResult landedAfter={landedAfter} />
      <EventLog store={log} />
    </>
  );
}

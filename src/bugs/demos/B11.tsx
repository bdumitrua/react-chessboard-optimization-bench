import { Component, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import { afterPaint } from '../../bench/paint.ts';
import { firstSlide, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  AFTER_E4,
  DEFAULT_DURATION,
  DemoBoard,
  EventLog,
  sleep,
  START_FEN,
  useBusy,
  Verdict,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** A game's UUID, as an app might pass it as the board id. It starts with a digit, so it is not a CSS name. */
const GAME_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

type BoundaryProps = { onError: (error: Error) => void; children: ReactNode };

/** Keeps a crash to this board. Without it React would remove the whole page, both boards included. */
class CrashBoundary extends Component<BoundaryProps, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error);
  }

  render() {
    return this.state.error ? <p className="board-crash">The board is gone: {this.state.error.message}</p> : this.props.children;
  }
}

function MoveResult({ crash, snapshots }: { crash: Store<string | null>; snapshots: Store<readonly Snapshot[]> }) {
  const message = useStoreValue(crash);
  const seen = useStoreValue(snapshots);
  if (message) return <Verdict state="bad">The board crashed on its first animated move: {message}</Verdict>;
  if (seen.length === 0) return <Verdict state="neutral">Press Play 1. e4.</Verdict>;
  const slide = firstSlide(seen);
  return (
    <Verdict state={slide ? 'ok' : 'bad'}>
      {slide ? `No crash; the pawn slid: ${slide}.` : 'No crash, but the pawn jumped without a slide.'}
    </Verdict>
  );
}

export default function B11Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const crash = useStore<string | null>(() => null);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState({ key: 0, position: START_FEN });

  function reset() {
    flushSync(() => setBoard((current) => ({ key: current.key + 1, position: START_FEN })));
    crash.update(() => null);
    snapshots.update(() => []);
    log.restart();
  }

  function play() {
    log.write('The app plays 1. e4 (a 0.3 s move)');
    watch(DEFAULT_DURATION + 700);
    setBoard((current) => ({ ...current, position: AFTER_E4 }));
  }

  function onCrash(error: Error) {
    crash.update(() => error.message);
    log.write(`The board crashed: ${error.message}`);
  }

  const runAll = () =>
    run(async () => {
      reset();
      await afterPaint();
      await sleep(500);
      play();
      await sleep(DEFAULT_DURATION + 900);
    });
  usePageRun(boardId, 'run', runAll);

  return (
    <>
      <CrashBoundary key={board.key} onError={onCrash}>
        <DemoBoard
          build={build}
          boardRef={root}
          options={{
            ...boardColors,
            id: `${GAME_ID}-${build}`,
            position: board.position,
            allowDragging: false,
            allowDrawingArrows: false,
          }}
        />
      </CrashBoundary>
      <div className="actions">
        <button type="button" className="control" disabled={busy || board.position !== START_FEN} onClick={play}>
          Play 1. e4
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run all</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <MoveResult crash={crash} snapshots={snapshots} />
      <EventLog store={log} />
    </>
  );
}

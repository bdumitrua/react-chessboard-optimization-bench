import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { afterPaint } from '../../bench/paint.ts';
import { firstSlide, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  AFTER_E4,
  AFTER_E5,
  DemoBoard,
  EventLog,
  sleep,
  START_FEN,
  useBusy,
  Verdict,
  visibleStep,
  whitePiecesOnly,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** Slowed down from the default 0.3 s so the slide, or its absence, is easy to see. */
const DURATION = 2000;
const STEP_PAUSE = 700;
const INITIAL = { key: 0, position: START_FEN, animations: false, dropped: false, played: false };

function SlideResult({ snapshots, played }: { snapshots: Store<readonly Snapshot[]>; played: boolean }) {
  const seen = useStoreValue(snapshots);
  if (!played || seen.length === 0) return <Verdict state="neutral">Run the three steps in order.</Verdict>;
  const slide = firstSlide(seen);
  return (
    <Verdict state={slide ? 'ok' : 'bad'}>
      Slide for 1... e5: {slide ?? 'none, the pawn jumped'}.
    </Verdict>
  );
}

export default function B5Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState(INITIAL);

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (board.position !== START_FEN || sourceSquare !== 'e2' || targetSquare !== 'e4') return false;
    setBoard((current) => ({ ...current, position: AFTER_E4, dropped: true }));
    log.write('Dropped e2 → e4; the page set the position');
    return true;
  }

  async function dragPawn() {
    const element = root.current;
    if (!element) throw new Error('The board was closed');
    log.write('1. You drag e2 → e4 while animations are off');
    await dragAlong(element, ['e2', 'e3', 'e4'], visibleStep);
  }

  function enableAnimations() {
    setBoard((current) => ({ ...current, animations: true }));
    log.write(`2. Animations on, moves slowed down to ${DURATION / 1000} s`);
  }

  async function opponentReplies() {
    log.write('3. The opponent plays 1... e5');
    watch(DURATION + 1000);
    setBoard((current) => ({ ...current, position: AFTER_E5, played: true }));
    await sleep(DURATION + 1000);
  }

  function reset() {
    flushSync(() => setBoard((current) => ({ ...INITIAL, key: current.key + 1 })));
    log.restart();
  }

  const runAll = () =>
    run(async () => {
      reset();
      await afterPaint();
      await dragPawn();
      await sleep(STEP_PAUSE);
      enableAnimations();
      await sleep(STEP_PAUSE);
      await opponentReplies();
    });
  usePageRun(boardId, 'run', runAll);

  return (
    <>
      <DemoBoard
        key={board.key}
        build={build}
        boardRef={root}
        options={{
          ...boardColors,
          id: boardId,
          position: board.position,
          showAnimations: board.animations,
          animationDurationInMs: DURATION,
          allowDrawingArrows: false,
          allowAutoScroll: false,
          canDragPiece: whitePiecesOnly,
          onPieceDrop,
        }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy || board.dropped} onClick={() => run(dragPawn)}>
          1. Drag e2 → e4
        </button>
        <button type="button" className="control" disabled={busy || board.animations} onClick={enableAnimations}>
          2. Turn animations on
        </button>
        <button
          type="button"
          className="control"
          disabled={busy || !board.dropped || !board.animations || board.played}
          onClick={() => run(opponentReplies)}
        >
          3. Opponent plays 1... e5
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run all</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <SlideResult snapshots={snapshots} played={board.played} />
      <EventLog store={log} />
    </>
  );
}

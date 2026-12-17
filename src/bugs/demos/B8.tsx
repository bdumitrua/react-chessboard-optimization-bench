import { Chess } from 'chess.js';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { afterPaint } from '../../bench/paint.ts';
import type { Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import { DemoBoard, EventLog, sleep, useBusy, Verdict, visibleStep, whitePiecesOnly, type DemoProps } from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { B8, tryMove } from '../positions.ts';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** Slowed down from the default 0.3 s, so there is time to castle by hand while the bishop moves. */
const DURATION = 3000;
const DRAG_DELAY = 400;
const WATCH = 2 * DURATION + 1500;

function UndoResult({ snapshots, played }: { snapshots: Store<readonly Snapshot[]>; played: boolean }) {
  const seen = useStoreValue(snapshots);
  if (!played) return <Verdict state="neutral">Let the opponent play, then castle while the bishop slides.</Verdict>;
  const castled = seen.filter(({ settled }) => settled.g1 === 'wK');
  if (castled.length === 0) return <Verdict state="neutral">Castle while the bishop slides.</Verdict>;
  const undone = castled.some(({ settled }) => settled.b4 === 'bB');
  return (
    <Verdict state={undone ? 'bad' : 'ok'}>
      {undone
        ? 'The opponent\'s move was undone during the castling slide: with the king already on g1, the bishop stood on b4 and the white knight on c3.'
        : 'The opponent\'s move stayed: the bishop stood on c3 while White castled.'}
    </Verdict>
  );
}

export default function B8Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const game = useRef(new Chess(B8.start));
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState({ key: 0, position: B8.start, played: false });

  function reset() {
    game.current = new Chess(B8.start);
    flushSync(() => setBoard((current) => ({ key: current.key + 1, position: B8.start, played: false })));
    log.restart();
  }

  function opponentPlays() {
    const move = game.current.move(B8.reply);
    log.write(`The opponent plays 4... ${move.san}; slides take ${DURATION} ms`);
    watch(WATCH);
    setBoard((current) => ({ ...current, position: game.current.fen(), played: true }));
  }

  // Reads the game in the ref, so a handler kept from an earlier render still sees the opponent's move.
  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare) return false;
    const move = tryMove(game.current, sourceSquare, targetSquare);
    if (!move) return false;
    log.write(`Dropped ${sourceSquare} → ${targetSquare}: the page plays ${move.san}`);
    setBoard((current) => ({ ...current, position: game.current.fen() }));
    return true;
  }

  const runAll = () =>
    run(async () => {
      reset();
      await afterPaint();
      opponentPlays();
      await sleep(DRAG_DELAY);
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      await dragAlong(element, [B8.castle.from, 'f1', B8.castle.to], visibleStep);
      await sleep(DURATION + 500);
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
          animationDurationInMs: DURATION,
          allowDrawingArrows: false,
          allowAutoScroll: false,
          canDragPiece: whitePiecesOnly,
          onPieceDrop,
        }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy || board.played} onClick={opponentPlays}>
          Opponent plays 4... Bxc3
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <UndoResult snapshots={snapshots} played={board.played} />
      <EventLog store={log} />
    </>
  );
}

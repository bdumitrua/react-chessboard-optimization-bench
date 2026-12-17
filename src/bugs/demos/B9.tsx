import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { firstSlide, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  DemoBoard,
  EventLog,
  positionMap,
  sleep,
  useBusy,
  Verdict,
  visibleStep,
  whitePiecesOnly,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { B9, fenAfter, type B9Variant } from '../positions.ts';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** Slowed down from the default 0.3 s so the slide, or its absence, is easy to see. */
const DURATION = 2000;
/** A pause between the scripted steps, so they can be followed by eye. */
const STEP_PAUSE = 1000;

const VARIANTS: Record<B9Variant, { setUp: string; run: string; opponent: string }> = {
  single: { setUp: 'Set up: single move', run: 'Run single move', opponent: '1... e5' },
  castling: { setUp: 'Set up: castling', run: 'Run castling', opponent: '4... O-O' },
};

type BoardState = { key: number; variant: B9Variant; position: string; played: boolean };

function ReplyResult({ snapshots, board }: { snapshots: Store<readonly Snapshot[]>; board: BoardState }) {
  const seen = useStoreValue(snapshots);
  if (!board.played || seen.length === 0) {
    return <Verdict state="neutral">Drag a white piece (the server rejects it), then let the opponent play.</Verdict>;
  }
  if (board.variant === 'single') {
    const slide = firstSlide(seen);
    return <Verdict state={slide ? 'ok' : 'bad'}>Slide: {slide ?? 'none, the pawn jumped'}.</Verdict>;
  }
  const { start, drop } = B9.castling;
  const piece = positionMap(start)[drop.from];
  const stale = seen.some(({ settled }) => settled[drop.to] === piece);
  return (
    <Verdict state={stale ? 'bad' : 'ok'}>
      {stale
        ? `During Black's castling the board drew ${piece} on ${drop.to}, where the rejected drop had put it.`
        : `${piece} stayed on ${drop.from} while the king and rook slid.`}
    </Verdict>
  );
}

export default function B9Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState<BoardState>({ key: 0, variant: 'single', position: B9.single.start, played: false });

  function setUp(variant: B9Variant) {
    flushSync(() =>
      setBoard((current) => ({ key: current.key + 1, variant, position: B9[variant].start, played: false })),
    );
    log.restart();
    log.write(`${VARIANTS[variant].setUp}: Black is to move`);
  }

  // The app sends the move to its server and accepts it on the board; the server then rejects it.
  function onPieceDrop({ piece, sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare || targetSquare === sourceSquare || !piece.pieceType.startsWith('w')) return false;
    log.write(`onPieceDrop(${sourceSquare} → ${targetSquare}) returns true; the server rejects it: Black is to move`);
    return true;
  }

  function opponentPlays(variant: B9Variant) {
    const { start, reply } = B9[variant];
    log.write(`The opponent plays ${VARIANTS[variant].opponent}; slides take ${DURATION} ms`);
    watch(DURATION + 1500);
    setBoard((current) => ({ ...current, position: fenAfter([reply], start), played: true }));
  }

  function runVariant(variant: B9Variant) {
    return run(async () => {
      setUp(variant);
      await sleep(STEP_PAUSE);
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      const { from, to } = B9[variant].drop;
      await dragAlong(element, [from, to], visibleStep);
      await sleep(STEP_PAUSE);
      opponentPlays(variant);
      await sleep(DURATION + 1000);
    });
  }

  usePageRun(boardId, 'single', () => runVariant('single'));
  usePageRun(boardId, 'castling', () => runVariant('castling'));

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
        {(Object.keys(VARIANTS) as B9Variant[]).map((variant) => (
          <button key={variant} type="button" className="control secondary" disabled={busy} onClick={() => setUp(variant)}>
            {VARIANTS[variant].setUp}
          </button>
        ))}
        <button
          type="button"
          className="control"
          disabled={busy || board.played}
          onClick={() => opponentPlays(board.variant)}
        >
          Opponent plays {VARIANTS[board.variant].opponent}
        </button>
      </div>
      <div className="actions">
        {(Object.keys(VARIANTS) as B9Variant[]).map((variant) => (
          <button key={variant} type="button" className="control secondary" disabled={busy} onClick={() => runVariant(variant)}>
            {VARIANTS[variant].run}
          </button>
        ))}
      </div>
      <ReplyResult snapshots={snapshots} board={board} />
      <EventLog store={log} />
    </>
  );
}

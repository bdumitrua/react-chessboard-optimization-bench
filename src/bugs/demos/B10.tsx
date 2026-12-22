import { Chess } from 'chess.js';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { afterPaint } from '../../bench/paint.ts';
import { readOrientation, readPieces } from '../../board/probe.ts';
import { pieceHeading, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  DemoBoard,
  EventLog,
  sleep,
  START_FEN,
  useBusy,
  useTimers,
  Verdict,
  visibleStep,
  whitePiecesOnly,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { B10, fenAfter, tryMove } from '../positions.ts';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** Slowed down from the default 0.3 s, so there is time to act while the knight moves. */
const DURATION = 3000;
const DRAG_DELAY = 400;
const SKIP_DELAY = 1000;
const { drop: DROP, skip: SKIP } = B10;
const SKIP_POSITIONS = SKIP.moves.map((_, index) => fenAfter(SKIP.moves.slice(0, index + 1)));

type Variant = 'drop' | 'skip';
type BoardState = { key: number; variant: Variant; position: string; animations: boolean; step: number };

function initial(variant: Variant, key: number): BoardState {
  return { key, variant, position: variant === 'drop' ? DROP.start : START_FEN, animations: true, step: 0 };
}

/** Where the dropped bishop was drawn, read after the drop and again when a slide would have ended. */
type BishopCheck = { heading: string | null; afterMs: number };

function DropResult({ bishop }: { bishop: Store<BishopCheck | null> }) {
  const check = useStoreValue(bishop);
  if (!check) return <Verdict state="neutral">Let the knight slide, then drop the bishop on d4 before it lands.</Verdict>;
  const { to } = DROP.drop;
  const at = Math.round(check.afterMs);
  return (
    <Verdict state={check.heading === to ? 'ok' : 'bad'}>
      {check.heading === to
        ? `${at} ms after the drop the bishop stands on ${to}.`
        : `${at} ms after the drop the bishop on ${to} is drawn on ${check.heading ?? 'no square'}, shifted by the knight's slide.`}
    </Verdict>
  );
}

function SkipResult({ snapshots, step }: { snapshots: Store<readonly Snapshot[]>; step: number }) {
  const seen = useStoreValue(snapshots);
  if (step < 3 || seen.length === 0) return <Verdict state="neutral">Run the three steps; press 2 within 3 s of 1.</Verdict>;
  const replayed = seen.some(({ settled }) => settled.e7 === 'bP');
  return (
    <Verdict state={replayed ? 'bad' : 'ok'}>
      {replayed
        ? 'The black pawn went back to e7 and slid to e5 again: 2. Nf3 started from the position before 1... e5.'
        : 'Only the knight slid; the pawn stayed on e5.'}
    </Verdict>
  );
}

export default function B10Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const game = useRef(new Chess(DROP.start));
  const dropAt = useRef(0);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const bishop = useStore<BishopCheck | null>(() => null);
  const timers = useTimers();
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState<BoardState>(() => initial('drop', 0));

  function setUp(variant: Variant) {
    timers.clear();
    game.current = new Chess(DROP.start);
    bishop.update(() => null);
    flushSync(() => setBoard((current) => initial(variant, current.key + 1)));
    log.restart();
    log.write(variant === 'drop' ? 'Set up: Black is to move' : 'Set up: the start position');
  }

  function checkBishop() {
    const element = root.current;
    if (!element) return;
    const heading = pieceHeading(readPieces(element), DROP.drop.to, readOrientation(element, 8));
    bishop.update(() => ({ heading, afterMs: performance.now() - dropAt.current }));
  }

  function opponentPlays() {
    const move = game.current.move(DROP.reply);
    log.write(`The opponent plays ${move.from}-${move.to}; the slide takes ${DURATION} ms`);
    watch(2 * DURATION + 1000);
    setBoard((current) => ({ ...current, position: game.current.fen(), step: 1 }));
  }

  // Reads the game in the ref, so a handler kept from an earlier render still sees the opponent's move.
  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare || board.variant !== 'drop') return false;
    const move = tryMove(game.current, sourceSquare, targetSquare);
    if (!move) return false;
    log.write(`Dropped ${sourceSquare} → ${targetSquare}: the page plays ${move.san}`);
    setBoard((current) => ({ ...current, position: game.current.fen(), step: 2 }));
    dropAt.current = performance.now();
    void afterPaint().then(afterPaint).then(afterPaint).then(checkBishop);
    // Read again once the knight's slide would have ended.
    timers.later(checkBishop, DURATION + 300);
    return true;
  }

  function skipStep(step: number) {
    const position = SKIP_POSITIONS[step - 1];
    if (!position) return;
    const animations = step !== 2;
    const texts = [
      `1. The page plays 1. e4; the slide takes ${DURATION} ms`,
      '2. showAnimations: false, and the page plays 1... e5 at once',
      '3. showAnimations: true, and the page plays 2. Nf3',
    ];
    log.write(texts[step - 1] ?? '');
    if (step === 3) watch(DURATION + 1500);
    setBoard((current) => ({ ...current, position, animations, step }));
  }

  const runDrop = () =>
    run(async () => {
      setUp('drop');
      await afterPaint();
      opponentPlays();
      await sleep(DRAG_DELAY);
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      await dragAlong(element, [DROP.drop.from, 'c3', DROP.drop.to], visibleStep);
      await sleep(DURATION + 600);
    });
  usePageRun(boardId, 'drop', runDrop);

  const runSkip = () =>
    run(async () => {
      setUp('skip');
      await afterPaint();
      skipStep(1);
      await sleep(SKIP_DELAY);
      skipStep(2);
      await sleep(SKIP_DELAY);
      skipStep(3);
      await sleep(DURATION + 1000);
    });
  usePageRun(boardId, 'animations', runSkip);

  const { variant, step } = board;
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
        <button type="button" className="control secondary" disabled={busy} onClick={() => setUp('drop')}>
          Set up: drop
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={() => setUp('skip')}>
          Set up: animations
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runDrop}>Run drop</button>
        <button type="button" className="control secondary" disabled={busy} onClick={runSkip}>Run animations</button>
      </div>
      <div className="actions">
        {variant === 'drop' ? (
          <button type="button" className="control" disabled={busy || step !== 0} onClick={opponentPlays}>
            Opponent plays Nd4-f5
          </button>
        ) : (
          <>
            <button type="button" className="control" disabled={busy || step !== 0} onClick={() => skipStep(1)}>
              1. Play 1. e4
            </button>
            <button type="button" className="control" disabled={busy || step !== 1} onClick={() => skipStep(2)}>
              2. Skip: animations off, play 1... e5
            </button>
            <button type="button" className="control" disabled={busy || step !== 2} onClick={() => skipStep(3)}>
              3. Animations on, play 2. Nf3
            </button>
          </>
        )}
      </div>
      {variant === 'drop' ? <DropResult bishop={bishop} /> : <SkipResult snapshots={snapshots} step={step} />}
      <EventLog store={log} />
    </>
  );
}

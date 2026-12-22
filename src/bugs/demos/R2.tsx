import { useCallback, useRef, useState } from 'react';
import type { PieceDropHandlerArgs, PieceHandlerArgs, SquareHandlerArgs } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { boardColors } from '../../boardColors.ts';
import { squareCell } from '../../input/mouse.ts';
import { canCreateTouches, tapActions, type TapOrder } from '../../input/touch.ts';
import { DemoBoard, EventLog, START_FEN, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

/** Callbacks since the last reset or scripted tap. */
type Tally = { drags: number; pieceSquareClicks: number; emptySquareClicks: number; pieceClicks: number };
const NO_CALLS: Tally = { drags: 0, pieceSquareClicks: 0, emptySquareClicks: 0, pieceClicks: 0 };

const TAPS = {
  touch: { label: 'Tap e2 (touch events)', square: 'e2', order: 'touch' },
  pointer: { label: 'Tap e2 (pointer and touch events)', square: 'e2', order: 'pointer' },
  control: { label: 'Tap e4 (control)', square: 'e4', order: 'touch' },
} as const satisfies Record<string, { label: string; square: string; order: TapOrder }>;
type Tap = keyof typeof TAPS;

function TapResult({ tally }: { tally: Store<Tally> }) {
  const { drags, pieceSquareClicks, emptySquareClicks, pieceClicks } = useStoreValue(tally);
  const counts = `onPieceDrag ${drags}, onSquareClick on a piece ${pieceSquareClicks}, on an empty square ${emptySquareClicks}, onPieceClick ${pieceClicks}.`;
  if (drags === 0 && pieceSquareClicks === 0) {
    return <Verdict state="neutral">{emptySquareClicks > 0 ? `Control tap: ${counts}` : 'Tap the pawn on e2.'}</Verdict>;
  }
  const clicked = pieceSquareClicks > 0 || pieceClicks > 0;
  return (
    <Verdict state={clicked ? 'bad' : 'ok'}>
      {clicked ? 'The touch counted as a drag and as a click' : 'The touch counted only as a drag, as on main'}: {counts}
    </Verdict>
  );
}

export default function R2Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const tally = useStore<Tally>(() => NO_CALLS);
  const [busy, run] = useBusy(log);
  const [touches] = useState(canCreateTouches);

  const count = useCallback((key: keyof Tally) => tally.update((current) => ({ ...current, [key]: current[key] + 1 })), [tally]);

  const onPieceDrag = useCallback(
    ({ square }: PieceHandlerArgs) => {
      count('drags');
      log.write(`onPieceDrag(${square ?? 'spare'})`);
    },
    [count, log],
  );

  const onPieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs) => {
      log.write(`onPieceDrop(${sourceSquare} → ${targetSquare ?? 'off the board'}) returns false`);
      return false;
    },
    [log],
  );

  const onSquareClick = useCallback(
    ({ piece, square }: SquareHandlerArgs) => {
      count(piece ? 'pieceSquareClicks' : 'emptySquareClicks');
      log.write(`onSquareClick(${square}, ${piece ? piece.pieceType : 'empty'})`);
    },
    [count, log],
  );

  const onPieceClick = useCallback(
    ({ square }: PieceHandlerArgs) => {
      count('pieceClicks');
      log.write(`onPieceClick(${square ?? 'spare'})`);
    },
    [count, log],
  );

  function reset() {
    tally.update(() => NO_CALLS);
    log.restart();
  }

  function tap(name: Tap) {
    run(async () => {
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      const { label, square, order } = TAPS[name];
      reset();
      log.write(label);
      const target = () => {
        const cell = squareCell(element, square);
        return cell.querySelector('[data-piece]') ?? cell;
      };
      for (const action of tapActions(target, order)) {
        action();
        await afterPaint();
      }
      await afterPaint();
    });
  }

  return (
    <>
      <DemoBoard
        build={build}
        boardRef={root}
        options={{
          ...boardColors,
          id: boardId,
          position: START_FEN,
          dragActivationDistance: 0,
          allowDrawingArrows: false,
          allowAutoScroll: false,
          onPieceDrag,
          onPieceDrop,
          onSquareClick,
          onPieceClick,
        }}
      />
      <div className="actions">
        {(Object.keys(TAPS) as Tap[]).map((name) => (
          <button key={name} type="button" className="control" disabled={busy || !touches} onClick={() => tap(name)}>
            {TAPS[name].label}
          </button>
        ))}
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      {!touches && (
        <p className="muted">
          This browser cannot create Touch objects, so the scripted taps are off. Use a real touch screen, or device
          emulation in Chrome DevTools.
        </p>
      )}
      <TapResult tally={tally} />
      <EventLog store={log} />
    </>
  );
}

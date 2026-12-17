import { Chess } from 'chess.js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PieceDropHandlerArgs, PieceHandlerArgs } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { readDragStates } from '../../board/probe.ts';
import { countDraggable, turnOf, wrongDragPermissions } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import { DemoBoard, EventLog, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

type Check = { fen: string; white: string; black: string; wrong: number };

function describeSide({ draggable, total }: { draggable: number; total: number }): string {
  return `${draggable} of ${total}`;
}

function DragCheck({ check }: { check: Store<Check | null> }) {
  const result = useStoreValue(check);
  if (!result) return <Verdict state="neutral">Checking…</Verdict>;
  const side = turnOf(result.fen) === 'w' ? 'White' : 'Black';
  return (
    <>
      <p>{side} to move. Pieces that can be dragged: White {result.white}, Black {result.black}.</p>
      <Verdict state={result.wrong === 0 ? 'ok' : 'bad'}>
        {result.wrong === 0
          ? `Only ${side} can drag.`
          : `${result.wrong} pieces have the wrong drag permission for ${side} to move.`}
      </Verdict>
    </>
  );
}

export default function R1Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const game = useRef(new Chess());
  const log = useLog();
  const check = useStore<Check | null>(() => null);
  const [fen, setFen] = useState(() => game.current.fen());
  const [key, setKey] = useState(0);

  // Made once, like most apps do with useCallback: only the game in the ref changes after a move.
  const canDragPiece = useCallback(({ piece }: PieceHandlerArgs) => piece.pieceType[0] === game.current.turn(), []);

  // Read the drag wrappers after the board has rendered the new position.
  useEffect(() => {
    let active = true;
    void afterPaint()
      .then(afterPaint)
      .then(() => {
        const element = root.current;
        if (!active || !element) return;
        const states = readDragStates(element);
        const counts = countDraggable(states);
        check.update(() => ({
          fen,
          white: describeSide(counts.w),
          black: describeSide(counts.b),
          wrong: wrongDragPermissions(states, turnOf(fen)).length,
        }));
      });
    return () => {
      active = false;
    };
  }, [check, fen, key]);

  function play(move: string) {
    try {
      game.current.move(move);
    } catch {
      log.write(`${move} is not legal here`);
      return;
    }
    setFen(game.current.fen());
    log.write(`The page played ${move}`);
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare) return false;
    try {
      game.current.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
    } catch {
      return false;
    }
    setFen(game.current.fen());
    log.write(`Dropped ${sourceSquare} → ${targetSquare}`);
    return true;
  }

  function reset() {
    game.current = new Chess();
    setFen(game.current.fen());
    setKey((current) => current + 1);
    check.update(() => null);
    log.restart();
  }

  const history = game.current.history();
  return (
    <>
      <DemoBoard
        key={key}
        build={build}
        boardRef={root}
        options={{ ...boardColors, id: boardId, position: fen, allowDrawingArrows: false, canDragPiece, onPieceDrop }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={history.length !== 0} onClick={() => play('e4')}>
          Play 1. e4
        </button>
        <button type="button" className="control" disabled={history.length !== 1} onClick={() => play('e5')}>
          Play 1... e5
        </button>
        <button type="button" className="control secondary" onClick={reset}>Reset</button>
      </div>
      <DragCheck check={check} />
      <EventLog store={log} />
    </>
  );
}

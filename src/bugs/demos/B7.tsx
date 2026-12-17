import { useCallback, useRef, useState } from 'react';
import { fenStringToPositionObject } from 'react-chessboard-stock';
import type { PieceDropHandlerArgs, PieceHandlerArgs } from 'react-chessboard-stock';

import { dragFrom } from '../../bench/drag.ts';
import { boardColors } from '../../boardColors.ts';
import { BUILDS } from '../../builds.ts';
import { EventLog, formatSquare, paintedStep, START_FEN, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

const SPARE_PIECES = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK'];
const START = fenStringToPositionObject(START_FEN, 8, 8);

type Seen = { canDragPiece?: string | null; onPieceDrag?: string | null };

function SquareArguments({ seen }: { seen: Store<Seen> }) {
  const { canDragPiece, onPieceDrag } = useStoreValue(seen);
  const compared = canDragPiece !== undefined && onPieceDrag !== undefined;
  return (
    <>
      <p>canDragPiece for the spare knight got square: <code>{formatSquare(canDragPiece)}</code></p>
      <p>onPieceDrag for the spare knight got square: <code>{formatSquare(onPieceDrag)}</code></p>
      {compared ? (
        <Verdict state={canDragPiece === onPieceDrag ? 'ok' : 'bad'}>
          {canDragPiece === onPieceDrag ? 'Both callbacks get the same square.' : 'The two callbacks disagree.'}
        </Verdict>
      ) : (
        <Verdict state="neutral">Drag the spare knight to compare.</Verdict>
      )}
    </>
  );
}

export default function B7Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const seen = useStore<Seen>(() => ({}));
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState({ key: 0, position: START });
  const { Chessboard, ChessboardProvider, SparePiece } = BUILDS[build].module;

  // The board calls this while it renders; the store tells the readout afterwards.
  const canDragPiece = useCallback(
    ({ isSparePiece, piece, square }: PieceHandlerArgs) => {
      if (isSparePiece && piece.pieceType === 'wN') {
        seen.update((current) => (current.canDragPiece === square ? current : { ...current, canDragPiece: square }));
      }
      return true;
    },
    [seen],
  );

  const onPieceDrag = useCallback(
    ({ isSparePiece, piece, square }: PieceHandlerArgs) => {
      log.write(`onPieceDrag({ isSparePiece: ${isSparePiece}, piece: ${piece.pieceType}, square: ${formatSquare(square)} })`);
      if (isSparePiece && piece.pieceType === 'wN') seen.update((current) => ({ ...current, onPieceDrag: square }));
    },
    [log, seen],
  );

  function onPieceDrop({ piece, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!piece.isSparePiece || !targetSquare) return false;
    setBoard((current) => ({ ...current, position: { ...current.position, [targetSquare]: { pieceType: piece.pieceType } } }));
    log.write(`Dropped ${piece.pieceType} on ${targetSquare}`);
    return true;
  }

  function dragKnight() {
    run(async () => {
      const element = root.current;
      const knight = element?.querySelector('.spare-row [data-piece="wN"]');
      if (!element || !knight) throw new Error('The spare knight was not found');
      log.write('Dragging the spare knight to d4');
      await dragFrom(element, knight, ['d5', 'd4'], paintedStep);
    });
  }

  function reset() {
    setBoard((current) => ({ key: current.key + 1, position: START }));
    seen.update(() => ({}));
    log.restart();
  }

  return (
    <>
      <div ref={root} key={board.key} className="spare-board">
        <ChessboardProvider
          options={{
            ...boardColors,
            id: boardId,
            position: board.position,
            allowDrawingArrows: false,
            allowAutoScroll: false,
            canDragPiece,
            onPieceDrag,
            onPieceDrop,
          }}
        >
          <div className="board">
            <Chessboard />
          </div>
          <div className="spare-row">
            {SPARE_PIECES.map((pieceType) => (
              <div key={pieceType} className="spare-piece">
                <SparePiece pieceType={pieceType} />
              </div>
            ))}
          </div>
        </ChessboardProvider>
      </div>
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={dragKnight}>Drag the spare knight to d4</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <SquareArguments seen={seen} />
      <EventLog store={log} />
    </>
  );
}

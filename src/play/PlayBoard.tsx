import { Chess, type Square } from 'chess.js';
import { useState, type CSSProperties } from 'react';
import { Chessboard } from 'react-chessboard-handlers';
import type { PieceDropHandlerArgs, SquareHandlerArgs } from 'react-chessboard-handlers';

import { boardColors } from '../boardColors.ts';

const LAST_MOVE = { backgroundColor: 'rgba(217, 160, 63, 0.45)' };
const SELECTED = { boxShadow: 'inset 0 0 0 4px #d9a03f' };
const TARGET = { backgroundImage: 'radial-gradient(circle, rgba(29, 24, 20, 0.35) 22%, transparent 24%)' };

function statusOf(game: Chess): string {
  const side = game.turn() === 'w' ? 'White' : 'Black';
  if (game.isCheckmate()) return `Checkmate. ${side === 'White' ? 'Black' : 'White'} wins.`;
  if (game.isDraw()) return 'Draw.';
  return game.inCheck() ? `${side} to move, in check.` : `${side} to move.`;
}

export default function PlayBoard() {
  // A new Chess instance per move keeps React state immutable.
  const [game, setGame] = useState(() => new Chess());
  const [selected, setSelected] = useState<Square | null>(null);
  const [flipped, setFlipped] = useState(false);

  function move(from: Square, to: Square): boolean {
    const next = new Chess();
    next.loadPgn(game.pgn());
    try {
      next.move({ from, to, promotion: 'q' });
    } catch {
      return false;
    }
    setGame(next);
    setSelected(null);
    return true;
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (!targetSquare) return false;
    return move(sourceSquare as Square, targetSquare as Square);
  }

  function onSquareClick({ square }: SquareHandlerArgs) {
    const target = square as Square;
    if (selected && selected !== target && move(selected, target)) return;
    const piece = game.get(target);
    setSelected(piece && piece.color === game.turn() && target !== selected ? target : null);
  }

  function undo() {
    const next = new Chess();
    next.loadPgn(game.pgn());
    next.undo();
    setGame(next);
    setSelected(null);
  }

  const squareStyles: Record<string, CSSProperties> = {};
  const last = game.history({ verbose: true }).at(-1);
  if (last) {
    squareStyles[last.from] = LAST_MOVE;
    squareStyles[last.to] = LAST_MOVE;
  }
  if (selected) {
    squareStyles[selected] = SELECTED;
    for (const target of game.moves({ square: selected, verbose: true })) {
      squareStyles[target.to] = { ...squareStyles[target.to], ...TARGET };
    }
  }

  return (
    <div className="board-panel panel">
      <div className="play-bar">
        <p role="status">{statusOf(game)}</p>
        <div className="actions">
          <button type="button" className="control secondary" disabled={game.history().length === 0} onClick={undo}>
            Undo
          </button>
          <button type="button" className="control secondary" onClick={() => setFlipped((value) => !value)}>
            Flip
          </button>
          <button
            type="button"
            className="control secondary"
            disabled={game.history().length === 0}
            onClick={() => { setGame(new Chess()); setSelected(null); }}
          >
            Reset
          </button>
        </div>
      </div>
      <div className="board">
        <Chessboard
          options={{
            ...boardColors,
            id: 'play',
            position: game.fen(),
            boardOrientation: flipped ? 'black' : 'white',
            squareStyles,
            canDragPiece: ({ piece }) => piece.pieceType[0] === game.turn() && !game.isGameOver(),
            onPieceDrop,
            onSquareClick,
          }}
        />
      </div>
    </div>
  );
}

import { Chessboard as DragChessboard } from 'react-chessboard-dnd';
import { Chessboard as HandlersChessboard } from 'react-chessboard-handlers';
import { Chessboard as OptimizedChessboard } from 'react-chessboard-opt';
import { Chessboard as StockChessboard } from 'react-chessboard-stock';
import type { ChessboardOptions } from 'react-chessboard-stock';

import type { BenchFrame, BenchVariant } from './bench.ts';

type Props = {
  variant: BenchVariant;
  frame: BenchFrame | null;
  onDrop?: ChessboardOptions['onPieceDrop'];
};

const BOARDS = {
  stock: StockChessboard,
  optimized: OptimizedChessboard,
  drag: DragChessboard,
  handlers: HandlersChessboard,
};

// S2 gives each build this exact object on every parent update.
const BASE_OPTIONS = {
  id: 'bench',
  showAnimations: false,
  // dnd-kit scrolls the page near the screen edge, which moves the squares under the scripted pointer (S5 on phones).
  allowAutoScroll: false,
  allowDrawingArrows: false,
  clearArrowsOnClick: false,
  canDragPiece: () => true,
  onPieceClick: () => {},
} satisfies ChessboardOptions;

export default function BenchBoard({ variant, frame, onDrop }: Props) {
  let options: ChessboardOptions = onDrop ? { ...BASE_OPTIONS, onPieceDrop: onDrop } : BASE_OPTIONS;
  if (frame?.kind === 'position') {
    options = { ...options, position: frame.position };
  } else if (frame?.kind === 'parent' && frame.inlineOptions) {
    options = { ...options, canDragPiece: () => true, onPieceClick: () => {} };
  } else if (frame?.kind === 'highlight') {
    options = {
      ...options,
      squareStyles: { [frame.square]: { boxShadow: 'inset 0 0 0 4px var(--color-accent)' } },
    };
  }
  const Chessboard = BOARDS[variant];
  return <Chessboard options={options} />;
}

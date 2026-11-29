import { Chessboard as DragChessboard } from 'react-chessboard-dnd';
import { Chessboard as HandlersChessboard } from 'react-chessboard-handlers';
import { Chessboard as OptimizedChessboard } from 'react-chessboard-opt';
import { Chessboard as StockChessboard } from 'react-chessboard-stock';
import type { ChessboardOptions } from 'react-chessboard-stock';

import { boardColors } from '../boardColors.ts';
import { dragPositionFor, type BenchFrame, type BenchVariant, type BoardSize } from './bench.ts';

type Props = {
  variant: BenchVariant;
  size: BoardSize;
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
  ...boardColors,
  id: 'bench',
  showAnimations: false,
  // dnd-kit scrolls the page near the screen edge, which moves the squares under the scripted pointer (S5 on phones).
  allowAutoScroll: false,
  allowDrawingArrows: false,
  clearArrowsOnClick: false,
  canDragPiece: () => true,
  onPieceClick: () => {},
} satisfies ChessboardOptions;

const LARGE_OPTIONS = {
  ...BASE_OPTIONS,
  chessboardRows: 16,
  chessboardColumns: 16,
  position: dragPositionFor(16, false),
  alphaNotationStyle: { fontSize: 10, right: 2 },
  numericNotationStyle: { fontSize: 10, top: 0, left: 1 },
} satisfies ChessboardOptions;

function optionsFor(size: BoardSize, frame: BenchFrame | null, onDrop: Props['onDrop']): ChessboardOptions {
  const base = size === 16 ? LARGE_OPTIONS : BASE_OPTIONS;
  let options: ChessboardOptions = onDrop ? { ...base, onPieceDrop: onDrop } : base;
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
  return options;
}

export default function BenchBoard({ variant, size, frame, onDrop }: Props) {
  const options = optionsFor(size, frame, onDrop);
  const Chessboard = BOARDS[variant];
  return <Chessboard options={options} />;
}

import { orientationFromFirstSquare, parseTranslate, type BoardPiece, type DragState, type Orientation } from './squares.ts';

/**
 * Reads the board through its public DOM: squares carry data-square, pieces data-piece, and dnd-kit puts
 * aria-roledescription="draggable" and aria-disabled on each drag wrapper. Spare pieces and the dragged copy sit
 * outside the squares and are left out.
 */
function squarePieces(root: ParentNode): { cell: HTMLElement; piece: HTMLElement; square: string; pieceType: string }[] {
  const found = [];
  for (const cell of root.querySelectorAll<HTMLElement>('[data-square]')) {
    const piece = cell.querySelector<HTMLElement>('[data-piece]');
    const square = cell.getAttribute('data-square');
    const pieceType = piece?.getAttribute('data-piece');
    if (piece && square && pieceType) found.push({ cell, piece, square, pieceType });
  }
  return found;
}

export function readPieces(root: ParentNode): BoardPiece[] {
  return squarePieces(root).map(({ cell, piece, square, pieceType }) => ({
    square,
    pieceType,
    offset: parseTranslate(piece.style.transform),
    squareWidth: cell.getBoundingClientRect().width,
  }));
}

export function readDragStates(root: ParentNode): DragState[] {
  return squarePieces(root).map(({ piece, square, pieceType }) => {
    const wrapper = piece.closest('[aria-roledescription="draggable"]');
    return { square, pieceType, draggable: wrapper?.getAttribute('aria-disabled') === 'false' };
  });
}

export function readOrientation(root: ParentNode, rows: number): Orientation {
  const first = root.querySelector('[data-square]')?.getAttribute('data-square');
  return first ? orientationFromFirstSquare(first, rows) : 'white';
}

/** The arrows layer is the SVG directly inside the board element; each arrow draws one path. */
export function countArrows(root: ParentNode): number {
  const layer = root.querySelector('[id$="-board"] > svg');
  return layer?.querySelectorAll('path').length ?? 0;
}

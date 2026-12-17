/** Square name to piece type, such as { e4: 'wP' }. */
export type PositionMap = Record<string, string>;
export type Orientation = 'white' | 'black';
export type Offset = { x: number; y: number };

/** A piece as the board's DOM shows it: its square, and the CSS translate of a slide in progress. */
export type BoardPiece = { square: string; pieceType: string; offset: Offset | null; squareWidth: number };

/** Whether a board piece can be dragged, read from its drag wrapper. */
export type DragState = { square: string; pieceType: string; draggable: boolean };

/** Files are letters from a, ranks are whole numbers of any length: a10 is file 0, rank 10. */
export function parseSquare(square: string): { file: number; rank: number } | null {
  const match = /^([a-z])(-?\d+)$/.exec(square);
  if (!match?.[1] || !match[2]) return null;
  return { file: match[1].charCodeAt(0) - 97, rank: Number(match[2]) };
}

/** Squares off the board keep a readable name, such as a0 or a-3, so a wrong slide can be reported as it is drawn. */
export function squareName(file: number, rank: number): string {
  const letter = file >= 0 && file < 26 ? String.fromCharCode(97 + file) : `file${file}`;
  return `${letter}${rank}`;
}

export function isOnBoard(square: string, rows: number, columns: number): boolean {
  const parsed = parseSquare(square);
  return parsed !== null && parsed.file >= 0 && parsed.file < columns && parsed.rank >= 1 && parsed.rank <= rows;
}

/** Reads `translate(12px, -48px)`, the form the library writes for a slide. */
export function parseTranslate(transform: string): Offset | null {
  const match = /translate\(\s*(-?[\d.]+(?:e-?\d+)?)px\s*,\s*(-?[\d.]+(?:e-?\d+)?)px\s*\)/.exec(transform);
  if (!match?.[1] || !match[2]) return null;
  return { x: Number(match[1]), y: Number(match[2]) };
}

/** The square a piece is drawn heading to: its own square moved by the slide offset, in whole squares. */
export function headingSquare(square: string, offset: Offset | null, squareWidth: number, orientation: Orientation): string {
  const parsed = parseSquare(square);
  if (!parsed || !offset || squareWidth <= 0) return square;
  const files = Math.round(offset.x / squareWidth);
  const ranks = Math.round(offset.y / squareWidth);
  const sign = orientation === 'black' ? -1 : 1;
  // Screen x grows with the file and screen y falls with the rank on a white board; a black board mirrors both.
  return squareName(parsed.file + sign * files, parsed.rank - sign * ranks);
}

/** The top-left square is on the last rank for White and on rank 1 for Black. */
export function orientationFromFirstSquare(square: string, rows: number): Orientation {
  return parseSquare(square)?.rank === rows || rows === 1 ? 'white' : 'black';
}

export function settledPosition(pieces: readonly BoardPiece[]): PositionMap {
  return Object.fromEntries(pieces.map(({ square, pieceType }) => [square, pieceType]));
}

/** Where the pieces are drawn heading: a sliding piece counts on its target square. */
export function headingPosition(pieces: readonly BoardPiece[], orientation: Orientation): PositionMap {
  const heading: PositionMap = {};
  for (const { square, pieceType, offset, squareWidth } of pieces) {
    heading[headingSquare(square, offset, squareWidth, orientation)] = pieceType;
  }
  return heading;
}

function bySquare(first: string, second: string): number {
  return first.localeCompare(second, 'en', { numeric: true });
}

/** A short text for what changed between two positions, such as "wR a9 → a10, −wP c9, +wQ c10". */
export function describeChange(before: PositionMap, after: PositionMap): string {
  const removed = Object.keys(before).filter((square) => after[square] !== before[square]).sort(bySquare);
  const added = Object.keys(after).filter((square) => before[square] !== after[square]).sort(bySquare);
  const parts: string[] = [];
  const unmatched = [...added];
  for (const square of removed) {
    const piece = before[square];
    const index = unmatched.findIndex((target) => after[target] === piece);
    if (index === -1) {
      parts.push(`−${piece} ${square}`);
      continue;
    }
    parts.push(`${piece} ${square} → ${unmatched[index]}`);
    unmatched.splice(index, 1);
  }
  for (const square of unmatched) parts.push(`+${after[square]} ${square}`);
  return parts.join(', ');
}

/** True when a state went on, off and on again, as when a reply is drawn on its square, undone, and drawn again. */
export function flickered(states: readonly boolean[]): boolean {
  let phase = 0;
  for (const state of states) {
    if ((phase === 0 || phase === 2) && state) phase += 1;
    else if (phase === 1 && !state) phase = 2;
    if (phase === 3) return true;
  }
  return false;
}

export type Snapshot = { settled: PositionMap; heading: PositionMap };

/** The first slide drawn, described from the settled squares to the heading squares. */
export function firstSlide(snapshots: readonly Snapshot[]): string | null {
  for (const { settled, heading } of snapshots) {
    const change = describeChange(settled, heading);
    if (change) return change;
  }
  return null;
}

/** Pieces drawn on a square where none of the expected positions has them, such as a pawn heading to e0. */
export function unexpectedSquares(snapshots: readonly Snapshot[], expected: readonly PositionMap[]): string[] {
  const found = new Set<string>();
  for (const { heading } of snapshots) {
    for (const [square, piece] of Object.entries(heading)) {
      if (!expected.some((position) => position[square] === piece)) found.add(`${piece} ${square}`);
    }
  }
  return [...found];
}

/**
 * Keeps the board states seen while watching a scripted move and reports each change once: "Position" for the squares
 * the pieces are on, "Drawn" when a slide sends a piece somewhere else, or stops one short of where it was heading.
 */
export class PositionRecorder {
  private history: Snapshot[] = [];

  reset() {
    this.history = [];
  }

  snapshots(): readonly Snapshot[] {
    return this.history;
  }

  push(settled: PositionMap, heading: PositionMap): string[] {
    const last = this.history.at(-1);
    if (!last) {
      this.history.push({ settled, heading });
      return [];
    }
    const settledChange = describeChange(last.settled, settled);
    const headingChange = describeChange(last.heading, heading);
    const lines: string[] = [];
    if (settledChange) lines.push(`Position: ${settledChange}`);
    if (headingChange && headingChange !== settledChange) lines.push(`Drawn: ${headingChange}`);
    if (lines.length > 0) this.history.push({ settled, heading });
    return lines;
  }
}

/** The side to move from a FEN string. */
export function turnOf(fen: string): 'w' | 'b' {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

/** Pieces whose drag permission does not match the side to move: exactly the side to move should be draggable. */
export function wrongDragPermissions(pieces: readonly DragState[], turn: 'w' | 'b'): DragState[] {
  return pieces.filter(({ pieceType, draggable }) => draggable !== pieceType.startsWith(turn));
}

export function countDraggable(pieces: readonly DragState[]): Record<'w' | 'b', { draggable: number; total: number }> {
  const counts = { w: { draggable: 0, total: 0 }, b: { draggable: 0, total: 0 } };
  for (const { pieceType, draggable } of pieces) {
    const side = pieceType.startsWith('b') ? counts.b : counts.w;
    side.total += 1;
    if (draggable) side.draggable += 1;
  }
  return counts;
}

/** Pieces whose drag permission does not match a lock: no piece can drag while locked, every piece can while unlocked. */
export function wrongLockPermissions(pieces: readonly DragState[], locked: boolean): DragState[] {
  return pieces.filter(({ draggable }) => draggable === locked);
}

/** Where the piece standing on a square is drawn heading, or null when no piece stands there. */
export function pieceHeading(pieces: readonly BoardPiece[], square: string, orientation: Orientation): string | null {
  const piece = pieces.find((candidate) => candidate.square === square);
  return piece ? headingSquare(piece.square, piece.offset, piece.squareWidth, orientation) : null;
}

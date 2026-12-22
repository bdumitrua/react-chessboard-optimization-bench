import { describe, expect, it } from 'vitest';

import {
  PositionRecorder,
  countDraggable,
  describeChange,
  firstSlide,
  flickered,
  headingPosition,
  headingSquare,
  isOnBoard,
  orientationFromFirstSquare,
  parseSquare,
  parseTranslate,
  pieceHeading,
  turnOf,
  unexpectedSquares,
  wrongDragPermissions,
  wrongLockPermissions,
} from './squares.ts';

describe('board squares', () => {
  it('parses ranks of any length, unlike reading one character', () => {
    expect(parseSquare('a10')).toEqual({ file: 0, rank: 10 });
    expect(parseSquare('p16')).toEqual({ file: 15, rank: 16 });
    expect(parseSquare('e0')).toEqual({ file: 4, rank: 0 });
    expect(parseSquare('wP')).toBeNull();
    expect(isOnBoard('a10', 10, 8)).toBe(true);
    expect(isOnBoard('a11', 10, 8)).toBe(false);
    expect(isOnBoard('i1', 10, 8)).toBe(false);
  });

  it('reads the translate the library writes for a slide', () => {
    expect(parseTranslate('translate(0px, -48px)')).toEqual({ x: 0, y: -48 });
    expect(parseTranslate('translate(-96.5px, 384px)')).toEqual({ x: -96.5, y: 384 });
    expect(parseTranslate('')).toBeNull();
  });

  it('finds where a sliding piece is heading on white and black boards', () => {
    // The stock board slides a9 → a10 by (9 - 1) squares down: it heads to a1.
    expect(headingSquare('a9', { x: 0, y: 8 * 48 }, 48, 'white')).toBe('a1');
    expect(headingSquare('a9', { x: 0, y: -48 }, 48, 'white')).toBe('a10');
    expect(headingSquare('e2', { x: 0, y: -96 }, 48, 'white')).toBe('e4');
    expect(headingSquare('e1', { x: 96, y: 0 }, 48, 'white')).toBe('g1');
    expect(headingSquare('e2', { x: 0, y: 96 }, 48, 'black')).toBe('e4');
    // A white-board offset left in place after a flip points off the board.
    expect(headingSquare('e2', { x: 0, y: -96 }, 48, 'black')).toBe('e0');
    expect(headingSquare('e2', null, 48, 'white')).toBe('e2');
  });

  it('tells the orientation from the top-left square', () => {
    expect(orientationFromFirstSquare('a8', 8)).toBe('white');
    expect(orientationFromFirstSquare('h1', 8)).toBe('black');
    expect(orientationFromFirstSquare('a10', 10)).toBe('white');
  });

  it('describes moves, removals and additions between positions', () => {
    expect(describeChange({ a9: 'wR', e1: 'wK' }, { a10: 'wR', e1: 'wK' })).toBe('wR a9 → a10');
    expect(describeChange({ c9: 'wP' }, { c10: 'wQ' })).toBe('−wP c9, +wQ c10');
    expect(describeChange({ e1: 'wK', h1: 'wR' }, { g1: 'wK', f1: 'wR' })).toBe('wK e1 → g1, wR h1 → f1');
    expect(describeChange({ e2: 'wP' }, { e2: 'wP' })).toBe('');
  });

  it('places sliding pieces on their heading squares', () => {
    const heading = headingPosition(
      [
        { square: 'e7', pieceType: 'bP', offset: { x: 0, y: 96 }, squareWidth: 48 },
        { square: 'e1', pieceType: 'wK', offset: null, squareWidth: 48 },
      ],
      'white',
    );
    expect(heading).toEqual({ e5: 'bP', e1: 'wK' });
  });

  it('detects a state that went on, off and on again', () => {
    expect(flickered([false, true, false, true])).toBe(true);
    expect(flickered([true, false, true])).toBe(true);
    expect(flickered([false, true, true])).toBe(false);
    expect(flickered([true, false])).toBe(false);
    expect(flickered([])).toBe(false);
  });

  it('logs position and drawn changes once each, and reports the first slide', () => {
    const recorder = new PositionRecorder();
    const start = { e7: 'bP', h1: 'wR' };
    expect(recorder.push(start, start)).toEqual([]);
    expect(recorder.push(start, start)).toEqual([]);
    // Both slides start.
    expect(recorder.push(start, { e5: 'bP', f1: 'wR' })).toEqual(['Drawn: bP e7 → e5, wR h1 → f1']);
    // A stale timeout lands the rook and drops the pawn's slide: the pawn is drawn back on e7.
    expect(recorder.push({ e7: 'bP', f1: 'wR' }, { e7: 'bP', f1: 'wR' })).toEqual([
      'Position: wR h1 → f1',
      'Drawn: bP e5 → e7',
    ]);
    // The reply lands where it was heading: only the position line.
    expect(recorder.push({ e5: 'bP', f1: 'wR' }, { e5: 'bP', f1: 'wR' })).toEqual(['Position: bP e7 → e5']);
    const snapshots = recorder.snapshots();
    expect(snapshots).toHaveLength(4);
    expect(flickered(snapshots.map(({ heading }) => heading.e5 === 'bP'))).toBe(true);
    expect(firstSlide(snapshots)).toBe('bP e7 → e5, wR h1 → f1');
    recorder.reset();
    expect(recorder.snapshots()).toEqual([]);
  });

  it('lists pieces drawn where no expected position has them', () => {
    const start = { e2: 'wP' };
    const after = { e4: 'wP' };
    expect(
      unexpectedSquares(
        [
          { settled: start, heading: start },
          { settled: start, heading: { e0: 'wP' } },
          { settled: after, heading: after },
        ],
        [start, after],
      ),
    ).toEqual(['wP e0']);
  });

  it('checks that exactly the side to move can drag', () => {
    const pieces = [
      { square: 'e4', pieceType: 'wP', draggable: true },
      { square: 'e7', pieceType: 'bP', draggable: false },
      { square: 'e8', pieceType: 'bK', draggable: true },
    ];
    expect(turnOf('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1')).toBe('b');
    expect(turnOf('8/8/8/8/8/8/8/8 w - - 0 1')).toBe('w');
    expect(wrongDragPermissions(pieces, 'b').map(({ square }) => square)).toEqual(['e4', 'e7']);
    expect(wrongDragPermissions(pieces, 'w').map(({ square }) => square)).toEqual(['e8']);
    expect(countDraggable(pieces)).toEqual({ w: { draggable: 1, total: 1 }, b: { draggable: 1, total: 2 } });
  });

  it('checks drag permissions against a lock', () => {
    const pieces = [
      { square: 'e4', pieceType: 'wP', draggable: true },
      { square: 'e7', pieceType: 'bP', draggable: false },
    ];
    expect(wrongLockPermissions(pieces, true).map(({ square }) => square)).toEqual(['e4']);
    expect(wrongLockPermissions(pieces, false).map(({ square }) => square)).toEqual(['e7']);
  });

  it('finds where the piece on a square is drawn heading', () => {
    // A bishop dropped on d4 that kept the knight's d4 → f5 slide offset.
    const pieces = [
      { square: 'd4', pieceType: 'wB', offset: { x: 96, y: -48 }, squareWidth: 48 },
      { square: 'f5', pieceType: 'bN', offset: null, squareWidth: 48 },
    ];
    expect(pieceHeading(pieces, 'd4', 'white')).toBe('f5');
    expect(pieceHeading(pieces, 'f5', 'white')).toBe('f5');
    expect(pieceHeading(pieces, 'e4', 'white')).toBeNull();
  });
});

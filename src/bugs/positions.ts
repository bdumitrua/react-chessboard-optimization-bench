import { Chess, type Move } from 'chess.js';

/** The FEN after playing the moves (in SAN) from the start position, or from the given FEN. */
export function fenAfter(moves: readonly string[], start?: string): string {
  const game = start ? new Chess(start) : new Chess();
  for (const move of moves) game.move(move);
  return game.fen();
}

/** Plays a drop on the game if it is legal; promotions become queens. Returns the move, or null when illegal. */
export function tryMove(game: Chess, from: string, to: string): Move | null {
  try {
    return game.move({ from, to, promotion: 'q' });
  } catch {
    return null;
  }
}

export type Drop = { from: string; to: string };

/**
 * B8: Black's bishop takes the knight on c3 (4... Bxc3) and slides for a while; White castles by drag before the
 * slide ends. The d2 pawn keeps the bishop off e1, so castling is legal.
 */
export const B8 = {
  start: fenAfter(['e4', 'e6', 'Nf3', 'Bb4', 'Bc4', 'Nf6', 'Nc3']),
  reply: 'Bxc3',
  castle: { from: 'e1', to: 'g1' } satisfies Drop,
};

/**
 * B9: Black is to move, the user drags a white piece anyway, onPieceDrop returns true and the page's server rejects
 * the move. Black's move then arrives: a single move, or castling.
 */
export const B9 = {
  single: { start: fenAfter(['e4']), drop: { from: 'd2', to: 'd4' } satisfies Drop, reply: 'e5' },
  castling: {
    start: fenAfter(['e4', 'e5', 'Nf3', 'Nf6', 'Bc4', 'Bc5', 'd3']),
    drop: { from: 'b1', to: 'c3' } satisfies Drop,
    reply: 'O-O',
  },
};
export type B9Variant = keyof typeof B9;

/**
 * B10: the black knight leaves d4 for f5 and slides; the user drops the white bishop on d4 before the slide ends.
 * The second variant plays three moves of the open game, the second one at once with animations off.
 */
export const B10 = {
  drop: {
    start: '6k1/5ppp/8/8/3n4/8/1B3PPP/6K1 b - - 0 1',
    reply: 'Nf5',
    drop: { from: 'b2', to: 'd4' } satisfies Drop,
  },
  skip: { moves: ['e4', 'e5', 'Nf3'] },
};

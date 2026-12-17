import { Chess, type Square } from 'chess.js';
import { describe, expect, it } from 'vitest';

import { B10, B8, B9, fenAfter, tryMove } from './positions.ts';

describe('bug page positions', () => {
  it('plays moves from the start or from a FEN, and rejects illegal drops', () => {
    expect(fenAfter(['e4'])).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');
    expect(fenAfter(['e5'], fenAfter(['e4']))).toBe(fenAfter(['e4', 'e5']));
    const game = new Chess();
    expect(tryMove(game, 'e2', 'e5')).toBeNull();
    expect(tryMove(game, 'e2', 'e4')?.san).toBe('e4');
  });

  it('B8: the reply takes the knight on c3, and White can still castle by dragging the king to g1', () => {
    const game = new Chess(B8.start);
    expect(game.turn()).toBe('b');
    const reply = game.move(B8.reply);
    expect(reply.captured).toBe('n');
    expect(reply.to).toBe('c3');
    expect(tryMove(game, B8.castle.from, B8.castle.to)?.san).toBe('O-O');
  });

  it('B9: the drop is White\'s move with Black to move, and the reply leaves its target without a white piece', () => {
    for (const variant of Object.values(B9)) {
      const game = new Chess(variant.start);
      expect(game.turn()).toBe('b');
      expect(game.get(variant.drop.from as Square)?.color).toBe('w');
      expect(tryMove(game, variant.drop.from, variant.drop.to)).toBeNull();
      game.move(variant.reply);
      expect(game.get(variant.drop.to as Square)?.color).not.toBe('w');
    }
    const castle = new Chess(B9.castling.start).move(B9.castling.reply);
    expect(castle.isKingsideCastle()).toBe(true);
  });

  it('B10: the knight leaves d4, then the bishop can go to d4; the open game is legal', () => {
    const game = new Chess(B10.drop.start);
    expect(game.move(B10.drop.reply).from).toBe(B10.drop.drop.to);
    expect(tryMove(game, B10.drop.drop.from, B10.drop.drop.to)?.san).toBe('Bd4');
    expect(() => fenAfter(B10.skip.moves)).not.toThrow();
  });
});

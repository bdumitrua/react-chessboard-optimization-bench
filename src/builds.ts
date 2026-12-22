import type { ComponentType, PropsWithChildren } from 'react';
import {
  Chessboard as FixedChessboard,
  ChessboardProvider as FixedProvider,
  SparePiece as FixedSparePiece,
} from 'react-chessboard-fixed';
import {
  Chessboard as HandlersChessboard,
  ChessboardProvider as HandlersProvider,
  SparePiece as HandlersSparePiece,
} from 'react-chessboard-handlers';
import {
  Chessboard as HandlersReviewedChessboard,
  ChessboardProvider as HandlersReviewedProvider,
  SparePiece as HandlersReviewedSparePiece,
} from 'react-chessboard-handlers-reviewed';
import {
  Chessboard as OptimizedChessboard,
  ChessboardProvider as OptimizedProvider,
  SparePiece as OptimizedSparePiece,
} from 'react-chessboard-opt';
import {
  Chessboard as OptimizedReviewedChessboard,
  ChessboardProvider as OptimizedReviewedProvider,
  SparePiece as OptimizedReviewedSparePiece,
} from 'react-chessboard-opt-reviewed';
import {
  Chessboard as SimpleChessboard,
  ChessboardProvider as SimpleProvider,
  SparePiece as SimpleSparePiece,
} from 'react-chessboard-simple';
import {
  Chessboard as StockChessboard,
  ChessboardProvider as StockProvider,
  SparePiece as StockSparePiece,
} from 'react-chessboard-stock';
import type { ChessboardOptions } from 'react-chessboard-stock';

export type BoardModule = {
  Chessboard: ComponentType<{ options?: ChessboardOptions }>;
  ChessboardProvider: ComponentType<PropsWithChildren<{ options?: ChessboardOptions }>>;
  SparePiece: ComponentType<{ pieceType: string }>;
};

export const BUILD_IDS = [
  'stock',
  'optimized',
  'handlers',
  'optimizedReviewed',
  'handlersReviewed',
  'simple',
  'fixed',
] as const;
export type BuildId = (typeof BUILD_IDS)[number];

export type Build = {
  /** The package alias in package.json. */
  alias: string;
  /** Long name for result tables. */
  label: string;
  /** Short name with the version or branch, for board captions. */
  tag: string;
  /** Fork commit the archive was packed from; TBD until the commit exists. */
  commit: string;
  module: BoardModule;
};

export const BUILDS: Record<BuildId, Build> = {
  stock: {
    alias: 'react-chessboard-stock',
    label: 'Stock',
    tag: 'stock 5.12.4',
    commit: 'aeba55e',
    module: { Chessboard: StockChessboard, ChessboardProvider: StockProvider, SparePiece: StockSparePiece },
  },
  optimized: {
    alias: 'react-chessboard-opt',
    label: 'Split context',
    tag: 'opt, before review',
    commit: '0826b8c',
    module: { Chessboard: OptimizedChessboard, ChessboardProvider: OptimizedProvider, SparePiece: OptimizedSparePiece },
  },
  handlers: {
    alias: 'react-chessboard-handlers',
    label: 'Split context + handlers and styles',
    tag: 'handlers, before review',
    commit: '37e6c0c',
    module: { Chessboard: HandlersChessboard, ChessboardProvider: HandlersProvider, SparePiece: HandlersSparePiece },
  },
  optimizedReviewed: {
    alias: 'react-chessboard-opt-reviewed',
    label: 'Split context, reviewed',
    tag: 'opt, reviewed',
    commit: 'e412fb1',
    module: {
      Chessboard: OptimizedReviewedChessboard,
      ChessboardProvider: OptimizedReviewedProvider,
      SparePiece: OptimizedReviewedSparePiece,
    },
  },
  handlersReviewed: {
    alias: 'react-chessboard-handlers-reviewed',
    label: 'Split context + handlers and styles, reviewed',
    tag: 'handlers, reviewed',
    commit: '8ac3289',
    module: {
      Chessboard: HandlersReviewedChessboard,
      ChessboardProvider: HandlersReviewedProvider,
      SparePiece: HandlersReviewedSparePiece,
    },
  },
  simple: {
    alias: 'react-chessboard-simple',
    label: 'Optimization only (perf-min)',
    tag: 'optimization only (perf-min)',
    commit: '968e386',
    module: { Chessboard: SimpleChessboard, ChessboardProvider: SimpleProvider, SparePiece: SimpleSparePiece },
  },
  fixed: {
    alias: 'react-chessboard-fixed',
    label: 'Fixed (local-min)',
    tag: 'fixed (local-min)',
    commit: '911fccb',
    module: { Chessboard: FixedChessboard, ChessboardProvider: FixedProvider, SparePiece: FixedSparePiece },
  },
};

export function commitLabel(build: BuildId): string {
  const { commit } = BUILDS[build];
  return commit === 'TBD' ? 'commit TBD' : commit;
}

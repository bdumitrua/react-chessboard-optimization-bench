import type { CSSProperties } from 'react';

import { framesFor, type BenchFrame } from '../bench/bench.ts';

export const COUNT_SCENARIOS = [
  'S1', 'S2', 'S3', 'S4',
  'P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P11', 'P12', 'P13',
] as const;
export type CountScenario = (typeof COUNT_SCENARIOS)[number];

/** How the page builds the board options. "Inline" values are created again on every render of the page's board. */
export type CountSetup = {
  /** S3: new canDragPiece and onPieceClick functions on every render. */
  inlineCallbacks?: boolean;
  squareRenderer?: 'stable' | 'inline';
  arrows?: 'stable' | 'inline';
  /** A row of white spare pieces under the board, inside the same provider. */
  spareRow?: boolean;
  /** New board, square, light, dark and notation style objects on every render. */
  inlineStyles?: boolean;
  /** P12: squareStyles with the same highlights and move dots, created again on every render. */
  inlineSquareStyles?: boolean;
  /** An object position with the start position, created again on every render. */
  inlinePosition?: boolean;
  /** A stable canDragPiece that reads the side to move from a chess.js game the page keeps in a ref. */
  turnBasedDrag?: boolean;
  /** P13: a stable canDragPiece that reads a lock the page keeps in a ref. */
  lockedDrag?: boolean;
  animations?: boolean;
  /** The library defaults: arrows can be drawn and a left click clears them. */
  arrowDefaults?: boolean;
  drop?: boolean;
};

export type CountScript =
  | { kind: 'frames'; frames: BenchFrame[] }
  | { kind: 'drag'; repeats: number }
  | { kind: 'arrow'; path: readonly string[] }
  | { kind: 'clicks'; squares: readonly string[] };

/**
 * A drag permission check during the run: "turn" checks after each ply that exactly the side to move can drag (P9),
 * "lock" checks after each lock flip that no piece can drag while locked and every piece can while unlocked (P13).
 */
export type DragCheckKind = 'turn' | 'lock';

export type CountPlan = {
  setup: CountSetup;
  script: CountScript;
  check: DragCheckKind | null;
  /** Extra wait after each step before it is closed, for animations that finish in a timeout. */
  settleMs: number;
};

/** Right-button path up the a-file: every square has a rank number and four have pieces. */
export const ARROW_PATH = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8'] as const;

/** Twenty empty squares of the start position, so no click starts a drag. */
export const CLICK_SQUARES = [
  'a3', 'b3', 'c3', 'd3', 'e3', 'f3', 'g3', 'h3',
  'a4', 'b4', 'c4', 'd4', 'e4', 'f4', 'g4', 'h4',
  'a5', 'b5', 'c5', 'd5',
] as const;

/** The library's default animationDurationInMs is 300; each P10 step waits for the slide's timeout to fire. */
export const ANIMATION_SETTLE_MS = 350;

export const DRAG_COUNT_REPEATS = 10;

/** P13 flips the lock on parent updates 10, 20, ... 100. */
export const LOCK_FLIP_EVERY = 10;

/** Whether the lock flips on this parent update, counted from 1. */
export function isLockFlip(update: number): boolean {
  return update > 0 && update % LOCK_FLIP_EVERY === 0;
}

/**
 * P12: what an app derives from its state on every render. The knights on b1 and g1 and the pawn on e2 are
 * highlighted, their moves get dots, and d4 has a hover outline: ten entries, all new objects on every call.
 */
export function moveHints(): Record<string, CSSProperties> {
  const selected = () => ({ background: 'rgba(217, 160, 63, 0.5)' });
  const dot = () => ({ background: 'radial-gradient(circle, rgba(29, 24, 20, 0.35) 22%, transparent 24%)' });
  return {
    b1: selected(), g1: selected(), e2: selected(),
    a3: dot(), c3: dot(), f3: dot(), h3: dot(), e3: dot(), e4: dot(),
    d4: { boxShadow: 'inset 0 0 0 3px rgba(242, 233, 220, 0.7)' },
  };
}

export const COUNT_SCENARIO_LABELS: Record<CountScenario, string> = {
  S1: 'Replay 60 plies',
  S2: '100 parent updates with stable options',
  S3: '100 parent updates with inline options and callbacks',
  S4: 'Move the highlight across 50 squares',
  P1: 'S1 with a stable squareRenderer',
  P2: '100 parent updates with an inline squareRenderer',
  P3: 'S1 with stable arrows and six spare pieces',
  P4: '100 parent updates with inline arrows and arrowOptions',
  P5: '100 parent updates with inline style objects',
  P6: 'Draw an arrow from a1 to a8 with the right button',
  P7: '20 left clicks on empty squares',
  P8: '100 parent updates with an inline object position',
  P9: 'S1 with a stable turn-based canDragPiece',
  P10: 'S1 with animations on',
  P11: '10 drags across six squares',
  P12: '100 parent updates with an inline squareStyles',
  P13: '100 parent updates with a stable lock-based canDragPiece',
};

/** What each scenario measures, why the builds differ, what to look for in the table, and which build fixes it. */
export type ScenarioInfo = { measures: string; why: string; lookFor: string; fixedIn: string };

export const COUNT_SCENARIO_INFO: Record<CountScenario, ScenarioInfo> = {
  S1: {
    measures: 'The browser benchmark\'s S1: the page sets each of the first 60 positions of Kasparov vs. Topalov (1999) as a FEN string.',
    why: 'Stock passes the whole board state through one context, so every move re-renders every square and piece. The split context (#242) memoizes squares, so only squares whose piece changed render. The page passes a canDragPiece function, which opt-reviewed asks again on every board render through its drag wrappers.',
    lookFor: 'Stock: every square on each move. The fork builds: a few squares per move. opt-reviewed also re-renders the drag wrappers on each move; handlers-reviewed does not.',
    fixedIn: 'opt (#242).',
  },
  S2: {
    measures: 'The browser benchmark\'s S2: 100 parent updates that pass the same options object.',
    why: 'Stock\'s provider builds a new context value on every render, so every square renders although nothing changed. The fork builds memoize their context values.',
    lookFor: 'Stock: every square on each update. The fork builds: no squares. opt-reviewed re-renders the drag wrappers, as in S1.',
    fixedIn: 'opt (#242).',
  },
  S3: {
    measures: 'The browser benchmark\'s S3: 100 parent updates with a new options object and new canDragPiece and onPieceClick functions on each.',
    why: 'New functions are new context values in stock and in the opt builds, so squares or pieces render again. #243 calls the latest handler through a ref and asks canDragPiece through a store, so new functions with the same behavior change nothing on screen.',
    lookFor: 'Stock and the opt builds: squares or pieces on each update. The handlers builds: no squares and no pieces.',
    fixedIn: 'handlers (#243).',
  },
  S4: {
    measures: 'The browser benchmark\'s S4: squareStyles moves one highlight across 50 squares, one square per step.',
    why: 'Stock and the opt builds pass squareStyles through a context that every square reads. #243 gives each square its own entry as a prop.',
    lookFor: 'Stock and the opt builds: every square per step. The handlers builds: the two squares that lose and gain the highlight.',
    fixedIn: 'handlers (#243).',
  },
  P1: {
    measures: 'S1 with squareRenderer set to one module-level function.',
    why: 'Each FEN parse makes new piece objects. opt passed them to the squares for the renderer, so squares whose piece stayed rendered again (maintainer point M1). 5415da9 builds the piece object from the square\'s own piece type.',
    lookFor: 'Stock: every square. opt and handlers: every occupied square on each move. opt-reviewed and later: only squares whose piece changed.',
    fixedIn: 'opt-reviewed (5415da9, branch perf/split-context-memo-reviewed).',
  },
  P2: {
    measures: 'A new squareRenderer function on every page render, as in the library\'s SquareRenderer story.',
    why: 'A new renderer function can draw anything, so every square has to render again. The run records what that costs.',
    lookFor: 'Every build: every square on each update, by design.',
    fixedIn: 'Nothing to fix.',
  },
  P3: {
    measures: 'S1 with three controlled arrows from a module-level array and a row of six white spare pieces under the board, inside the same ChessboardProvider.',
    why: 'Stock and opt keep the arrows and the dragged piece in the context that changes with every move, so the arrows layer and the spare pieces render on each move (maintainer point M3). 5415da9 splits that context and memoizes the arrows layer.',
    lookFor: 'Arrows: on every move in stock, opt and handlers, never in later builds. Spare pieces: the page renders them again with each position, so their wrappers always count; from handlers-reviewed on only the wrappers do (720), and the piece images are not drawn again.',
    fixedIn: 'opt-reviewed for the arrows (5415da9, branch perf/split-context-memo-reviewed), handlers-reviewed for the spare pieces (branch perf/stable-callbacks-styles-reviewed).',
  },
  P4: {
    measures: 'A new arrows array and a new arrowOptions object on every page render, as in the library\'s AnalysisBoard story.',
    why: 'In opt the arrows option is part of the settings context that every square reads, so a new array re-renders every square. 5415da9 moves arrows and arrowOptions to their own context, read only by the arrows layer.',
    lookFor: 'Stock and opt: every square on each update. opt-reviewed and later: the arrows layer only.',
    fixedIn: 'opt-reviewed (5415da9, branch perf/split-context-memo-reviewed).',
  },
  P5: {
    measures: 'New boardStyle, squareStyle, lightSquareStyle, darkSquareStyle and notation style objects on every page render, as in the library\'s 3DBoard story.',
    why: 'Every square reads these styles from the settings context, so new objects re-render every square. b5cc295 keeps the previous object when a new style has the same keys and values.',
    lookFor: 'Stock, opt, handlers and opt-reviewed: every square on each update. handlers-reviewed: no squares.',
    fixedIn: 'handlers-reviewed (b5cc295, branch perf/stable-callbacks-styles-reviewed).',
  },
  P6: {
    measures: 'A right-button drag from a1 to a8. On each square the pointer sends mouseover from the piece and the rank number before the square itself, and each bubbles to the square\'s handler.',
    why: 'Each mouseover sets the arrow\'s end square as a new object, even when it is the same square, so the board renders for every event. 5415da9 keeps the state when the square is the same.',
    lookFor: 'Stock and opt: renders for every mouseover. opt-reviewed and later: renders once per square crossed.',
    fixedIn: 'opt-reviewed (5415da9, branch perf/split-context-memo-reviewed).',
  },
  P7: {
    measures: 'Left clicks on twenty empty squares with the default clearArrowsOnClick and no arrows drawn.',
    why: 'Each left mousedown sets a new empty arrows array (bug B3), which calls onArrowsChange and renders the board again: on stock every square and piece, in later builds fewer components.',
    lookFor: 'Stock: 64 squares and 32 pieces on every click. Every later build but fixed: fewer renders, still on every click. fixed: none.',
    fixedIn: 'fixed (fix/clear-arrows-only-when-present-min, d0f6b70).',
  },
  P8: {
    measures: 'An object position with the start position, created again on every page render with the same content.',
    why: 'The position effect depends on the position by reference (bug B4), so each render runs it: it starts an empty slide, which costs extra board renders.',
    lookFor: 'Every build up to handlers-reviewed: more renders per update than in S2. fixed: the same as S2.',
    fixedIn: 'fixed (fix/skip-unchanged-position-min, 3f7e811).',
  },
  P9: {
    measures: 'S1 with a canDragPiece made once (as with useCallback) that reads the side to move from a chess.js game in a ref. After each ply the run checks that exactly the side to move can drag. The Piece images column counts the piece SVGs drawn.',
    why: 'opt and handlers before review ask canDragPiece again only when a piece\'s props or the function change, so their answers go stale (R1). The reviewed builds ask on every board render, and a piece whose answer changed renders again. e12726c keeps a piece\'s image element when only its cursor changes.',
    lookFor: 'Drag check: FAIL on opt and handlers, pass on the others. Piece images: handlers-reviewed draws almost none, only the pieces that moved; stock and opt-reviewed redraw every piece image on each move.',
    fixedIn: 'Drag check: opt-reviewed (302a271) and handlers-reviewed (b5cc295). Piece images: handlers-reviewed (e12726c).',
  },
  P10: {
    measures: 'S1 with the default showAnimations and 300 ms slides. Each step waits for its slide to finish.',
    why: 'A slide renders the board when it starts and again when its timeout sets the final position, so each move costs two rounds of renders.',
    lookFor: 'Compare with S1: the difference is the slide\'s start and end. The fork builds should stay close to their S1 counts per round.',
    fixedIn: 'Nothing to fix: a cost comparison.',
  },
  P11: {
    measures: 'The browser benchmark\'s S5 drag, ten times, so the drag and drop wrappers that dnd-kit re-renders show separately from squares and pieces.',
    why: 'dnd-kit re-renders its wrappers as the pointer moves. In stock each change of the hovered square also re-renders every square through the shared context.',
    lookFor: 'Stock: every square on each crossing. The fork builds: the squares the pointer enters and leaves, plus dnd-kit\'s wrappers.',
    fixedIn: 'opt (#242).',
  },
  P12: {
    measures: '100 parent updates with a squareStyles object built inline: ten entries (three highlights, six move dots and a hover outline) with the same content on every update.',
    why: 'Stock and the opt builds pass squareStyles through a context every square reads, so a new object re-renders every square. handlers gives each square its own entry, which is a new object on each update. e12726c keeps entries whose styles are equal.',
    lookFor: 'Stock, opt and opt-reviewed: every square on each update. handlers: the ten styled squares on each update. handlers-reviewed and fixed: no squares.',
    fixedIn: 'handlers-reviewed (e12726c, branch perf/stable-callbacks-styles-reviewed).',
  },
  P13: {
    measures: '100 parent updates with a canDragPiece made once that reads a lock from a ref. The lock flips every 10 updates without a position change; after each flip the run checks that every piece\'s aria-disabled matches the lock.',
    why: 'opt and handlers before review ask canDragPiece again only when a piece\'s props or the function change, so a flip of the lock is never seen. 5415da9 asked again on position changes only. 302a271 and b5cc295 ask on every board render.',
    lookFor: 'Drag check: pass on stock, opt-reviewed, handlers-reviewed and fixed. FAIL on opt and handlers in 5 of 10 checks: every flip to locked leaves the pieces draggable.',
    fixedIn: 'opt-reviewed (302a271) and handlers-reviewed (b5cc295).',
  },
};

function plan(setup: CountSetup, script: CountScript, extra: Partial<CountPlan> = {}): CountPlan {
  return { setup, script, check: null, settleMs: 0, ...extra };
}

export function planFor(scenario: CountScenario): CountPlan {
  const replay: CountScript = { kind: 'frames', frames: framesFor('S1') };
  // The board options decide what is inline; the frames only say how many parent updates to make.
  const parentUpdates: CountScript = { kind: 'frames', frames: framesFor('S2') };
  switch (scenario) {
    case 'S1': return plan({}, replay);
    case 'S2': return plan({}, parentUpdates);
    case 'S3': return plan({ inlineCallbacks: true }, parentUpdates);
    case 'S4': return plan({}, { kind: 'frames', frames: framesFor('S4') });
    case 'P1': return plan({ squareRenderer: 'stable' }, replay);
    case 'P2': return plan({ squareRenderer: 'inline' }, parentUpdates);
    case 'P3': return plan({ arrows: 'stable', spareRow: true }, replay);
    case 'P4': return plan({ arrows: 'inline' }, parentUpdates);
    case 'P5': return plan({ inlineStyles: true }, parentUpdates);
    case 'P6': return plan({ arrowDefaults: true }, { kind: 'arrow', path: ARROW_PATH });
    case 'P7': return plan({ arrowDefaults: true }, { kind: 'clicks', squares: CLICK_SQUARES });
    case 'P8': return plan({ inlinePosition: true }, parentUpdates);
    case 'P9': return plan({ turnBasedDrag: true }, replay, { check: 'turn' });
    case 'P10': return plan({ animations: true }, replay, { settleMs: ANIMATION_SETTLE_MS });
    case 'P11': return plan({ drop: true }, { kind: 'drag', repeats: DRAG_COUNT_REPEATS });
    case 'P12': return plan({ inlineSquareStyles: true }, parentUpdates);
    case 'P13': return plan({ lockedDrag: true }, parentUpdates, { check: 'lock' });
  }
}

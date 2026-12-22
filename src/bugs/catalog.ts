import type { BuildId } from '../builds.ts';

/** Bugs on main from the most to the least severe, then our own regressions. */
export const BUG_IDS = ['B4', 'B11', 'B2', 'B9', 'B10', 'B1', 'B3', 'B8', 'B5', 'B12', 'R1', 'R2'] as const;
export type BugId = (typeof BUG_IDS)[number];

export type SeverityLevel = 'high' | 'medium' | 'low';

export type Bug = {
  id: BugId;
  /** The page lives at bugs/<slug>/. */
  slug: string;
  title: string;
  /** Bugs on main only: how bad it is for an app that uses the board, and why. */
  severity?: { level: SeverityLevel; why: string };
  /** The page's first lines: what goes wrong, in a sentence or two, with as few code names as possible. */
  summary: string;
  /** The shortest way to see it, naming the page's buttons. */
  tryIt: string[];
  /** Buttons at the top of the page that run one of the boards' scripts on every board in turn. */
  pageRuns?: readonly { name: string; label: string }[];
  /** One short line per board: what you see on it after tryIt. */
  see: Partial<Record<BuildId, string>>;
  /** How sure we are: the code, a browser check, a phone. */
  status: string;
  /** What goes wrong, in detail. */
  problem: string;
  /** Why it goes wrong: the code path, in a sentence or two. */
  cause: string;
  /** Numbered steps to reproduce it by hand on the first (left) board. */
  steps: string[];
  /** What the page's scripted buttons do, when it has them. */
  scripted?: string;
  /** What to look for on each board, keyed by build; every board of the page has one. */
  lookFor: Partial<Record<BuildId, string>>;
  /** The build or branch that fixes it. */
  fix: string;
  /** Where the code is, on the fork's main branch unless the entry says otherwise. */
  code: string[];
  /** The boards, left to right (top to bottom on a phone). */
  builds: readonly BuildId[];
};

const STOCK_AND_FIXED = ['stock', 'fixed'] as const satisfies readonly BuildId[];
const BOTH_BOARDS = [{ name: 'run', label: 'Run on both boards' }] as const;

/** The page title: id, severity for a bug on main, and the title. */
export function bugHeading(bug: Bug): string {
  return `${bug.id}${bug.severity ? ` (${bug.severity.level})` : ''}: ${bug.title}`;
}

export const BUGS: Bug[] = [
  {
    id: 'B4',
    slug: 'b4',
    title: 'An app that re-renders erases the arrows and cuts moves short',
    severity: {
      level: 'high',
      why: 'Many apps build the position object while rendering. In such an app any re-render, here a ticking clock, erases the arrows the user drew and cuts every move short.',
    },
    summary:
      'Many apps build the position object while rendering, for example from their game state. Then every re-render of that component, such as a clock ticking every 0.1 s, passes a new object with the same pieces. The board takes each one for a new move: it erases the arrows the user drew and ends a move that is still animating. The same position passed as a FEN string works, so the fault is in the board.',
    tryIt: [
      'Press Run on both boards, or under each board press Start the clock.',
      'Draw an arrow with the right mouse button, or press Draw arrow e2 → e4.',
      'Press Play 1. e4 and watch the pawn. Moves take the default 0.3 s.',
      'To compare, tick Pass the position as a FEN string: then the stock board works too.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'The arrow disappears at the next clock tick. The pawn jumps to e4 instead of sliding.',
      fixed: 'The arrow stays while the clock ticks and goes away only when 1. e4 is played, as a real move clears arrows by default. The pawn slides to e4.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'The board runs its position update whenever the position prop is a different object. An app that writes position={toPosition(game)} passes a different object on every render, even when no piece moved. Each such render clears the arrows (clearArrowsOnPositionChange is on by default, and an arrow being drawn is dropped too), and if a move is animating, the board shows its end at once. A FEN string is compared by value, so the same app passing a FEN string has neither problem. An app can avoid it with useMemo, but nothing tells it to.',
    cause:
      'The position effect in ChessboardProvider.tsx depends on [position], which compares objects by reference. For an equal new object it clears the arrows, and while a move is animating it sets the position that move leads to at once and starts an empty animation.',
    steps: [
      'Press Start the clock under the stock board. The component that holds the clock and the board now renders ten times a second.',
      'Draw an arrow from e2 to e4 with the right mouse button (on a phone press Draw arrow e2 → e4). It disappears within 0.1 s.',
      'Press Play 1. e4. The pawn appears on e4 at the next tick instead of sliding for 0.3 s.',
      'Tick Pass the position as a FEN string and repeat: the arrow stays and the pawn slides.',
    ],
    scripted:
      'Run all starts the clock, draws the arrow, checks it 0.6 s later, plays 1. e4 and times the move. Run on both boards does the same on each board in turn.',
    lookFor: {
      stock: 'Arrow: "erased by a clock tick". Move: "the pawn jumped to e4 after" about 100 ms "of a 300 ms move".',
      fixed: 'Arrow: "still on the board". Move: "the pawn slid to e4 in" about 300 ms. The log shows onArrowsChange([]) only once, when 1. e4 is played.',
    },
    fix: 'Branch fix/skip-unchanged-position-min (3f7e811): the position effect depends on the pieces only, the sorted squares with their piece types (for a FEN string, its piece placement), so a new object with the same pieces does not run it. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the dependency list [position], the clearArrowsOnPositionChange branch, and the waitingForAnimationPosition branch that sets the waiting position at once',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B11',
    slug: 'b11',
    title: 'A board id that starts with a digit crashes the app on the first move',
    severity: {
      level: 'high',
      why: 'The whole app disappears from the page. A game UUID used as the board id starts with a digit 10 times in 16, and useId() in React 19.0 returns ids with colons.',
    },
    summary:
      'The board finds a square by building a CSS selector from its id. If the id is not a valid CSS name, for example a game UUID that starts with a digit, that lookup throws on the first animated move and React removes the whole app from the page. Until then the board works, so the crash does not look related to the id.',
    tryIt: [
      'Press Run on both boards, or press Play 1. e4 under each board.',
      'Both boards use a UUID as their id (7c9e6679-…), with the build name appended. Moves take the default 0.3 s.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'The board disappears and the error takes its place. Here each board has its own error boundary, so only that board goes; in an app without one the whole page would go blank.',
      fixed: 'The pawn slides to e4.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'Piece.tsx measures the source square of an animated move with document.querySelector(`#${id}-square-${square}`). The id goes into the selector as it is, so an id that starts with a digit, or contains a colon, a dot or a space, does not make a valid selector. A leading digit or a colon makes querySelector throw a SyntaxError inside an effect, and without an error boundary React unmounts the whole app. A dot or a space does not throw but finds no square, so moves jump without a slide.',
    cause:
      'Piece.tsx builds a CSS selector from the board id. utils.ts already finds squares with getElementById, which accepts any id.',
    steps: [
      'Look at the stock board: it shows the start position, although its id starts with a digit.',
      'Press Play 1. e4 under the stock board.',
      'The board is replaced by the error, "… is not a valid selector".',
      'Do the same under the fixed board: the pawn slides to e4.',
    ],
    scripted:
      'Play 1. e4 sets the position after 1. e4, which the board animates. Run all resets the board first. Run on both boards does it on each board in turn.',
    lookFor: {
      stock: 'Result: "The board crashed on its first animated move" with the SyntaxError about the selector.',
      fixed: 'Result: "No crash; the pawn slid: wP e2 → e4".',
    },
    fix: 'Branch fix/square-lookup-by-id-min (dfef171): the square is found with getElementById. In the fixed build.',
    code: ['src/Piece.tsx, the animation effect: document.querySelector(`#${id}-square-${sourceSquare}`)'],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B2',
    slug: 'b2',
    title: 'A quick reply after castling or promotion is undone for a moment',
    severity: {
      level: 'medium',
      why: 'Happens whenever the opponent answers within the move time, as an engine does: the reply flickers back for a moment.',
    },
    summary:
      'If the opponent answers very quickly after you castle or promote, as an engine does, their move appears, is taken back for a moment, then appears again.',
    tryIt: [
      'Press Run both situations on both boards at normal speed: moves take the default 0.3 s and the reply comes 0.1 s after yours. Watch the black pawn, then the black king.',
      'To see it clearly, press Castle (slow motion) or Promote (slow motion) under each board: moves take 2 s and the reply comes after 0.5 s.',
    ],
    pageRuns: [{ name: 'normal-speed', label: 'Run both situations on both boards at normal speed' }],
    see: {
      stock: 'The reply starts, jumps back to its old square, then appears again. At normal speed it is a short flicker, so read the result lines: after the run there is one for each situation.',
      fixed: 'The reply moves once in both situations.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'After a castling drop or a promotion, a reply that arrives before the move time has passed, as with an instant engine reply, is undone for a moment: the board puts the position before the reply back, then shows the reply again.',
    cause:
      'In ChessboardProvider.tsx the position effect\'s castling-drop and promotion branches start a timeout without returning a cleanup. The old timeout still fires after the reply, sets the position it was animating to and clears the reply\'s animation.',
    steps: [
      'Press Reset under the stock board. Moves are slowed down to 2 s.',
      'Drag the white king from e1 to g1. The page applies castling, and the opponent replies 1... e5 half a second later.',
      'Watch the black e-pawn: it starts moving to e5, is drawn back on e7 when the castling animation ends, then appears on e5.',
      'For promotion, press Promote (slow motion) and watch the black king go to f5 the same way.',
    ],
    scripted:
      'Castle (slow motion) drags the king for you. Promote (slow motion) promotes the pawn on b7. Run both situations on both boards at normal speed does both at the default speed, on the stock board and then on the fixed one.',
    lookFor: {
      stock: 'The log shows "Drawn: bP e5 → e7" before the pawn lands on e5, and the result line says the reply was undone.',
      fixed: 'The pawn moves to e5 once, and the result line says the reply was not undone.',
    },
    fix: 'Branch fix/animation-timeout-cleanup-min (a00e6b1), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the manual-drop castling branch and the promotion branch call setTimeout and return without a cleanup',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B9',
    slug: 'b9',
    title: 'A drop the app did not apply spoils the opponent\'s next move',
    severity: {
      level: 'medium',
      why: 'Happens whenever an app refuses a drop it first accepted, as with a cancelled promotion or a server check: the opponent\'s next move is drawn wrong.',
    },
    summary:
      'If the app accepts a dropped piece but then does not make the move (you cancel a promotion, or the server refuses it), the board still remembers the drop. The opponent\'s next move then appears without animation, or is drawn with your refused piece on the board.',
    tryIt: [
      'Press Single move on both boards. You play White: the page drags a white pawn on Black\'s turn, the server refuses it, and the pawn goes back. A second later the opponent plays 1... e5.',
      'Press Castling on both boards: the same with a white knight, then Black castles.',
      'Moves are slowed down to 2 s so you can see them.',
    ],
    pageRuns: [
      { name: 'single', label: 'Single move on both boards' },
      { name: 'castling', label: 'Castling on both boards' },
    ],
    see: {
      stock: 'Single move: the black pawn appears on e5 without moving. Castling: the refused white knight is drawn on c3 while Black castles.',
      fixed: 'Single move: the pawn slides to e5. Castling: the knight stays on b1.',
    },
    status: 'Confirmed in a browser, both variants.',
    problem:
      'When onPieceDrop returns true but the app does not apply the move (a cancelled promotion dialog, or a server that rejects it), the board still remembers the drop. The next position, usually the opponent\'s move, is taken for that drop: a single move appears without an animation, and castling is drawn with the dropped piece on its target square until the animation ends.',
    cause:
      'handleDragEnd sets manuallyDroppedPieceAndSquare whenever onPieceDrop returns true, and only the position effect clears it. With no position change the mark stays, and the next position takes the manual-drop branches.',
    steps: [
      'Press Set up: single move under the stock board. Black is to move after 1. e4. Black\'s pieces cannot be dragged: Black is the opponent.',
      'Drag the white pawn from d2 to d4. onPieceDrop returns true, then the page\'s server rejects the move because it is Black\'s turn, and the pawn goes back to d2.',
      'Press Opponent plays: 1... e5 appears without an animation.',
      'Press Set up: castling (Black to move after 4. d3), drag the white knight from b1 to c3, then press Opponent plays. Black castles, and during the 2 s animation the white knight stands on c3 with b1 empty.',
    ],
    scripted:
      'Run single move and Run castling set up the board, drag the piece and play the opponent\'s move, with a second between the steps. The buttons at the top do the same on each board in turn.',
    lookFor: {
      stock: 'Single move: the result line reads "Slide: none, the pawn jumped". Castling: the result line says the knight was drawn on c3 during the animation.',
      fixed: 'Single move: the pawn slides from e7 to e5. Castling: the knight stays on b1 while the king and rook move.',
    },
    fix: 'Branch fix/stale-manual-drop-min (0fd1ccd): a drop counts only if the next position shows it, that is, its piece has left the source square for another square and a piece stands on the target square. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, handleDragEnd: setManuallyDroppedPieceAndSquare after onPieceDrop returns true',
      'src/ChessboardProvider.tsx, position effect: the manual-drop branches read the mark without checking the new position',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B10',
    slug: 'b10',
    title: 'A move shown at once during an animation leaves a piece on the wrong square',
    severity: {
      level: 'medium',
      why: 'Needs a move while the opponent\'s piece is still moving, but then a piece stays drawn on the wrong square until the next move.',
    },
    summary:
      'If a new position is shown at once while another piece is still moving (you drop a piece, or animations are off), the board does not clean up the interrupted move. A piece can stay drawn on the wrong square, or a move already made plays a second time.',
    tryIt: [
      'Press Drop on both boards: while the black knight moves from d4 to f5, the page drops the white bishop on d4. Moves are slowed down to 3 s.',
      'Press Animations on both boards: 1. e4 starts, 1... e5 is shown at once with animations off, then 2. Nf3 plays with animations on.',
    ],
    pageRuns: [
      { name: 'drop', label: 'Drop on both boards' },
      { name: 'animations', label: 'Animations on both boards' },
    ],
    see: {
      stock: 'Drop: the bishop you put on d4 is drawn on f5, on top of the knight. Animations: the black pawn goes back to e7 and moves to e5 again.',
      fixed: 'Drop: the bishop stands on d4. Animations: only the knight moves.',
    },
    status: 'Confirmed in a browser, both symptoms.',
    problem:
      'When a new position arrives during an animation and the board applies it at once (the user drops a piece, or animations are off), the interrupted animation is not cleaned up. A piece dropped on the square the moving piece left is drawn shifted toward that move\'s target and stays there until the next move. With animations turned off and on again, the next move starts from the position the interrupted move was heading to, so a move already on the board plays again.',
    cause:
      'Only the regular branch\'s timeout resets positionDifferences and waitingForAnimationPosition, and its cleanup clears that timeout when the next position arrives. The manual-drop branch and the showAnimations: false branch set the position without resetting them. Piece.tsx keeps an animation\'s transform until positionDifferences changes, and Board.tsx reuses the Piece on a square for a new piece, so the bishop keeps the knight\'s transform.',
    steps: [
      'Press Set up: drop, then Opponent plays Nd4-f5 under the stock board. The black knight moves for 3 s. You play White; Black\'s pieces cannot be dragged.',
      'While it moves, drag the white bishop from b2 to d4.',
      'Watch d4: the bishop is drawn on f5, on top of the knight, and stays there.',
      'Press Set up: animations, then 1. Play 1. e4 (a 3 s move), and within 3 s press 2. Skip: animations off, play 1... e5.',
      'Press 3. Animations on, play 2. Nf3: the black pawn goes back to e7 and moves to e5 again, with the knight.',
    ],
    scripted: 'Run drop and Run animations do the steps with exact timing. The buttons at the top do the same on each board in turn.',
    lookFor: {
      stock: 'Drop: the result line says the bishop on d4 is drawn on f5. Animations: the result line says the e-pawn went back to e7.',
      fixed: 'Drop: the bishop stands on d4. Animations: only the knight moves.',
    },
    fix: 'Branch fix/animation-timeout-cleanup-min, second commit 80659a6: both branches clear the moves and the waiting position. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the !showAnimations branch and the manual-drop branch return without setPositionDifferences({}) or setWaitingForAnimationPosition(null)',
      'src/Piece.tsx: the animation effect depends on [positionDifferences] only; src/Board.tsx renders a square\'s piece without a key',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B1',
    slug: 'b1',
    title: 'Moves past row 9 slide the wrong way',
    severity: {
      level: 'medium',
      why: 'Only boards with more than 9 rows, as some chess variants use; on those, moves and promotions look broken.',
    },
    summary:
      'On boards with more than 9 rows, a piece moving to row 10 or beyond slides the wrong way, and a pawn promoting there does not slide at all.',
    tryIt: ['Press Move the rook a9 → a10 under each board.', 'Then press Promote the pawn c9 → c10.'],
    see: {
      stock: 'The rook slides down toward a1, then jumps up to a10. The pawn stands still, then turns into a queen.',
      fixed: 'The rook slides one square up. The pawn slides to c10, then turns into a queen.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'On boards with more than 9 ranks, a move to or from rank 10 or higher slides toward the wrong square: a rook moving from a9 to a10 slides eight squares down, then jumps to a10. A pawn promoting on rank 10 is not recognized as a promotion: it does not slide, and the queen appears only when the move time has passed.',
    cause:
      'Piece.tsx computes the slide offset from Number(sourceSquare[1]) - Number(targetSquare[1]), one character of each rank, so a10 counts as rank 1. pawnPromotesAtSquares in utils.ts reads the rank the same way.',
    steps: [
      'Press Move the rook a9 → a10 under the stock board. The page sets a position with the rook on a10; moves take 1.5 s.',
      'Watch the rook: it slides down toward a1, then jumps to a10.',
      'Press Promote the pawn c9 → c10. Nothing moves for 1.5 s, then the pawn turns into a queen on c10 without a slide.',
    ],
    lookFor: {
      stock: 'The result line reads "First slide: wR a9 → a1" for the rook and "none" for the promotion.',
      fixed: 'The rook slides one square up ("wR a9 → a10"), and the pawn slides to c10 before it turns into a queen.',
    },
    fix: 'Branch fix/multi-digit-ranks-min (599f350), in the fixed build.',
    code: [
      'src/Piece.tsx: Number(sourceSquare[1]) - Number(targetSquare[1]) in the slide offset',
      'src/utils.ts: pawnPromotesAtSquares reads pawnSquare[1] and promotionSquare[1]',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B3',
    slug: 'b3',
    title: 'Every click reports that the arrows were removed, even with no arrows',
    severity: {
      level: 'low',
      why: 'Nothing visible goes wrong, but every click redraws all squares and pieces, and an app that keeps the arrows in its state redraws itself, or saves an empty list.',
    },
    summary:
      'A left click on the board removes the drawn arrows and tells the app, and that is right. But the board also tells the app "all arrows removed" on every later click, when there is nothing to remove. Each time the board redraws all its squares and pieces, and an app that keeps the arrows in its state redraws itself, or saves an empty list.',
    tryIt: [
      'Press Run on both boards: it draws an arrow, then clicks five empty squares.',
      'Or by hand: draw an arrow with the right mouse button, then left-click a few empty squares.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'The first click erases the arrow. Each of the four later clicks reports again that arrows were removed.',
      fixed: 'The first click erases the arrow, the same as on stock. The later clicks report nothing.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'Every left click on a square calls onArrowsChange with an empty list, even when no arrows are drawn. Clearing the arrows on a click is intended (clearArrowsOnClick), and the fixed board still does it; it only stops reporting a change when nothing changed. The empty list also redraws the whole board: with the start position, 64 squares and 32 pieces on every click, almost as much script work as a move with animations off. An app that puts the reported list in its state redraws the board a second time.',
    cause:
      'Square.tsx calls clearArrows on every left mousedown, and clearArrows in ChessboardProvider.tsx sets a new empty array without checking for arrows. The new array changes the board context, which every square and piece reads, so all of them render again, and it runs the effect that calls onArrowsChange.',
    steps: [
      'Press Draw arrow e2 → e4 under the stock board, or draw it with the right mouse button.',
      'Press Click 5 empty squares, or click them with a mouse. A tap on a phone sends no mousedown to the board, so on a phone use the button.',
      'Read the two result lines and the log.',
      'To see the redraws, run P7 on the Render counts page and compare the squares and pieces of stock and fixed.',
    ],
    scripted: 'Draw arrow e2 → e4 draws with the right button. Click 5 empty squares clicks a4 to e4. Run both does both. Reset clears the count.',
    lookFor: {
      stock: 'The first click erases the arrow (onArrowsChange([])), then four more calls marked "nothing was removed".',
      fixed: 'The first click erases the arrow; no calls after it.',
    },
    fix: 'Branch fix/clear-arrows-only-when-present-min (d0f6b70), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, clearArrows: setInternalArrows([]) without checking for arrows',
      'src/Square.tsx, onMouseDown: calls clearArrows on every left button press',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B8',
    slug: 'b8',
    title: 'Castling during the opponent\'s move undoes that move for a moment',
    severity: {
      level: 'low',
      why: 'Needs castling while the opponent\'s 0.3 s move is still animating, and the board corrects itself when the castling ends.',
    },
    summary:
      'If you castle while the opponent\'s move is still animating, their move is undone on screen until your castling finishes: their piece goes back, and the piece it took comes back.',
    tryIt: [
      'Press Run on both boards. Moves are slowed down to 3 s, and the page castles while the black bishop moves.',
      'By hand: you play White. Press Opponent plays 4... Bxc3, and while the bishop moves, drag the white king from e1 to g1. Black\'s pieces cannot be dragged: Black is the opponent.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'While White castles, the black bishop is back on b4 and the white knight is back on c3.',
      fixed: 'The bishop stays on c3 while White castles.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'If the user castles by drag while the opponent\'s move is still animating, the board shows the position before the opponent\'s move for the whole castling animation: the opponent\'s piece goes back to its square, and a piece it captured reappears. The move comes back when the castling animation ends.',
    cause:
      'The castling branch of the position effect in ChessboardProvider.tsx builds its intermediate board from currentPosition. During an animation that still holds the position before the moving piece\'s move, not the position the animation leads to (waitingForAnimationPosition).',
    steps: [
      'Press Opponent plays 4... Bxc3 under the stock board. The black bishop moves from b4 to c3, taking the knight, for 3 s.',
      'While it moves, drag the white king from e1 to g1. The page applies castling.',
      'Watch b4 and c3 during the castling: the bishop is back on b4 and the white knight on c3. When the castling ends, the bishop appears on c3.',
    ],
    scripted: 'Run resets the board, starts the opponent\'s move and drags the king 0.4 s later. Run on both boards does the same on each board in turn.',
    lookFor: {
      stock: 'After the drop the log shows the king on g1 with the bishop still on b4, then "Position: bB b4 → c3, −wN c3" 3 s later. The result line says the opponent\'s move was undone.',
      fixed: 'The bishop stays on c3 while the rook moves to f1, and the result line says the move stayed.',
    },
    fix: 'Branch fix/animation-timeout-cleanup-min, second commit 80659a6: the intermediate board starts from the position the running animation leads to. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the manual-drop castling branch copies currentPosition into intermediatePosition',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B5',
    slug: 'b5',
    title: 'A move made with animations off stops the next move from animating',
    severity: {
      level: 'low',
      why: 'Only for apps that switch animations off and on; the next move jumps instead of sliding.',
    },
    summary:
      'If you move a piece while animations are off, the next move after turning them back on does not animate: it jumps.',
    tryIt: [
      'Press Run on both boards.',
      'By hand: you play White. Drag the pawn e2 → e4 (or press 1), press 2. Turn animations on, then 3. Opponent plays 1... e5. Black\'s move comes from the button, as an opponent\'s would, so black pieces cannot be dragged.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'The black pawn appears on e5 without moving.',
      fixed: 'The black pawn slides from e7 to e5.',
    },
    status: 'Confirmed in a browser.',
    problem:
      'After a drop made with animations off, the next move set from outside after turning animations on does not animate: it jumps.',
    cause:
      'handleDragEnd marks the drop as manual so that it is not animated. With showAnimations off, the position effect returns before it clears that mark, so the next position is taken for the drop.',
    steps: [
      'Drag the white pawn from e2 to e4 on the stock board. Animations are off.',
      'Press 2. Turn animations on. Moves are slowed down to 2 s.',
      'Press 3. Opponent plays 1... e5.',
    ],
    scripted: '1. Drag e2 → e4 drags the pawn for you. Run all does the three steps. Run on both boards does them on each board in turn.',
    lookFor: {
      stock: 'The black pawn appears on e5 without moving; the result line reads "none, the pawn jumped".',
      fixed: 'The pawn slides from e7 to e5 over 2 s.',
    },
    fix: 'Branch fix/manual-drop-without-animation-min (0b2c77f), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx: handleDragEnd sets manuallyDroppedPieceAndSquare; the position effect returns at !showAnimations before clearing it',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B12',
    slug: 'b12',
    title: 'On macOS and Linux, the first right-click on the square where an arrow ended is lost',
    severity: {
      level: 'low',
      why: 'Only on macOS and Linux, and once per arrow: an app that marks a square on right-click misses that mark, and the user has to click again.',
    },
    summary:
      'After you draw an arrow with the right mouse button, the board ignores the next right-click on the square where the arrow ended, so the app does not hear about it. Windows is not affected: there the browser reports a right-click after the button is released, while macOS and Linux report it as soon as the button goes down.',
    tryIt: [
      'Press Run on both boards: it draws an arrow from e2 to e4, then right-clicks e4 twice. The page sends the mouse events in the order macOS and Linux use.',
      'Or by hand on macOS or Linux: draw an arrow from e2 to e4 with the right mouse button, then right-click e4.',
    ],
    pageRuns: BOTH_BOARDS,
    see: {
      stock: 'The first right-click on e4 does not reach the app, the second one does: 1 of 2.',
      fixed: 'Both right-clicks on e4 reach the app: 2 of 2.',
    },
    status: 'Confirmed in a browser with the mouse events in the macOS and Linux order.',
    problem:
      'A square remembers that an arrow ended on it, so that the right-click event that follows the arrow does not call onSquareRightClick. Only that event cleared the mark. On Windows the event comes after the button is released, after the arrow ends, so this works. On macOS and Linux it comes when the button is pressed, before the arrow ends, so the mark stays and swallows the next real right-click on that square. On these systems starting an arrow also reports a right-click on its first square, on both boards: when the button goes down, the board cannot know yet that an arrow will follow.',
    cause:
      'Square.tsx sets isDrawingArrow on the mouseup that finishes an arrow and clears it only in onContextMenu, the handler of the right-click event.',
    steps: [
      'Press Draw arrow e2 → e4 under the stock board. The log shows onSquareRightClick(e2) from the press that starts the arrow.',
      'Press Right-click e4: the log says "No call for e4", and the result counts 0 of 1.',
      'Press Right-click e4 again: now onSquareRightClick(e4) appears.',
      'Do the same under the fixed board: every right-click on e4 reaches the app.',
    ],
    scripted:
      'Draw arrow e2 → e4 presses the right button on e2 and sends the right-click event at once, moves over e3 to e4 and releases there, with no right-click event after the release. Right-click e4 presses and releases on e4 the same way. Run all draws the arrow and right-clicks e4 twice. Reset clears the count.',
    lookFor: {
      stock: 'Right-clicks on e4 that reached the app: 1 of 2, and "No call for e4" after the first click.',
      fixed: 'Right-clicks on e4 that reached the app: 2 of 2.',
    },
    fix: 'Branch fix/right-click-after-arrow (65f842b): every mousedown on a square clears the mark. In the fixed build.',
    code: ['src/Square.tsx: isDrawingArrow, set in onMouseUp when an arrow ends and cleared only in onContextMenu'],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'R1',
    slug: 'r1',
    title: 'A stable canDragPiece goes stale after a move (our regression)',
    summary:
      'Our bug, in PRs #242 and #243 before review: a canDragPiece that checks whose turn it is stops updating after the first move. After White moves, Black still cannot drag and White still can.',
    tryIt: ['Press Play 1. e4 under each board.', 'Try to drag a black pawn, or read the line under the board.'],
    see: {
      handlers: 'Black\'s pieces cannot be dragged, White\'s can.',
      handlersReviewed: 'Only Black can drag after 1. e4.',
    },
    status: 'Not on main: a regression in the handlers build before review. Confirmed in a browser.',
    problem:
      'In the handlers build before review, a canDragPiece made once with useCallback that reads the side to move from a chess.js game in a ref keeps its first answers: after White moves, Black still cannot drag and White still can.',
    cause:
      'Fork 37e6c0c keeps canDragPiece in a store and asks it again only when the function itself changes, so a stable function that reads other state is never asked again.',
    steps: [
      'Press Play 1. e4 under the handlers board.',
      'Read the drag check: White pieces can still be dragged, Black pieces cannot.',
      'Try to drag a black pawn by hand: it does not move. Press Play 1... e5 and check again.',
    ],
    lookFor: {
      handlers: 'After 1. e4 the result line counts 31 pieces with the wrong drag permission: all but the pawn on e4, which is drawn anew and asks canDragPiece when it appears.',
      handlersReviewed: 'Only Black can drag after 1. e4, only White after 1... e5.',
    },
    fix: 'Branch perf/stable-callbacks-styles-reviewed: b5cc295 asks canDragPiece after every board render, in handlers-reviewed. opt had the same problem (counts P9), fixed in 5415da9 and 302a271 on perf/split-context-memo-reviewed.',
    code: ['Fork 37e6c0c, src/ChessboardProvider.tsx: useCanDragPiece and the canDragPiece store'],
    builds: ['handlers', 'handlersReviewed'],
  },
  {
    id: 'R2',
    slug: 'r2',
    title: 'A touch on a piece also counts as a click (our regression)',
    summary:
      'Our bug, in PRs #242 and #243 before review: with dragActivationDistance set to 0, tapping a piece on a phone counts as a drag and also as a click on its square. On main it counts only as a drag.',
    tryIt: [
      'On a phone: press Reset, then tap the white pawn on e2 with your finger.',
      'On a computer: press Tap e2 (pointer and touch events).',
    ],
    see: {
      optimized: 'Red line: a click on e2 after every tap.',
      optimizedReviewed: 'Green line: only the drag, as on main.',
      simple: 'Green line: only the drag. This version keeps main\'s tap detection.',
      stock: 'Green line: only the drag.',
    },
    status:
      'Not on main: a regression in opt and handlers before review. 302a271 fixed it only for touch events without pointer events; e412fb1 fixes it for the order browsers use (pointerdown first). Confirmed on an Android phone: three finger taps on e2 gave three onSquareClick calls on opt and none on opt-reviewed and stock.',
    problem:
      'With dragActivationDistance: 0 a touch on a piece starts a drag at once. The stock board treats such a touch only as a drag: onPieceDrag and onPieceDrop fire, onSquareClick does not. In opt and handlers before review, the same touch also fires onSquareClick when it ends on the square it started on, so an app that moves by taps and by drags gets both.',
    cause:
      'opt replaced stock\'s isClickingOnMobile state with a drag counter: Square.tsx records it in a bubble-phase onTouchStart and fires onSquareClick at touchend if it did not change. dnd-kit starts the drag synchronously in the piece\'s own handler, which runs first, so the counter is recorded after the drag started and the touch passes as a tap. 302a271 moved it to onTouchStartCapture, but browsers send pointerdown before touchstart and dnd-kit\'s pointer sensor starts the drag in pointerdown. e412fb1 records the counter in the capture phase of a touch pointerdown, before the piece\'s own handler, and in touchstart only when no pointerdown came first.',
    steps: [
      'Open this page on a phone, or in a desktop browser with device emulation (touch) on.',
      'Tap the white pawn on e2 of the opt board without moving your finger.',
      'Read the log: onPieceDrag, onPieceDrop e2 → e2, then onSquareClick e2.',
      'Tap the empty square e4 as a control: every board logs onSquareClick e4.',
    ],
    scripted:
      'Tap e2 (touch events) sends touchstart and touchend to the pawn, the order a browser without pointer events uses. Tap e2 (pointer and touch events) sends pointerdown, touchstart, pointerup and touchend, the order Chrome uses. Tap e4 (control) taps the empty square. The scripted taps need a browser that can create Touch objects (Chrome, Edge, Firefox with touch on); elsewhere use a real touch screen or device emulation.',
    lookFor: {
      optimized: 'Both scripted taps on e2 log onSquareClick e2 after the drop, and the result line says the touch counted as a drag and a click.',
      optimizedReviewed:
        'Both scripted taps on e2 and a real phone: only the drag, no onSquareClick, as on stock. Before e412fb1 the pointer and touch order still logged onSquareClick.',
      simple: 'The same as stock: the one-PR alternative keeps main\'s tap detection. Not yet tried on a phone.',
      stock: 'Every tap on e2 is only a drag: onPieceDrag and onPieceDrop, no onSquareClick. onPieceClick never fires for a touch on any board: the square\'s touchend calls preventDefault, which cancels the click.',
    },
    fix: 'Branch perf/split-context-memo-reviewed: e412fb1 (pointerdown capture for a primary touch or pen pointer, so a stylus and a second finger are covered too), on top of 302a271 (touchstart capture). In opt-reviewed and every later build.',
    code: [
      'Fork 0826b8c, src/Square.tsx: onTouchStart records dragStarts; onTouchEnd compares it',
      'Fork e412fb1, src/Square.tsx: onPointerDownCapture and onTouchStartCapture',
      'main, src/Square.tsx: isClickingOnMobile, reset by an effect when draggingPiece is set',
      'main, src/ChessboardProvider.tsx: RightClickCancelSensor (a PointerSensor) and TouchSensor without an activation constraint when dragActivationDistance is 0',
    ],
    builds: ['optimized', 'optimizedReviewed', 'simple', 'stock'],
  },
];

export function bugById(id: string): Bug | undefined {
  return BUGS.find((bug) => bug.id === id);
}

import type { BuildId } from '../builds.ts';

export const BUG_IDS = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'R1', 'R2'] as const;
export type BugId = (typeof BUG_IDS)[number];

export type Bug = {
  id: BugId;
  /** The page lives at bugs/<slug>/. */
  slug: string;
  title: string;
  /** The page's first lines: what goes wrong, in a sentence or two, with as few code names as possible. */
  summary: string;
  /** The shortest way to see it, naming the page's buttons. */
  tryIt: string[];
  /** One short line per board: what you see on it after tryIt. */
  see: Partial<Record<BuildId, string>>;
  /** How sure we are from reading the code; the boards are the check. */
  status: string;
  /** What goes wrong, in plain words. */
  problem: string;
  /** Why it goes wrong: the code path, in a sentence or two. */
  cause: string;
  /** Numbered steps to reproduce it by hand on the first (left) board. */
  steps: string[];
  /** What the page's scripted buttons do, when it has them. */
  scripted?: string;
  /** What to look for on each board, keyed by build; every board of the page has one. */
  lookFor: Partial<Record<BuildId, string>>;
  /** The build or branch that fixes it, or why it is not fixed. */
  fix: string;
  /** Where the code is, on the fork's main branch unless the entry says otherwise. */
  code: string[];
  /** The boards, left to right (top to bottom on a phone). */
  builds: readonly BuildId[];
};

const STOCK_AND_FIXED = ['stock', 'fixed'] as const satisfies readonly BuildId[];

export const BUGS: Bug[] = [
  {
    id: 'B1',
    slug: 'b1',
    summary:
      'On boards with more than 9 rows, a piece moving to row 10 or beyond slides the wrong way, and a pawn promoting there does not slide at all.',
    tryIt: ['Press Move the rook a9 → a10 under each board.', 'Then press Promote the pawn c9 → c10.'],
    see: {
      stock: 'The rook slides down toward a1, then jumps up to a10. The pawn stands still, then turns into a queen.',
      fixed: 'The rook slides one square up. The pawn slides to c10, then turns into a queen.',
    },
    title: 'Moves past rank 9 slide the wrong way',
    status: 'Confirmed in the stock code.',
    problem:
      'On boards with more than 9 ranks, a move to or from rank 10 or higher slides toward the wrong square: a rook moving from a9 to a10 slides eight squares down, then jumps to a10. A pawn promoting on rank 10 is not recognized as a promotion: it does not slide, and the queen appears only when the slide time has passed.',
    cause:
      'Piece.tsx computes the slide offset from Number(sourceSquare[1]) - Number(targetSquare[1]), one character of each rank, so a10 counts as rank 1. pawnPromotesAtSquares in utils.ts reads the rank the same way.',
    steps: [
      'Press Move the rook a9 → a10 under the stock board. The page sets a position with the rook on a10; slides take 1.5 s.',
      'Watch the rook: it slides down toward a1, then jumps to a10.',
      'Press Promote the pawn c9 → c10. Nothing moves for 1.5 s, then the pawn turns into a queen on c10 without a slide.',
    ],
    lookFor: {
      stock: 'The result line reads "First slide: wR a9 → a1" for the rook and "none" for the promotion.',
      fixed: 'The rook slides one square up ("wR a9 → a10"), and the pawn slides to c10 before it turns into a queen.',
    },
    fix: 'Branch fix/multi-digit-ranks (707716e), in the fixed build.',
    code: [
      'src/Piece.tsx: Number(sourceSquare[1]) - Number(targetSquare[1]) in the slide offset',
      'src/utils.ts: pawnPromotesAtSquares reads pawnSquare[1] and promotionSquare[1]',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B2',
    slug: 'b2',
    summary:
      'If the opponent answers very quickly after you castle or promote, their move is shown, taken back for a moment, then shown again.',
    tryIt: [
      'Press Castle by drag, reply after 0.5 s under each board and watch Black\'s e-pawn.',
      'For promotion, press Promote, reply after 0.5 s and watch the black king.',
    ],
    see: {
      stock: 'The pawn starts moving to e5, jumps back to e7, then appears on e5.',
      fixed: 'The pawn moves to e5 once.',
    },
    title: 'A quick reply after castling or promotion is undone for a moment',
    status: 'Confirmed in the stock code.',
    problem:
      'After a castling drop or a promotion, a reply that arrives before the slide time has passed, as with an instant engine reply, is undone for a moment: the board puts the position before the reply back, then shows the reply again.',
    cause:
      'In ChessboardProvider.tsx the position effect\'s castling-drop and promotion branches start a timeout without returning a cleanup. The old timeout still fires after the reply, sets the position it was animating to and clears the reply\'s slide.',
    steps: [
      'Drag the white king from e1 to g1 on the stock board. The page applies castling and plays 1... e5 half a second after the drop. Slides take 2 s.',
      'Watch the black e-pawn: it starts sliding to e5, is drawn back on e7 when the castling timeout fires, then appears on e5.',
      'For the promotion branch, press Promote, reply after 0.5 s: the black king\'s slide to f5 is cut the same way.',
    ],
    scripted: 'Castle by drag, reply after 0.5 s resets the board and drags the king for you. Promote, reply after 0.5 s sets b7 → b8=Q and the reply.',
    lookFor: {
      stock: 'The log shows "Drawn: bP e5 → e7" before the pawn lands on e5, and the result line says the reply was undone.',
      fixed: 'The pawn slides to e5 once, and the result line says the reply was not undone.',
    },
    fix: 'Branch fix/animation-timeout-cleanup (315c101), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the manual-drop castling branch and the promotion branch call setTimeout and return without a cleanup',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B3',
    slug: 'b3',
    summary:
      'Every click on the board tells the app that all arrows were removed, even when there were none. An app that keeps the arrows in its state redraws itself on every click.',
    tryIt: ['Click five empty squares with a mouse, or press Click 5 empty squares.', 'Read the count under the board.'],
    see: {
      stock: '5 calls, each with an empty list of arrows.',
      fixed: 'No calls.',
    },
    title: 'onArrowsChange fires on every click, with no arrows',
    status: 'Confirmed in the stock code.',
    problem:
      'Every left click on a square calls onArrowsChange with an empty list, even when no arrows are drawn. A parent that keeps the arrows in state re-renders on every click.',
    cause:
      'Square.tsx calls clearArrows on every left mousedown, and clearArrows in ChessboardProvider.tsx sets a new empty array without checking for arrows. The new array runs the effect that calls onArrowsChange.',
    steps: [
      'With a mouse, click five empty squares of the stock board, such as a4 to e4. A tap on a phone sends no mousedown to the board, so on a phone press Click 5 empty squares instead.',
      'Read the count under the board.',
    ],
    scripted: 'Click 5 empty squares sends mousedown, mouseup and click to a4, b4, c4, d4 and e4. Reset count starts the count again.',
    lookFor: {
      stock: 'Five onArrowsChange calls, each with [].',
      fixed: 'No onArrowsChange calls.',
    },
    fix: 'Branch fix/clear-arrows-only-when-present (b657cbc), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, clearArrows: setInternalArrows([]) without checking for arrows',
      'src/Square.tsx, onMouseDown: calls clearArrows on every left button press',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B4',
    slug: 'b4',
    summary:
      'If the app passes the same position again as a new object (for example, it builds it on every render), the board erases the arrows you drew, and a piece that is moving jumps straight to its square.',
    tryIt: ['Press Draw arrow e2 → e4, then Re-render parent.', 'Press Run the slide check.'],
    see: {
      stock: 'The arrow disappears. The pawn jumps to e4 half a second into its 3 s move.',
      fixed: 'The arrow stays. The pawn moves for the full 3 s.',
    },
    title: 'Re-rendering the parent erases arrows and cuts a slide short',
    status: 'Confirmed in the stock code, both symptoms.',
    problem:
      'A parent that builds an object position on every render, with the same pieces, makes the board treat each of its renders as a new position. With the default clearArrowsOnPositionChange, any unrelated parent update erases the arrows the user drew. During a slide, the same update ends the slide at once: the moving piece jumps to its target.',
    cause:
      'The position effect in ChessboardProvider.tsx depends on the position prop by reference, so an equal new object runs it again. It clears the arrows, and while a slide is running it sets the position that slide was heading to at once and starts an empty slide.',
    steps: [
      'Draw an arrow from e2 to e4 on the stock board with the right mouse button. On a phone, press Draw arrow e2 → e4.',
      'Press Re-render parent. The parent passes a new position object with the same pieces, and the arrow disappears.',
      'Press Reset, then Play 1. e4. The pawn slides for 3 s.',
      'While it slides, press Re-render parent. The pawn jumps to e4 at once.',
    ],
    scripted: 'Run the slide check resets the board, plays 1. e4 and re-renders the parent 0.5 s into the slide.',
    lookFor: {
      stock: 'Step 2: the arrow count drops to 0 and onArrowsChange reports []. Step 4: the slide line says the pawn landed on e4 right after the re-render, well before 3 s.',
      fixed: 'The arrow stays, and the pawn keeps sliding for the full 3 s.',
    },
    fix: 'Branch fix/skip-unchanged-position (00fe5f8): the board keeps the previous position object when the pieces are equal, so the position effect does not run. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the dependency list [position], the clearArrowsOnPositionChange branch, and the waitingForAnimationPosition branch that sets the waiting position at once',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B5',
    slug: 'b5',
    summary:
      'If you move a piece while animations are off, the next move after turning them back on does not animate: it jumps.',
    tryIt: ['Press 1. Drag e2 → e4 (or drag the pawn yourself).', 'Press 2. Turn animations on.', 'Press 3. Play 1... e5.'],
    see: {
      stock: 'The black pawn appears on e5 without moving.',
      fixed: 'The black pawn slides from e7 to e5.',
    },
    title: 'A drop with animations off cancels a later animation',
    status: 'Confirmed in a browser: the stock board shows no slide for 1... e5, the fixed board slides it.',
    problem:
      'After a drop made with animations off, the next move set from outside after turning animations on does not slide: it jumps.',
    cause:
      'handleDragEnd marks the drop as manual so that it is not animated. With showAnimations off, the position effect returns before it clears that mark, so the next position is taken for the drop.',
    steps: [
      'Drag the white pawn from e2 to e4 on the stock board. Animations are off.',
      'Press 2. Turn animations on.',
      'Press 3. Play 1... e5.',
    ],
    scripted: '1. Drag e2 → e4 drags the pawn for you. Reset starts over.',
    lookFor: {
      stock: 'The black pawn appears on e5 without a slide; the result line reads "none, the pawn jumped".',
      fixed: 'The pawn slides from e7 to e5 over 2 s.',
    },
    fix: 'Branch fix/manual-drop-without-animation (c3a2c57), in the fixed build.',
    code: [
      'src/ChessboardProvider.tsx: handleDragEnd sets manuallyDroppedPieceAndSquare; the position effect returns at !showAnimations before clearing it',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B6',
    slug: 'b6',
    summary:
      'Flipping the board while a piece is moving stops the move: the piece jumps to its square. Not fixed; the page shows it for reference.',
    tryIt: ['Press Play 1. e4 and flip after 0.5 s under each board.'],
    see: {
      stock: 'The pawn jumps to e4 at the flip.',
      fixed: 'The same.',
    },
    title: 'Flipping the board during a slide',
    status: 'Not fixed: changing orientation sets the final position at once, so the slide is cut short rather than reversed.',
    problem:
      'Flipping the board while a piece slides ends the slide at once: the piece jumps to its square. The slide offset was computed for the old orientation, so for one frame after the flip the piece can be drawn heading back the way it came. The result line lists pieces drawn heading to a square no position has, such as e0; a frame heading back to a square of the old position, such as e4 → e2, shows only in the log.',
    cause:
      'Piece.tsx computes the slide offset once, from the orientation when the slide starts. The effect on [chessboardRows, chessboardColumns, boardOrientation] in ChessboardProvider.tsx then sets the position at once, so the old offset lasts a frame at most.',
    steps: [
      'Press Play 1. e4 under the stock board. The slide takes 2 s.',
      'Within 2 s, press Flip the board.',
      'Watch the pawn: it stops sliding and appears on e4 at once.',
    ],
    scripted: 'Play 1. e4 and flip after 0.5 s does both with exact timing.',
    lookFor: {
      stock:
        'The pawn jumps to e4 at the flip. In some runs the log also shows "Drawn: wP e4 → e2" right after "boardOrientation: black": the old offset drawn for a frame in the new orientation. Whether that frame is caught depends on timing (4 of 5 runs in one browser check).',
      fixed: 'The same: this is not fixed. The backward frame shows here too, depending on timing (3 of 5 runs in the same check).',
    },
    fix: 'Not fixed. The fixed board behaves the same.',
    code: [
      'src/Piece.tsx: the slide effect depends on positionDifferences only, not on boardOrientation',
      'src/ChessboardProvider.tsx: the effect on [chessboardRows, chessboardColumns, boardOrientation] resets currentPosition',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B7',
    slug: 'b7',
    summary:
      'For a piece taken from the row of spare pieces, two callbacks describe its square differently: canDragPiece gets the piece name (wN), onPieceDrag gets nothing (null). Not fixed: it is a question of how the API should work.',
    tryIt: ['Press Drag the spare knight to d4.', 'Compare the two lines under the board.'],
    see: {
      stock: 'canDragPiece shows \'wN\', onPieceDrag shows null.',
      fixed: 'The same.',
    },
    title: 'canDragPiece and onPieceDrag disagree on a spare piece\'s square',
    status:
      'Not fixed: API design question (canDragPiece and onPieceClick get the piece type, onPieceDrag gets null); left to the maintainer.',
    problem:
      'For a spare piece, canDragPiece receives the piece type as the square (square: \'wN\'), while onPieceDrag receives square: null for the same piece. Code that reads square to tell spare pieces from board pieces gets different answers in the two callbacks.',
    cause:
      'Draggable.tsx and Piece.tsx pass square: position, which is the piece type for a spare piece; handleDragStart in ChessboardProvider.tsx passes square: null.',
    steps: [
      'Read the canDragPiece line under the stock board: the square it got for the spare knight while the board rendered.',
      'Drag the spare knight from the row under the board to d4.',
      'Read the onPieceDrag line.',
    ],
    scripted: 'Drag the spare knight to d4 drags it for you. Reset puts the board back.',
    lookFor: {
      stock: 'canDragPiece shows \'wN\' and onPieceDrag shows null.',
      fixed: 'The same: this is not fixed.',
    },
    fix: 'Not fixed. The fixed board behaves the same.',
    code: [
      'src/Draggable.tsx and src/Piece.tsx: canDragPiece gets square: position, which is the piece type for a spare piece',
      'src/ChessboardProvider.tsx, handleDragStart: onPieceDrag gets square: null for a spare piece',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B8',
    slug: 'b8',
    summary:
      'If you castle while the opponent\'s move is still animating, their move is undone on screen until your castling finishes: their piece goes back, and the piece it took comes back.',
    tryIt: [
      'Press Run under each board.',
      'By hand: press Opponent plays 4... Bxc3, and while the bishop moves, drag the white king from e1 to g1.',
    ],
    see: {
      stock: 'While White castles, the black bishop is back on b4 and the white knight is back on c3.',
      fixed: 'The bishop stays on c3 while White castles.',
    },
    title: 'Castling during the opponent\'s slide undoes the opponent\'s move for a moment',
    status: 'Confirmed in the stock code; not verified in a browser yet.',
    problem:
      'If the user castles by drag while the opponent\'s move is still sliding, the board shows the position before the opponent\'s move for the whole castling slide: the opponent\'s piece goes back to its square, and a piece it captured reappears. The move comes back when the castling slide ends.',
    cause:
      'The castling branch of the position effect in ChessboardProvider.tsx builds its intermediate board from currentPosition. During a slide that still holds the position before the sliding move, not the position the slide leads to (waitingForAnimationPosition).',
    steps: [
      'Press Opponent plays 4... Bxc3 under the stock board. The black bishop slides from b4 to c3, taking the knight, for 3 s.',
      'While it slides, drag the white king from e1 to g1. The page applies castling.',
      'Watch b4 and c3 during the castling slide: the bishop is back on b4 and the white knight on c3. When the slide ends, the bishop appears on c3.',
    ],
    scripted: 'Run resets the board, starts the opponent\'s move and drags the king 0.4 s later.',
    lookFor: {
      stock: 'After the drop the log shows the king on g1 with the bishop still on b4, then "Position: bB b4 → c3, −wN c3" 3 s later. The result line says the opponent\'s move was undone.',
      fixed: 'The bishop stays on c3 while the rook slides to f1, and the result line says the move stayed.',
    },
    fix: 'Branch fix/animation-timeout-cleanup, second commit c143557: the intermediate board starts from the position the running slide leads to. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the manual-drop castling branch copies currentPosition into intermediatePosition',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B9',
    slug: 'b9',
    summary:
      'If the app accepts a dropped piece but then does not make the move (you cancel a promotion, or the server refuses it), the board still remembers the drop. The opponent\'s next move then appears without animation, or is drawn with your refused piece still on the board.',
    tryIt: ['Press Run single move under each board.', 'Then press Run castling.'],
    see: {
      stock: 'Single move: Black\'s pawn appears on e5 without moving. Castling: the refused white knight is drawn on c3 while Black castles.',
      fixed: 'Single move: the pawn slides to e5. Castling: the knight stays on b1.',
    },
    title: 'A drop the app did not apply makes the next move jump',
    status: 'Confirmed in the stock code; not verified in a browser yet.',
    problem:
      'When onPieceDrop returns true but the app does not apply the move (a cancelled promotion dialog, or a server that rejects it), the board still remembers the drop. The next position, usually the opponent\'s move, is taken for that drop: a single move appears without a slide, and castling is drawn with the dropped piece on its target square until the slide ends.',
    cause:
      'handleDragEnd sets manuallyDroppedPieceAndSquare whenever onPieceDrop returns true, and only the position effect clears it. With no position change the mark stays, and the next position takes the manual-drop branches.',
    steps: [
      'Press Set up: single move under the stock board. Black is to move after 1. e4.',
      'Drag the white pawn from d2 to d4. onPieceDrop returns true, then the page\'s server rejects the move because it is Black\'s turn, and the pawn goes back to d2.',
      'Press Opponent plays: 1... e5 appears without a slide.',
      'Press Set up: castling (Black to move after 4. d3), drag the white knight from b1 to c3, then press Opponent plays. Black castles, and during the 2 s slide the white knight stands on c3 with b1 empty.',
    ],
    scripted: 'Run single move and Run castling set up the board, drag the piece and play the opponent\'s move for you.',
    lookFor: {
      stock: 'Single move: the result line reads "Slide: none, the pawn jumped". Castling: the result line says the knight was drawn on c3 during the slide.',
      fixed: 'Single move: the pawn slides from e7 to e5. Castling: the knight stays on b1 while the king and rook slide.',
    },
    fix: 'Branch fix/stale-manual-drop (9863e03): a drop counts only if the next position shows it. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, handleDragEnd: setManuallyDroppedPieceAndSquare after onPieceDrop returns true',
      'src/ChessboardProvider.tsx, position effect: the manual-drop branches read the mark without checking the new position',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'B10',
    slug: 'b10',
    summary:
      'If a new position is shown at once while another piece is still moving (you drop a piece, or animations are off), the board does not clean up the interrupted move. A piece can stay drawn on the wrong square, or a move already made plays a second time.',
    tryIt: ['Press Run drop under each board.', 'Then press Run animations.'],
    see: {
      stock: 'Drop: the bishop you put on d4 is drawn on f5, on top of the knight. Animations: the black pawn goes back to e7 and moves to e5 again.',
      fixed: 'Drop: the bishop stands on d4. Animations: only the knight moves.',
    },
    title: 'A position applied at once leaves a cut-short slide behind',
    status: 'Confirmed in the stock code, both symptoms; not verified in a browser yet.',
    problem:
      'When a new position arrives during a slide and the board applies it at once (the user drops a piece, or animations are off), the cut-short slide is not cleaned up. A piece dropped on the square the sliding piece left is drawn shifted toward that slide\'s target and stays there until the next move. With animations turned off and on again, the next move starts from the position the cut-short slide was heading to, so a move already on the board slides again.',
    cause:
      'Only the regular branch\'s timeout resets positionDifferences and waitingForAnimationPosition, and its cleanup clears that timeout when the next position arrives. The manual-drop branch and the showAnimations: false branch set the position without resetting them. Piece.tsx keeps a slide\'s transform until positionDifferences changes, and Board.tsx reuses the Piece on a square for a new piece, so the bishop keeps the knight\'s transform.',
    steps: [
      'Press Set up: drop, then Opponent plays Nd4-f5 under the stock board. The black knight slides for 3 s.',
      'While it slides, drag the white bishop from b2 to d4.',
      'Watch d4: the bishop is drawn on f5, on top of the knight, and stays there.',
      'Press Set up: animations, then 1. Play 1. e4 (a 3 s slide), and within 3 s press 2. Skip: animations off, play 1... e5.',
      'Press 3. Animations on, play 2. Nf3: the black pawn goes back to e7 and slides to e5 again, with the knight.',
    ],
    scripted: 'Run drop and Run animations do the steps with exact timing.',
    lookFor: {
      stock: 'Drop: the result line says the bishop on d4 is drawn on f5. Animations: the result line says the e-pawn went back to e7.',
      fixed: 'Drop: the bishop stands on d4. Animations: only the knight slides.',
    },
    fix: 'Branch fix/animation-timeout-cleanup, second commit c143557: both branches clear the moves and the waiting position. In the fixed build.',
    code: [
      'src/ChessboardProvider.tsx, position effect: the !showAnimations branch and the manual-drop branch return without setPositionDifferences({}) or setWaitingForAnimationPosition(null)',
      'src/Piece.tsx: the slide effect depends on [positionDifferences] only; src/Board.tsx renders a square\'s piece without a key',
    ],
    builds: STOCK_AND_FIXED,
  },
  {
    id: 'R1',
    slug: 'r1',
    summary:
      'Our bug, in PRs #242 and #243 before review: a canDragPiece that checks whose turn it is stops updating after the first move. After White moves, Black still cannot drag and White still can.',
    tryIt: ['Press Play 1. e4 under each board.', 'Try to drag a black pawn, or read the line under the board.'],
    see: {
      handlers: 'Black\'s pieces cannot be dragged, White\'s can.',
      handlersReviewed: 'Only Black can drag after 1. e4.',
    },
    title: 'A stable canDragPiece goes stale after a move (our regression)',
    status: 'Not on main: a regression in the handlers build before review.',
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
    fix: 'Branch perf/stable-callbacks-styles: 7b3b92b asks canDragPiece after every board render, in handlers-reviewed. opt had the same problem (counts P9), fixed in 5415da9 and 302a271 on perf/split-context-memo.',
    code: ['Fork 37e6c0c, src/ChessboardProvider.tsx: useCanDragPiece and the canDragPiece store'],
    builds: ['handlers', 'handlersReviewed'],
  },
  {
    id: 'R2',
    slug: 'r2',
    summary:
      'Our bug, in PRs #242 and #243 before review: with dragActivationDistance set to 0, tapping a piece on a phone counts as a drag and also as a click on its square. On main it counts only as a drag.',
    tryIt: [
      'On a phone: press Reset, then tap the white pawn on e2 with your finger.',
      'On a computer: press Tap e2 (pointer and touch events).',
    ],
    see: {
      optimized: 'Red line: a click on e2 after every tap.',
      optimizedReviewed: 'Green line: only the drag, as on main.',
      stock: 'Green line: only the drag.',
    },
    title: 'A touch on a piece also counts as a click (our regression)',
    status:
      'Not on main: a regression in opt and handlers before review. 302a271 fixed it only for touch events without pointer events; fb10874 fixes it for the order browsers use (pointerdown first). Confirmed on an Android phone: three finger taps on e2 gave three onSquareClick calls on opt and none on opt-reviewed and stock.',
    problem:
      'With dragActivationDistance: 0 a touch on a piece starts a drag at once. The stock board treats such a touch only as a drag: onPieceDrag and onPieceDrop fire, onSquareClick does not. In opt and handlers before review, the same touch also fires onSquareClick when it ends on the square it started on, so an app that moves by taps and by drags gets both.',
    cause:
      'opt replaced stock\'s isClickingOnMobile state with a drag counter: Square.tsx records it in a bubble-phase onTouchStart and fires onSquareClick at touchend if it did not change. dnd-kit starts the drag synchronously in the piece\'s own handler, which runs first, so the counter is recorded after the drag started and the touch passes as a tap. 302a271 moved it to onTouchStartCapture, but browsers send pointerdown before touchstart and dnd-kit\'s pointer sensor starts the drag in pointerdown. fb10874 records the counter in the capture phase of a touch pointerdown, before the piece\'s own handler, and in touchstart only when no pointerdown came first.',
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
        'Both scripted taps on e2 and a real phone: only the drag, no onSquareClick, as on stock. Before fb10874 the pointer and touch order still logged onSquareClick.',
      stock: 'Every tap on e2 is only a drag: onPieceDrag and onPieceDrop, no onSquareClick. onPieceClick never fires for a touch on any board: the square\'s touchend calls preventDefault, which cancels the click.',
    },
    fix: 'Branch perf/split-context-memo: fb10874 (pointerdown capture), on top of 302a271 (touchstart capture). In opt-reviewed and every later build.',
    code: [
      'Fork 0826b8c, src/Square.tsx: onTouchStart records dragStarts; onTouchEnd compares it',
      'Fork fb10874, src/Square.tsx: onPointerDownCapture and onTouchStartCapture',
      'main, src/Square.tsx: isClickingOnMobile, reset by an effect when draggingPiece is set',
      'main, src/ChessboardProvider.tsx: RightClickCancelSensor (a PointerSensor) and TouchSensor without an activation constraint when dragActivationDistance is 0',
    ],
    builds: ['optimized', 'optimizedReviewed', 'stock'],
  },
];

export function bugById(id: string): Bug | undefined {
  return BUGS.find((bug) => bug.id === id);
}

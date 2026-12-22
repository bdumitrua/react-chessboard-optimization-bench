import type { CountScenario } from '../counts/scenarios.ts';
import type { BugId } from './catalog.ts';

/**
 * One row per finding of the first two review rounds of the fork's PRs #242 and #243 and of the fix branches, and per
 * fixed finding of the third and fourth (the fourth reviewed the one-PR alternative and the fix copies) and of a later check (R12, R13). "opt" and "handlers" are the PR builds as published (0826b8c, 37e6c0c); a commit that was
 * never packed has no live page.
 */
export type Finding = {
  id: string;
  /** What was wrong. */
  finding: string;
  /** Where it lived: main, the published PR builds, or only a local commit. */
  livedIn: string;
  /** The commit and branch that fix it, or why it stays. */
  fix: string;
  /** Where it is demonstrated, or "No demo" with the reason. */
  demo: string;
  /** The bug page that shows it, linked from the bugs index. */
  page?: BugId;
  /** Render count scenarios that show it. */
  scenarios?: CountScenario[];
};

export const FINDINGS: Finding[] = [
  {
    id: 'M1',
    finding: 'A custom squareRenderer re-rendered squares whose piece stayed: each FEN parse makes new piece objects, and opt passed them to the squares as props.',
    livedIn: 'opt and handlers. On main every square renders on every move anyway.',
    fix: '5415da9, perf/split-context-memo-reviewed: squares build the piece object from their own piece type.',
    demo: 'Counts P1.',
    scenarios: ['P1'],
  },
  {
    id: 'M2',
    finding: 'Square handlers read the piece from a live-state ref that the provider writes in a layout effect, after render, instead of reporting what the square shows.',
    livedIn: 'opt and handlers.',
    fix: '5415da9, perf/split-context-memo-reviewed: square handlers report the piece from their own props. The provider\'s drag handlers still read the ref.',
    demo: 'No demo: a user event runs after the commit, when the ref is already written, so no difference shows in this setup.',
  },
  {
    id: 'M3',
    finding: 'The arrows layer and spare pieces re-rendered on every move, and a new arrows array re-rendered every square.',
    livedIn: 'main, opt and handlers.',
    fix: '5415da9, perf/split-context-memo-reviewed: the live context is split into position, dragged piece and arrows; the arrows layer is memoized and spare pieces read only the dragged piece.',
    demo: 'Counts P3 (arrows layer and spare piece columns) and P4.',
    scenarios: ['P3', 'P4'],
  },
  {
    id: 'M4',
    finding: 'Ranks read as one character in slides and promotion detection (the same as B1).',
    livedIn: 'main.',
    fix: '707716e, fix/multi-digit-ranks.',
    demo: 'Page B1.',
    page: 'B1',
  },
  {
    id: 'B1',
    finding: 'Moves past rank 9 slide the wrong way, and promotions onto rank 10 or higher are not detected.',
    livedIn: 'main.',
    fix: '707716e, fix/multi-digit-ranks.',
    demo: 'Page B1.',
    page: 'B1',
  },
  {
    id: 'B2',
    finding: 'The castling-drop and promotion branches start a timeout without a cleanup, so a quick reply is undone for a moment.',
    livedIn: 'main.',
    fix: '315c101, fix/animation-timeout-cleanup.',
    demo: 'Page B2.',
    page: 'B2',
  },
  {
    id: 'B3',
    finding: 'onArrowsChange fires with [] on every left click, even with no arrows.',
    livedIn: 'main.',
    fix: 'b657cbc, fix/clear-arrows-only-when-present.',
    demo: 'Page B3; counts P7.',
    page: 'B3',
    scenarios: ['P7'],
  },
  {
    id: 'B4',
    finding: 'An equal object position runs the position effect again: it erases drawn arrows and, during a slide, jumps the moving piece to its target.',
    livedIn: 'main.',
    fix: '00fe5f8, fix/skip-unchanged-position.',
    demo: 'Page B4 (both symptoms); counts P8.',
    page: 'B4',
    scenarios: ['P8'],
  },
  {
    id: 'B5',
    finding: 'A drop with animations off leaves the manual-drop mark set, so the next move after turning animations on jumps.',
    livedIn: 'main.',
    fix: 'c3a2c57, fix/manual-drop-without-animation.',
    demo: 'Page B5.',
    page: 'B5',
  },
  {
    id: 'B8',
    finding: 'Castling by drag during the opponent\'s slide builds its intermediate board from the position before that move, so the move looks undone.',
    livedIn: 'main.',
    fix: 'c143557, fix/animation-timeout-cleanup.',
    demo: 'Page B8.',
    page: 'B8',
  },
  {
    id: 'B9',
    finding: 'A drop that onPieceDrop accepted but the app did not apply stays marked, and the next position is taken for it.',
    livedIn: 'main.',
    fix: 'a7d2e5b, fix/stale-manual-drop.',
    demo: 'Page B9.',
    page: 'B9',
  },
  {
    id: 'B10',
    finding: 'A position applied at once (a manual drop, or animations off) leaves a cut-short slide\'s moves and waiting position behind.',
    livedIn: 'main.',
    fix: 'c143557, fix/animation-timeout-cleanup.',
    demo: 'Page B10.',
    page: 'B10',
  },
  {
    id: 'B11',
    finding: 'A board id that is not a valid CSS name (a leading digit, as in a UUID, or a colon, as in useId() in React 19.0) made the slide\'s querySelector throw, which unmounts the app on the first animated move.',
    livedIn: 'main.',
    fix: '061e4e0, fix/square-lookup-by-id: the square is found with getElementById.',
    demo: 'Page B11.',
    page: 'B11',
  },
  {
    id: 'B12',
    finding: 'On macOS and Linux the right-click event comes when the button is pressed, before the arrow ends, so the mark that an arrow ended on a square stayed set and swallowed the next right-click on that square.',
    livedIn: 'main.',
    fix: '65f842b, fix/right-click-after-arrow: every mousedown on a square clears the mark, which is now a ref.',
    demo: 'Page B12.',
    page: 'B12',
  },
  {
    id: 'R1',
    finding: 'A stable canDragPiece that reads the side to move went stale: pieces asked it again only when their props or the function changed.',
    livedIn: 'opt and handlers.',
    fix: '5415da9 and 302a271, perf/split-context-memo-reviewed; b5cc295, perf/stable-callbacks-styles-reviewed.',
    demo: 'Page R1; counts P9 (drag check).',
    page: 'R1',
    scenarios: ['P9'],
  },
  {
    id: 'R2',
    finding: 'With dragActivationDistance 0, a touch on a piece also fired onSquareClick: the square recorded the drag counter after dnd-kit had started the drag.',
    livedIn: 'opt and handlers.',
    fix: '302a271 (touchstart capture) and e412fb1 (pointerdown capture, the order browsers use), perf/split-context-memo-reviewed.',
    demo: 'Page R2.',
    page: 'R2',
  },
  {
    id: 'R3',
    finding: 'stylesEqual treated { outline: undefined, borderRadius: \'4px\' } and { borderRadius: \'4px\', boxShadow: \'0 0 0 4px red\' } as equal: the key counts match, and previous.outline === next.outline is undefined === undefined because next has no outline. Such a style change was ignored.',
    livedIn: 'Only local commit b5cc295, never in a packed build.',
    fix: 'e12726c, perf/stable-callbacks-styles-reviewed: a key counts only if it is in next.',
    demo: 'No demo: no packed build has it.',
  },
  {
    id: 'R4',
    finding: 'The first version of fix/skip-unchanged-position returned early inside the position effect. React had already run the effect\'s cleanup, which cleared the running slide\'s timeout, so the slide never finished.',
    livedIn: 'Only local commit a538a22, never packed.',
    fix: '00fe5f8, fix/skip-unchanged-position: the render-time useSamePosition keeps the previous object, so the effect does not run at all.',
    demo: 'No demo: never packed.',
  },
  {
    id: 'R5',
    finding: 'The first check of fix/stale-manual-drop counted a drop when a piece of its colour stood on the target square. A drop applied together with a reply that captured there looked refused and slid back from before the drop, and an unrelated move onto the target square, such as castling onto g1 after a refused Ne2-g1, was taken for the drop.',
    livedIn: 'Local commit 9863e03 (the earlier version of a7d2e5b), in the fixed build before the third round.',
    fix: 'a7d2e5b, fix/stale-manual-drop: a drop counts only when its piece has left the source square and a piece stands on the target square.',
    demo: 'No demo: page B9 shows the refused drop, which both checks handle.',
  },
  {
    id: 'R6',
    finding: 'With dragActivationDistance 0, a stylus (an Apple Pencil sends touch events too) or a second finger on the same square could still turn a drag into onSquareClick: the pointerdown capture read the counter only for touch pointers, and every finger overwrote it.',
    livedIn: 'opt and handlers, and local commit fb10874 (the earlier version of e412fb1) in opt-reviewed, handlers-reviewed and fixed before the third round.',
    fix: 'e412fb1, perf/split-context-memo-reviewed: the counter is read for a primary touch or pen pointer.',
    demo: 'No demo: it needs a stylus or two fingers; page R2 shows the touch case.',
  },
  {
    id: 'R7',
    finding: 'fix/stale-manual-drop still counted a piece put back on its own square, with onPieceDrop returning true, as shown when the next move captured on that square, so the capture jumped instead of sliding.',
    livedIn: '8928614, fix/stale-manual-drop, in the fixed build before the fourth round, and its copy 40ea7fc on fix/stale-manual-drop-min.',
    fix: 'a7d2e5b, fix/stale-manual-drop, and 0fd1ccd, fix/stale-manual-drop-min: a drop onto its own square never counts.',
    demo: 'No demo: page B9 refuses a drop back onto the same square, as most apps do.',
  },
  {
    id: 'R8',
    finding: 'Inside ChessboardProvider, a render of <Chessboard /> without a provider render did not ask canDragPiece again, so a stable predicate that reads a ref, such as a lock, stayed stale until the provider rendered. On main such a render reached every piece.',
    livedIn: 'handlers-reviewed (e12726c, perf/stable-callbacks-styles-reviewed) and simple before the fourth round (1da6528).',
    fix: '968e386, perf/board-renders-min: Chessboard makes the pieces ask again after each of its renders. Not fixed in perf/stable-callbacks-styles-reviewed.',
    demo: 'No demo: it needs a component inside ChessboardProvider that renders <Chessboard /> on its own state, which no page or count scenario has.',
  },
  {
    id: 'R9',
    finding: 'The one-PR alternative compared options part by part with no depth limit, so app data kept in an arrow with a cycle in it overflowed the stack during render and unmounted the board.',
    livedIn: 'simple before the fourth round (1da6528).',
    fix: '968e386, perf/board-renders-min: values below an option\'s entries (a square\'s style, an arrow, a piece) are compared by identity.',
    demo: 'No demo: it needs app data with a cycle inside an arrow.',
  },
  {
    id: 'R10',
    finding: 'fix/skip-unchanged-position-min compared object positions through JSON.stringify: the same pieces in another key order counted as a change, a BigInt in a piece threw during render, and a piece\'s own toJSON could hide a promotion. A FEN that changed only its move counters or en passant square still ran the position effect, as on main.',
    livedIn: 'Local commit b7152f0, never packed. The FEN case is also on main and in 00fe5f8, fix/skip-unchanged-position.',
    fix: '3f7e811, fix/skip-unchanged-position-min: the key is the sorted squares with their piece types, or the FEN\'s placement field. 00fe5f8 still runs the effect for such a FEN.',
    demo: 'No demo: the fix copies are in no packed build.',
  },
  {
    id: 'R11',
    finding: 'fix/animation-timeout-cleanup-min cleared positionDifferences with a new empty object on every manual drop and on every position with animations off, so on main every piece rendered once more.',
    livedIn: 'Local commit f222521, never packed.',
    fix: '80659a6, fix/animation-timeout-cleanup-min: an empty object is kept, as noPositionDifferences does in the original branch.',
    demo: 'No demo: never packed.',
  },
  {
    id: 'R12',
    finding: 'A canDragPiece answer was used as returned instead of as true or false. A function that returns a new object each time, such as a match() result or an async function, made React re-render until it threw (error 185), which unmounted the board. In handlers and handlers-reviewed, undefined or null also allowed the drag; main forbids it.',
    livedIn: 'handlers, and handlers-reviewed (e12726c), simple and fixed before this fix.',
    fix: '8ac3289, perf/stable-callbacks-styles-reviewed, and 968e386, perf/board-renders-min: the answer is turned into true or false.',
    demo: 'No demo: it needs a canDragPiece that does not return a boolean, which the types forbid.',
  },
  {
    id: 'R13',
    finding: 'fix/skip-unchanged-position-min read the piece type of every key in an object position, so a square set to undefined, such as { e2: undefined, e4: { pieceType: \'wP\' } }, threw during render. main renders such a position with animations off.',
    livedIn: 'Local commit 86525ee (the earlier version of 3f7e811), in the fixed build before this fix.',
    fix: '3f7e811, fix/skip-unchanged-position-min: a square without a piece is allowed.',
    demo: 'No demo: it needs a position with an undefined square, which the types forbid.',
  },
  {
    id: 'P5',
    finding: 'Inline style objects (board, square, light, dark and notation styles) re-rendered every square on each parent render.',
    livedIn: 'main, opt, handlers and opt-reviewed.',
    fix: 'b5cc295, perf/stable-callbacks-styles-reviewed: a style with the same keys and values keeps the previous object.',
    demo: 'Counts P5; the fork\'s Render Counts story S7.',
    scenarios: ['P5'],
  },
  {
    id: 'P6',
    finding: 'Hovering the same square while drawing an arrow set new state on every mouseover.',
    livedIn: 'main, opt and handlers.',
    fix: '5415da9, perf/split-context-memo-reviewed.',
    demo: 'Counts P6.',
    scenarios: ['P6'],
  },
  {
    id: 'P9',
    finding: 'With a turn-based canDragPiece, a piece whose drag answer changed rendered its image again, so every piece image was redrawn on each move.',
    livedIn: 'Local commit b5cc295. main and opt-reviewed redraw piece images for their own reasons.',
    fix: 'e12726c, perf/stable-callbacks-styles-reviewed: a piece keeps its image element while only its cursor or slide style changes.',
    demo: 'Counts P9, Piece images column: handlers-reviewed should draw almost none.',
    scenarios: ['P9'],
  },
  {
    id: 'P12',
    finding: 'A squareStyles object rebuilt inline with equal content re-rendered every square (main, opt) or the styled squares (handlers) on each parent render.',
    livedIn: 'main, opt, handlers and opt-reviewed.',
    fix: 'e12726c, perf/stable-callbacks-styles-reviewed: entries with equal styles keep their previous objects.',
    demo: 'Counts P12.',
    scenarios: ['P12'],
  },
  {
    id: 'P13',
    finding: 'canDragPiece was asked again only on position changes, so a stable predicate that reads other state, such as a lock, stayed stale.',
    livedIn: 'Local commit 5415da9 (asked on position changes only). opt and handlers never asked again at all.',
    fix: '302a271, perf/split-context-memo-reviewed, and b5cc295, perf/stable-callbacks-styles-reviewed: pieces ask on every board render.',
    demo: 'Counts P13: fails on opt and handlers; 5415da9 was never packed.',
    scenarios: ['P13'],
  },
  {
    id: 'D1',
    finding: 'Docs and the fork\'s Render Counts story: when squares, pieces and canDragPiece are checked again, that board-wide options also redraw squares and pieces, and S4\'s highlight missing from the story.',
    livedIn: 'The fork\'s docs and stories.',
    fix: '5415da9 and 302a271, perf/split-context-memo-reviewed; b5cc295, perf/stable-callbacks-styles-reviewed (stories S6 and S7 added).',
    demo: 'No demo: documentation and story changes.',
  },
  {
    id: 'D2',
    finding: 'Once piece images were kept, the pieces docs still said a piece is drawn again when a board-wide option or the pieces object changes, and the Render Counts story\'s Piece renders column counted piece images.',
    livedIn: 'Local commit 26bc273 (the earlier version of e12726c): the fork\'s docs and story.',
    fix: 'e12726c, perf/stable-callbacks-styles-reviewed: the docs say when an image is drawn again, and the column is named Piece image renders.',
    demo: 'No demo: documentation and story text.',
  },
  {
    id: 'D3',
    finding: 'The one-PR alternative\'s docs said a square calls squareRenderer again when any board-wide option changes, and its commit message said new handler functions re-render nothing; they re-render the board and the drag overlay.',
    livedIn: 'simple before the fourth round (1da6528): the fork\'s docs and commit message.',
    fix: '968e386, perf/board-renders-min: the docs name the options, and the message says no squares or pieces.',
    demo: 'No demo: documentation and commit text.',
  },
];

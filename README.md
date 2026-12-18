# React Chessboard Performance

Compare react-chessboard 5.12.4 with two successive performance changes from the fork, before and after review, and with a smaller one-branch alternative to both. The browser benchmark times scenarios on 8×8 and 16×16 boards. The render counts page counts which of the board's components render in each step. The bug pages show bugs found in react-chessboard while reviewing, each with a stock board and a fixed board side by side, and two of our own regressions with the builds before and after review; the bugs index also lists every review finding. Two Storybooks run the same React Profiler story against stock and the fork with both changes.

## Builds

| Package alias | Source | Commit | Changes |
| --- | --- | --- | --- |
| `react-chessboard-stock` | [npm, react-chessboard 5.12.4](https://www.npmjs.com/package/react-chessboard/v/5.12.4) | [`aeba55e` (v5.12.4)](https://github.com/Clariity/react-chessboard/tree/v5.12.4) | Published baseline, the same code as the fork's `main` |
| `react-chessboard-opt` | Fork, PR #242 before review | [`0826b8c`](https://github.com/bdumitrua/react-chessboard/commit/0826b8c) | Splits board context and memoizes squares |
| `react-chessboard-handlers` | Fork, PR #243 before review | [`37e6c0c`](https://github.com/bdumitrua/react-chessboard/commit/37e6c0c) | Also stabilizes callbacks and updates styles only on affected squares |
| `react-chessboard-opt-reviewed` | Fork, PR #242 after three review rounds | [`e412fb1`](https://github.com/bdumitrua/react-chessboard/commit/e412fb1) | The split context change after review, branch `perf/split-context-memo` |
| `react-chessboard-handlers-reviewed` | Fork, PR #243 after three review rounds | [`e12726c`](https://github.com/bdumitrua/react-chessboard/commit/e12726c) | Both changes after review, branch `perf/stable-callbacks-styles` (includes #242) |
| `react-chessboard-simple` | Fork, branch `perf/board-renders-min` | [`93fbcbc`](https://github.com/bdumitrua/react-chessboard/commit/93fbcbc) | A smaller alternative to both changes in one branch, to compare with `handlers-reviewed`: the board context is structurally shared, squares and pieces read display options and a store for handlers and drag permission, and the board passes each square its own data as props |
| `react-chessboard-fixed` | Fork, integration branch `local-min` | [`4807f41`](https://github.com/bdumitrua/react-chessboard/commit/4807f41) | The one-PR alternative (`perf/board-renders-min`) plus the shorter copy of every fix branch: `fix/multi-digit-ranks-min`, `fix/animation-timeout-cleanup-min`, `fix/clear-arrows-only-when-present-min`, `fix/skip-unchanged-position-min`, `fix/manual-drop-without-animation-min`, `fix/stale-manual-drop-min`, `fix/square-lookup-by-id-min`, and `fix/right-click-after-arrow` |

The pages read the build list from `src/builds.ts`, which holds each build's alias, label and commit.

## Run

Use Node.js 22 or newer. Install dependencies from the lockfile, build the app and both Storybooks, then serve `dist`.

```sh
npm ci
npm run build && npm run preview
```

Open the URL printed by Vite (usually http://localhost:4173). The landing page links to the browser benchmark, the render counts page, the bug pages, Stock Storybook and Optimized Storybook. In either Storybook, open **Performance → Render Counts** and click a scenario to populate its row.

Use the production build for all performance comparisons. For development, `npm run dev` serves the app. `npm run storybook:stock` and `npm run storybook:optimized` serve Storybook on ports 6007 and 6006, respectively.

## Scenarios

| Scenario | Where | Input |
| --- | --- | --- |
| S1 | Benchmark, counts, Storybooks | Replay the first 60 plies of Kasparov vs. Topalov (1999), one position per step. |
| S2 | Benchmark, counts, Storybooks | Update the parent counter 100 times with the same board options object. |
| S3 | Benchmark, counts, Storybooks | Update the parent counter 100 times with a fresh options object and fresh callbacks with identical behavior. |
| S4 | Benchmark, counts, Storybooks | Move a highlight across 50 squares using `squareStyles`. |
| S5 | Benchmark, Storybooks | Drag the e2 pawn ten times through e3, d3, c3, c4, and d4 to e4. The board returns to its starting position between drags. |
| P1 | Counts | S1 with `squareRenderer` set to one module-level function. Each FEN parse makes new piece objects, so occupied squares may render on every move. |
| P2 | Counts | 100 parent updates with a new `squareRenderer` function on every render, as in the library's SquareRenderer story. Every square renders again by design; the run records the cost. |
| P3 | Counts | S1 with three controlled `arrows` from a module-level array and a row of six white spare pieces under the board, inside the same `ChessboardProvider`. Shows the arrows layer and spare piece renders per move. |
| P4 | Counts | 100 parent updates with a new `arrows` array and a new `arrowOptions` object on every render, as in the library's AnalysisBoard story. |
| P5 | Counts | 100 parent updates with new `boardStyle`, `squareStyle`, `lightSquareStyle`, `darkSquareStyle` and notation style objects on every render, as in the library's 3DBoard story. |
| P6 | Counts | Draw an arrow with the right button from a1 to a8. On each square the scripted pointer sends `mouseover` from the piece and the rank number before the square itself; each bubbles to the square's handler. |
| P7 | Counts | 20 left clicks on empty squares with the default `clearArrowsOnClick: true` and no arrows. |
| P8 | Counts | 100 parent updates with an object `position` created on every render with the same content. |
| P9 | Counts | S1 with a `canDragPiece` made once (as with `useCallback`) that reads `game.turn()` from a chess.js game in a ref. After each ply the run checks that exactly the side to move can drag. Expected to fail on `opt` and `handlers` before review. The Piece images column shows the cost of asking: a piece whose answer changed renders again, which is every piece on each move. `handlers-reviewed` keeps a piece's image element when only its cursor changes (e12726c), so it should draw almost no piece images, only those of the pieces that moved; `stock` and `opt-reviewed` redraw every piece image on each move. |
| P10 | Counts | S1 with the default `showAnimations: true` and 300 ms slides. Each step waits 350 ms for the slide's timeout. |
| P11 | Counts | S5's ten drags with per-component counts, so the drag and drop wrappers that dnd-kit re-renders show separately from squares and pieces. |
| P12 | Counts | 100 parent updates with an inline `squareStyles` of ten entries (three highlights, six move dots and a hover outline) rebuilt with equal content on each update. Expected: `handlers-reviewed` and `fixed` render no squares, `handlers` re-renders the ten styled squares on every update, and `stock`, `opt` and `opt-reviewed` every square. |
| P13 | Counts | 100 parent updates with a `canDragPiece` made once that reads a lock from a ref. The lock flips every 10 updates without a position change, and after each flip the run checks that every piece's `aria-disabled` matches the lock. Expected to pass on `stock`, `opt-reviewed`, `handlers-reviewed` and `fixed`, and to fail on `opt` and `handlers` in 5 of 10 checks (every flip to locked). |

The 8×8 browser benchmark runs S1 through S5 across all six builds except `fixed` by default; uncheck builds to make a run shorter. The 16×16 benchmark compares `stock`, `handlers` and `handlers-reviewed` by default to show how costs scale with the number of squares. S1 replays the game in the a1-h8 quadrant while the other three keep the start position, so each move changes one piece as on 8×8. S4 visits all 16 ranks and files, and S2, S3, and S5 keep the same scripted inputs.

The browser benchmark runs each scenario three times per build. It rotates the build order on each repeat and pools the step times from the three repeats. A finished scenario replaces only its own rows, so you can rerun one scenario and keep the rest. 8×8 and 16×16 results are kept in separate tables. **Copy report** copies the results of both board sizes as Markdown and JSON. It contains no browser or device details; add whatever you want to share by hand.

The render counts page runs each chosen scenario once per chosen build: the counts depend on the code, not on the device. It compares `stock`, `opt`, `handlers`, `opt-reviewed`, `handlers-reviewed` and `simple` by default and can add `fixed`. `simple` should match `handlers-reviewed` in the squares, pieces and piece images columns. P10 waits for every slide, so it takes the longest. A rerun replaces only its own rows, and **Copy report** copies the table as Markdown and JSON. The Drag check column shows P9's and P13's checks as "pass (N checks)" or "FAIL x of N" with the first failure. Under the run setup, each scenario opens to say what it measures, why the builds differ, what to look for in the table and which build fixes it; those texts live in `src/counts/scenarios.ts`.

## Measurements

- **Work time** measures from the scripted input to the next posted task. It captures synchronous work and follow-up tasks queued before the timing marker. The table shows the median, the nearest-rank 95th percentile (p95), and the maximum.
- **Frame time** measures the whole frame, from input through the next browser rendering update. It includes React render and commit, browser style, layout, paint, and waiting for the frame. The table shows the median.
- **Long frames** counts browser-reported animation frames longer than 50 ms that overlap the trials. Browsers without Long Animation Frames API support show N/A.
- **Profiler commits and actual duration** describe React rendering in the profiled subtree. The count is the number of commits that reported a render, and `actualDuration` sums the time React spent rendering for those commits. It excludes the commit phase, style, layout, and paint. For S5 the story also shows the largest number of square renders observed in one crossing. The render counts page reports the same two values; it uses React's profiling build so they work in production.
- **Renders per component** (render counts page) count, for each step, the components that rendered: squares, pieces, piece images, drag wrappers (`Draggable`), drop wrappers (`Droppable`), the arrows layer, spare pieces, and everything else in the board. A commit that renders two squares and one that renders 64 now read differently. Each cell shows the total for the run and, in parentheses, the most in one step. A step is one move, parent update, click, mouse event or drag movement, plus the renders its effects cause in the next two frames.

How the counts are made: an inline script in `counts/index.html` installs a minimal `__REACT_DEVTOOLS_GLOBAL_HOOK__` before React loads (or wraps the one React DevTools installed). React DOM reports every commit to it. After each commit the page walks the parts of the fiber tree that the commit changed, as React DevTools and react-scan do, and counts components with React's PerformedWork flag. A subtree the commit did not reach keeps its old child fibers, so the walk skips it. The packed archives keep component names, but Vite's production build renames them, so names are not used. Each component is identified by the element it renders itself: `data-square` for a square, `data-piece` for a piece, the SVG inside a piece for its image, dnd-kit's `aria-roledescription="draggable"` for a drag wrapper, the element around a square for a drop wrapper, the SVG directly inside the board for the arrows layer, and anything inside the spare piece row for spare pieces. Only components inside the page's counting wrapper are counted, so the page's own components never are.

Measurements depend on the device, browser, refresh rate, CPU load, and thermal state. Compare builds within one run under the same settings. Close other tabs and keep the benchmark tab visible. To approximate a slower device, use 4× or 6× CPU throttling in Chrome DevTools and use the same setting for each build.

## Bug pages

The bugs index (`bugs/`) lists the bugs on `main` from the most to the least severe, then our own regressions, and every review finding. Each page starts with what goes wrong in plain words, how severe it is and why, the shortest way to see it and one line per board. Buttons at the top run the page's script on every board in turn. The boards sit side by side (one above the other on a narrow screen), each labeled with its build and commit; under each board a result line states what the board did, and a log shows callbacks and what the board drew, with times since the step started. "Position" lines list the squares the pieces moved between, and "Drawn" lines list where an animation sent a piece when that differs. The cause, exact steps by hand, what to look for, the fix and the code are in a Details block at the end of the page. Where a page slows moves down from the default 0.3 s so they can be followed, it says so. In every page with an opponent, you play White: Black's moves come from the page's buttons, and black pieces cannot be dragged.

| Bug | Severity | Page | Boards | What is wrong |
| --- | --- | --- | --- | --- |
| B4 | high | `bugs/b4/` | stock, fixed | An app that builds the position object while rendering passes a new object with the same pieces on every render (here a clock ticking every 0.1 s). The board takes each one for a move: it erases the drawn arrows and cuts an animating move short. A FEN string does not have the problem. Fixed in `fix/skip-unchanged-position-min`. |
| B11 | high | `bugs/b11/` | stock, fixed | A board id that is not a valid CSS name (a UUID that starts with a digit, or the colons of `useId()` in React 19.0) makes the slide's `querySelector` throw on the first animated move, which unmounts the app. Fixed in `fix/square-lookup-by-id-min`. |
| B2 | medium | `bugs/b2/` | stock, fixed | The castling drop and promotion branches of the position effect start a timeout without a cleanup; an instant reply is undone by the old timeout, then shown again. Shown at normal speed and in slow motion. Fixed in `fix/animation-timeout-cleanup-min`. |
| B9 | medium | `bugs/b9/` | stock, fixed | `onPieceDrop` returns true but the app does not apply the move: the next position is taken for that drop, so a single move shows without an animation and castling shows the refused piece on its target. Fixed in `fix/stale-manual-drop-min`. |
| B10 | medium | `bugs/b10/` | stock, fixed | A position applied at once during an animation (a manual drop, or animations off) leaves the animation's state behind: a bishop dropped on the square a moving knight left is drawn on the knight's target, and a move already shown plays again. Fixed in `fix/animation-timeout-cleanup-min` (80659a6). |
| B8 | low | `bugs/b8/` | stock, fixed | Castling by drag while the opponent's move still animates builds the castling board from the position before that move, so the move looks undone (a captured piece reappears) until the castling ends. Fixed in `fix/animation-timeout-cleanup-min` (80659a6). |
| B5 | low | `bugs/b5/` | stock, fixed | After a drop with animations off, the manual-drop mark stays set, so the next move after turning animations on does not animate. Fixed in `fix/manual-drop-without-animation-min`. |
| B12 | low | `bugs/b12/` | stock, fixed | On macOS and Linux the right-click event comes when the button is pressed, so the mark left by an arrow on its end square stays set and swallows the next right-click there. Fixed in `fix/right-click-after-arrow`. |
| B3 | low | `bugs/b3/` | stock, fixed | `onArrowsChange` fires with `[]` on every left mousedown, even with no arrows. A click still clears drawn arrows on both boards. Fixed in `fix/clear-arrows-only-when-present-min`. |
| B1 | low | `bugs/b1/` | stock, fixed | On boards with more than 9 ranks, animations and promotion detection read one character of the rank: a9 to a10 slides toward a1, and a promotion onto rank 10 is not detected. Fixed in `fix/multi-digit-ranks-min`. |
| R1 | | `bugs/r1/` | handlers, handlers-reviewed | Our regression, not on `main`: a stable turn-based `canDragPiece` keeps its first answers, so after White moves Black cannot drag. |
| R2 | | `bugs/r2/` | opt, opt-reviewed, simple, stock | Our regression, not on `main`: with `dragActivationDistance: 0`, a touch on a piece also fires `onSquareClick` in `opt` and `handlers`. Fixed in 302a271 for touch events alone and in e412fb1 for `pointerdown` before `touchstart`, the order browsers use. Confirmed on an Android phone. |

Three bugs found on `main` have no page: flipping the board during an animation cuts it short, `canDragPiece` and `onPieceDrag` describe a spare piece's square differently, and an `onPieceDrag` or `onPieceDrop` replaced without a position change is not called until the position or the dragged piece changes. Only the last is fixed: PRs #242 and #243 already call the latest callbacks, and `perf/board-renders-min` (93fbcbc) lists them as dependencies of its drag handlers.

The page texts and steps live in `src/bugs/catalog.ts`, the positions the pages play in `src/bugs/positions.ts`, and each board's script in `src/bugs/demos/`. A new bug page also needs its folder in `bugs/` and its slug in `vite.config.ts`.

## Review findings

One row per finding of the first two review rounds of PRs #242 and #243 and of the fix branches, and per fixed finding of the third and fourth (the fourth reviewed the one-PR alternative and the fix copies), with where it lived, the commit and branch that fix it, and where it is demonstrated. `opt` and `handlers` are the PR builds as published (0826b8c, 37e6c0c). A finding that only lived in a local commit that was never packed has no live page. The same list is on the bugs index page and in `src/bugs/findings.ts`; a test checks that every row there is in this table.

| ID | Finding | Lived in | Fix | Demo |
| --- | --- | --- | --- | --- |
| M1 | A custom squareRenderer re-rendered squares whose piece stayed: each FEN parse makes new piece objects, and opt passed them to the squares as props. | opt and handlers. On main every square renders on every move anyway. | 5415da9, perf/split-context-memo: squares build the piece object from their own piece type. | Counts P1. |
| M2 | Square handlers read the piece from a live-state ref that the provider writes in a layout effect, after render, instead of reporting what the square shows. | opt and handlers. | 5415da9, perf/split-context-memo: square handlers report the piece from their own props. The provider's drag handlers still read the ref. | No demo: a user event runs after the commit, when the ref is already written, so no difference shows in this setup. |
| M3 | The arrows layer and spare pieces re-rendered on every move, and a new arrows array re-rendered every square. | main, opt and handlers. | 5415da9, perf/split-context-memo: the live context is split into position, dragged piece and arrows; the arrows layer is memoized and spare pieces read only the dragged piece. | Counts P3 (arrows layer and spare piece columns) and P4. |
| M4 | Ranks read as one character in slides and promotion detection (the same as B1). | main. | 707716e, fix/multi-digit-ranks. | Page B1. |
| B1 | Moves past rank 9 slide the wrong way, and promotions onto rank 10 or higher are not detected. | main. | 707716e, fix/multi-digit-ranks. | Page B1. |
| B2 | The castling-drop and promotion branches start a timeout without a cleanup, so a quick reply is undone for a moment. | main. | 315c101, fix/animation-timeout-cleanup. | Page B2. |
| B3 | onArrowsChange fires with [] on every left click, even with no arrows. | main. | b657cbc, fix/clear-arrows-only-when-present. | Page B3; counts P7. |
| B4 | An equal object position runs the position effect again: it erases drawn arrows and, during a slide, jumps the moving piece to its target. | main. | 00fe5f8, fix/skip-unchanged-position. | Page B4 (both symptoms); counts P8. |
| B5 | A drop with animations off leaves the manual-drop mark set, so the next move after turning animations on jumps. | main. | c3a2c57, fix/manual-drop-without-animation. | Page B5. |
| B8 | Castling by drag during the opponent's slide builds its intermediate board from the position before that move, so the move looks undone. | main. | c143557, fix/animation-timeout-cleanup. | Page B8. |
| B9 | A drop that onPieceDrop accepted but the app did not apply stays marked, and the next position is taken for it. | main. | a7d2e5b, fix/stale-manual-drop. | Page B9. |
| B10 | A position applied at once (a manual drop, or animations off) leaves a cut-short slide's moves and waiting position behind. | main. | c143557, fix/animation-timeout-cleanup. | Page B10. |
| B11 | A board id that is not a valid CSS name (a leading digit, as in a UUID, or a colon, as in useId() in React 19.0) made the slide's querySelector throw, which unmounts the app on the first animated move. | main. | 061e4e0, fix/square-lookup-by-id: the square is found with getElementById. | Page B11. |
| B12 | On macOS and Linux the right-click event comes when the button is pressed, before the arrow ends, so the mark that an arrow ended on a square stayed set and swallowed the next right-click on that square. | main. | 65f842b, fix/right-click-after-arrow: every mousedown on a square clears the mark, which is now a ref. | Page B12. |
| R1 | A stable canDragPiece that reads the side to move went stale: pieces asked it again only when their props or the function changed. | opt and handlers. | 5415da9 and 302a271, perf/split-context-memo; b5cc295, perf/stable-callbacks-styles. | Page R1; counts P9 (drag check). |
| R2 | With dragActivationDistance 0, a touch on a piece also fired onSquareClick: the square recorded the drag counter after dnd-kit had started the drag. | opt and handlers. | 302a271 (touchstart capture) and e412fb1 (pointerdown capture, the order browsers use), perf/split-context-memo. | Page R2. |
| R3 | stylesEqual treated { outline: undefined, borderRadius: '4px' } and { borderRadius: '4px', boxShadow: '0 0 0 4px red' } as equal: the key counts match, and previous.outline === next.outline is undefined === undefined because next has no outline. Such a style change was ignored. | Only local commit b5cc295, never in a packed build. | e12726c, perf/stable-callbacks-styles: a key counts only if it is in next. | No demo: no packed build has it. |
| R4 | The first version of fix/skip-unchanged-position returned early inside the position effect. React had already run the effect's cleanup, which cleared the running slide's timeout, so the slide never finished. | Only local commit a538a22, never packed. | 00fe5f8, fix/skip-unchanged-position: the render-time useSamePosition keeps the previous object, so the effect does not run at all. | No demo: never packed. |
| R5 | The first check of fix/stale-manual-drop counted a drop when a piece of its colour stood on the target square. A drop applied together with a reply that captured there looked refused and slid back from before the drop, and an unrelated move onto the target square, such as castling onto g1 after a refused Ne2-g1, was taken for the drop. | Local commit 9863e03 (the earlier version of a7d2e5b), in the fixed build before the third round. | a7d2e5b, fix/stale-manual-drop: a drop counts only when its piece has left the source square and a piece stands on the target square. | No demo: page B9 shows the refused drop, which both checks handle. |
| R6 | With dragActivationDistance 0, a stylus (an Apple Pencil sends touch events too) or a second finger on the same square could still turn a drag into onSquareClick: the pointerdown capture read the counter only for touch pointers, and every finger overwrote it. | opt and handlers, and local commit fb10874 (the earlier version of e412fb1) in opt-reviewed, handlers-reviewed and fixed before the third round. | e412fb1, perf/split-context-memo: the counter is read for a primary touch or pen pointer. | No demo: it needs a stylus or two fingers; page R2 shows the touch case. |
| R7 | fix/stale-manual-drop still counted a piece put back on its own square, with onPieceDrop returning true, as shown when the next move captured on that square, so the capture jumped instead of sliding. | 8928614, fix/stale-manual-drop, in the fixed build before the fourth round, and its copy 40ea7fc on fix/stale-manual-drop-min. | a7d2e5b, fix/stale-manual-drop, and 0fd1ccd, fix/stale-manual-drop-min: a drop onto its own square never counts. | No demo: page B9 refuses a drop back onto the same square, as most apps do. |
| R8 | Inside ChessboardProvider, a render of <Chessboard /> without a provider render did not ask canDragPiece again, so a stable predicate that reads a ref, such as a lock, stayed stale until the provider rendered. On main such a render reached every piece. | handlers-reviewed (e12726c, perf/stable-callbacks-styles) and simple before the fourth round (1da6528). | 93fbcbc, perf/board-renders-min: Chessboard makes the pieces ask again after each of its renders. Not fixed in perf/stable-callbacks-styles. | No demo: it needs a component inside ChessboardProvider that renders <Chessboard /> on its own state, which no page or count scenario has. |
| R9 | The one-PR alternative compared options part by part with no depth limit, so app data kept in an arrow with a cycle in it overflowed the stack during render and unmounted the board. | simple before the fourth round (1da6528). | 93fbcbc, perf/board-renders-min: values below an option's entries (a square's style, an arrow, a piece) are compared by identity. | No demo: it needs app data with a cycle inside an arrow. |
| R10 | fix/skip-unchanged-position-min compared object positions through JSON.stringify: the same pieces in another key order counted as a change, a BigInt in a piece threw during render, and a piece's own toJSON could hide a promotion. A FEN that changed only its move counters or en passant square still ran the position effect, as on main. | Local commit b7152f0, never packed. The FEN case is also on main and in 00fe5f8, fix/skip-unchanged-position. | 86525ee, fix/skip-unchanged-position-min: the key is the sorted squares with their piece types, or the FEN's placement field. 00fe5f8 still runs the effect for such a FEN. | No demo: the fix copies are in no packed build. |
| R11 | fix/animation-timeout-cleanup-min cleared positionDifferences with a new empty object on every manual drop and on every position with animations off, so on main every piece rendered once more. | Local commit f222521, never packed. | 80659a6, fix/animation-timeout-cleanup-min: an empty object is kept, as noPositionDifferences does in the original branch. | No demo: never packed. |
| P5 | Inline style objects (board, square, light, dark and notation styles) re-rendered every square on each parent render. | main, opt, handlers and opt-reviewed. | b5cc295, perf/stable-callbacks-styles: a style with the same keys and values keeps the previous object. | Counts P5; the fork's Render Counts story S7. |
| P6 | Hovering the same square while drawing an arrow set new state on every mouseover. | main, opt and handlers. | 5415da9, perf/split-context-memo. | Counts P6. |
| P9 | With a turn-based canDragPiece, a piece whose drag answer changed rendered its image again, so every piece image was redrawn on each move. | Local commit b5cc295. main and opt-reviewed redraw piece images for their own reasons. | e12726c, perf/stable-callbacks-styles: a piece keeps its image element while only its cursor or slide style changes. | Counts P9, Piece images column: handlers-reviewed should draw almost none. |
| P12 | A squareStyles object rebuilt inline with equal content re-rendered every square (main, opt) or the styled squares (handlers) on each parent render. | main, opt, handlers and opt-reviewed. | e12726c, perf/stable-callbacks-styles: entries with equal styles keep their previous objects. | Counts P12. |
| P13 | canDragPiece was asked again only on position changes, so a stable predicate that reads other state, such as a lock, stayed stale. | Local commit 5415da9 (asked on position changes only). opt and handlers never asked again at all. | 302a271, perf/split-context-memo, and b5cc295, perf/stable-callbacks-styles: pieces ask on every board render. | Counts P13: fails on opt and handlers; 5415da9 was never packed. |
| D1 | Docs and the fork's Render Counts story: when squares, pieces and canDragPiece are checked again, that board-wide options also redraw squares and pieces, and S4's highlight missing from the story. | The fork's docs and stories. | 5415da9 and 302a271, perf/split-context-memo; b5cc295, perf/stable-callbacks-styles (stories S6 and S7 added). | No demo: documentation and story changes. |
| D2 | Once piece images were kept, the pieces docs still said a piece is drawn again when a board-wide option or the pieces object changes, and the Render Counts story's Piece renders column counted piece images. | Local commit 26bc273 (the earlier version of e12726c): the fork's docs and story. | e12726c, perf/stable-callbacks-styles: the docs say when an image is drawn again, and the column is named Piece image renders. | No demo: documentation and story text. |
| D3 | The one-PR alternative's docs said a square calls squareRenderer again when any board-wide option changes, and its commit message said new handler functions re-render nothing; they re-render the board and the drag overlay. | simple before the fourth round (1da6528): the fork's docs and commit message. | 93fbcbc, perf/board-renders-min: the docs name the options, and the message says no squares or pieces. | No demo: documentation and commit text. |

## Rebuild the fork archives

The pack script uses a temporary clone of a local fork containing the requested commit, or clones the fork from GitHub. By default it looks for a sibling checkout named `react-chessboard`. Set `REACT_CHESSBOARD_FORK` to use a different local checkout. The script uses the fork's pinned pnpm via Corepack, builds from its frozen lockfile, runs `npm pack`, and writes the archive to `vendor/`.

```sh
scripts/pack-fork.sh 0826b8c react-chessboard-opt
scripts/pack-fork.sh 37e6c0c react-chessboard-handlers
scripts/pack-fork.sh e412fb1 react-chessboard-opt-reviewed
scripts/pack-fork.sh e12726c react-chessboard-handlers-reviewed
scripts/pack-fork.sh 93fbcbc react-chessboard-simple
scripts/pack-fork.sh 4807f41 react-chessboard-fixed
```

After regenerating archives, refresh the installed copies and lockfile entries before building again, and put the commits in the Builds table above and in `src/builds.ts`.

```sh
npm update react-chessboard-opt react-chessboard-handlers react-chessboard-opt-reviewed react-chessboard-handlers-reviewed react-chessboard-simple react-chessboard-fixed
```

## Source

The Render Counts story is adapted from the react-chessboard fork. See the [react-chessboard MIT license](LICENSE-react-chessboard).

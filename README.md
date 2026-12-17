# React Chessboard Performance

Compare react-chessboard 5.12.4 with two successive performance changes from the fork, before and after review. The browser benchmark times scenarios on 8×8 and 16×16 boards. The render counts page counts which of the board's components render in each step. The bug pages show bugs found in react-chessboard while reviewing, each with a stock board and a fixed board side by side, and two of our own regressions with the builds before and after review; the bugs index also lists every review finding. Two Storybooks run the same React Profiler story against stock and the fork with both changes.

## Builds

| Package alias | Source | Commit | Changes |
| --- | --- | --- | --- |
| `react-chessboard-stock` | [npm, react-chessboard 5.12.4](https://www.npmjs.com/package/react-chessboard/v/5.12.4) | [`aeba55e` (v5.12.4)](https://github.com/Clariity/react-chessboard/tree/v5.12.4) | Published baseline, the same code as the fork's `main` |
| `react-chessboard-opt` | Fork, PR #242 before review | [`0826b8c`](https://github.com/bdumitrua/react-chessboard/commit/0826b8c) | Splits board context and memoizes squares |
| `react-chessboard-handlers` | Fork, PR #243 before review | [`37e6c0c`](https://github.com/bdumitrua/react-chessboard/commit/37e6c0c) | Also stabilizes callbacks and updates styles only on affected squares |
| `react-chessboard-opt-reviewed` | Fork, PR #242 after two review rounds | [`fb10874`](https://github.com/bdumitrua/react-chessboard/commit/fb10874) | The split context change after review, branch `perf/split-context-memo` |
| `react-chessboard-handlers-reviewed` | Fork, PR #243 after two review rounds | [`26bc273`](https://github.com/bdumitrua/react-chessboard/commit/26bc273) | Both changes after review, branch `perf/stable-callbacks-styles` (includes #242) |
| `react-chessboard-fixed` | Fork, integration branch `local` | [`2072f50`](https://github.com/bdumitrua/react-chessboard/commit/2072f50) | PR #243 after review plus every fix branch: `fix/multi-digit-ranks`, `fix/animation-timeout-cleanup`, `fix/clear-arrows-only-when-present`, `fix/skip-unchanged-position`, `fix/manual-drop-without-animation`, `fix/stale-manual-drop` |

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
| P9 | Counts | S1 with a `canDragPiece` made once (as with `useCallback`) that reads `game.turn()` from a chess.js game in a ref. After each ply the run checks that exactly the side to move can drag. Expected to fail on `opt` and `handlers` before review. The Piece images column shows the cost of asking: a piece whose answer changed renders again, which is every piece on each move. `handlers-reviewed` keeps a piece's image element when only its cursor changes (26bc273), so it should draw almost no piece images, only those of the pieces that moved; `stock` and `opt-reviewed` redraw every piece image on each move. |
| P10 | Counts | S1 with the default `showAnimations: true` and 300 ms slides. Each step waits 350 ms for the slide's timeout. |
| P11 | Counts | S5's ten drags with per-component counts, so the drag and drop wrappers that dnd-kit re-renders show separately from squares and pieces. |
| P12 | Counts | 100 parent updates with an inline `squareStyles` of ten entries (three highlights, six move dots and a hover outline) rebuilt with equal content on each update. Expected: `handlers-reviewed` and `fixed` render no squares, `handlers` re-renders the ten styled squares on every update, and `stock`, `opt` and `opt-reviewed` every square. |
| P13 | Counts | 100 parent updates with a `canDragPiece` made once that reads a lock from a ref. The lock flips every 10 updates without a position change, and after each flip the run checks that every piece's `aria-disabled` matches the lock. Expected to pass on `stock`, `opt-reviewed`, `handlers-reviewed` and `fixed`, and to fail on `opt` and `handlers` in 5 of 10 checks (every flip to locked). |

The 8×8 browser benchmark runs S1 through S5 across all five builds by default; uncheck builds to make a run shorter. The 16×16 benchmark compares `stock`, `handlers` and `handlers-reviewed` by default to show how costs scale with the number of squares. S1 replays the game in the a1-h8 quadrant while the other three keep the start position, so each move changes one piece as on 8×8. S4 visits all 16 ranks and files, and S2, S3, and S5 keep the same scripted inputs.

The browser benchmark runs each scenario three times per build. It rotates the build order on each repeat and pools the step times from the three repeats. A finished scenario replaces only its own rows, so you can rerun one scenario and keep the rest. 8×8 and 16×16 results are kept in separate tables. **Copy report** copies the results of both board sizes as Markdown and JSON. It contains no browser or device details; add whatever you want to share by hand.

The render counts page runs each chosen scenario once per chosen build: the counts depend on the code, not on the device. It compares `stock`, `opt`, `handlers`, `opt-reviewed` and `handlers-reviewed` by default and can add `fixed`. P10 waits for every slide, so it takes the longest. A rerun replaces only its own rows, and **Copy report** copies the table as Markdown and JSON. The Drag check column shows P9's and P13's checks as "pass (N checks)" or "FAIL x of N" with the first failure. Under the run setup, each scenario opens to say what it measures, why the builds differ, what to look for in the table and which build fixes it; those texts live in `src/counts/scenarios.ts`.

## Measurements

- **Work time** measures from the scripted input to the next posted task. It captures synchronous work and follow-up tasks queued before the timing marker. The table shows the median, the nearest-rank 95th percentile (p95), and the maximum.
- **Frame time** measures the whole frame, from input through the next browser rendering update. It includes React render and commit, browser style, layout, paint, and waiting for the frame. The table shows the median.
- **Long frames** counts browser-reported animation frames longer than 50 ms that overlap the trials. Browsers without Long Animation Frames API support show N/A.
- **Profiler commits and actual duration** describe React rendering in the profiled subtree. The count is the number of commits that reported a render, and `actualDuration` sums the time React spent rendering for those commits. It excludes the commit phase, style, layout, and paint. For S5 the story also shows the largest number of square renders observed in one crossing. The render counts page reports the same two values; it uses React's profiling build so they work in production.
- **Renders per component** (render counts page) count, for each step, the components that rendered: squares, pieces, piece images, drag wrappers (`Draggable`), drop wrappers (`Droppable`), the arrows layer, spare pieces, and everything else in the board. A commit that renders two squares and one that renders 64 now read differently. Each cell shows the total for the run and, in parentheses, the most in one step. A step is one move, parent update, click, mouse event or drag movement, plus the renders its effects cause in the next two frames.

How the counts are made: an inline script in `counts/index.html` installs a minimal `__REACT_DEVTOOLS_GLOBAL_HOOK__` before React loads (or wraps the one React DevTools installed). React DOM reports every commit to it. After each commit the page walks the parts of the fiber tree that the commit changed, as React DevTools and react-scan do, and counts components with React's PerformedWork flag. A subtree the commit did not reach keeps its old child fibers, so the walk skips it. The packed archives keep component names, but Vite's production build renames them, so names are not used. Each component is identified by the element it renders itself: `data-square` for a square, `data-piece` for a piece, the SVG inside a piece for its image, dnd-kit's `aria-roledescription="draggable"` for a drag wrapper, the element around a square for a drop wrapper, the SVG directly inside the board for the arrows layer, and anything inside the spare piece row for spare pieces. Only components inside the page's counting wrapper are counted, so the page's own components never are.

Measurements depend on the device, browser, refresh rate, CPU load, and thermal state. Compare builds within one run under the same settings. Close other tabs and keep the benchmark tab visible. To approximate a slower device, use 4× or 6× CPU throttling in Chrome DevTools and use the same setting for each build.

## Bug pages

The bugs index (`bugs/`) links one page per bug and lists every review finding. Each page says what goes wrong and why (the code path), gives numbered steps to reproduce it by hand on the first board, says what to look for on each board, names the build or branch that fixes it, and points to the code. The boards sit side by side (one above the other on a narrow screen), each labeled with its build and commit. Buttons script the steps where timing matters: moves, drags, clicks and taps are dispatched by the page, and slides that matter for timing take 1.5 to 3 seconds. Under each board, a result line states what the board did and a log shows callbacks and what the board drew, with times since the step started. "Position" lines list the squares the pieces moved between, and "Drawn" lines list where a slide sent a piece when that differs.

| Bug | Page | Boards | What is wrong |
| --- | --- | --- | --- |
| B1 | `bugs/b1/` | stock, fixed | On boards with more than 9 ranks, slides and promotion detection read one character of the rank: a9 to a10 slides toward a1, and a promotion onto rank 10 is not detected. Fixed in `fix/multi-digit-ranks`. |
| B2 | `bugs/b2/` | stock, fixed | The castling drop and promotion branches of the position effect start a timeout without a cleanup; an instant reply is undone by the old timeout, then shown again. Fixed in `fix/animation-timeout-cleanup` (315c101). |
| B3 | `bugs/b3/` | stock, fixed | `onArrowsChange` fires with `[]` on every left mousedown, even with no arrows. Fixed in `fix/clear-arrows-only-when-present`. |
| B4 | `bugs/b4/` | stock, fixed | An object `position` rebuilt on each parent render runs the position effect again: it erases drawn arrows, and during a slide it jumps the moving piece to its target at once. Fixed in `fix/skip-unchanged-position`. |
| B5 | `bugs/b5/` | stock, fixed | Confirmed in a browser. After a drop with animations off, the manual-drop mark stays set, so the next move after turning animations on does not slide. Fixed in `fix/manual-drop-without-animation`. |
| B6 | `bugs/b6/` | stock, fixed | Not fixed: changing orientation sets the final position at once, so the slide is cut short rather than reversed. The fixed board behaves the same. |
| B7 | `bugs/b7/` | stock, fixed | Not fixed: an API design question (`canDragPiece` and `onPieceClick` get the piece type, `onPieceDrag` gets `null`), left to the maintainer. |
| B8 | `bugs/b8/` | stock, fixed | Castling by drag while the opponent's move still slides builds the castling board from the position before that move, so the move looks undone (a captured piece reappears) for the slide time. Fixed in `fix/animation-timeout-cleanup` (c143557). |
| B9 | `bugs/b9/` | stock, fixed | `onPieceDrop` returns true but the app does not apply the move: the next position is taken for that drop, so a single move shows without a slide and castling shows the dropped piece on its old target. Fixed in `fix/stale-manual-drop`. |
| B10 | `bugs/b10/` | stock, fixed | A position applied at once during a slide (a manual drop, or animations off) leaves the slide's state behind: a bishop dropped on the square a sliding knight left is drawn on the knight's target, and after turning animations back on a played move slides again. Fixed in `fix/animation-timeout-cleanup` (c143557). |
| R1 | `bugs/r1/` | handlers, handlers-reviewed | Our regression, not on `main`: a stable turn-based `canDragPiece` keeps its first answers, so after White moves Black cannot drag. |
| R2 | `bugs/r2/` | opt, opt-reviewed, stock | Our regression, not on `main`: with `dragActivationDistance: 0`, a touch on a piece also fires `onSquareClick` in `opt` and `handlers`. Fixed in 302a271 for touch events alone and in fb10874 for `pointerdown` before `touchstart`, the order browsers use. Scripted taps need the `Touch` constructor (Chrome, Edge). |

The page texts and steps live in `src/bugs/catalog.ts`, the positions the pages play in `src/bugs/positions.ts`, and each board's script in `src/bugs/demos/`. A new bug page also needs its folder in `bugs/` and its slug in `vite.config.ts`.

## Review findings

One row per finding of both review rounds of PRs #242 and #243 and of the fix branches, with where it lived, the commit and branch that fix it, and where it is demonstrated. `opt` and `handlers` are the PR builds as published (0826b8c, 37e6c0c). A finding that only lived in a local commit that was never packed has no live page. The same list is on the bugs index page and in `src/bugs/findings.ts`; a test checks that every row there is in this table.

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
| B6 | Flipping the board during a slide cuts the slide short. | main. | Not fixed: changing orientation sets the final position at once. | Page B6. |
| B7 | canDragPiece gets the piece type as a spare piece's square; onPieceDrag gets null. | main. | Not fixed: an API design question, left to the maintainer. | Page B7. |
| B8 | Castling by drag during the opponent's slide builds its intermediate board from the position before that move, so the move looks undone. | main. | c143557, fix/animation-timeout-cleanup. | Page B8. |
| B9 | A drop that onPieceDrop accepted but the app did not apply stays marked, and the next position is taken for it. | main. | 9863e03, fix/stale-manual-drop. | Page B9. |
| B10 | A position applied at once (a manual drop, or animations off) leaves a cut-short slide's moves and waiting position behind. | main. | c143557, fix/animation-timeout-cleanup. | Page B10. |
| R1 | A stable canDragPiece that reads the side to move went stale: pieces asked it again only when their props or the function changed. | opt and handlers. | 5415da9 and 302a271, perf/split-context-memo; 7b3b92b, perf/stable-callbacks-styles. | Page R1; counts P9 (drag check). |
| R2 | With dragActivationDistance 0, a touch on a piece also fired onSquareClick: the square recorded the drag counter after dnd-kit had started the drag. | opt and handlers. | 302a271 (touchstart capture) and fb10874 (pointerdown capture, the order browsers use), perf/split-context-memo. | Page R2. |
| R3 | stylesEqual treated { outline: undefined, borderRadius: '4px' } and { borderRadius: '4px', boxShadow: '0 0 0 4px red' } as equal: the key counts match, and previous.outline === next.outline is undefined === undefined because next has no outline. Such a style change was ignored. | Only local commit 7b3b92b, never in a packed build. | 26bc273, perf/stable-callbacks-styles: a key counts only if it is in next. | No demo: no packed build has it. |
| R4 | The first version of fix/skip-unchanged-position returned early inside the position effect. React had already run the effect's cleanup, which cleared the running slide's timeout, so the slide never finished. | Only local commit a538a22, never packed. | 00fe5f8, fix/skip-unchanged-position: the render-time useSamePosition keeps the previous object, so the effect does not run at all. | No demo: never packed. |
| P5 | Inline style objects (board, square, light, dark and notation styles) re-rendered every square on each parent render. | main, opt, handlers and opt-reviewed. | 7b3b92b, perf/stable-callbacks-styles: a style with the same keys and values keeps the previous object. | Counts P5; the fork's Render Counts story S7. |
| P6 | Hovering the same square while drawing an arrow set new state on every mouseover. | main, opt and handlers. | 5415da9, perf/split-context-memo. | Counts P6. |
| P9 | With a turn-based canDragPiece, a piece whose drag answer changed rendered its image again, so every piece image was redrawn on each move. | Local commit 7b3b92b. main and opt-reviewed redraw piece images for their own reasons. | 26bc273, perf/stable-callbacks-styles: a piece keeps its image element while only its cursor or slide style changes. | Counts P9, Piece images column: handlers-reviewed should draw almost none. |
| P12 | A squareStyles object rebuilt inline with equal content re-rendered every square (main, opt) or the styled squares (handlers) on each parent render. | main, opt, handlers and opt-reviewed. | 26bc273, perf/stable-callbacks-styles: entries with equal styles keep their previous objects. | Counts P12. |
| P13 | canDragPiece was asked again only on position changes, so a stable predicate that reads other state, such as a lock, stayed stale. | Local commit 5415da9 (asked on position changes only). opt and handlers never asked again at all. | 302a271, perf/split-context-memo, and 7b3b92b, perf/stable-callbacks-styles: pieces ask on every board render. | Counts P13: fails on opt and handlers; 5415da9 was never packed. |
| D1 | Docs and the fork's Render Counts story: when squares, pieces and canDragPiece are checked again, that board-wide options also redraw squares and pieces, and S4's highlight missing from the story. | The fork's docs and stories. | 5415da9 and 302a271, perf/split-context-memo; 7b3b92b, perf/stable-callbacks-styles (stories S6 and S7 added). | No demo: documentation and story changes. |

## Rebuild the fork archives

The pack script uses a temporary clone of a local fork containing the requested commit, or clones the fork from GitHub. By default it looks for a sibling checkout named `react-chessboard`. Set `REACT_CHESSBOARD_FORK` to use a different local checkout. The script uses the fork's pinned pnpm via Corepack, builds from its frozen lockfile, runs `npm pack`, and writes the archive to `vendor/`.

```sh
scripts/pack-fork.sh 0826b8c react-chessboard-opt
scripts/pack-fork.sh 37e6c0c react-chessboard-handlers
scripts/pack-fork.sh fb10874 react-chessboard-opt-reviewed
scripts/pack-fork.sh 26bc273 react-chessboard-handlers-reviewed
scripts/pack-fork.sh 2072f50 react-chessboard-fixed
```

After regenerating archives, refresh the installed copies and lockfile entries before building again, and put the commits in the Builds table above and in `src/builds.ts`.

```sh
npm update react-chessboard-opt react-chessboard-handlers react-chessboard-opt-reviewed react-chessboard-handlers-reviewed react-chessboard-fixed
```

## Source

The Render Counts story is adapted from the react-chessboard fork. See the [react-chessboard MIT license](LICENSE-react-chessboard).

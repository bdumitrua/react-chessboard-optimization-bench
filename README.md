# React Chessboard Performance

Compare react-chessboard 5.12.4 with three successive performance changes from the fork. The browser benchmark supports 8×8 and 16×16 boards. Two Storybooks run the same React Profiler story against stock and the fork with all three changes.

## Builds

| Package alias | Source | Commit | Changes |
| --- | --- | --- | --- |
| `react-chessboard-stock` | [npm, react-chessboard 5.12.4](https://www.npmjs.com/package/react-chessboard/v/5.12.4) | [`aeba55e` (v5.12.4)](https://github.com/Clariity/react-chessboard/tree/v5.12.4) | Published baseline |
| `react-chessboard-opt` | Fork | [`0826b8c`](https://github.com/bdumitrua/react-chessboard/commit/0826b8c) | Splits board context and memoizes squares |
| `react-chessboard-dnd` | Fork | [`8f34be4`](https://github.com/bdumitrua/react-chessboard/commit/8f34be4) | Adds per-square drag updates so only the entered and left squares render again |
| `react-chessboard-handlers` | Fork | [`b86c3a9`](https://github.com/bdumitrua/react-chessboard/commit/b86c3a9) | Also stabilizes callbacks and updates styles only on affected squares |

The fork's [`perf/stable-callbacks-styles` branch](https://github.com/bdumitrua/react-chessboard/tree/perf/stable-callbacks-styles) contains all three changes.

## Run

Use Node.js 22 or newer. Install dependencies from the lockfile, build the app and both Storybooks, then serve `dist`.

```sh
npm ci
npm run build && npm run preview
```

Open the URL printed by Vite (usually http://localhost:4173). The landing page links to the browser benchmark, Stock Storybook, and Optimized Storybook. In either Storybook, open **Performance → Render Counts** and click a scenario to populate its row.

Use the production build for all performance comparisons. For development, `npm run dev` serves the app. `npm run storybook:stock` and `npm run storybook:optimized` serve Storybook on ports 6007 and 6006, respectively.

## Scenarios

| Scenario | Input |
| --- | --- |
| S1 | Replay the first 60 plies of Kasparov vs. Topalov (1999), one position per step. |
| S2 | Update the parent counter 100 times with the same board options object. |
| S3 | Update the parent counter 100 times with a fresh options object and fresh callbacks with identical behavior. |
| S4 | Move a highlight across 50 squares using `squareStyles`. |
| S5 | Drag the e2 pawn ten times through e3, d3, c3, c4, and d4 to e4. The board returns to its starting position between drags. |

The 8×8 browser benchmark runs S1 through S5 across all four builds. The 16×16 benchmark compares `stock` and `handlers` to show how costs scale with the number of squares. S1 replays the game in all four quadrants, S4 visits all 16 ranks and files, and S2, S3, and S5 keep the same scripted inputs.

The browser benchmark runs each scenario three times per build. It rotates the build order on each repeat and pools the step times from the three repeats. A finished scenario replaces only its own rows, so you can rerun one scenario and keep the rest. 8×8 and 16×16 results are kept in separate tables. **Copy report** copies the results of both board sizes as Markdown and JSON. It contains no browser or device details; add whatever you want to share by hand.

## Measurements

- **Work time** measures from the scripted input to the next posted task. It captures synchronous work and follow-up tasks queued before the timing marker. The table shows the median, the nearest-rank 95th percentile (p95), and the maximum.
- **Frame time** measures the whole frame, from input through the next browser rendering update. It includes React render and commit, browser style, layout, paint, and waiting for the frame. The table shows the median.
- **Long frames** counts browser-reported animation frames longer than 50 ms that overlap the trials. Browsers without Long Animation Frames API support show N/A.
- **Profiler commits and actual duration** describe React rendering in the profiled subtree. The count is the number of commits that reported a render, and `actualDuration` sums the time React spent rendering for those commits. It excludes the commit phase, style, layout, and paint. For S5 the story also shows the largest number of square renders observed in one crossing.
- **Drag commits** can increase with the drag optimization. dnd-kit's `over` update causes one commit, and a layout effect updates the per-square store in a second, smaller commit. Compare the render duration and browser frame measurements alongside the commit count.

Measurements depend on the device, browser, refresh rate, CPU load, and thermal state. Compare builds within one run under the same settings. Close other tabs and keep the benchmark tab visible. To approximate a slower device, use 4× or 6× CPU throttling in Chrome DevTools and use the same setting for each build.

## Rebuild the fork archives

The pack script uses a temporary clone of a local fork containing the requested commit, or clones the fork from GitHub. By default it looks for a sibling checkout named `react-chessboard`. Set `REACT_CHESSBOARD_FORK` to use a different local checkout. The script uses the fork's pinned pnpm via Corepack, builds from its frozen lockfile, runs `npm pack`, and writes the archive to `vendor/`.

```sh
scripts/pack-fork.sh 0826b8c react-chessboard-opt
scripts/pack-fork.sh 8f34be4 react-chessboard-dnd
scripts/pack-fork.sh b86c3a9 react-chessboard-handlers
```

After regenerating archives, refresh the installed copies and lockfile entries before building again.

```sh
npm update react-chessboard-opt react-chessboard-dnd react-chessboard-handlers
```

## Source

The Render Counts story is adapted from the react-chessboard fork. See the [react-chessboard MIT license](LICENSE-react-chessboard).

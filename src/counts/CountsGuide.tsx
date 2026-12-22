import { CATEGORIES, CATEGORY_LABELS, type Category } from './fiberCounts.ts';
import { COUNT_SCENARIOS, COUNT_SCENARIO_INFO, COUNT_SCENARIO_LABELS } from './scenarios.ts';

const CATEGORY_DETAILS: Record<Category, string> = {
  squares: 'Square components, one per square.',
  pieces: 'Piece components on the board, and the copy under the pointer while dragging.',
  pieceImages: 'The piece set\'s SVG components. They render whenever their piece does.',
  dragWrappers: 'Draggable: the wrapper around each piece that registers it with dnd-kit.',
  dropWrappers: 'Droppable: the wrapper around each square that registers it with dnd-kit.',
  arrows: 'The SVG layer that draws arrows.',
  spare: 'Every component in the row of spare pieces (P3): SparePiece, its drag wrapper, piece and image.',
  other: 'Everything else inside the board: the board itself, providers, dnd-kit\'s overlay and screen reader text.',
};

/** How the counts are made, and what each scenario measures and expects. */
export default function CountsGuide() {
  return (
    <>
      <details className="guide">
        <summary>How the counts are made</summary>
        <p>
          After each React commit the page walks the parts of the component tree that changed, as React DevTools does,
          and counts the components that rendered. The production build renames the library&apos;s internal
          components, so each one is identified by the element it renders: data-square for a square, data-piece for
          a piece, dnd-kit&apos;s draggable attributes for a drag wrapper. Commits and render time come from the React
          Profiler; this page uses React&apos;s profiling build.
        </p>
        <p>
          Each cell shows the total for the run and, in parentheses, the most in a single step. A step is one move,
          parent update, click, mouse event or drag movement, plus the renders its effects cause in the next two
          frames.
        </p>
        <section>
          <h2>Components</h2>
          <dl>
            {CATEGORIES.map((category) => (
              <div key={category}>
                <dt>{CATEGORY_LABELS[category]}</dt>
                <dd>{CATEGORY_DETAILS[category]}</dd>
              </div>
            ))}
          </dl>
        </section>
      </details>
      <section className="panel scenario-guide" aria-labelledby="scenario-guide-title">
        <h2 id="scenario-guide-title">Scenarios</h2>
        <p className="muted">
          Open a scenario to see what it measures, why the builds differ, what to look for in the table, and which
          build fixes it. The expectations come from reading each build&apos;s code; the table is the check.
        </p>
        {COUNT_SCENARIOS.map((scenario) => {
          const info = COUNT_SCENARIO_INFO[scenario];
          return (
            <details key={scenario}>
              <summary>{scenario} · {COUNT_SCENARIO_LABELS[scenario]}</summary>
              <dl>
                <div>
                  <dt>What is measured</dt>
                  <dd>{info.measures}</dd>
                </div>
                <div>
                  <dt>Why</dt>
                  <dd>{info.why}</dd>
                </div>
                <div>
                  <dt>What to look for</dt>
                  <dd>{info.lookFor}</dd>
                </div>
                <div>
                  <dt>Fixed in</dt>
                  <dd>{info.fixedIn}</dd>
                </div>
              </dl>
            </details>
          );
        })}
      </section>
    </>
  );
}

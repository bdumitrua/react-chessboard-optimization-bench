import { BUILDS } from '../builds.ts';
import { BUGS, bugById } from './catalog.ts';
import { FINDINGS } from './findings.ts';

// Build tags contain commas ("opt, reviewed"), so three or more are joined with a middle dot.
function describeBoards(tags: readonly string[]): string {
  return tags.length === 2 ? `Compares ${tags.join(' with ')}.` : `Boards: ${tags.join(' · ')}.`;
}

export default function BugsIndex() {
  return (
    <>
      <header className="page-header">
        <a href="../">Overview</a>
        <h1>Bugs</h1>
        <p>
          Bugs found in react-chessboard while reviewing the performance changes. B pages are bugs on main, R pages
          are our own bugs in the pull requests before review. Each page says in a few lines what goes wrong and how
          to see it, puts the boards side by side, and keeps the cause, exact steps and code at the bottom.
        </p>
      </header>
      <ul className="bug-list">
        {BUGS.map((bug) => (
          <li key={bug.id} className="panel">
            <h2>
              <a href={`./${bug.slug}/`}>{bug.id}: {bug.title}</a>
            </h2>
            <p>{bug.summary}</p>
            <p className="muted">{describeBoards(bug.builds.map((build) => BUILDS[build].tag))}</p>
          </li>
        ))}
      </ul>
      <section className="findings" aria-labelledby="findings-title">
        <h2 id="findings-title">Review findings</h2>
        <p className="muted">
          Every finding of both review rounds of PRs #242 and #243 and of the fix branches. opt and handlers are the
          PR builds as published (0826b8c, 37e6c0c). A finding that only lived in a local commit has no live page.
        </p>
        <ul className="finding-list">
          {FINDINGS.map((finding) => {
            const page = finding.page ? bugById(finding.page) : undefined;
            return (
              <li key={finding.id} className="panel">
                <h3>{finding.id}</h3>
                <p>{finding.finding}</p>
                <dl>
                  <div>
                    <dt>Lived in</dt>
                    <dd>{finding.livedIn}</dd>
                  </div>
                  <div>
                    <dt>Fix</dt>
                    <dd>{finding.fix}</dd>
                  </div>
                  <div>
                    <dt>Demo</dt>
                    <dd>
                      {finding.demo}
                      {page && <> <a href={`./${page.slug}/`}>Open {page.id}</a></>}
                      {finding.scenarios && <> <a href="../counts/">Open render counts</a></>}
                    </dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

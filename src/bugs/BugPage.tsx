import type { ComponentType } from 'react';

import { BUILDS, commitLabel } from '../builds.ts';
import BugDetails from './BugDetails.tsx';
import { bugHeading, type Bug, type BugId } from './catalog.ts';
import PageRuns from './PageRuns.tsx';
import type { DemoProps } from './DemoParts.tsx';
import B1Demo from './demos/B1.tsx';
import B10Demo from './demos/B10.tsx';
import B11Demo from './demos/B11.tsx';
import B12Demo from './demos/B12.tsx';
import B2Demo from './demos/B2.tsx';
import B3Demo from './demos/B3.tsx';
import B4Demo from './demos/B4.tsx';
import B5Demo from './demos/B5.tsx';
import B8Demo from './demos/B8.tsx';
import B9Demo from './demos/B9.tsx';
import R1Demo from './demos/R1.tsx';
import R2Demo from './demos/R2.tsx';

const DEMOS: Record<BugId, ComponentType<DemoProps>> = {
  B1: B1Demo,
  B2: B2Demo,
  B3: B3Demo,
  B4: B4Demo,
  B5: B5Demo,
  B8: B8Demo,
  B9: B9Demo,
  B10: B10Demo,
  B11: B11Demo,
  B12: B12Demo,
  R1: R1Demo,
  R2: R2Demo,
};

type Props = { bug: Bug };

export default function BugPage({ bug }: Props) {
  const Demo = DEMOS[bug.id];
  return (
    <>
      <header className="page-header">
        <a href="../">All bugs</a>
        <h1>{bugHeading(bug)}</h1>
        <p>{bug.summary}</p>
        {bug.severity && (
          <p className="muted">
            Severity: {bug.severity.level}. {bug.severity.why}
          </p>
        )}
      </header>
      <section className="panel bug-facts" aria-label="Try it">
        <div>
          <h2>Try it</h2>
          <ol>
            {bug.tryIt.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <PageRuns bug={bug} />
        <div>
          <h2>What you will see</h2>
          <ul>
            {bug.builds.map((build) => (
              <li key={build}>
                <strong>{BUILDS[build].tag}:</strong> {bug.see[build]}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <div className="bug-boards">
        {bug.builds.map((build) => (
          <section key={build} className="panel bug-board" aria-label={BUILDS[build].tag}>
            <header>
              <h2>{BUILDS[build].tag}</h2>
              <p className="muted">
                <code>{BUILDS[build].alias}</code> · {commitLabel(build)}
              </p>
            </header>
            <Demo build={build} boardId={`${bug.slug}-${build}`} />
          </section>
        ))}
      </div>
      <BugDetails bug={bug} />
    </>
  );
}

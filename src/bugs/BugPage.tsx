import type { ComponentType } from 'react';

import { BUILDS, commitLabel } from '../builds.ts';
import type { Bug, BugId } from './catalog.ts';
import type { DemoProps } from './DemoParts.tsx';
import B1Demo from './demos/B1.tsx';
import B10Demo from './demos/B10.tsx';
import B2Demo from './demos/B2.tsx';
import B3Demo from './demos/B3.tsx';
import B4Demo from './demos/B4.tsx';
import B5Demo from './demos/B5.tsx';
import B6Demo from './demos/B6.tsx';
import B7Demo from './demos/B7.tsx';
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
  B6: B6Demo,
  B7: B7Demo,
  B8: B8Demo,
  B9: B9Demo,
  B10: B10Demo,
  R1: R1Demo,
  R2: R2Demo,
};

export default function BugPage({ bug }: { bug: Bug }) {
  const Demo = DEMOS[bug.id];
  const first = bug.builds[0];
  return (
    <>
      <header className="page-header">
        <a href="../">All bugs</a>
        <h1>{bug.id}: {bug.title}</h1>
        <p>{bug.status}</p>
      </header>
      <section className="panel bug-facts" aria-label="About the bug">
        <div>
          <h2>What goes wrong</h2>
          <p>{bug.problem}</p>
        </div>
        <div>
          <h2>Why</h2>
          <p>{bug.cause}</p>
        </div>
        <div>
          <h2>Steps on the first board{first ? ` (${BUILDS[first].tag})` : ''}</h2>
          <ol>
            {bug.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {bug.scripted && <p className="muted bug-scripted">Scripted: {bug.scripted}</p>}
        </div>
        <div>
          <h2>What to look for</h2>
          <ul>
            {bug.builds.map((build) => (
              <li key={build}>
                <strong>{BUILDS[build].tag}:</strong> {bug.lookFor[build]}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Fixed in</h2>
          <p>{bug.fix}</p>
        </div>
        <div>
          <h2>Code</h2>
          <ul>
            {bug.code.map((line) => (
              <li key={line}><code>{line}</code></li>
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
    </>
  );
}

import { BUILDS } from '../builds.ts';
import type { Bug } from './catalog.ts';

type Props = { bug: Bug };

/** Everything beyond the short version at the top of a bug page: status, cause, exact steps, code. */
export default function BugDetails({ bug }: Props) {
  const first = bug.builds[0];
  return (
    <details className="guide bug-details">
      <summary>Details: why it happens, exact steps, where the code is</summary>
      <div className="bug-facts">
        <div>
          <h2>Status</h2>
          <p>{bug.status}</p>
        </div>
        <div>
          <h2>What goes wrong</h2>
          <p>{bug.problem}</p>
        </div>
        <div>
          <h2>Why</h2>
          <p>{bug.cause}</p>
        </div>
        <div>
          <h2>Steps by hand on the first board{first ? ` (${BUILDS[first].tag})` : ''}</h2>
          <ol>
            {bug.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {bug.scripted && <p className="muted bug-scripted">Buttons: {bug.scripted}</p>}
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
      </div>
    </details>
  );
}

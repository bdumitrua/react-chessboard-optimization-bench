import { useState } from 'react';

import { BUILDS } from '../builds.ts';
import type { Bug } from './catalog.ts';
import { runOnBoards } from './pageRuns.ts';

type Props = { bug: Bug };

/** Buttons that run one of the page's scripts on every board, one board after another. */
export default function PageRuns({ bug }: Props) {
  const [running, setRunning] = useState<string | null>(null);
  if (!bug.pageRuns?.length) return null;

  async function start(name: string, label: string) {
    setRunning(`${label}: running on ${bug.builds.map((build) => BUILDS[build].tag).join(', then ')}…`);
    try {
      await runOnBoards(
        bug.builds.map((build) => `${bug.slug}-${build}`),
        name,
      );
    } finally {
      setRunning(null);
    }
  }

  return (
    <div>
      <div className="actions">
        {bug.pageRuns.map(({ name, label }) => (
          <button key={name} type="button" className="control" disabled={running !== null} onClick={() => start(name, label)}>
            {label}
          </button>
        ))}
      </div>
      <p className="muted" role="status">{running ?? 'The boards run one after another; scroll down to watch them.'}</p>
    </div>
  );
}

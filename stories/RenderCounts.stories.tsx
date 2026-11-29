import type { Meta, StoryObj } from '@storybook/react';
import { Profiler } from 'react';
import { Chessboard } from 'react-chessboard';

import { SCENARIOS } from '../src/bench/bench.ts';
import '../src/styles.css';
import './profile.css';
import { useRenderCounts } from './useRenderCounts.tsx';

const scenarios = {
  S1: 'Replay 60 plies',
  S2: '100 parent renders with stable options',
  S3: '100 parent renders with inline options and callbacks',
  S4: '50 square highlight changes',
  S5: '10 drags across six squares',
};

function RenderCountsBenchmark() {
  const { board, boardOptions, counter, error, onRender, results, run, runNumber, running } = useRenderCounts();

  return (
    <div style={{ maxWidth: 500, margin: '0 auto' }}>
      <div className="profile-results" role="region" aria-label="Profiler results" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">Scenario</th>
              <th scope="col">Commits</th>
              <th scope="col">Total actual duration (ms)</th>
              <th scope="col">Peak square renders per crossing</th>
            </tr>
          </thead>
          <tbody>
            {SCENARIOS.map((scenario) => (
              <tr key={scenario}>
                <th scope="row">
                  <button
                    type="button"
                      className="control"
                    onClick={() => void run(scenario)}
                    disabled={running !== null}
                  >
                    {scenario} {scenarios[scenario]}
                  </button>
                </th>
                <td>{results[scenario]?.commits ?? 'N/A'}</td>
                <td>{results[scenario]?.actualDuration.toFixed(2) ?? 'N/A'}</td>
                <td>{results[scenario]?.peakSquareRenders ?? 'N/A'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p role="status">
        {running ? `Running ${running}…` : `Parent updates: ${counter}`}
      </p>
      {error && <p role="alert">{error}</p>}
      <div ref={board} className="profile-board">
        <Profiler key={runNumber} id="Chessboard" onRender={onRender}>
          <Chessboard options={boardOptions} />
        </Profiler>
      </div>
    </div>
  );
}

const meta = {
  title: 'Performance/Render Counts',
  component: RenderCountsBenchmark,
} satisfies Meta<typeof RenderCountsBenchmark>;

export default meta;

export const RenderCounts: StoryObj<typeof meta> = {};

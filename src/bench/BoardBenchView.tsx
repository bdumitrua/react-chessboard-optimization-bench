import { useState } from 'react';

import BenchBoard from './BenchBoard.tsx';
import BoardBenchGuide from './BoardBenchGuide.tsx';
import BoardBenchResults from './BoardBenchResults.tsx';
import { REPEATS, SCENARIOS, type BenchScenario } from './bench.ts';
import { copyText } from './clipboard.ts';
import { boardBenchReport, deviceLine, VARIANT_LABELS } from './report.ts';
import { useBoardBench } from './useBoardBench.ts';

const SCENARIO_LABELS: Record<BenchScenario, string> = {
  S1: 'Replay 60 plies',
  S2: '100 parent updates with stable options',
  S3: '100 parent updates with inline options and callbacks',
  S4: 'Move the highlight across 50 squares',
  S5: '10 drags across six squares',
};

export default function BoardBenchView() {
  const [selected, setSelected] = useState<readonly BenchScenario[]>(SCENARIOS);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const { root, board, frame, device, rows, error, isRunning, start } = useBoardBench();

  function handleToggle(scenario: BenchScenario) {
    setSelected((current) =>
      current.includes(scenario) ? current.filter((item) => item !== scenario) : [...current, scenario],
    );
  }

  function handleStart() {
    setCopyStatus('idle');
    void start(SCENARIOS.filter((scenario) => selected.includes(scenario)));
  }

  async function handleCopy() {
    if (!device) return;
    try {
      await copyText(boardBenchReport(device, rows));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('error');
    }
  }

  const runStatus =
    isRunning && board
      ? `${board.scenario} · ${VARIANT_LABELS[board.variant]} · Repeat ${board.repeat} of ${REPEATS}`
      : (error ?? (device ? 'Done.' : ''));

  return (
    <>
      <header>
        <a href="../">Overview</a>
        <h1>Browser benchmark</h1>
        <p>Each scenario runs three times on each build. Keep this tab visible until the run finishes.</p>
        {import.meta.env.DEV && (
          <p className="notice">Development mode. Use the production build to compare performance.</p>
        )}
      </header>
      <BoardBenchGuide />
      <fieldset disabled={isRunning}>
        <legend>Scenarios</legend>
        {SCENARIOS.map((scenario) => (
          <label key={scenario} className="scenario">
            <input
              type="checkbox"
              checked={selected.includes(scenario)}
              onChange={() => handleToggle(scenario)}
            />
            <span>{scenario} · {SCENARIO_LABELS[scenario]}</span>
          </label>
        ))}
      </fieldset>
      <div className="actions">
        <button type="button" className="control" disabled={isRunning || selected.length === 0} onClick={handleStart}>
          {isRunning ? 'Running…' : 'Run benchmark'}
        </button>
        <button type="button" className="control secondary" disabled={isRunning || rows.length === 0} onClick={handleCopy}>
          {copyStatus === 'copied' ? 'Report copied' : 'Copy report'}
        </button>
      </div>
      {copyStatus === 'error' && <p role="alert">The report could not be copied.</p>}
      <div className="board-panel">
        <p className="run-status" role="status">{runStatus}</p>
        <p className="run-counter">
          {(board?.scenario === 'S2' || board?.scenario === 'S3') &&
            `Parent updates: ${frame?.kind === 'parent' ? frame.counter : 0}`}
        </p>
        <div ref={root} className="board">
          {board && (
            <BenchBoard
              key={`${board.scenario}-${board.variant}-${board.repeat}`}
              variant={board.variant}
              frame={frame}
              onDrop={board.onDrop}
            />
          )}
        </div>
      </div>
      {device && <p className="device">{deviceLine(device)}</p>}
      {rows.length > 0 && <BoardBenchResults rows={rows} />}
      {rows.some(({ longFrames }) => longFrames === null) && (
        <p className="device">This browser does not report long animation frames.</p>
      )}
    </>
  );
}

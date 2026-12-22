import BenchBoard from './BenchBoard.tsx';
import BoardBenchGuide from './BoardBenchGuide.tsx';
import BoardBenchResults from './BoardBenchResults.tsx';
import { commitLabel } from '../builds.ts';
import { BOARD_SIZES, SCENARIOS, VARIANTS, type BenchScenario } from './bench.ts';
import { VARIANT_LABELS } from './report.ts';
import { useBoardBench } from './useBoardBench.ts';

const SCENARIO_LABELS: Record<BenchScenario, string> = {
  S1: 'Replay 60 plies',
  S2: '100 parent updates with stable options',
  S3: '100 parent updates with inline options and callbacks',
  S4: 'Move the highlight across 50 squares',
  S5: '10 drags across six squares',
};

export default function BoardBenchView() {
  const {
    root, board, frame, results, isRunning, start, stop, selected, toggleScenario, size, setSize, copyStatus,
    copyReport, runStatus, parentCounter, builds, toggleBuild, canRun, canStop, canCopy, missingLongFrames,
  } = useBoardBench();

  return (
    <>
      <header className="page-header">
        <a href="../">Overview</a>
        <h1>Browser benchmark</h1>
        <p>Each scenario runs three times on each chosen build. Keep this tab visible until the run finishes.</p>
        {import.meta.env.DEV && (
          <p className="notice">Development mode. Use the production build to compare performance.</p>
        )}
      </header>
      <BoardBenchGuide />
      <div className="bench-layout">
        <section className="bench-setup panel" aria-label="Benchmark setup">
          <fieldset disabled={isRunning}>
            <legend>Board size</legend>
            <div className="actions">
              {BOARD_SIZES.map((value) => (
                <label key={value} className="size-option">
                  <input type="radio" name="board-size" checked={size === value} onChange={() => setSize(value)} />
                  <span>{value}×{value}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset disabled={isRunning}>
            <legend>Builds</legend>
            {VARIANTS.map((variant) => (
              <label key={variant} className="scenario">
                <input type="checkbox" checked={builds.includes(variant)} onChange={() => toggleBuild(variant)} />
                <span>{VARIANT_LABELS[variant]} · {commitLabel(variant)}</span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={isRunning}>
            <legend>Scenarios</legend>
            {SCENARIOS.map((scenario) => (
              <label key={scenario} className="scenario">
                <input type="checkbox" checked={selected.includes(scenario)} onChange={() => toggleScenario(scenario)} />
                <span>{scenario} · {SCENARIO_LABELS[scenario]}</span>
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <button type="button" className="control" disabled={!canRun} onClick={start}>
              {isRunning ? 'Running…' : 'Run benchmark'}
            </button>
            {isRunning && (
              <button type="button" className="control secondary" disabled={!canStop} onPointerDown={stop} onClick={stop}>
                Stop
              </button>
            )}
            <button type="button" className="control secondary" disabled={!canCopy} onClick={copyReport}>
              {copyStatus === 'copied' ? 'Report copied' : 'Copy report'}
            </button>
          </div>
          {copyStatus === 'error' && <p className="error" role="alert">The report could not be copied.</p>}
        </section>
        <div className="board-panel panel">
          <div className="board-status">
            <p role="status">{runStatus || 'Ready to run.'}</p>
            {parentCounter && <p>{parentCounter}</p>}
          </div>
          <div ref={root} className="board">
            {board && (
              <BenchBoard
                key={`${board.size}-${board.scenario}-${board.variant}-${board.repeat}`}
                variant={board.variant}
                size={board.size}
                frame={frame}
                onDrop={board.onDrop}
              />
            )}
          </div>
        </div>
      </div>
      {BOARD_SIZES.filter((value) => results[value].length > 0).map((value) => (
        <BoardBenchResults key={value} rows={results[value]} size={value} />
      ))}
      {missingLongFrames && (
        <p className="device">This browser does not report long animation frames.</p>
      )}
    </>
  );
}

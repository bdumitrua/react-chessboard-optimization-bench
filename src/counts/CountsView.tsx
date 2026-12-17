import { BUILDS, commitLabel } from '../builds.ts';
import CountBoard from './CountBoard.tsx';
import CountsGuide from './CountsGuide.tsx';
import CountsTable from './CountsTable.tsx';
import { isCommitHookInstalled } from './commits.ts';
import { COUNT_BUILDS } from './report.ts';
import { COUNT_SCENARIOS, COUNT_SCENARIO_LABELS } from './scenarios.ts';
import { useCountsRun } from './useCountsRun.ts';

export default function CountsView() {
  const {
    root, board, frame, rows, onRender, start, stop, isRunning, scenarios, toggleScenario, builds, toggleBuild,
    copyReport, copyStatus, runStatus, canRun, canStop, canCopy,
  } = useCountsRun();
  const hookInstalled = isCommitHookInstalled();

  return (
    <>
      <header className="page-header">
        <a href="../">Overview</a>
        <h1>Render counts</h1>
        <p>
          Count which of the board&apos;s components render in each scripted step, per build. Each scenario runs once
          per build: the counts do not depend on the device.
        </p>
        {!hookInstalled && (
          <p className="notice error" role="alert">
            The React commit hook is missing. It is installed by a script in this page&apos;s HTML before React loads.
          </p>
        )}
      </header>
      <CountsGuide />
      <div className="bench-layout">
        <section className="bench-setup panel" aria-label="Run setup">
          <fieldset disabled={isRunning}>
            <legend>Builds</legend>
            {COUNT_BUILDS.map((build) => (
              <label key={build} className="scenario">
                <input type="checkbox" checked={builds.includes(build)} onChange={() => toggleBuild(build)} />
                <span>{BUILDS[build].label} · {commitLabel(build)}</span>
              </label>
            ))}
          </fieldset>
          <fieldset disabled={isRunning}>
            <legend>Scenarios</legend>
            {COUNT_SCENARIOS.map((scenario) => (
              <label key={scenario} className="scenario">
                <input type="checkbox" checked={scenarios.includes(scenario)} onChange={() => toggleScenario(scenario)} />
                <span>{scenario} · {COUNT_SCENARIO_LABELS[scenario]}</span>
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <button type="button" className="control" disabled={!canRun || !hookInstalled} onClick={start}>
              {isRunning ? 'Running…' : 'Run'}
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
          </div>
          <div ref={root} className="count-stage">
            {board ? (
              <CountBoard
                key={board.key}
                build={board.build}
                setup={board.plan.setup}
                frame={frame}
                canDragPiece={board.canDragPiece}
                onPieceDrop={board.onPieceDrop}
                onRender={onRender}
              />
            ) : (
              <div className="board" />
            )}
          </div>
        </div>
      </div>
      {rows.length > 0 && <CountsTable rows={rows} />}
    </>
  );
}

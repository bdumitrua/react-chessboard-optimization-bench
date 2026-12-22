import { useCallback, useRef } from 'react';
import type { Arrow } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { countArrows } from '../../board/probe.ts';
import { boardColors } from '../../boardColors.ts';
import { arrowDrawingActions, clickActions } from '../../input/mouse.ts';
import { DemoBoard, EventLog, formatArrows, sleep, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

const CLICKED_SQUARES = ['a4', 'b4', 'c4', 'd4', 'e4'];
const STEP_PAUSE = 400;

/** What the clicks did: whether the first one erased the drawn arrow, and how many calls had nothing to erase. */
type Tally = { arrowErased: boolean | null; emptyCalls: number };

function ClickResult({ tally }: { tally: Store<Tally> }) {
  const { arrowErased, emptyCalls } = useStoreValue(tally);
  return (
    <>
      {arrowErased !== null && (
        <Verdict state={arrowErased ? 'ok' : 'bad'}>
          {arrowErased ? 'The click erased the arrow, as it should.' : 'The click did not erase the arrow.'}
        </Verdict>
      )}
      <Verdict state={emptyCalls === 0 ? 'ok' : 'bad'}>
        Calls telling the app that arrows were removed when there were none: {emptyCalls}. There should be none.
      </Verdict>
    </>
  );
}

export default function B3Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const log = useLog();
  const tally = useStore<Tally>(() => ({ arrowErased: null, emptyCalls: 0 }));
  const [busy, run] = useBusy(log);

  const mounting = useRef(true);

  const onArrowsChange = useCallback(
    ({ arrows }: { arrows: Arrow[] }) => {
      // Every build reports the empty list once when the board mounts; that call is not the bug.
      if (mounting.current) {
        mounting.current = false;
        return;
      }
      const hadNone = shown.current === 0;
      shown.current = arrows.length;
      if (arrows.length === 0 && hadNone) tally.update((current) => ({ ...current, emptyCalls: current.emptyCalls + 1 }));
      log.write(`onArrowsChange(${formatArrows(arrows)})${arrows.length === 0 && hadNone ? ': nothing was removed' : ''}`);
    },
    [log, tally],
  );

  function reset() {
    tally.update(() => ({ arrowErased: null, emptyCalls: 0 }));
    log.restart();
  }

  async function drawArrow(element: HTMLElement) {
    log.write('Draw an arrow e2 → e4 with the right button');
    for (const action of arrowDrawingActions(element, ['e2', 'e3', 'e4'])) {
      action();
      await afterPaint();
    }
    await sleep(STEP_PAUSE);
  }

  async function clickSquares(element: HTMLElement) {
    for (const [index, click] of clickActions(element, CLICKED_SQUARES).entries()) {
      const hadArrows = countArrows(element) > 0;
      log.write(`Left click on ${CLICKED_SQUARES[index]}`);
      click();
      await afterPaint();
      if (hadArrows) tally.update((current) => ({ ...current, arrowErased: countArrows(element) === 0 }));
      await sleep(STEP_PAUSE);
    }
  }

  function withBoard(task: (element: HTMLElement) => Promise<void>) {
    return run(async () => {
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      await task(element);
    });
  }

  const runAll = () =>
    withBoard(async (element) => {
      reset();
      await drawArrow(element);
      await clickSquares(element);
    });
  usePageRun(boardId, 'run', runAll);

  return (
    <>
      <DemoBoard
        build={build}
        boardRef={root}
        // The library defaults: arrows can be drawn and a left click clears them.
        options={{ ...boardColors, id: boardId, onArrowsChange }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={() => withBoard(drawArrow)}>
          Draw arrow e2 → e4
        </button>
        <button type="button" className="control" disabled={busy} onClick={() => withBoard(clickSquares)}>
          Click 5 empty squares
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run both</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <ClickResult tally={tally} />
      <EventLog store={log} />
    </>
  );
}

import { useCallback, useRef } from 'react';

import { afterPaint } from '../../bench/paint.ts';
import { boardColors } from '../../boardColors.ts';
import { arrowDrawingActions, rightClickActions } from '../../input/mouse.ts';
import { DemoBoard, EventLog, sleep, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

const ARROW = ['e2', 'e3', 'e4'];
const TARGET = 'e4';
const STEP_PAUSE = 400;

/** The page's right-clicks on the arrow's end square, and how many of them reached onSquareRightClick. */
type Tally = { clicks: number; reached: number };

function RightClickResult({ tally }: { tally: Store<Tally> }) {
  const { clicks, reached } = useStoreValue(tally);
  if (clicks === 0) return <Verdict state="neutral">Draw the arrow, then right-click {TARGET}.</Verdict>;
  return (
    <Verdict state={reached === clicks ? 'ok' : 'bad'}>
      Right-clicks on {TARGET} that reached the app: {reached} of {clicks}. All of them should.
    </Verdict>
  );
}

export default function B12Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const targetCalls = useRef(0);
  const log = useLog();
  const tally = useStore<Tally>(() => ({ clicks: 0, reached: 0 }));
  const [busy, run] = useBusy(log);

  const onSquareRightClick = useCallback(
    ({ square }: { square: string }) => {
      if (square === TARGET) targetCalls.current += 1;
      log.write(`onSquareRightClick(${square})`);
    },
    [log],
  );

  function reset() {
    tally.update(() => ({ clicks: 0, reached: 0 }));
    log.restart();
  }

  async function drawArrow(element: HTMLElement) {
    log.write('Draw an arrow e2 → e4 with the right button; the context menu event comes with the press');
    for (const action of arrowDrawingActions(element, ARROW, 'press')) {
      action();
      await afterPaint();
    }
    await sleep(STEP_PAUSE);
  }

  async function rightClick(element: HTMLElement) {
    log.write(`Right-click ${TARGET}`);
    const before = targetCalls.current;
    for (const action of rightClickActions(element, TARGET, 'press')) {
      action();
      await afterPaint();
    }
    const reached = targetCalls.current > before;
    if (!reached) log.write(`No call for ${TARGET}`);
    tally.update((current) => ({ clicks: current.clicks + 1, reached: current.reached + (reached ? 1 : 0) }));
    await sleep(STEP_PAUSE);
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
      await rightClick(element);
      await rightClick(element);
    });
  usePageRun(boardId, 'run', runAll);

  return (
    <>
      <DemoBoard
        build={build}
        boardRef={root}
        // The library defaults: arrows are drawn with the right button.
        options={{ ...boardColors, id: boardId, onSquareRightClick }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={() => withBoard(drawArrow)}>
          Draw arrow e2 → e4
        </button>
        <button type="button" className="control" disabled={busy} onClick={() => withBoard(rightClick)}>
          Right-click {TARGET}
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={runAll}>Run all</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <RightClickResult tally={tally} />
      <EventLog store={log} />
    </>
  );
}

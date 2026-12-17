import { useCallback, useRef } from 'react';
import type { Arrow } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { boardColors } from '../../boardColors.ts';
import { clickActions } from '../../input/mouse.ts';
import { DemoBoard, EventLog, formatArrows, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';

const EMPTY_SQUARES = ['a4', 'b4', 'c4', 'd4', 'e4'];

function CallCount({ calls }: { calls: Store<number> }) {
  const count = useStoreValue(calls);
  return (
    <Verdict state={count === 0 ? 'ok' : 'bad'}>
      onArrowsChange calls since the last reset: {count}. With no arrows drawn, a click should cause none.
    </Verdict>
  );
}

export default function B3Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const calls = useStore(() => 0);
  const [busy, run] = useBusy(log);

  const onArrowsChange = useCallback(
    ({ arrows }: { arrows: Arrow[] }) => {
      calls.update((count) => count + 1);
      log.write(`onArrowsChange(${formatArrows(arrows)})`);
    },
    [calls, log],
  );

  function reset() {
    calls.update(() => 0);
    log.restart();
  }

  function clickSquares() {
    run(async () => {
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      reset();
      log.write(`Left clicks on ${EMPTY_SQUARES.join(', ')}`);
      for (const click of clickActions(element, EMPTY_SQUARES)) {
        click();
        await afterPaint();
      }
      await afterPaint();
    });
  }

  return (
    <>
      <DemoBoard
        build={build}
        boardRef={root}
        // The library defaults: arrows can be drawn and a left click clears them.
        options={{ ...boardColors, id: boardId, onArrowsChange }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={clickSquares}>
          Click 5 empty squares
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>
          Reset count
        </button>
      </div>
      <CallCount calls={calls} />
      <EventLog store={log} />
    </>
  );
}

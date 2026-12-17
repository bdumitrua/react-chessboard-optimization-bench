import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { afterPaint } from '../../bench/paint.ts';
import { unexpectedSquares, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  AFTER_E4,
  DemoBoard,
  EventLog,
  positionMap,
  sleep,
  START_FEN,
  useBusy,
  Verdict,
  type DemoProps,
} from '../DemoParts.tsx';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

const DURATION = 2000;
const FLIP_DELAY = 500;
// Long enough for a flip pressed by hand near the end of the slide.
const WATCH = DURATION + 3000;
const EXPECTED = [positionMap(START_FEN), positionMap(AFTER_E4)];

function FlipResult({ snapshots, played }: { snapshots: Store<readonly Snapshot[]>; played: boolean }) {
  const seen = useStoreValue(snapshots);
  if (!played || seen.length === 0) return <Verdict state="neutral">Play the move to see what the flip does.</Verdict>;
  const wrong = unexpectedSquares(seen, EXPECTED);
  return (
    <Verdict state={wrong.length > 0 ? 'bad' : 'ok'}>
      {wrong.length > 0
        ? `Drawn heading to a wrong square after the flip: ${wrong.join(', ')}.`
        : 'No piece was drawn heading to a wrong square. The log shows whether the slide went on or the pawn jumped.'}
    </Verdict>
  );
}

export default function B6Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState({ key: 0, position: START_FEN, flipped: false, played: false });

  async function start() {
    flushSync(() => setBoard((current) => ({ key: current.key + 1, position: START_FEN, flipped: false, played: true })));
    await afterPaint();
    log.restart();
    log.write(`The page sets 1. e4; the slide takes ${DURATION} ms`);
    watch(WATCH);
    setBoard((current) => ({ ...current, position: AFTER_E4 }));
  }

  function flip() {
    log.write('boardOrientation: black');
    setBoard((current) => ({ ...current, flipped: true }));
  }

  function playAndFlip() {
    run(async () => {
      await start();
      await sleep(FLIP_DELAY);
      flip();
      await sleep(DURATION + 1000);
    });
  }

  return (
    <>
      <DemoBoard
        key={board.key}
        build={build}
        boardRef={root}
        options={{
          ...boardColors,
          id: boardId,
          position: board.position,
          boardOrientation: board.flipped ? 'black' : 'white',
          animationDurationInMs: DURATION,
          allowDrawingArrows: false,
        }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={() => run(start)}>Play 1. e4</button>
        <button type="button" className="control" disabled={busy || !board.played || board.flipped} onClick={flip}>
          Flip the board
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={playAndFlip}>
          Play 1. e4 and flip after 0.5 s
        </button>
      </div>
      <FlipResult snapshots={snapshots} played={board.played} />
      <EventLog store={log} />
    </>
  );
}

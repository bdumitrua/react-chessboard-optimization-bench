import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PositionDataType } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { firstSlide, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import { DemoBoard, EventLog, sleep, useBusy, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

const ROWS = 10;
const COLUMNS = 8;
const DURATION = 1500;
const NOTATION = { fontSize: '10px' };

// An object position: FEN describes eight ranks only.
const START: PositionDataType = {
  a9: { pieceType: 'wR' },
  c9: { pieceType: 'wP' },
  e1: { pieceType: 'wK' },
  h10: { pieceType: 'bK' },
};

function moved(from: string, to: string, pieceType: string): PositionDataType {
  const next = { ...START };
  delete next[from];
  next[to] = { pieceType };
  return next;
}

const ACTIONS = {
  rook: { label: 'Move the rook a9 → a10', position: moved('a9', 'a10', 'wR'), expected: 'wR a9 → a10' },
  promotion: { label: 'Promote the pawn c9 → c10', position: moved('c9', 'c10', 'wQ'), expected: 'wP c9 → c10' },
};
type Action = keyof typeof ACTIONS;

function SlideResult({ snapshots, action }: { snapshots: Store<readonly Snapshot[]>; action: Action | null }) {
  const seen = useStoreValue(snapshots);
  if (!action || seen.length === 0) return <Verdict state="neutral">Press a move to see its slide.</Verdict>;
  const slide = firstSlide(seen);
  const { expected } = ACTIONS[action];
  return (
    <Verdict state={slide === expected ? 'ok' : 'bad'}>
      First slide: {slide ?? 'none'}. Expected: {expected}.
    </Verdict>
  );
}

export default function B1Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log, ROWS);
  const [busy, run] = useBusy(log);
  const [board, setBoard] = useState({ key: 0, position: START });
  const [action, setAction] = useState<Action | null>(null);

  function play(name: Action) {
    run(async () => {
      // Start each move from a fresh board, so the two moves never mix.
      flushSync(() => {
        setBoard((current) => ({ key: current.key + 1, position: START }));
        setAction(name);
      });
      await afterPaint();
      log.restart();
      log.write(`${ACTIONS[name].label}, ${DURATION} ms slide`);
      watch(DURATION + 1000);
      setBoard((current) => ({ ...current, position: ACTIONS[name].position }));
      await sleep(DURATION + 1000);
    });
  }

  return (
    <>
      <DemoBoard
        key={board.key}
        build={build}
        boardRef={root}
        style={{ aspectRatio: `${COLUMNS} / ${ROWS}` }}
        options={{
          ...boardColors,
          id: boardId,
          position: board.position,
          chessboardRows: ROWS,
          chessboardColumns: COLUMNS,
          animationDurationInMs: DURATION,
          allowDrawingArrows: false,
          alphaNotationStyle: NOTATION,
          numericNotationStyle: NOTATION,
        }}
      />
      <div className="actions">
        {(Object.keys(ACTIONS) as Action[]).map((name) => (
          <button key={name} type="button" className="control" disabled={busy} onClick={() => play(name)}>
            {ACTIONS[name].label}
          </button>
        ))}
      </div>
      <SlideResult snapshots={snapshots} action={action} />
      <EventLog store={log} />
    </>
  );
}

import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { afterPaint } from '../../bench/paint.ts';
import { flickered, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import { DemoBoard, EventLog, paintedStep, sleep, useBusy, useTimers, Verdict, type DemoProps } from '../DemoParts.tsx';
import { useLog, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

const DURATION = 2000;
const REPLY_DELAY = 500;
const WATCH = 2 * DURATION + REPLY_DELAY + 1000;

// White can castle short; the reply is 1... e5.
const CASTLE_START = 'rnbqkbnr/pppppppp/8/8/8/5NP1/PPPPPPBP/RNBQK2R w KQkq - 0 1';
const CASTLED = 'rnbqkbnr/pppppppp/8/8/8/5NP1/PPPPPPBP/RNBQ1RK1 b kq - 1 1';
const CASTLE_REPLY = 'rnbqkbnr/pppp1ppp/8/4p3/8/5NP1/PPPPPPBP/RNBQ1RK1 w kq - 0 2';
// A pawn promotes on b8; the reply is the king's step from g6 to f5.
const PROMOTION_START = '8/1P6/6k1/8/8/8/8/4K3 w - - 0 1';
const PROMOTED = '1Q6/8/6k1/8/8/8/8/4K3 b - - 0 1';
const PROMOTION_REPLY = '1Q6/8/8/5k2/8/8/8/4K3 w - - 1 2';

const FLOWS = {
  castle: {
    label: 'Castle by drag, reply after 0.5 s',
    start: CASTLE_START,
    reply: { square: 'e5', piece: 'bP', text: 'the e-pawn' },
  },
  promotion: {
    label: 'Promote, reply after 0.5 s',
    start: PROMOTION_START,
    reply: { square: 'f5', piece: 'bK', text: 'the black king' },
  },
};
type Flow = keyof typeof FLOWS;

function ReplyResult({ snapshots, flow }: { snapshots: Store<readonly Snapshot[]>; flow: Flow | null }) {
  const seen = useStoreValue(snapshots);
  if (!flow || seen.length === 0) return <Verdict state="neutral">Run a move to see whether the reply is undone.</Verdict>;
  const { square, piece, text } = FLOWS[flow].reply;
  const undone = flickered(seen.map(({ heading }) => heading[square] === piece));
  return (
    <Verdict state={undone ? 'bad' : 'ok'}>
      {undone
        ? `The reply was undone: ${text} was drawn heading to ${square}, back on its old square, then on ${square} again.`
        : `The reply was not undone: ${text} went to ${square} once.`}
    </Verdict>
  );
}

export default function B2Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const [busy, run] = useBusy(log);
  const timers = useTimers();
  const [board, setBoard] = useState({ key: 0, position: CASTLE_START });
  const [flow, setFlow] = useState<Flow | null>(null);

  function reply(position: string, text: string) {
    timers.later(() => {
      setBoard((current) => ({ ...current, position }));
      log.write(text);
    }, REPLY_DELAY);
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (board.position !== CASTLE_START || sourceSquare !== 'e1' || targetSquare !== 'g1') return false;
    // A drag by hand starts the recorder here; the scripted drag starts it here too.
    setFlow('castle');
    watch(WATCH);
    setBoard((current) => ({ ...current, position: CASTLED }));
    log.write('King dropped on g1: the page sets the castled position');
    reply(CASTLE_REPLY, 'Reply 1... e5 set');
    return true;
  }

  async function restart(name: Flow) {
    timers.clear();
    flushSync(() => {
      setBoard((current) => ({ key: current.key + 1, position: FLOWS[name].start }));
      setFlow(name);
    });
    await afterPaint();
    log.restart();
    log.write(`${FLOWS[name].label}; slides take ${DURATION} ms`);
  }

  function reset() {
    timers.clear();
    setBoard((current) => ({ key: current.key + 1, position: CASTLE_START }));
    setFlow(null);
    log.restart();
  }

  function castle() {
    run(async () => {
      await restart('castle');
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      await dragAlong(element, ['e1', 'f1', 'g1'], paintedStep);
      await sleep(WATCH);
    });
  }

  function promote() {
    run(async () => {
      await restart('promotion');
      watch(WATCH);
      setBoard((current) => ({ ...current, position: PROMOTED }));
      log.write('Position set: b7 → b8=Q');
      reply(PROMOTION_REPLY, 'Reply Kg6-f5 set');
      await sleep(WATCH);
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
          animationDurationInMs: DURATION,
          allowDrawingArrows: false,
          allowAutoScroll: false,
          onPieceDrop,
        }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={castle}>{FLOWS.castle.label}</button>
        <button type="button" className="control" disabled={busy} onClick={promote}>{FLOWS.promotion.label}</button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <ReplyResult snapshots={snapshots} flow={flow} />
      <EventLog store={log} />
    </>
  );
}

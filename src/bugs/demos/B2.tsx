import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { PieceDropHandlerArgs } from 'react-chessboard-stock';

import { dragAlong } from '../../bench/drag.ts';
import { afterPaint } from '../../bench/paint.ts';
import { flickered, type Snapshot } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import {
  DEFAULT_DURATION,
  DemoBoard,
  EventLog,
  sleep,
  useBusy,
  useTimers,
  Verdict,
  visibleStep,
  whitePiecesOnly,
  type DemoProps,
} from '../DemoParts.tsx';
import { usePageRun } from '../pageRuns.ts';
import { useLog, useStore, useStoreValue, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

/** Slow motion makes the flicker easy to see; normal speed is the library's default with an engine answering at once. */
const PACES = {
  slow: { duration: 2000, replyDelay: 500, text: 'slow motion: moves take 2 s, the reply comes 0.5 s after yours' },
  normal: { duration: DEFAULT_DURATION, replyDelay: 100, text: 'normal speed: moves take 0.3 s, the reply comes 0.1 s after yours' },
};
type Pace = keyof typeof PACES;

// White can castle short; the reply is 1... e5.
const CASTLE_START = 'rnbqkbnr/pppppppp/8/8/8/5NP1/PPPPPPBP/RNBQK2R w KQkq - 0 1';
const CASTLED = 'rnbqkbnr/pppppppp/8/8/8/5NP1/PPPPPPBP/RNBQ1RK1 b kq - 1 1';
const CASTLE_REPLY = 'rnbqkbnr/pppp1ppp/8/4p3/8/5NP1/PPPPPPBP/RNBQ1RK1 w kq - 0 2';
// A pawn promotes on b8; the reply is the king's step from g6 to f5.
const PROMOTION_START = '8/1P6/6k1/8/8/8/8/4K3 w - - 0 1';
const PROMOTED = '1Q6/8/6k1/8/8/8/8/4K3 b - - 0 1';
const PROMOTION_REPLY = '1Q6/8/8/5k2/8/8/8/4K3 w - - 1 2';

const FLOWS = {
  castle: { label: 'Castle', name: 'Castling', start: CASTLE_START, reply: { square: 'e5', piece: 'bP', text: 'the e-pawn' } },
  promotion: { label: 'Promote', name: 'Promotion', start: PROMOTION_START, reply: { square: 'f5', piece: 'bK', text: 'the black king' } },
};
type Flow = keyof typeof FLOWS;

function watchTime(pace: Pace): number {
  return 2 * PACES[pace].duration + PACES[pace].replyDelay + 1000;
}

/** A situation that finished earlier in the same run, kept so that both show after the run. */
type Earlier = { flow: Flow; undone: boolean } | null;

function undoneIn(seen: readonly Snapshot[], flow: Flow): boolean {
  const { square, piece } = FLOWS[flow].reply;
  return flickered(seen.map(({ heading }) => heading[square] === piece));
}

function FlowVerdict({ flow, undone }: { flow: Flow; undone: boolean }) {
  const { name, reply } = FLOWS[flow];
  const { square, text } = reply;
  return (
    <Verdict state={undone ? 'bad' : 'ok'}>
      {undone
        ? `${name}. The reply was undone: ${text} was drawn heading to ${square}, back on its old square, then on ${square} again.`
        : `${name}. The reply was not undone: ${text} went to ${square} once.`}
    </Verdict>
  );
}

type ResultProps = { snapshots: Store<readonly Snapshot[]>; earlier: Store<Earlier>; flow: Flow | null };

function ReplyResult({ snapshots, earlier, flow }: ResultProps) {
  const seen = useStoreValue(snapshots);
  const before = useStoreValue(earlier);
  const current = flow && seen.length > 0 ? <FlowVerdict flow={flow} undone={undoneIn(seen, flow)} /> : null;
  if (!before && !current) return <Verdict state="neutral">Run a move to see whether the reply is undone.</Verdict>;
  return (
    <>
      {before && <FlowVerdict flow={before.flow} undone={before.undone} />}
      {current}
    </>
  );
}

export default function B2Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const log = useLog();
  const { watch, snapshots } = useBoardRecorder(root, log);
  const earlier = useStore<Earlier>(() => null);
  const [busy, run] = useBusy(log);
  const timers = useTimers();
  const [board, setBoard] = useState({ key: 0, position: CASTLE_START, pace: 'slow' as Pace });
  const [flow, setFlow] = useState<Flow | null>(null);

  function reply(position: string, text: string, pace: Pace) {
    timers.later(() => {
      setBoard((current) => ({ ...current, position }));
      log.write(text);
    }, PACES[pace].replyDelay);
  }

  function onPieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
    if (board.position !== CASTLE_START || sourceSquare !== 'e1' || targetSquare !== 'g1') return false;
    // A drag by hand starts the recorder here; the scripted drag starts it here too.
    setFlow('castle');
    watch(watchTime(board.pace));
    setBoard((current) => ({ ...current, position: CASTLED }));
    log.write('You castled: the page sets the castled position');
    reply(CASTLE_REPLY, 'The opponent replies 1... e5', board.pace);
    return true;
  }

  /** A follow-up situation keeps the log and the result of the one before, so a run shows both. */
  async function restart(name: Flow, pace: Pace, followUp = false) {
    timers.clear();
    snapshots.update(() => []);
    flushSync(() => {
      setBoard((current) => ({ key: current.key + 1, position: FLOWS[name].start, pace }));
      setFlow(name);
    });
    await afterPaint();
    if (!followUp) {
      earlier.update(() => null);
      log.restart();
    }
    log.write(`${FLOWS[name].label}, ${PACES[pace].text}`);
  }

  function reset() {
    timers.clear();
    setBoard((current) => ({ key: current.key + 1, position: CASTLE_START, pace: 'slow' }));
    setFlow(null);
    earlier.update(() => null);
    log.restart();
  }

  async function castle(pace: Pace) {
    await restart('castle', pace);
    const element = root.current;
    if (!element) throw new Error('The board was closed');
    await dragAlong(element, ['e1', 'f1', 'g1'], visibleStep);
    await sleep(watchTime(pace));
  }

  async function promote(pace: Pace, followUp = false) {
    await restart('promotion', pace, followUp);
    watch(watchTime(pace));
    setBoard((current) => ({ ...current, position: PROMOTED }));
    log.write('Your pawn promotes: b7 → b8=Q');
    reply(PROMOTION_REPLY, 'The opponent replies Kg6-f5', pace);
    await sleep(watchTime(pace));
  }

  usePageRun(boardId, 'normal-speed', () =>
    run(async () => {
      await castle('normal');
      earlier.update(() => ({ flow: 'castle', undone: undoneIn(snapshots.get(), 'castle') }));
      await sleep(800);
      await promote('normal', true);
    }),
  );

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
          animationDurationInMs: PACES[board.pace].duration,
          allowDrawingArrows: false,
          allowAutoScroll: false,
          canDragPiece: whitePiecesOnly,
          onPieceDrop,
        }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={() => run(() => castle('slow'))}>
          Castle (slow motion)
        </button>
        <button type="button" className="control" disabled={busy} onClick={() => run(() => promote('slow'))}>
          Promote (slow motion)
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <ReplyResult snapshots={snapshots} earlier={earlier} flow={flow} />
      <EventLog store={log} />
    </>
  );
}

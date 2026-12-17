import { memo, useCallback, useImperativeHandle, useRef, useState, type Ref, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { fenStringToPositionObject } from 'react-chessboard-stock';
import type { Arrow } from 'react-chessboard-stock';

import { afterPaint } from '../../bench/paint.ts';
import { countArrows, readPieces } from '../../board/probe.ts';
import { settledPosition } from '../../board/squares.ts';
import { boardColors } from '../../boardColors.ts';
import type { BuildId } from '../../builds.ts';
import { arrowDrawingActions } from '../../input/mouse.ts';
import {
  AFTER_E4,
  DemoBoard,
  EventLog,
  formatArrows,
  sleep,
  START_FEN,
  useBusy,
  Verdict,
  type DemoProps,
} from '../DemoParts.tsx';
import { useLog, useStore, useStoreValue, type LogStore, type Store } from '../store.ts';
import { useBoardRecorder } from '../useBoardRecorder.ts';

const DURATION = 3000;
const RERENDER_DELAY = 500;

type ParentControls = { play: () => void; rerender: () => void };

type BoardProps = {
  build: BuildId;
  boardId: string;
  boardRef: RefObject<HTMLDivElement | null>;
  controls: Ref<ParentControls>;
  log: LogStore;
  onPlayed: () => void;
  onRendered: () => void;
};

/**
 * The parent of the board. Memoized so that only its own buttons re-render it: the demo's busy state must not, or
 * drawing an arrow would already erase it on a stock board.
 */
const ParentWithBoard = memo(function ParentWithBoard(props: BoardProps) {
  const { build, boardId, boardRef, controls, log, onPlayed, onRendered } = props;
  const [renders, setRenders] = useState(0);
  const [fen, setFen] = useState(START_FEN);
  // Rebuilt on every render, as when a parent derives the position object inline: a re-render keeps the same pieces.
  const position = fenStringToPositionObject(fen, 8, 8);
  const onArrowsChange = useCallback(
    ({ arrows }: { arrows: Arrow[] }) => log.write(`onArrowsChange(${formatArrows(arrows)})`),
    [log],
  );

  function play() {
    log.write(`The parent plays 1. e4; the slide takes ${DURATION} ms`);
    setFen(AFTER_E4);
    onPlayed();
  }

  function rerender() {
    log.write('Parent re-rendered; the position has the same pieces');
    setRenders((count) => count + 1);
    onRendered();
  }

  useImperativeHandle(controls, () => ({ play, rerender }));

  return (
    <>
      <DemoBoard
        build={build}
        boardRef={boardRef}
        options={{ ...boardColors, id: boardId, position, animationDurationInMs: DURATION, onArrowsChange }}
      />
      <div className="actions">
        <button type="button" className="control" disabled={fen !== START_FEN} onClick={play}>Play 1. e4</button>
        <button type="button" className="control" onClick={rerender}>Re-render parent</button>
        <span className="muted">Parent renders: {renders}</span>
      </div>
    </>
  );
});

function ArrowCount({ arrows }: { arrows: Store<number | null> }) {
  const count = useStoreValue(arrows);
  if (count === null) return <Verdict state="neutral">Arrows: draw an arrow, then re-render the parent.</Verdict>;
  return (
    <Verdict state={count > 0 ? 'ok' : 'bad'}>
      Arrows on the board: {count}.{count > 0 ? '' : ' The arrow was erased.'}
    </Verdict>
  );
}

/** When the parent re-rendered during the slide: how far into it, and when the pawn already stood on e4. */
type SlideCheck = { rerenderAt: number; landed: boolean };

function SlideResult({ slide }: { slide: Store<SlideCheck | null> }) {
  const check = useStoreValue(slide);
  if (!check) return <Verdict state="neutral">Slide: play 1. e4, then re-render the parent while the pawn slides.</Verdict>;
  const at = Math.round(check.rerenderAt);
  return (
    <Verdict state={check.landed ? 'bad' : 'ok'}>
      {check.landed
        ? `Slide: the pawn landed on e4 right after the re-render, ${at} ms into the ${DURATION} ms slide.`
        : `Slide: at the re-render, ${at} ms into the ${DURATION} ms slide, the pawn was still sliding.`}
    </Verdict>
  );
}

export default function B4Demo({ build, boardId }: DemoProps) {
  const root = useRef<HTMLDivElement>(null);
  const controls = useRef<ParentControls>(null);
  const playedAt = useRef<number | null>(null);
  const log = useLog();
  const { watch } = useBoardRecorder(root, log);
  const arrows = useStore<number | null>(() => null);
  const slide = useStore<SlideCheck | null>(() => null);
  const [busy, run] = useBusy(log);
  const [key, setKey] = useState(0);

  const onPlayed = useCallback(() => {
    playedAt.current = performance.now();
    // The move itself clears arrows on every build, so the arrow check starts over.
    arrows.update(() => null);
    slide.update(() => null);
    watch(DURATION + 1500);
  }, [arrows, slide, watch]);

  // Read after React and the board's effects have finished with the re-render.
  const onRendered = useCallback(() => {
    const started = playedAt.current;
    const rerenderAt = started === null ? null : performance.now() - started;
    void afterPaint()
      .then(afterPaint)
      .then(() => {
        const element = root.current;
        if (!element) return;
        arrows.update((count) => (count === null ? null : countArrows(element)));
        if (rerenderAt === null || rerenderAt >= DURATION) return;
        const landed = settledPosition(readPieces(element)).e4 === 'wP' && performance.now() - (started ?? 0) < DURATION;
        slide.update(() => ({ rerenderAt, landed }));
      });
  }, [arrows, slide]);

  function drawArrow() {
    run(async () => {
      const element = root.current;
      if (!element) throw new Error('The board was closed');
      log.write('Right-button drag e2 → e4');
      for (const action of arrowDrawingActions(element, ['e2', 'e3', 'e4'])) {
        action();
        await afterPaint();
      }
      await afterPaint();
      arrows.update(() => countArrows(element));
    });
  }

  function reset() {
    flushSync(() => setKey((current) => current + 1));
    playedAt.current = null;
    arrows.update(() => null);
    slide.update(() => null);
    log.restart();
  }

  function runSlideCheck() {
    run(async () => {
      reset();
      await afterPaint();
      controls.current?.play();
      await sleep(RERENDER_DELAY);
      controls.current?.rerender();
      await sleep(DURATION);
    });
  }

  return (
    <>
      <ParentWithBoard
        key={key}
        build={build}
        boardId={boardId}
        boardRef={root}
        controls={controls}
        log={log}
        onPlayed={onPlayed}
        onRendered={onRendered}
      />
      <div className="actions">
        <button type="button" className="control" disabled={busy} onClick={drawArrow}>Draw arrow e2 → e4</button>
        <button type="button" className="control secondary" disabled={busy} onClick={runSlideCheck}>
          Run the slide check
        </button>
        <button type="button" className="control secondary" disabled={busy} onClick={reset}>Reset</button>
      </div>
      <ArrowCount arrows={arrows} />
      <SlideResult slide={slide} />
      <EventLog store={log} />
    </>
  );
}

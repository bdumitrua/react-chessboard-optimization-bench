import { useCallback, useEffect, useRef, type RefObject } from 'react';

import { readOrientation, readPieces } from '../board/probe.ts';
import { headingPosition, PositionRecorder, settledPosition, type Snapshot } from '../board/squares.ts';
import { useStore, type LogStore } from './store.ts';

/**
 * Samples the board once per frame while a scripted move plays and logs what changes: the squares the pieces are on,
 * and where each one is drawn heading during a slide. The snapshots feed each page's verdict.
 */
export function useBoardRecorder(root: RefObject<HTMLElement | null>, log: LogStore, rows = 8) {
  const recorder = useRef(new PositionRecorder());
  const frame = useRef<number | null>(null);
  const snapshots = useStore<readonly Snapshot[]>(() => []);

  const stop = useCallback(() => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const watch = useCallback(
    (durationMs: number) => {
      stop();
      recorder.current.reset();
      snapshots.update(() => []);
      const end = performance.now() + durationMs;
      const tick = () => {
        const element = root.current;
        if (element) {
          const pieces = readPieces(element);
          const before = recorder.current.snapshots().length;
          const lines = recorder.current.push(
            settledPosition(pieces),
            headingPosition(pieces, readOrientation(element, rows)),
          );
          for (const line of lines) log.write(line);
          if (recorder.current.snapshots().length !== before) snapshots.update(() => [...recorder.current.snapshots()]);
        }
        frame.current = performance.now() < end ? requestAnimationFrame(tick) : null;
      };
      tick();
    },
    [log, root, rows, snapshots, stop],
  );

  return { watch, snapshots };
}

import { useEffect, useLayoutEffect, useRef } from 'react';

type Run = () => Promise<void>;

/** Scripts each board registers under a name, so one button on the page can run them on every board in turn. */
const registry = new Map<string, Run>();

function key(boardId: string, name: string): string {
  return `${boardId}:${name}`;
}

/** Registers a board's script under a name; the page button always calls the latest version. */
export function usePageRun(boardId: string, name: string, run: Run) {
  const latest = useRef(run);
  useLayoutEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const id = key(boardId, name);
    registry.set(id, () => latest.current());
    return () => {
      registry.delete(id);
    };
  }, [boardId, name]);
}

/** Runs the named script on each board, one after another, so two scripted drags never overlap. */
export async function runOnBoards(boardIds: readonly string[], name: string) {
  for (const boardId of boardIds) {
    const run = registry.get(key(boardId, name));
    if (run) await run();
  }
}

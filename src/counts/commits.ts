import type { FiberLike } from './fiberCounts.ts';

type CommitListener = (root: { current: FiberLike }) => void;

declare global {
  interface Window {
    /** Filled by the inline script in counts/index.html, which must run before React DOM loads. */
    __renderCountListeners?: Set<CommitListener>;
  }
}

export function isCommitHookInstalled(): boolean {
  return window.__renderCountListeners instanceof Set;
}

/** Calls the listener with the fiber root after every React commit on the page. */
export function onCommit(listener: CommitListener): () => void {
  const listeners = window.__renderCountListeners;
  if (!listeners) return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

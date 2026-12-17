import { useState, useSyncExternalStore } from 'react';

/**
 * A value outside React state. Demo readouts subscribe to it, so writing to it never re-renders the component that owns
 * the board: on the B4 page any re-render of that component is itself the bug. Listeners hear about a change after the
 * current task's microtasks, so board callbacks that run while the board renders (canDragPiece) can write too.
 */
export class Store<T> {
  private value: T;
  private readonly listeners = new Set<() => void>();
  private pending = false;

  constructor(initial: T) {
    this.value = initial;
  }

  get = (): T => this.value;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(change: (current: T) => T) {
    const next = change(this.value);
    if (Object.is(next, this.value)) return;
    this.value = next;
    if (this.pending) return;
    this.pending = true;
    queueMicrotask(() => {
      this.pending = false;
      for (const listener of this.listeners) listener();
    });
  }
}

export type LogEntry = { id: number; time: number; text: string };

/** Lines with the time since the last restart, newest last; only the latest 80 are kept. */
export class LogStore extends Store<readonly LogEntry[]> {
  private origin = performance.now();
  private nextId = 0;

  constructor() {
    super([]);
  }

  write(text: string) {
    const entry = { id: this.nextId, time: performance.now() - this.origin, text };
    this.nextId += 1;
    this.update((entries) => [...entries.slice(-79), entry]);
  }

  restart() {
    this.origin = performance.now();
    this.update(() => []);
  }
}

export function useStore<T>(initial: () => T): Store<T> {
  const [store] = useState(() => new Store(initial()));
  return store;
}

export function useLog(): LogStore {
  const [store] = useState(() => new LogStore());
  return store;
}

export function useStoreValue<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

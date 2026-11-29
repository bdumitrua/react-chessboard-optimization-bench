import type { BenchSample } from './bench.ts';

/**
 * A posted task runs after the tasks queued before it, so React work scheduled by the change (renders that effects
 * start, such as dnd-kit's hovered square) is done by then.
 */
function nextTask(): Promise<number> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      const now = performance.now();
      channel.port1.close();
      channel.port2.close();
      resolve(now);
    };
    channel.port2.postMessage(null);
  });
}

/** The posted task runs after the rendering update containing the animation frame callback. */
export function afterPaint(): Promise<number> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        const now = performance.now();
        channel.port1.close();
        channel.port2.close();
        resolve(now);
      };
      channel.port2.postMessage(null);
    });
  });
}

export async function measurePaints(
  play: (step: (change: () => void) => Promise<void>) => Promise<void>,
): Promise<BenchSample> {
  const type = 'long-animation-frame';
  const entries: PerformanceEntry[] = [];
  const observer =
    typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes(type)
      ? new PerformanceObserver((list) => entries.push(...list.getEntries()))
      : null;
  observer?.observe({ type });
  const workTimes: number[] = [];
  const frameTimes: number[] = [];
  const started = performance.now();
  try {
    await play(async (change) => {
      const before = performance.now();
      change();
      workTimes.push((await nextTask()) - before);
      frameTimes.push((await afterPaint()) - before);
    });
    const ended = performance.now();
    if (observer) entries.push(...observer.takeRecords());
    const longFrames = observer
      ? entries.filter((entry) => entry.startTime < ended && entry.startTime + entry.duration > started).length
      : null;
    return { workTimes, frameTimes, longFrames };
  } finally {
    observer?.disconnect();
  }
}

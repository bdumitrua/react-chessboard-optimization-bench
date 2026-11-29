import { flushSync } from 'react-dom';

import { DRAG_PATH } from './bench.ts';
import { afterPaint } from './paint.ts';

type Point = { x: number; y: number };
type Phase = 'down' | 'move' | 'up';

function center(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function dispatch(target: EventTarget, phase: Phase, point: Point) {
  const options = {
    bubbles: true,
    cancelable: true,
    clientX: point.x,
    clientY: point.y,
    button: 0,
    buttons: phase === 'up' ? 0 : 1,
  };
  // Match the browser input sequence so either dnd-kit activator can attach its document listeners.
  flushSync(() => {
    target.dispatchEvent(
      new PointerEvent(`pointer${phase}`, { ...options, pointerId: 1, pointerType: 'mouse', isPrimary: true }),
    );
    target.dispatchEvent(new MouseEvent(`mouse${phase}`, options));
  });
}

/** dnd-kit's announcement for screen readers: the only public sign of which square it counts as hovered. */
function announcement(document: Document): string {
  return document.querySelector('[id^="DndLiveRegion"]')?.textContent ?? '';
}

/**
 * Wait until dnd-kit itself reports the pointer over the last square: on a slow phone the release could come before it
 * had counted the last move, and the piece dropped "off the board" with the pointer right over e4.
 */
async function settleOver(document: Document, square: string, point: Point) {
  const hovered = `moved over droppable area ${square}.`;
  for (let attempt = 0; attempt < 30 && !announcement(document).endsWith(hovered); attempt += 1) {
    dispatch(document, 'move', { x: point.x + (attempt % 2 === 0 ? 1 : 0), y: point.y });
    await afterPaint();
  }
  return announcement(document).endsWith(hovered);
}

/** What was under the pointer when it was released, to explain a drop that missed e4. */
function describeRelease(root: HTMLElement, point: Point): string {
  const hit = root.ownerDocument.elementFromPoint(point.x, point.y);
  const square = hit?.closest('[data-square]')?.getAttribute('data-square');
  const board = root.getBoundingClientRect();
  const view = root.ownerDocument.defaultView;
  return [
    `under the pointer: ${square ?? hit?.tagName.toLowerCase() ?? 'nothing'}`,
    `point ${Math.round(point.x)},${Math.round(point.y)}`,
    `board ${Math.round(board.left)},${Math.round(board.top)} ${Math.round(board.width)}×${Math.round(board.height)}`,
    `scroll ${Math.round(view?.scrollX ?? 0)},${Math.round(view?.scrollY ?? 0)}`,
    `dnd-kit: "${announcement(root.ownerDocument)}"`,
  ].join(', ');
}

export async function dragAcrossBoard(root: HTMLElement, step: (change: () => void) => Promise<void>): Promise<string> {
  const [source, ...targets] = DRAG_PATH.map((square) => {
    const cell = root.querySelector(`[data-square="${square}"]`);
    if (!cell) throw new Error(`Square ${square} was not found`);
    return cell;
  });
  const piece = source?.querySelector('[data-piece]');
  if (!source || !piece) throw new Error('No piece found on e2');

  const start = center(source);
  const document = root.ownerDocument;
  await step(() => {
    dispatch(piece, 'down', start);
    // dnd-kit consumes the first move past its activation threshold to start the drag.
    dispatch(document, 'move', { x: start.x + 2, y: start.y });
  });
  // Squares are measured at each step: anything that scrolls the page moves them under the pointer.
  for (const target of targets) {
    await step(() => dispatch(document, 'move', center(target)));
  }
  // dnd-kit commits the final droppable in an effect. Give it time to settle before releasing; not measured.
  await afterPaint();
  const lastTarget = targets.at(-1);
  const lastSquare = DRAG_PATH.at(-1);
  if (!lastTarget || !lastSquare) throw new Error('The drag path has no destination');
  const destination = center(lastTarget);
  const isOverTarget = await settleOver(document, lastSquare, destination);
  const release = describeRelease(root, destination);
  if (!isOverTarget) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    throw new Error(`The drag never reached ${lastSquare} (${release}).`);
  }
  await step(() => dispatch(document, 'up', destination));
  return release;
}

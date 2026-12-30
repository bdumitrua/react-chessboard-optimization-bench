import { flushSync } from 'react-dom';

import { DRAG_PATH } from './bench.ts';
import { afterPaint } from './paint.ts';
import { withoutRealPointer } from './realPointer.ts';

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

/**
 * dnd-kit's live region for the board being dragged on: its announcement for screen readers is the only public sign
 * of which square it counts as hovered. Each board has its own region, rendered right after the hidden instructions its
 * draggables name in aria-describedby. A page with two boards has two regions, so the first one in the document is
 * only the fallback.
 */
function liveRegion(handle: Element): Element | null {
  const document = handle.ownerDocument;
  const draggable = handle.closest('[aria-describedby]') ?? handle.querySelector('[aria-describedby]');
  const instructions = document.getElementById(draggable?.getAttribute('aria-describedby') ?? '');
  const region = instructions?.nextElementSibling;
  return region?.id.startsWith('DndLiveRegion') ? region : document.querySelector('[id^="DndLiveRegion"]');
}

function announcement(region: Element | null): string {
  return region?.textContent ?? '';
}

/**
 * Wait until dnd-kit itself reports the pointer over the last square: on a slow phone the release could come before it
 * had counted the last move, and the piece dropped "off the board" with the pointer right over e4.
 */
async function settleOver(document: Document, region: Element | null, square: string, point: Point) {
  const hovered = `moved over droppable area ${square}.`;
  for (let attempt = 0; attempt < 30 && !announcement(region).endsWith(hovered); attempt += 1) {
    dispatch(document, 'move', { x: point.x + (attempt % 2 === 0 ? 1 : 0), y: point.y });
    await afterPaint();
  }
  return announcement(region).endsWith(hovered);
}

/** What was under the pointer when it was released, to explain a drop that missed e4. */
function describeRelease(root: HTMLElement, region: Element | null, point: Point): string {
  const hit = root.ownerDocument.elementFromPoint(point.x, point.y);
  const square = hit?.closest('[data-square]')?.getAttribute('data-square');
  const board = root.getBoundingClientRect();
  const view = root.ownerDocument.defaultView;
  return [
    `under the pointer: ${square ?? hit?.tagName.toLowerCase() ?? 'nothing'}`,
    `point ${Math.round(point.x)},${Math.round(point.y)}`,
    `board ${Math.round(board.left)},${Math.round(board.top)} ${Math.round(board.width)}×${Math.round(board.height)}`,
    `scroll ${Math.round(view?.scrollX ?? 0)},${Math.round(view?.scrollY ?? 0)}`,
    `dnd-kit: "${announcement(region)}"`,
  ].join(', ');
}

type Step = (change: () => void) => Promise<void>;

/** Drag the piece on the first square of the path over each later square and drop it on the last one. */
export async function dragAlong(root: HTMLElement, path: readonly string[], step: Step): Promise<string> {
  const [first, ...squares] = path;
  const source = first ? root.querySelector(`[data-square="${first}"]`) : null;
  if (!source) throw new Error(`Square ${first ?? '(none)'} was not found`);
  const piece = source.querySelector('[data-piece]');
  if (!piece) throw new Error(`No piece found on ${first}`);
  return dragFrom(root, piece, squares, step);
}

/** Drag an element, such as a spare piece next to the board, over the squares and drop it on the last one. */
export function dragFrom(root: HTMLElement, handle: Element, squares: readonly string[], step: Step): Promise<string> {
  return withoutRealPointer(() => runDrag(root, handle, squares, step));
}

async function runDrag(root: HTMLElement, handle: Element, squares: readonly string[], step: Step): Promise<string> {
  const targets = squares.map((square) => {
    const cell = root.querySelector(`[data-square="${square}"]`);
    if (!cell) throw new Error(`Square ${square} was not found`);
    return cell;
  });

  const start = center(handle);
  const document = root.ownerDocument;
  // Looked up before the drag starts, while the handle is surely in the board.
  const region = liveRegion(handle);
  await step(() => {
    dispatch(handle, 'down', start);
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
  const lastSquare = squares.at(-1);
  if (!lastTarget || !lastSquare) throw new Error('The drag path has no destination');
  const destination = center(lastTarget);
  const isOverTarget = await settleOver(document, region, lastSquare, destination);
  const release = describeRelease(root, region, destination);
  if (!isOverTarget) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    throw new Error(`The drag never reached ${lastSquare} (${release}).`);
  }
  await step(() => dispatch(document, 'up', destination));
  return release;
}

export function dragAcrossBoard(root: HTMLElement, step: Step): Promise<string> {
  return dragAlong(root, DRAG_PATH, step);
}

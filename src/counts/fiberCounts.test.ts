import { describe, expect, it } from 'vitest';

import { categoryOf, categoryOfElement, renderedInScope, type ElementLike, type FiberLike } from './fiberCounts.ts';
import { StepTally } from './tally.ts';

type FakeElement = ElementLike & { children: FakeElement[] };

function element(tagName: string, attributes: Record<string, string> = {}, children: FakeElement[] = []): FakeElement {
  const node: FakeElement = {
    tagName,
    id: attributes.id ?? '',
    parentElement: null,
    firstElementChild: children[0] ?? null,
    children,
    getAttribute: (name) => attributes[name] ?? null,
  };
  for (const child of children) child.parentElement = node;
  return node;
}

let nextType = 0;
type Spec = { tag: number; type?: unknown; element?: FakeElement; worked?: boolean; children?: Spec[] };

/** Builds a committed fiber tree; `worked` sets the PerformedWork flag. */
function fiber({ tag, type, element: stateNode, worked = false, children = [] }: Spec): FiberLike {
  const node: FiberLike = {
    tag,
    type: type ?? `type-${(nextType += 1)}`,
    flags: worked ? 1 : 0,
    child: null,
    sibling: null,
    alternate: null,
    stateNode: stateNode ?? null,
  };
  const built = children.map(fiber);
  node.child = built[0] ?? null;
  built.forEach((child, index) => {
    child.sibling = built[index + 1] ?? null;
  });
  return node;
}

function names(fibers: FiberLike[]): unknown[] {
  return fibers.map(({ type }) => type);
}

const SCOPE = 'scope';
const isScope = (node: FiberLike) => node.type === SCOPE;

describe('render counts from the fiber tree', () => {
  it('counts every component inside the scope on the first commit, and none outside it', () => {
    const root = fiber({
      tag: 3,
      children: [
        { tag: 0, type: 'Page', children: [{ tag: 0, type: SCOPE, children: [{ tag: 15, type: 'Square', children: [{ tag: 5 }] }] }] },
      ],
    });
    expect(names(renderedInScope(root, isScope))).toEqual(['Square']);
  });

  it('counts components that performed work, skips subtrees the commit did not reach, and counts new ones', () => {
    // Previous commit.
    const untouched = fiber({ tag: 15, type: 'Untouched', worked: true });
    const before = fiber({
      tag: 3,
      children: [{ tag: 0, type: SCOPE, children: [{ tag: 15, type: 'Board', children: [{ tag: 15, type: 'Square' }] }] }],
    });
    // Next commit: the board bailed out, one square rendered, a piece mounted, and an untouched subtree kept its
    // old child pointer even though its fibers still carry an old PerformedWork flag.
    const previousScope = before.child!;
    const previousBoard = previousScope.child!;
    const previousSquare = previousBoard.child!;
    const square = fiber({ tag: 15, type: 'Square', worked: true, children: [{ tag: 0, type: 'Piece' }] });
    square.alternate = previousSquare;
    const board = fiber({ tag: 15, type: 'Board' });
    board.child = square;
    board.alternate = previousBoard;
    const kept = fiber({ tag: 0, type: 'Kept' });
    kept.child = untouched;
    const previousKept = fiber({ tag: 0, type: 'Kept' });
    previousKept.child = untouched;
    kept.alternate = previousKept;
    square.sibling = kept;
    const scope = fiber({ tag: 0, type: SCOPE });
    scope.child = board;
    scope.alternate = previousScope;
    const root = fiber({ tag: 3 });
    root.child = scope;
    root.alternate = before;

    expect(names(renderedInScope(root, isScope))).toEqual(['Square', 'Piece']);
  });

  it('counts a memo with a custom comparison once, by its inner function', () => {
    const root = fiber({
      tag: 3,
      children: [{ tag: 0, type: SCOPE, children: [{ tag: 14, type: 'MemoWrapper', children: [{ tag: 0, type: 'Inner' }] }] }],
    });
    expect(names(renderedInScope(root, isScope))).toEqual(['Inner']);
  });

  it('classifies components by the element they render themselves', () => {
    const squareElement = element('div', { 'data-square': 'e2' });
    const dropElement = element('div', {}, [squareElement]);
    const pieceElement = element('div', { 'data-piece': 'wP' }, [element('svg')]);
    const svgInPiece = pieceElement.children[0]!;
    const dragElement = element('div', { 'aria-roledescription': 'draggable' }, [pieceElement]);
    const arrowsElement = element('svg');
    const boardElement = element('div', { id: 'counts-board' }, [dropElement, arrowsElement]);
    const spareElement = element('div', { 'aria-roledescription': 'draggable' });
    element('div', { 'data-spare-zone': '' }, [element('div', {}, [spareElement])]);

    expect(categoryOfElement(squareElement)).toBe('squares');
    expect(categoryOfElement(dropElement)).toBe('dropWrappers');
    expect(categoryOfElement(pieceElement)).toBe('pieces');
    expect(categoryOfElement(svgInPiece)).toBe('pieceImages');
    expect(categoryOfElement(dragElement)).toBe('dragWrappers');
    expect(categoryOfElement(arrowsElement)).toBe('arrows');
    expect(categoryOfElement(boardElement)).toBe('other');
    expect(categoryOfElement(spareElement)).toBe('spare');

    // A Square fiber renders its element directly; a provider only wraps the board component.
    expect(categoryOf(fiber({ tag: 15, children: [{ tag: 5, element: squareElement }] }))).toBe('squares');
    const provider = fiber({
      tag: 0,
      children: [{ tag: 10, children: [{ tag: 15, children: [{ tag: 5, element: boardElement }] }] }],
    });
    expect(categoryOf(provider)).toBe('other');
    // A SparePiece renders a drag wrapper component and no element of its own.
    expect(categoryOf(fiber({ tag: 0, children: [{ tag: 0, children: [{ tag: 5, element: spareElement }] }] }))).toBe(
      'spare',
    );
  });

  it('totals renders per step and keeps the largest step', () => {
    const tally = new StepTally();
    tally.add('squares');
    tally.begin();
    tally.add('squares');
    tally.add('squares');
    tally.add('arrows');
    tally.end();
    tally.begin();
    tally.add('squares');
    tally.end();
    tally.add('pieces');
    const summary = tally.summary();
    expect(tally.steps).toBe(2);
    expect(summary.squares).toEqual({ total: 3, peak: 2 });
    expect(summary.arrows).toEqual({ total: 1, peak: 1 });
    expect(summary.pieces).toEqual({ total: 0, peak: 0 });
  });
});

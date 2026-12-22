/**
 * Per-component render counts from React's commit hook, the way React DevTools and react-scan read a commit: walk the
 * parts of the fiber tree that the commit changed and count the components that performed work.
 *
 * The library's components are internal and the production build renames them, so a component is identified by the
 * DOM it renders itself (data-square, data-piece, dnd-kit's draggable attributes and so on), not by its name.
 */

/** The fields of a React fiber this module reads. */
export type FiberLike = {
  tag: number;
  type: unknown;
  flags: number;
  child: FiberLike | null;
  sibling: FiberLike | null;
  alternate: FiberLike | null;
  stateNode: unknown;
};

/** The fields of a DOM element the classification reads, so tests can pass plain objects. */
export type ElementLike = {
  tagName: string;
  id: string;
  parentElement: ElementLike | null;
  firstElementChild: ElementLike | null;
  getAttribute(name: string): string | null;
};

export const CATEGORIES = [
  'squares',
  'pieces',
  'pieceImages',
  'dragWrappers',
  'dropWrappers',
  'arrows',
  'spare',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  squares: 'Squares',
  pieces: 'Pieces',
  pieceImages: 'Piece images',
  dragWrappers: 'Drag wrappers',
  dropWrappers: 'Drop wrappers',
  arrows: 'Arrows',
  spare: 'Spare pieces',
  other: 'Other',
};

/** Marks the row of spare pieces; every component inside it counts as a spare piece. */
export const SPARE_ZONE_ATTRIBUTE = 'data-spare-zone';

// React work tags and the PerformedWork flag. They have not changed from React 17 to 19.
const FUNCTION_COMPONENT = 0;
const CLASS_COMPONENT = 1;
const HOST_COMPONENT = 5;
const FORWARD_REF = 11;
const MEMO_COMPONENT = 14;
const SIMPLE_MEMO_COMPONENT = 15;
const HOST_HOISTABLE = 26;
const HOST_SINGLETON = 27;
const PERFORMED_WORK = 1;

// memo() with a custom comparison keeps the wrapper and the function as two fibers that both report work; only the
// function is counted, so a component counts once whichever way it is memoized.
const COUNTED_TAGS = new Set([FUNCTION_COMPONENT, CLASS_COMPONENT, FORWARD_REF, SIMPLE_MEMO_COMPONENT]);
const COMPONENT_TAGS = new Set([...COUNTED_TAGS, MEMO_COMPONENT]);
const HOST_TAGS = new Set([HOST_COMPONENT, HOST_HOISTABLE, HOST_SINGLETON]);

/**
 * The components inside a scope that rendered in the commit whose root fiber is given, mounts included. A subtree the
 * commit did not touch keeps its old child fibers (`child` is the same object in both trees), so the walk skips it, as
 * React DevTools does; fibers there still carry flags from the commit that last rendered them.
 */
export function renderedInScope(root: FiberLike, isScope: (fiber: FiberLike) => boolean): FiberLike[] {
  const rendered: FiberLike[] = [];

  function mount(fiber: FiberLike, inScope: boolean) {
    if (inScope && COUNTED_TAGS.has(fiber.tag)) rendered.push(fiber);
    const childScope = inScope || isScope(fiber);
    for (let child = fiber.child; child; child = child.sibling) mount(child, childScope);
  }

  function update(next: FiberLike, previous: FiberLike, inScope: boolean) {
    if (inScope && COUNTED_TAGS.has(next.tag) && (next.flags & PERFORMED_WORK) !== 0) rendered.push(next);
    if (next.child === previous.child) return;
    const childScope = inScope || isScope(next);
    for (let child = next.child; child; child = child.sibling) {
      if (child.alternate) update(child, child.alternate, childScope);
      else mount(child, childScope);
    }
  }

  if (root.alternate) update(root, root.alternate, false);
  else mount(root, false);
  return rendered;
}

function asElement(node: unknown): ElementLike | null {
  return node !== null && typeof node === 'object' && typeof (node as ElementLike).getAttribute === 'function'
    ? (node as ElementLike)
    : null;
}

/** The first DOM element under a fiber; with ownOnly, only elements the component renders itself, not its children. */
function firstElement(fiber: FiberLike, ownOnly: boolean): ElementLike | null {
  for (let child = fiber.child; child; child = child.sibling) {
    if (HOST_TAGS.has(child.tag)) {
      const element = asElement(child.stateNode);
      if (element) return element;
      continue;
    }
    if (ownOnly && COMPONENT_TAGS.has(child.tag)) continue;
    const found = firstElement(child, ownOnly);
    if (found) return found;
  }
  return null;
}

function inSpareZone(element: ElementLike): boolean {
  for (let current: ElementLike | null = element; current; current = current.parentElement) {
    if (current.getAttribute(SPARE_ZONE_ATTRIBUTE) !== null) return true;
  }
  return false;
}

export function categoryOfElement(element: ElementLike): Category {
  if (inSpareZone(element)) return 'spare';
  if (element.getAttribute('data-square') !== null) return 'squares';
  if (element.getAttribute('data-piece') !== null) return 'pieces';
  if (element.getAttribute('aria-roledescription') === 'draggable') return 'dragWrappers';
  if (element.firstElementChild?.getAttribute('data-square') != null) return 'dropWrappers';
  if (element.tagName.toLowerCase() === 'svg') {
    const parent = element.parentElement;
    if (parent?.getAttribute('data-piece') != null) return 'pieceImages';
    if (parent?.id.endsWith('-board')) return 'arrows';
  }
  return 'other';
}

/**
 * A component is classified by the first element it renders itself: a Square renders the data-square element, a
 * Droppable the element around it, and so on. Components that only wrap other components, like a SparePiece or the
 * providers, have no element of their own; they count as spare pieces inside the spare row and as other elsewhere.
 */
export function categoryOf(fiber: FiberLike): Category {
  const own = firstElement(fiber, true);
  if (own) return categoryOfElement(own);
  const inner = firstElement(fiber, false);
  return inner && inSpareZone(inner) ? 'spare' : 'other';
}

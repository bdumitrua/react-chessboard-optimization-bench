type MouseType = 'mousedown' | 'mouseup' | 'mouseover' | 'click' | 'contextmenu';
type Button = 0 | 2;

export function squareCell(root: ParentNode, square: string): HTMLElement {
  const cell = root.querySelector<HTMLElement>(`[data-square="${square}"]`);
  if (!cell) throw new Error(`Square ${square} was not found`);
  return cell;
}

function fire(target: Element, type: MouseType, button: Button, buttons: number) {
  const rect = target.getBoundingClientRect();
  target.dispatchEvent(
    new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
      button,
      buttons,
    }),
  );
}

/** When the system sends contextmenu: Windows after the right button is released, macOS and Linux as it is pressed. */
export type MenuAt = 'release' | 'press';

/** The inner notation span holds the rank number on the first file and the file letter on the first rank. */
const NOTATION = ':scope > span span';

/**
 * A right-button drag along the path, one action per input event. Crossing a square, a real pointer sends mouseover
 * from the piece and the notation under it before the square itself, and each one bubbles to the square's handler.
 * The path's squares are looked up now and their elements again at each action, in case the board replaced them.
 */
export function arrowDrawingActions(
  root: ParentNode,
  path: readonly string[],
  menuAt: MenuAt = 'release',
): (() => void)[] {
  const [first, ...rest] = path;
  const last = path.at(-1);
  if (!first || !last || rest.length === 0) throw new Error('An arrow needs at least two squares');
  const crossings = rest.flatMap((square) => {
    const cell = squareCell(root, square);
    const parts: (() => Element | null)[] = [];
    if (cell.querySelector('[data-piece]')) parts.push(() => squareCell(root, square).querySelector('[data-piece]'));
    if (cell.querySelector(NOTATION)) parts.push(() => squareCell(root, square).querySelector(NOTATION));
    parts.push(() => squareCell(root, square));
    return parts.map((target) => () => {
      const element = target();
      if (!element) throw new Error(`The board changed under ${square} while drawing`);
      fire(element, 'mouseover', 2, 2);
    });
  });
  return [
    () => {
      const cell = squareCell(root, first);
      fire(cell, 'mousedown', 2, 2);
      if (menuAt === 'press') fire(cell, 'contextmenu', 2, 2);
    },
    ...crossings,
    () => {
      const cell = squareCell(root, last);
      fire(cell, 'mouseup', 2, 0);
      // Windows sends contextmenu after the release; the board ends the arrow there.
      if (menuAt === 'release') fire(cell, 'contextmenu', 2, 0);
    },
  ];
}

/** A right click on the square without moving, as two actions: press, then release, each with contextmenu where the system sends it. */
export function rightClickActions(root: ParentNode, square: string, menuAt: MenuAt): (() => void)[] {
  return [
    () => {
      const cell = squareCell(root, square);
      fire(cell, 'mousedown', 2, 2);
      if (menuAt === 'press') fire(cell, 'contextmenu', 2, 2);
    },
    () => {
      const cell = squareCell(root, square);
      fire(cell, 'mouseup', 2, 0);
      if (menuAt === 'release') fire(cell, 'contextmenu', 2, 0);
    },
  ];
}

/** One action per left click: press, release and click on the square. */
export function clickActions(root: ParentNode, squares: readonly string[]): (() => void)[] {
  return squares.map((square) => () => {
    const cell = squareCell(root, square);
    fire(cell, 'mousedown', 0, 1);
    fire(cell, 'mouseup', 0, 0);
    fire(cell, 'click', 0, 0);
  });
}

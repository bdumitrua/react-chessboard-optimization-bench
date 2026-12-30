const POINTER_EVENTS = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'mousedown',
  'mousemove',
  'mouseup',
  'mouseover',
  'mouseout',
  'touchstart',
  'touchend',
  'contextmenu',
];

/**
 * Do the work while the real mouse or finger cannot reach the boards: the library cannot tell it from the scripted
 * pointer, so moving it pulled the dragged piece away or rendered extra squares. The browser marks only real events as
 * trusted; they stop at the window, before the listeners of dnd-kit and React. A press on a button goes through, or
 * Stop would not work.
 */
export async function withoutRealPointer<T>(work: () => Promise<T>): Promise<T> {
  const stopReal = (event: Event) => {
    const isButtonPress =
      event.type === 'pointerdown' && event.target instanceof Element && event.target.closest('button') !== null;
    if (event.isTrusted && !isButtonPress) event.stopImmediatePropagation();
  };
  for (const type of POINTER_EVENTS) window.addEventListener(type, stopReal, true);
  try {
    return await work();
  } finally {
    for (const type of POINTER_EVENTS) window.removeEventListener(type, stopReal, true);
  }
}

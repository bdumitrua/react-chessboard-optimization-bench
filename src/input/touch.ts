/** Which events a tap sends: a browser with pointer events (Chrome) sends each pointer event before its touch event. */
export type TapOrder = 'touch' | 'pointer';
type TapEvent = 'pointerdown' | 'touchstart' | 'pointerup' | 'touchend';

const TOUCH_ID = 7;

export function tapEvents(order: TapOrder): TapEvent[] {
  return order === 'pointer' ? ['pointerdown', 'touchstart', 'pointerup', 'touchend'] : ['touchstart', 'touchend'];
}

/** Scripted taps need the Touch constructor, which Safari and Firefox without touch support lack. */
export function canCreateTouches(): boolean {
  try {
    const touch = new Touch({ identifier: TOUCH_ID, target: document.body, clientX: 0, clientY: 0 });
    return new TouchEvent('touchstart', { touches: [touch] }).touches.length === 1;
  } catch {
    return false;
  }
}

function fire(target: Element, type: TapEvent) {
  const rect = target.getBoundingClientRect();
  const point = { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  const init = { bubbles: true, cancelable: true, composed: true };
  if (type === 'pointerdown' || type === 'pointerup') {
    target.dispatchEvent(
      new PointerEvent(type, {
        ...init,
        ...point,
        pointerId: TOUCH_ID,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerdown' ? 1 : 0,
      }),
    );
    return;
  }
  const touch = new Touch({ identifier: TOUCH_ID, target, ...point });
  const active = type === 'touchstart' ? [touch] : [];
  target.dispatchEvent(new TouchEvent(type, { ...init, touches: active, targetTouches: active, changedTouches: [touch] }));
}

/**
 * One action per event of a tap without movement, all sent to the same element as a real touch's events are. The
 * element is looked up again at each action, in case the board replaced it.
 */
export function tapActions(target: () => Element, order: TapOrder): (() => void)[] {
  const element = target();
  return tapEvents(order).map((type) => () => fire(element.isConnected ? element : target(), type));
}

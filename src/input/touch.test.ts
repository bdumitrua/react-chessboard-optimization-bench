import { describe, expect, it } from 'vitest';

import { tapEvents } from './touch.ts';

describe('scripted taps', () => {
  it('sends each pointer event before its touch event, or touch events alone', () => {
    expect(tapEvents('pointer')).toEqual(['pointerdown', 'touchstart', 'pointerup', 'touchend']);
    expect(tapEvents('touch')).toEqual(['touchstart', 'touchend']);
  });
});

import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';

import { turnOf } from '../board/squares.ts';
import { CATEGORIES } from './fiberCounts.ts';
import { COUNT_BUILDS, countCells, countsReport, mergeCountRow, type CountRow } from './report.ts';
import {
  ANIMATION_SETTLE_MS,
  ARROW_PATH,
  CLICK_SQUARES,
  COUNT_SCENARIOS,
  COUNT_SCENARIO_INFO,
  COUNT_SCENARIO_LABELS,
  isLockFlip,
  moveHints,
  planFor,
} from './scenarios.ts';

function row(scenario: CountRow['scenario'], build: CountRow['build'], squares = 0): CountRow {
  const counts = Object.fromEntries(CATEGORIES.map((category) => [category, { total: 0, peak: 0 }])) as CountRow['counts'];
  counts.squares = { total: squares, peak: squares };
  return { scenario, build, steps: 1, commits: 1, renderMs: 0.5, counts, check: null };
}

describe('render count scenarios', () => {
  it('describes and scripts every scenario', () => {
    for (const scenario of COUNT_SCENARIOS) {
      expect(COUNT_SCENARIO_LABELS[scenario]).not.toBe('');
      for (const text of Object.values(COUNT_SCENARIO_INFO[scenario])) expect(text).not.toBe('');
      expect(JSON.stringify(COUNT_SCENARIO_INFO[scenario])).not.toContain('\u2014');
      const { script } = planFor(scenario);
      if (script.kind === 'frames') expect(script.frames.length).toBeGreaterThan(0);
    }
  });

  it('replays S1 for P1, P3, P9 and P10 and updates the parent 100 times for P2, P4, P5 and P8', () => {
    for (const scenario of ['P1', 'P3', 'P9', 'P10'] as const) {
      const { script } = planFor(scenario);
      expect(script.kind === 'frames' && script.frames.every(({ kind }) => kind === 'position')).toBe(true);
      expect(script.kind === 'frames' && script.frames.length).toBe(60);
    }
    for (const scenario of ['P2', 'P4', 'P5', 'P8', 'P12', 'P13'] as const) {
      const { script } = planFor(scenario);
      expect(script.kind === 'frames' && script.frames.filter(({ kind }) => kind === 'parent').length).toBe(100);
    }
    expect(planFor('P1').setup.squareRenderer).toBe('stable');
    expect(planFor('P2').setup.squareRenderer).toBe('inline');
    expect(planFor('P3').setup).toEqual({ arrows: 'stable', spareRow: true });
    expect(planFor('P4').setup.arrows).toBe('inline');
    expect(planFor('P8').setup.inlinePosition).toBe(true);
  });

  it('checks the side to move only in P9, where each replay step is a FEN with the turn', () => {
    const plan = planFor('P9');
    expect(plan.check).toBe('turn');
    expect(plan.setup.turnBasedDrag).toBe(true);
    const turns = plan.script.kind === 'frames'
      ? plan.script.frames.map((frame) => (frame.kind === 'position' && typeof frame.position === 'string' ? turnOf(frame.position) : null))
      : [];
    expect(turns.slice(0, 4)).toEqual(['b', 'w', 'b', 'w']);
    expect(COUNT_SCENARIOS.filter((scenario) => planFor(scenario).check === 'turn')).toEqual(['P9']);
  });

  it('flips the P13 lock ten times over its 100 parent updates and checks after each flip', () => {
    expect(planFor('P13')).toMatchObject({ setup: { lockedDrag: true }, check: 'lock' });
    const flips = Array.from({ length: 100 }, (_, index) => index + 1).filter(isLockFlip);
    expect(flips).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(isLockFlip(0)).toBe(false);
    expect(COUNT_SCENARIOS.filter((scenario) => planFor(scenario).check === 'lock')).toEqual(['P13']);
  });

  it('builds P12\'s ten square styles as new objects with equal content on every call', () => {
    expect(planFor('P12').setup).toEqual({ inlineSquareStyles: true });
    const first = moveHints();
    const second = moveHints();
    expect(Object.keys(first)).toHaveLength(10);
    expect(second).toEqual(first);
    for (const square of Object.keys(first)) expect(second[square]).not.toBe(first[square]);
    expect(second).not.toBe(first);
  });

  it('waits for the default 300 ms slide in P10 only', () => {
    expect(planFor('P10').setup.animations).toBe(true);
    expect(ANIMATION_SETTLE_MS).toBeGreaterThan(300);
    expect(COUNT_SCENARIOS.filter((scenario) => planFor(scenario).settleMs > 0)).toEqual(['P10']);
  });

  it('draws the P6 arrow across eight squares of the a-file and clicks twenty empty squares in P7', () => {
    const start = new Chess();
    expect(ARROW_PATH).toHaveLength(8);
    expect(planFor('P6').script).toEqual({ kind: 'arrow', path: ARROW_PATH });
    expect(planFor('P6').setup.arrowDefaults).toBe(true);
    expect(CLICK_SQUARES).toHaveLength(20);
    expect(new Set(CLICK_SQUARES).size).toBe(20);
    for (const square of CLICK_SQUARES) expect(start.get(square)).toBeUndefined();
    expect(planFor('P7').script).toEqual({ kind: 'clicks', squares: CLICK_SQUARES });
  });

  it('drags ten times in P11 with a drop handler', () => {
    expect(planFor('P11')).toMatchObject({ setup: { drop: true }, script: { kind: 'drag', repeats: 10 } });
  });
});

describe('render count report', () => {
  it('keeps rows in scenario and build order and replaces a rerun', () => {
    let rows: CountRow[] = [];
    rows = mergeCountRow(rows, row('P2', 'stock'));
    rows = mergeCountRow(rows, row('P1', 'handlers'));
    rows = mergeCountRow(rows, row('P1', 'stock', 5));
    rows = mergeCountRow(rows, row('P1', 'stock', 7));
    expect(rows.map(({ scenario, build }) => `${scenario} ${build}`)).toEqual(['P1 stock', 'P1 handlers', 'P2 stock']);
    expect(rows[0]?.counts.squares.total).toBe(7);
    expect(COUNT_BUILDS[0]).toBe('stock');
  });

  it('shows totals with the largest step, and the turn check result', () => {
    const passing = { ...row('P9', 'stock', 64), steps: 60, check: { checks: 60, failedSteps: 0, firstFailure: null } };
    const failing = {
      ...row('P9', 'handlers', 2),
      steps: 60,
      check: { checks: 60, failedSteps: 59, firstFailure: 'ply 2, White to move: 16 pieces wrong' },
    };
    const lock = {
      ...row('P13', 'optimized'),
      steps: 100,
      check: { checks: 10, failedSteps: 5, firstFailure: 'update 10, locked: 32 pieces wrong' },
    };
    expect(countCells(passing).slice(0, 6)).toEqual(['P9', 'Stock', '60', '1', '0.5', '64 (64)']);
    expect(countCells(passing).at(-1)).toBe('pass (60 checks)');
    expect(countCells(failing).at(-1)).toBe('FAIL 59 of 60 (ply 2, White to move: 16 pieces wrong)');
    expect(countCells(lock).at(-1)).toBe('FAIL 5 of 10 (update 10, locked: 32 pieces wrong)');
    const report = countsReport([passing, failing]);
    expect(report.split('\n')[2]).toContain('| Scenario | Build | Steps | Commits | Render (ms) | Squares |');
    expect(report).toContain('"failedSteps": 59');
  });
});

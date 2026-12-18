import { BUILDS, type BuildId } from '../builds.ts';
import { CATEGORIES, CATEGORY_LABELS } from './fiberCounts.ts';
import { COUNT_SCENARIOS, type CountScenario } from './scenarios.ts';
import type { CategorySummary } from './tally.ts';

/** The builds the counts page compares, in table order. */
export const COUNT_BUILDS: readonly BuildId[] = [
  'stock', 'optimized', 'handlers', 'optimizedReviewed', 'handlersReviewed', 'simple', 'fixed',
];

/** A drag permission check (P9, P13): how many checks ran, how many failed, and the first failure. */
export type DragCheck = { checks: number; failedSteps: number; firstFailure: string | null };

export type CountRow = {
  scenario: CountScenario;
  build: BuildId;
  steps: number;
  /** Profiler commits that rendered the board during the steps. */
  commits: number;
  /** Summed Profiler actualDuration, in milliseconds. */
  renderMs: number;
  counts: CategorySummary;
  check: DragCheck | null;
};

export const COUNT_COLUMNS = [
  'Scenario',
  'Build',
  'Steps',
  'Commits',
  'Render (ms)',
  ...CATEGORIES.map((category) => CATEGORY_LABELS[category]),
  'Drag check',
];

function rowOrder({ scenario, build }: CountRow): number {
  return COUNT_SCENARIOS.indexOf(scenario) * COUNT_BUILDS.length + COUNT_BUILDS.indexOf(build);
}

/** A finished run replaces only its own scenario and build, so earlier rows stay in the table. */
export function mergeCountRow(rows: readonly CountRow[], row: CountRow): CountRow[] {
  const others = rows.filter(({ scenario, build }) => scenario !== row.scenario || build !== row.build);
  return [...others, row].sort((first, second) => rowOrder(first) - rowOrder(second));
}

export function checkCell(check: DragCheck | null): string {
  if (!check) return '';
  if (check.failedSteps === 0) return `pass (${check.checks} checks)`;
  return `FAIL ${check.failedSteps} of ${check.checks} (${check.firstFailure ?? 'no details'})`;
}

/** Category cells read "total (most in one step)". */
export function countCells(row: CountRow): string[] {
  return [
    row.scenario,
    BUILDS[row.build].label,
    String(row.steps),
    String(row.commits),
    row.renderMs.toFixed(1),
    ...CATEGORIES.map((category) => `${row.counts[category].total} (${row.counts[category].peak})`),
    checkCell(row.check),
  ];
}

export function countsReport(rows: readonly CountRow[]): string {
  const tableRow = (cells: readonly string[]) => `| ${cells.join(' | ')} |`;
  return [
    'Render counts per component: total (most in one step).',
    '',
    tableRow(COUNT_COLUMNS),
    tableRow(COUNT_COLUMNS.map(() => '---')),
    ...rows.map((row) => tableRow(countCells(row))),
    '',
    '```json',
    JSON.stringify({ results: rows }, null, 2),
    '```',
    '',
  ].join('\n');
}

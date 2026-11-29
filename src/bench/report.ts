import { BOARD_SIZES, type BenchResults, type BenchRow, type BenchVariant } from './bench.ts';

export const VARIANT_LABELS: Record<BenchVariant, string> = {
  stock: 'Stock',
  optimized: 'Split context',
  handlers: 'Split context + handlers and styles',
};

export const RESULT_COLUMNS = [
  'Scenario',
  'Build',
  'Work median (ms)',
  'Work p95 (ms)',
  'Work max (ms)',
  'Frame median (ms)',
  'Long frames',
];

export function resultCells(row: BenchRow): [string, string, string, string, string, string, string] {
  return [
    row.scenario,
    row.variant,
    row.work.median.toFixed(2),
    row.work.p95.toFixed(2),
    row.work.max.toFixed(2),
    row.frameMedian.toFixed(2),
    row.longFrames?.toString() ?? 'N/A',
  ];
}

export function boardBenchReport(results: BenchResults): string {
  const tableRow = (cells: string[]) => `| ${cells.join(' | ')} |`;
  const sections = BOARD_SIZES.filter((size) => results[size].length > 0).map((boardSize) => ({
    boardSize,
    rows: results[boardSize],
  }));
  return [
    ...sections.flatMap(({ boardSize, rows }) => [
      `Board size: ${boardSize}×${boardSize}`,
      '',
      tableRow(RESULT_COLUMNS),
      tableRow(RESULT_COLUMNS.map(() => '---')),
      ...rows.map((row) => tableRow(resultCells(row))),
      '',
    ]),
    '```json',
    JSON.stringify({ results: sections }, null, 2),
    '```',
    '',
  ].join('\n');
}

/** Every other scenario gets a tinted band in the results table, so the rows of one scenario read as a group. */
export function scenarioBands(rows: readonly BenchRow[]): { isAlternate: boolean; isFirst: boolean }[] {
  let group = -1;
  return rows.map((row, index) => {
    const isFirst = index === 0 || rows[index - 1]?.scenario !== row.scenario;
    if (isFirst) group += 1;
    return { isAlternate: group % 2 === 1, isFirst };
  });
}

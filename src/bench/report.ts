import type { BenchRow, BenchVariant, BoardSize } from './bench.ts';

export type BenchDevice = {
  userAgent: string;
  hardwareConcurrency: number;
  devicePixelRatio: number;
};

export const VARIANT_LABELS: Record<BenchVariant, string> = {
  stock: 'Stock',
  optimized: 'Split context',
  drag: 'Split context + drag',
  handlers: 'Split context + drag + handlers and styles',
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

export function deviceLine({ userAgent, hardwareConcurrency, devicePixelRatio }: BenchDevice): string {
  return `${userAgent} · Logical cores: ${hardwareConcurrency} · DPR: ${devicePixelRatio}`;
}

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

export function boardBenchReport(device: BenchDevice, rows: readonly BenchRow[], boardSize: BoardSize): string {
  const tableRow = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [
    deviceLine(device),
    `Board size: ${boardSize}×${boardSize}`,
    '',
    tableRow(RESULT_COLUMNS),
    tableRow(RESULT_COLUMNS.map(() => '---')),
    ...rows.map((row) => tableRow(resultCells(row))),
    '',
    '```json',
    JSON.stringify({ device, boardSize, rows }, null, 2),
    '```',
    '',
  ].join('\n');
}

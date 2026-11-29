import type { BenchRow, BoardSize } from './bench.ts';
import { RESULT_COLUMNS, VARIANT_LABELS, resultCells, scenarioBands } from './report.ts';

type Props = { rows: readonly BenchRow[]; size: BoardSize };

export default function BoardBenchResults({ rows, size }: Props) {
  const bands = scenarioBands(rows);
  const displayRows = rows.map((row, index) => ({
    cells: resultCells(row),
    build: VARIANT_LABELS[row.variant],
    className: [bands[index]?.isAlternate && 'band', bands[index]?.isFirst && 'group-start'].filter(Boolean).join(' '),
  }));
  return (
    <div className="results panel" role="region" aria-labelledby={`results-caption-${size}`} tabIndex={0}>
      <table>
        <caption id={`results-caption-${size}`}>Benchmark results · {size}×{size}</caption>
        <thead>
          <tr>
            {RESULT_COLUMNS.map((label) => (
              <th key={label} scope="col">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {displayRows.map(({ cells: [scenario, variant, workMedian, workP95, workMax, frameMedian, longFrames], build, className }) => (
            <tr key={`${scenario}-${variant}`} className={className || undefined}>
              <th scope="row">{scenario}</th>
              <td>{build}</td>
              <td>{workMedian}</td>
              <td>{workP95}</td>
              <td>{workMax}</td>
              <td>{frameMedian}</td>
              <td>{longFrames}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

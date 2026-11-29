import type { BenchRow, BoardSize } from './bench.ts';
import { RESULT_COLUMNS, VARIANT_LABELS, resultCells } from './report.ts';

type Props = { rows: readonly BenchRow[]; size: BoardSize };

export default function BoardBenchResults({ rows, size }: Props) {
  const displayRows = rows.map((row) => ({ cells: resultCells(row), build: VARIANT_LABELS[row.variant] }));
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
          {displayRows.map(({ cells: [scenario, variant, workMedian, workP95, workMax, frameMedian, longFrames], build }) => (
            <tr key={`${scenario}-${variant}`}>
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

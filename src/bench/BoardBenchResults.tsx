import type { BenchRow } from './bench.ts';
import { RESULT_COLUMNS, VARIANT_LABELS, resultCells } from './report.ts';

type Props = { rows: readonly BenchRow[] };

export default function BoardBenchResults({ rows }: Props) {
  return (
    <div className="results" role="region" aria-labelledby="results-caption" tabIndex={0}>
      <table>
        <caption id="results-caption">Benchmark results</caption>
        <thead>
          <tr>
            {RESULT_COLUMNS.map((label) => (
              <th key={label} scope="col">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const [, , workMedian, workP95, workMax, frameMedian, longFrames] = resultCells(row);
            return (
              <tr key={`${row.scenario}-${row.variant}`}>
                <th scope="row">{row.scenario}</th>
                <td>{VARIANT_LABELS[row.variant]}</td>
                <td>{workMedian}</td>
                <td>{workP95}</td>
                <td>{workMax}</td>
                <td>{frameMedian}</td>
                <td>{longFrames}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

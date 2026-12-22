import { scenarioBands } from '../bench/report.ts';
import { COUNT_COLUMNS, countCells, type CountRow } from './report.ts';

type Props = { rows: readonly CountRow[] };

/** One row per scenario and build, banded by scenario. */
export default function CountsTable({ rows }: Props) {
  const bands = scenarioBands(rows);

  return (
    <div className="results panel" role="region" aria-labelledby="counts-caption" tabIndex={0}>
      <table className="counts-table">
        <caption id="counts-caption">Renders per component: total (most in one step)</caption>
        <thead>
          <tr>
            {COUNT_COLUMNS.map((label) => (
              <th key={label} scope="col">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const [scenario, build, ...cells] = countCells(row);
            const className = [bands[index]?.isAlternate && 'band', bands[index]?.isFirst && 'group-start']
              .filter(Boolean)
              .join(' ');
            return (
              <tr key={`${row.scenario}-${row.build}`} className={className || undefined}>
                <th scope="row">{scenario}</th>
                <td>{build}</td>
                {cells.map((cell, cellIndex) => (
                  <td key={COUNT_COLUMNS[cellIndex + 2]} className={cell.startsWith('FAIL') ? 'error' : undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

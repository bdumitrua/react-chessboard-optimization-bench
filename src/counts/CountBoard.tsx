import { Profiler, useMemo, type ProfilerOnRenderCallback, type PropsWithChildren } from 'react';
import { defaultArrowOptions, fenStringToPositionObject } from 'react-chessboard-stock';
import type { Arrow, ChessboardOptions, SquareRenderer } from 'react-chessboard-stock';

import type { BenchFrame } from '../bench/bench.ts';
import { boardColors } from '../boardColors.ts';
import { BUILDS, type BuildId } from '../builds.ts';
import { SPARE_ZONE_ATTRIBUTE } from './fiberCounts.ts';
import { moveHints, type CountSetup } from './scenarios.ts';

/** Only components inside this wrapper are counted, so the page's own components never are. */
export function CountScope({ children }: PropsWithChildren) {
  return children;
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const SPARE_PIECES = ['wP', 'wN', 'wB', 'wR', 'wQ', 'wK'];
const FILL = { width: '100%', height: '100%' };
const HIGHLIGHT = { boxShadow: 'inset 0 0 0 4px #d9a03f' };

// Matches the browser benchmark's options, so S1-S4 count the same boards the benchmark times.
const BASE_OPTIONS = {
  ...boardColors,
  id: 'counts',
  showAnimations: false,
  allowAutoScroll: false,
  allowDrawingArrows: false,
  clearArrowsOnClick: false,
  canDragPiece: () => true,
  onPieceClick: () => {},
} satisfies ChessboardOptions;

const STABLE_ARROWS: Arrow[] = [
  { startSquare: 'e2', endSquare: 'e4', color: '#d9a03f' },
  { startSquare: 'g1', endSquare: 'f3', color: '#4caf50' },
  { startSquare: 'd7', endSquare: 'd5', color: '#f44336' },
];

// P1: one function for the life of the page.
const renderSquare: SquareRenderer = ({ children }) => <div style={FILL}>{children}</div>;

type Extras = Pick<ChessboardOptions, 'canDragPiece' | 'onPieceDrop'>;

function stableOptions(setup: CountSetup, { canDragPiece, onPieceDrop }: Extras): ChessboardOptions {
  return {
    ...BASE_OPTIONS,
    ...(setup.animations && { showAnimations: true }),
    ...(setup.squareRenderer === 'stable' && { squareRenderer: renderSquare }),
    ...(setup.arrows === 'stable' && { arrows: STABLE_ARROWS }),
    ...(setup.arrowDefaults && { allowDrawingArrows: true, clearArrowsOnClick: true }),
    ...(canDragPiece && { canDragPiece }),
    ...(onPieceDrop && { onPieceDrop }),
  };
}

/** Values the page creates again on every render, the way inline props in JSX are. */
function inlineOptions(setup: CountSetup): ChessboardOptions | null {
  const options: ChessboardOptions = {};
  if (setup.inlineCallbacks) {
    options.canDragPiece = () => true;
    options.onPieceClick = () => {};
  }
  if (setup.squareRenderer === 'inline') {
    // As in the library's SquareRenderer story.
    options.squareRenderer = ({ square, children }) => (
      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
        {children}
        <span style={{ position: 'absolute', top: 0, right: 0, fontSize: 10 }}>{square}</span>
      </div>
    );
  }
  if (setup.arrows === 'inline') {
    // As in the library's AnalysisBoard story, plus arrowOptions written inline.
    options.arrows = [{ startSquare: 'e2', endSquare: 'e4', color: 'rgb(0, 128, 0)' }];
    options.arrowOptions = { ...defaultArrowOptions, color: 'rgb(0, 128, 0)' };
  }
  if (setup.inlineStyles) {
    // As in the library's 3DBoard story: every style object written in the JSX.
    options.boardStyle = { borderRadius: '4px', boxShadow: 'rgba(0, 0, 0, 0.5) 2px 8px 16px 4px' };
    options.squareStyle = { cursor: 'default' };
    options.lightSquareStyle = { ...boardColors.lightSquareStyle };
    options.darkSquareStyle = { ...boardColors.darkSquareStyle };
    options.lightSquareNotationStyle = { color: '#b3875c' };
    options.darkSquareNotationStyle = { color: '#efd9b4' };
    options.alphaNotationStyle = { fontSize: '12px', position: 'absolute', bottom: 1, right: 4 };
    options.numericNotationStyle = { fontSize: '12px', position: 'absolute', top: 2, left: 2 };
  }
  if (setup.inlineSquareStyles) {
    // P12: highlights and move dots that the app derives from its state on every render, with the same content.
    options.squareStyles = moveHints();
  }
  if (setup.inlinePosition) {
    options.position = fenStringToPositionObject(START_FEN, 8, 8);
  }
  return Object.keys(options).length > 0 ? options : null;
}

type Props = Extras & {
  build: BuildId;
  setup: CountSetup;
  frame: BenchFrame | null;
  onRender: ProfilerOnRenderCallback;
};

export default function CountBoard({ build, setup, frame, canDragPiece, onPieceDrop, onRender }: Props) {
  const { Chessboard, ChessboardProvider, SparePiece } = BUILDS[build].module;
  // The run passes the same setup and callbacks for its whole length, so S2 gets the same object on every update.
  const stable = useMemo(
    () => stableOptions(setup, { canDragPiece, onPieceDrop }),
    [setup, canDragPiece, onPieceDrop],
  );
  let options = stable;
  const inline = inlineOptions(setup);
  if (inline) options = { ...options, ...inline };
  if (frame?.kind === 'position') options = { ...options, position: frame.position };
  if (frame?.kind === 'highlight') options = { ...options, squareStyles: { [frame.square]: HIGHLIGHT } };

  const board = setup.spareRow ? (
    <ChessboardProvider options={options}>
      <div className="board">
        <Chessboard />
      </div>
      <div className="spare-row" {...{ [SPARE_ZONE_ATTRIBUTE]: '' }}>
        {SPARE_PIECES.map((pieceType) => (
          <div key={pieceType} className="spare-piece">
            <SparePiece pieceType={pieceType} />
          </div>
        ))}
      </div>
    </ChessboardProvider>
  ) : (
    <div className="board">
      <Chessboard options={options} />
    </div>
  );

  return (
    <Profiler id="board" onRender={onRender}>
      <CountScope>{board}</CountScope>
    </Profiler>
  );
}

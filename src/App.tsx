import { useMemo, useState } from "react";
import { applyMove } from "./core/moves";
import { getLegalMoves, getPositionStatus } from "./core/rules";
import { createInitialBoard, oppositeColor } from "./core/board";
import { samePosition } from "./core/position";
import type { Board, Color, Move, Position } from "./core/types";

const symbols = {
  white: { king: "♔", queen: "♕", rook: "♖", bishop: "♗", knight: "♘", pawn: "♙" },
  black: { king: "♚", queen: "♛", rook: "♜", bishop: "♝", knight: "♞", pawn: "♟" },
};

export default function App() {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Color>("white");
  const [selected, setSelected] = useState<Position | null>(null);
  const [legalMoves, setLegalMoves] = useState<Move[]>([]);
  const [moveCount, setMoveCount] = useState(0);

  const destinations = useMemo(() => new Set(legalMoves.map((move) => move.to.row * 8 + move.to.col)), [legalMoves]);
  const positionStatus = getPositionStatus(board, turn);
  const statusText = positionStatus === "checkmate" ? "Checkmate" : positionStatus === "stalemate" ? "Stalemate" : positionStatus === "check" ? "King in check" : (turn === "white" ? "White" : "Black") + " to move";

  function chooseSquare(position: Position) {
    const piece = board[position.row][position.col];

    if (selected && destinations.has(position.row * 8 + position.col)) {
      const move = legalMoves.find((candidate) => samePosition(candidate.to, position));
      if (move) {
        setBoard((current) => applyMove(current, move));
        setTurn(oppositeColor(turn));
        setMoveCount((count) => count + 1);
      }
      setSelected(null);
      setLegalMoves([]);
      return;
    }

    if (piece?.color === turn) {
      setSelected(position);
      setLegalMoves(getLegalMoves(board, position));
      return;
    }

    setSelected(null);
    setLegalMoves([]);
  }

  function resetGame() {
    setBoard(createInitialBoard());
    setTurn("white");
    setSelected(null);
    setLegalMoves([]);
    setMoveCount(0);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">chessing<span>.</span></a>
        <span className="version">0.1.0 · FOUNDATION</span>
      </header>

      <section className="layout">
        <div className="intro">
          <p className="eyebrow">A NEW WAY TO PLAY</p>
          <h1>Chess, with<br /><em>room to evolve.</em></h1>
          <p className="subtitle">A custom-built chess foundation. The board is only the beginning.</p>
          <div className="status-card">
            <span className={turn === "white" ? "turn-dot white" : "turn-dot black"} />
            <div><strong>{statusText}</strong><small>{moveCount} moves played</small></div>
          </div>
          <button className="reset-button" onClick={resetGame}>↻ New game</button>
          <p className="footnote">Local foundation build · No accounts or online play yet</p>
        </div>

        <div className="board-panel">
          <div className="board-heading"><span>LOCAL MATCH</span><span>CHESSING CORE</span></div>
          <div className="chessboard" role="grid" aria-label="Chess board">
            {board.map((row, rowIndex) => row.map((piece, colIndex) => {
              const position = { row: rowIndex, col: colIndex };
              const isSelected = selected !== null && samePosition(selected, position);
              const isTarget = destinations.has(rowIndex * 8 + colIndex);
              const isLight = (rowIndex + colIndex) % 2 === 0;
              return (
                <button
                  className={`square ${isLight ? "light" : "dark"} ${isSelected ? "selected" : ""} ${isTarget ? "target" : ""}`}
                  key={`${rowIndex}-${colIndex}`}
                  onClick={() => chooseSquare(position)}
                  role="gridcell"
                  aria-label={`${String.fromCharCode(97 + colIndex)}${8 - rowIndex}${piece ? ` ${piece.color} ${piece.type}` : ""}`}
                >
                  {piece && <span className={piece.color === "white" ? "piece white-piece" : "piece black-piece"}>{symbols[piece.color][piece.type]}</span>}
                  {isTarget && !piece && <span className="move-dot" />}
                  {isTarget && piece && <span className="capture-ring" />}
                </button>
              );
            }))}
          </div>
          <div className="board-footer"><span>♙ WHITE</span><span>♟ BLACK</span></div>
        </div>
      </section>
      <footer className="site-footer"><span>CHESSING PROJECT</span><span>BUILT TO BE EXTENDED</span></footer>
    </main>
  );
}
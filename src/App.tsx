import { useMemo, useState } from "react";
import { applyMove } from "./core/moves";
import { analysePosition, annotateMove, type MoveAnnotation } from "./core/analysis";
import { getLegalMoves, getPositionStatus, initialCastlingRights } from "./core/rules";
import { createInitialBoard, oppositeColor } from "./core/board";
import { samePosition } from "./core/position";
import type { Board, CastlingRights, Color, Move, Position } from "./core/types";

const symbols = {
  white: { king: "♔", queen: "♕", rook: "♖", bishop: "♗", knight: "♘", pawn: "♙" },
  black: { king: "♚", queen: "♛", rook: "♜", bishop: "♝", knight: "♞", pawn: "♟" },
};
const promotionChoices = ["queen", "rook", "bishop", "knight"] as const;
type MarkedMove = { move: Move; annotation: MoveAnnotation };

function updateRights(rights: CastlingRights, move: Move): CastlingRights {
  const next = { ...rights };
  if (move.piece.type === "king") {
    if (move.piece.color === "white") { next.whiteKingSide = false; next.whiteQueenSide = false; }
    else { next.blackKingSide = false; next.blackQueenSide = false; }
  }
  const disableRookRight = (color: Color, col: number) => {
    if (color === "white" && move.from.row === 7 && col === 0) next.whiteQueenSide = false;
    if (color === "white" && move.from.row === 7 && col === 7) next.whiteKingSide = false;
    if (color === "black" && move.from.row === 0 && col === 0) next.blackQueenSide = false;
    if (color === "black" && move.from.row === 0 && col === 7) next.blackKingSide = false;
  };
  if (move.piece.type === "rook") disableRookRight(move.piece.color, move.from.col);
  if (move.captured?.type === "rook") {
    if (move.to.row === 7 && move.to.col === 0) next.whiteQueenSide = false;
    if (move.to.row === 7 && move.to.col === 7) next.whiteKingSide = false;
    if (move.to.row === 0 && move.to.col === 0) next.blackQueenSide = false;
    if (move.to.row === 0 && move.to.col === 7) next.blackKingSide = false;
  }
  return next;
}

export default function App() {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Color>("white");
  const [selected, setSelected] = useState<Position | null>(null);
  const [legalMoves, setLegalMoves] = useState<Move[]>([]);
  const [moveCount, setMoveCount] = useState(0);
  const [moveHistory, setMoveHistory] = useState<MarkedMove[]>([]);
  const [castlingRights, setCastlingRights] = useState<CastlingRights>(initialCastlingRights);
  const [enPassantTarget, setEnPassantTarget] = useState<Position | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<Move | null>(null);

  const destinations = useMemo(() => new Set(legalMoves.map((move) => move.to.row * 8 + move.to.col)), [legalMoves]);
  const positionStatus = getPositionStatus(board, turn, castlingRights, enPassantTarget);
  const statusText = positionStatus === "checkmate" ? "Checkmate" : positionStatus === "stalemate" ? "Stalemate" : positionStatus === "check" ? "King in check" : (turn === "white" ? "White" : "Black") + " to move";
  const evaluation = useMemo(() => analysePosition(board, turn), [board, turn]);

  function commitMove(move: Move) {
    const completedMove = move.piece.type === "pawn" && (move.to.row === 0 || move.to.row === 7) && !move.promotion
      ? { ...move, promotion: "queen" as const } : move;
    const annotation = annotateMove(board, completedMove, turn);
    setMoveHistory((history) => [...history, { move: completedMove, annotation }]);
    setBoard((current) => applyMove(current, completedMove));
    setCastlingRights((current) => updateRights(current, completedMove));
    setEnPassantTarget(completedMove.piece.type === "pawn" && Math.abs(completedMove.to.row - completedMove.from.row) === 2
      ? { row: (completedMove.to.row + completedMove.from.row) / 2, col: completedMove.from.col } : null);
    setTurn((current) => oppositeColor(current));
    setMoveCount((count) => count + 1);
    setSelected(null);
    setLegalMoves([]);
    setPendingPromotion(null);
  }

  function chooseSquare(position: Position) {
    if (pendingPromotion || positionStatus === "checkmate" || positionStatus === "stalemate") return;
    const piece = board[position.row][position.col];
    if (selected && destinations.has(position.row * 8 + position.col)) {
      const move = legalMoves.find((candidate) => samePosition(candidate.to, position));
      if (move) {
        if (move.piece.type === "pawn" && (move.to.row === 0 || move.to.row === 7)) setPendingPromotion(move);
        else commitMove(move);
      } else { setSelected(null); setLegalMoves([]); }
      return;
    }
    if (piece?.color === turn) {
      setSelected(position);
      setLegalMoves(getLegalMoves(board, position, castlingRights, enPassantTarget));
      return;
    }
    setSelected(null);
    setLegalMoves([]);
  }

  function resetGame() {
    setBoard(createInitialBoard()); setTurn("white"); setSelected(null); setLegalMoves([]);
    setMoveCount(0); setMoveHistory([]); setCastlingRights(initialCastlingRights); setEnPassantTarget(null); setPendingPromotion(null);
  }

  return (
    <main className="app-shell">
      <header className="topbar"><a className="brand" href="/">chessing<span>.</span></a><span className="version">0.1.0 · FOUNDATION</span></header>
      <section className="layout">
        <div className="intro">
          <p className="eyebrow">A NEW WAY TO PLAY</p>
          <h1>Chess, with<br /><em>room to evolve.</em></h1>
          <p className="subtitle">A custom-built chess foundation. The board is only the beginning.</p>
          <div className="status-card"><span className={turn === "white" ? "turn-dot white" : "turn-dot black"} /><div><strong>{statusText}</strong><small>{moveCount} moves played</small></div></div>
          <button className="reset-button" onClick={resetGame}>↻ New game</button>
          <div className="engine-card"><div className="engine-heading"><span>CHESSING ENGINE</span><span>DEPTH 2</span></div><strong>{evaluation.label}</strong><small>Evaluation: {evaluation.score > 0 ? "+" : ""}{(evaluation.score / 100).toFixed(2)}</small><small>{evaluation.bestMove ? "Suggested move: " + String.fromCharCode(97 + evaluation.bestMove.from.col) + (8 - evaluation.bestMove.from.row) + " → " + String.fromCharCode(97 + evaluation.bestMove.to.col) + (8 - evaluation.bestMove.to.row) : "No legal move available"}</small></div>\n          <p className="footnote">Local foundation build · No accounts or online play yet</p>
        </div>
        <div className="board-panel">
          <div className="board-heading"><span>LOCAL MATCH</span><span>CHESSING CORE</span></div>
          <div className="chessboard" role="grid" aria-label="Chess board">
            {board.map((row, rowIndex) => row.map((piece, colIndex) => {
              const position = { row: rowIndex, col: colIndex };
              const isSelected = selected !== null && samePosition(selected, position);
              const isTarget = destinations.has(rowIndex * 8 + colIndex);
              const isLight = (rowIndex + colIndex) % 2 === 0;
              return <button className={`square ${isLight ? "light" : "dark"} ${isSelected ? "selected" : ""} ${isTarget ? "target" : ""}`} key={`${rowIndex}-${colIndex}`} onClick={() => chooseSquare(position)} role="gridcell" aria-label={`${String.fromCharCode(97 + colIndex)}${8 - rowIndex}${piece ? ` ${piece.color} ${piece.type}` : ""}`}>
                {piece && <span className={piece.color === "white" ? "piece white-piece" : "piece black-piece"}>{symbols[piece.color][piece.type]}</span>}
                {isTarget && !piece && <span className="move-dot" />}{isTarget && piece && <span className="capture-ring" />}
              </button>;
            }))}
          </div>
          <div className="board-footer"><span>♙ WHITE</span><span>♟ BLACK</span></div>\n          <section className="move-review"><div className="engine-heading"><span>MOVE REVIEW</span><span>{moveHistory.length} PLIES</span></div>{moveHistory.length === 0 ? <p>Play a move to receive an engine mark.</p> : <ol>{moveHistory.map((entry, index) => <li key={index}><span>{index + 1}. {String.fromCharCode(97 + entry.move.from.col)}{8 - entry.move.from.row} → {String.fromCharCode(97 + entry.move.to.col)}{8 - entry.move.to.row}</span><strong title={entry.annotation.label}>{entry.annotation.mark}</strong><small>{entry.annotation.label}</small></li>)}</ol>}</section>
          {pendingPromotion && <div className="promotion-panel"><strong>Choose promotion</strong><div>{promotionChoices.map((choice) => <button key={choice} onClick={() => commitMove({ ...pendingPromotion, promotion: choice })} aria-label={`Promote to ${choice}`}>{symbols[turn][choice]}</button>)}</div></div>}
        </div>
      </section>
      <footer className="site-footer"><span>CHESSING PROJECT</span><span>BUILT TO BE EXTENDED</span></footer>
    </main>
  );
}
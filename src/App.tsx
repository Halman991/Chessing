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

function squareName(position: Position) {
  return String.fromCharCode(97 + position.col) + (8 - position.row);
}

export default function App() {
  const [board, setBoard] = useState<Board>(() => createInitialBoard());
  const [turn, setTurn] = useState<Color>("white");
  const [selected, setSelected] = useState<Position | null>(null);
  const [legalMoves, setLegalMoves] = useState<Move[]>([]);
  const [moveHistory, setMoveHistory] = useState<MarkedMove[]>([]);
  const [castlingRights, setCastlingRights] = useState<CastlingRights>(initialCastlingRights);
  const [enPassantTarget, setEnPassantTarget] = useState<Position | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<Move | null>(null);

  const destinations = useMemo(() => new Set(legalMoves.map((move) => move.to.row * 8 + move.to.col)), [legalMoves]);
  const positionStatus = getPositionStatus(board, turn, castlingRights, enPassantTarget);
  const statusText = positionStatus === "checkmate" ? "Checkmate" : positionStatus === "stalemate" ? "Draw by stalemate" : positionStatus === "check" ? "Check" : (turn === "white" ? "White" : "Black") + " to move";
  const evaluation = useMemo(() => analysePosition(board, turn), [board, turn]);
  const lastMove = moveHistory[moveHistory.length - 1]?.move;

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
    setBoard(createInitialBoard());
    setTurn("white");
    setSelected(null);
    setLegalMoves([]);
    setMoveHistory([]);
    setCastlingRights(initialCastlingRights);
    setEnPassantTarget(null);
    setPendingPromotion(null);
  }

  return (
    <main className="chessing-app">
      <header className="main-nav">
        <a className="brand" href="/">chessing<span>.</span></a>
        <nav className="main-links" aria-label="Main navigation">
          <a className="active" href="#play">Play</a><a href="#puzzles">Puzzles</a><a href="#learn">Learn</a><a href="#watch">Watch</a>
        </nav>
        <div className="nav-actions"><span className="online-pill"><i /> Local game</span><button className="nav-new-game" onClick={resetGame}>＋ New game</button></div>
      </header>

      <div className="workspace">
        <aside className="side-rail" aria-label="Game navigation">
          <a className="rail-item selected" href="#play"><span>♟</span><small>Play</small></a>
          <a className="rail-item" href="#puzzles"><span>♞</span><small>Puzzles</small></a>
          <a className="rail-item" href="#learn"><span>▤</span><small>Learn</small></a>
          <a className="rail-item" href="#watch"><span>◉</span><small>Watch</small></a>
          <div className="rail-bottom"><span className="avatar">C</span></div>
        </aside>

        <section className="play-area" id="play">
          <div className="game-column">
            <div className="player-strip opponent-strip">
              <div className="player-avatar dark-avatar">♚</div>
              <div className="player-details"><strong>Chessing Engine</strong><small>Computer · Local</small></div>
              <span className="player-rating">DEPTH 2</span>
            </div>

            <div className="board-wrap">
              <div className="eval-bar" aria-label={evaluation.label}>
                <div className="eval-black" style={{ height: evaluation.score >= 0 ? "50%" : `${Math.min(95, 50 + Math.abs(evaluation.score) / 30)}%` }} />
              </div>
              <div className="board-coordinates">
                <div className="chessboard" role="grid" aria-label="Chess board">
                  {board.map((row, rowIndex) => row.map((piece, colIndex) => {
                    const position = { row: rowIndex, col: colIndex };
                    const isSelected = selected !== null && samePosition(selected, position);
                    const isTarget = destinations.has(rowIndex * 8 + colIndex);
                    const isLastMove = !!lastMove && (samePosition(lastMove.from, position) || samePosition(lastMove.to, position));
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    return <button className={`square ${isLight ? "light" : "dark"} ${isSelected ? "selected" : ""} ${isTarget ? "target" : ""} ${isLastMove ? "last-move" : ""}`} key={`${rowIndex}-${colIndex}`} onClick={() => chooseSquare(position)} role="gridcell" aria-label={`${squareName(position)}${piece ? ` ${piece.color} ${piece.type}` : ""}`}>
                      {colIndex === 0 && <span className="coordinate rank">{8 - rowIndex}</span>}
                      {rowIndex === 7 && <span className="coordinate file">{String.fromCharCode(97 + colIndex)}</span>}
                      {piece && <span className={piece.color === "white" ? "piece white-piece" : "piece black-piece"}>{symbols[piece.color][piece.type]}</span>}
                      {isTarget && !piece && <span className="move-dot" />}{isTarget && piece && <span className="capture-ring" />}
                    </button>;
                  }))}
                </div>
              </div>
            </div>

            <div className="player-strip current-strip">
              <div className="player-avatar light-avatar">♔</div>
              <div className="player-details"><strong>You</strong><small>{turn === "white" ? "Your turn" : "Waiting for your turn"}</small></div>
              <span className="turn-indicator">{turn === "white" ? "WHITE TO MOVE" : "BLACK TO MOVE"}</span>
            </div>
            <div className="board-actions"><button onClick={resetGame}>↻ New game</button><span>Click a piece, then a destination square.</span></div>
          </div>

          <aside className="game-sidebar">
            <div className="game-tabs"><button className="tab-active">Game</button><button>Moves</button><button>Chat</button></div>
            <div className="game-status"><span className={`status-light ${positionStatus === "check" ? "warning" : ""}`} /><div><strong>{statusText}</strong><small>Chessing · Standard chess</small></div></div>
            <div className="evaluation-card">
              <div className="panel-title"><span>POSITION EVALUATION</span><strong>{evaluation.score > 0 ? "+" : ""}{(evaluation.score / 100).toFixed(2)}</strong></div>
              <div className="eval-track"><span style={{ width: `${Math.max(4, Math.min(96, 50 + evaluation.score / 20))}%` }} /></div>
              <small>{evaluation.label}{evaluation.bestMove ? ` · Best: ${squareName(evaluation.bestMove.from)}–${squareName(evaluation.bestMove.to)}` : ""}</small>
            </div>
            <section className="move-list">
              <div className="panel-title"><span>MOVE HISTORY</span><span>{moveHistory.length} HALF-MOVES</span></div>
              {moveHistory.length === 0 ? <div className="empty-moves"><span>♟</span><strong>Your game starts here</strong><small>Make a move to see the move list and engine review.</small></div> : <div className="move-table">{moveHistory.map((entry, index) => <div className={`move-row ${index === moveHistory.length - 1 ? "latest" : ""}`} key={index}><span className="move-number">{Math.floor(index / 2) + 1}{index % 2 === 0 ? "." : "..."}</span><strong>{entry.move.piece.type[0].toUpperCase()}{squareName(entry.move.from)}–{squareName(entry.move.to)}{entry.move.promotion ? "=" + entry.move.promotion[0].toUpperCase() : ""}</strong><span className="standard-mark">{entry.annotation.standardMark}</span>{entry.annotation.mark && <span className="custom-mark">{entry.annotation.mark}</span>}<small>{entry.annotation.label}</small></div>)}</div>}
            </section>
            <div className="review-key"><strong>MOVE MARKS</strong><div><span>!!</span> Brilliant <span>!</span> Excellent <span>?</span> Mistake <span>??</span> Blunder</div><small>Chessing custom labels appear beside standard notation when relevant.</small></div>
            {pendingPromotion && <div className="promotion-panel"><strong>Choose promotion</strong><div>{promotionChoices.map((choice) => <button key={choice} onClick={() => commitMove({ ...pendingPromotion, promotion: choice })} aria-label={`Promote to ${choice}`}>{symbols[turn][choice]}</button>)}</div></div>}
          </aside>
        </section>
      </div>
    </main>
  );
}
import { useCallback, useMemo, useState } from "react";
import OnlinePanel, { type GameFound, type GameState } from "./OnlinePanel";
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

function boardFromFen(fen: string): { board: Board; turn: Color; rights: CastlingRights; ep: Position | null } {
  const [placement, active, castle, ep] = fen.split(" ");
  const board = placement.split("/").map((rank) => { const row: Board[number] = []; for (const token of rank) { if (/^[1-8]$/.test(token)) for (let i=0;i<Number(token);i++) row.push(null); else row.push({ color: token === token.toUpperCase() ? "white" : "black", type: ({ k:"king",q:"queen",r:"rook",b:"bishop",n:"knight",p:"pawn" } as const)[token.toLowerCase() as "k"|"q"|"r"|"b"|"n"|"p"] }); } return row; });
  const rights: CastlingRights = { whiteKingSide:castle.includes("K"), whiteQueenSide:castle.includes("Q"), blackKingSide:castle.includes("k"), blackQueenSide:castle.includes("q") };
  const target = ep === "-" ? null : { row: 8-Number(ep[1]), col: ep.charCodeAt(0)-97 };
  return { board, turn: active === "w" ? "white" : "black", rights, ep:target };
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
  const [onlineGame, setOnlineGame] = useState<GameFound | null>(null);
  const [onlineStatus, setOnlineStatus] = useState("");
  const [onlineHistory, setOnlineHistory] = useState<string[]>([]);
  const [onlineMove, setOnlineMove] = useState<{gameId:string;from:string;to:string;promotion?:string;nonce:number}|null>(null);
  const [moveNonce, setMoveNonce] = useState(0);
  const onlineColor: Color | null = onlineGame ? (onlineGame.color === "w" ? "white" : "black") : null;
  const handleGameFound = useCallback((game: GameFound) => { setOnlineGame(game); setOnlineStatus("Playing "+game.opponent.username); setOnlineHistory([]); setBoard(createInitialBoard()); setTurn("white"); setMoveHistory([]); setCastlingRights(initialCastlingRights); setEnPassantTarget(null); setSelected(null); setLegalMoves([]); }, []);
  const handleGameState = useCallback((state: GameState) => { const next = boardFromFen(state.fen); setBoard(next.board); setOnlineHistory(state.history || []); setTurn(next.turn); setCastlingRights(next.rights); setEnPassantTarget(next.ep); setSelected(null); setLegalMoves([]); setOnlineStatus(state.status === "checkmate" ? "Checkmate" : state.status === "draw" ? "Draw" : state.status === "check" ? "Check" : "Live game"); }, []);
  const handleGameEnded = useCallback(() => { setOnlineGame(null); setOnlineStatus("Online game ended."); setSelected(null); setLegalMoves([]); }, []);

  const destinations = useMemo(() => new Set(legalMoves.map((move) => move.to.row * 8 + move.to.col)), [legalMoves]);
  const positionStatus = getPositionStatus(board, turn, castlingRights, enPassantTarget);
  const statusText = positionStatus === "checkmate" ? "Checkmate" : positionStatus === "stalemate" ? "Draw by stalemate" : positionStatus === "check" ? "Check" : (turn === "white" ? "White" : "Black") + " to move";
  const evaluation = useMemo(() => analysePosition(board, turn), [board, turn]);
  const lastMove = moveHistory[moveHistory.length - 1]?.move;
  const displayBoard = onlineGame && onlineColor === "black" ? [...board].reverse().map((row) => [...row].reverse()) : board;

  function commitMove(move: Move) {
    const completedMove = move.piece.type === "pawn" && (move.to.row === 0 || move.to.row === 7) && !move.promotion
      ? { ...move, promotion: "queen" as const } : move;
    if (onlineGame) {
      if (turn !== onlineColor) return;
      const nonce = moveNonce + 1; setMoveNonce(nonce);
      setOnlineMove({ gameId:onlineGame.gameId, from:squareName(completedMove.from), to:squareName(completedMove.to), promotion:completedMove.promotion, nonce });
      setSelected(null); setLegalMoves([]); setPendingPromotion(null); return;
    }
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
    if (pendingPromotion || positionStatus === "checkmate" || positionStatus === "stalemate" || (onlineGame && turn !== onlineColor)) return;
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
        <div className="nav-actions"><span className="online-pill"><i /> {onlineGame ? "Live multiplayer" : "Chessing online"}</span><button className="nav-new-game" onClick={resetGame}>＋ New game</button></div>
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
              <div className="player-details"><strong>{onlineGame ? onlineGame.opponent.username : "Chessing Engine"}</strong><small>{onlineGame ? "Online opponent" : "Computer · Local"}</small></div>
              <span className="player-rating">{onlineGame ? (onlineColor === "white" ? "BLACK" : "WHITE") : "DEPTH 2"}</span>
            </div>

            <div className="board-wrap">
              <div className="eval-bar" aria-label={evaluation.label}>
                <div className="eval-black" style={{ height: evaluation.score >= 0 ? "50%" : `${Math.min(95, 50 + Math.abs(evaluation.score) / 30)}%` }} />
              </div>
              <div className="board-coordinates">
                <div className="chessboard" role="grid" aria-label="Chess board">
                  {displayBoard.map((row, rowIndex) => row.map((piece, colIndex) => {
                    const position = onlineGame && onlineColor === "black" ? { row: 7-rowIndex, col: 7-colIndex } : { row: rowIndex, col: colIndex };
                    const isSelected = selected !== null && samePosition(selected, position);
                    const isTarget = destinations.has(rowIndex * 8 + colIndex);
                    const isLastMove = !!lastMove && (samePosition(lastMove.from, position) || samePosition(lastMove.to, position));
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    return <button className={`square ${isLight ? "light" : "dark"} ${isSelected ? "selected" : ""} ${isTarget ? "target" : ""} ${isLastMove ? "last-move" : ""}`} key={`${rowIndex}-${colIndex}`} onClick={() => chooseSquare(position)} role="gridcell" aria-label={`${squareName(position)}${piece ? ` ${piece.color} ${piece.type}` : ""}`}>
                      {colIndex === 0 && <span className="coordinate rank">{8 - rowIndex}</span>}
                      {rowIndex === 7 && <span className="coordinate file">{String.fromCharCode(97 + colIndex)}</span>}
                      {piece && <img className="piece-image" src={`https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${symbols[piece.color][piece.type]}.png`} alt={`${piece.color} ${piece.type}`} draggable={false} />}
                      {isTarget && !piece && <span className="move-dot" />}{isTarget && piece && <span className="capture-ring" />}
                    </button>;
                  }))}
                </div>
              </div>
            </div>

            <div className="player-strip current-strip">
              <div className="player-avatar light-avatar">♔</div>
              <div className="player-details"><strong>{onlineGame ? "You · "+(onlineColor === "white" ? "White" : "Black") : "You"}</strong><small>{turn === onlineColor || !onlineGame ? "Your turn" : "Opponent’s turn"}</small></div>
              <span className="turn-indicator">{turn === "white" ? "WHITE TO MOVE" : "BLACK TO MOVE"}</span>
            </div>
            <div className="board-actions"><button onClick={resetGame}>↻ New game</button><span>Click a piece, then a destination square.</span></div>
          </div>

          <aside className="game-sidebar">
            <div className="game-tabs"><button className="tab-active">Game</button><button>Moves</button><button>Chat</button></div>
            <div className="game-status"><span className={`status-light ${positionStatus === "check" ? "warning" : ""}`} /><div><strong>{statusText}</strong><small>Chessing · Standard chess</small></div></div>
            {onlineGame ? <div className="evaluation-card"><div className="panel-title"><span>LIVE MULTIPLAYER</span><strong>ONLINE</strong></div><small>Game against {onlineGame.opponent.username}. {onlineStatus}</small></div> : <div className="evaluation-card">
              <div className="panel-title"><span>POSITION EVALUATION</span><strong>{evaluation.score > 0 ? "+" : ""}{(evaluation.score / 100).toFixed(2)}</strong></div>
              <div className="eval-track"><span style={{ width: `${Math.max(4, Math.min(96, 50 + evaluation.score / 20))}%` }} /></div>
              <small>{evaluation.label}{evaluation.bestMove ? ` · Best: ${squareName(evaluation.bestMove.from)}–${squareName(evaluation.bestMove.to)}` : ""}</small>
            </div>}
            <section className="move-list">
              <div className="panel-title"><span>MOVE HISTORY</span><span>{moveHistory.length} HALF-MOVES</span></div>
              {onlineGame ? (onlineHistory.length === 0 ? <div className="empty-moves"><span>♟</span><strong>Waiting for the first move</strong><small>Moves from both players will appear here.</small></div> : <div className="move-table">{onlineHistory.map((san,index)=><div className="move-row" key={index}><span className="move-number">{Math.floor(index/2)+1}{index%2===0?".":"..."}</span><strong>{san}</strong></div>)}</div>) : moveHistory.length === 0 ? <div className="empty-moves"><span>♟</span><strong>Your game starts here</strong><small>Make a move to see the move list and engine review.</small></div> : <div className="move-table">{moveHistory.map((entry, index) => <div className={`move-row ${index === moveHistory.length - 1 ? "latest" : ""}`} key={index}><span className="move-number">{Math.floor(index / 2) + 1}{index % 2 === 0 ? "." : "..."}</span><strong>{entry.move.piece.type[0].toUpperCase()}{squareName(entry.move.from)}–{squareName(entry.move.to)}{entry.move.promotion ? "=" + entry.move.promotion[0].toUpperCase() : ""}</strong><span className="standard-mark">{entry.annotation.standardMark}</span>{entry.annotation.mark && <span className="custom-mark">{entry.annotation.mark}</span>}<small>{entry.annotation.label}</small></div>)}</div>}
            </section>
            {!onlineGame && <div className="review-key"><strong>MOVE MARKS</strong><div><span>!!</span> Brilliant <span>!</span> Excellent <span>?</span> Mistake <span>??</span> Blunder</div><small>Chessing custom labels appear beside standard notation when relevant.</small></div>}
            <OnlinePanel onGameFound={handleGameFound} onGameState={handleGameState} onGameEnded={handleGameEnded} moveToSend={onlineMove} />
            {pendingPromotion && <div className="promotion-panel"><strong>Choose promotion</strong><div>{promotionChoices.map((choice) => <button key={choice} onClick={() => commitMove({ ...pendingPromotion, promotion: choice })} aria-label={`Promote to ${choice}`}>{symbols[turn][choice]}</button>)}</div></div>}
          </aside>
        </section>
      </div>
    </main>
  );
}
import { useCallback, useEffect, useMemo, useState } from "react";
import OnlinePanel, { type GameFound, type GameState } from "./OnlinePanel";
import WatchPage from "./WatchPage";
import CoachesPage from "./CoachesPage";
import { botProfiles, chooseBotMove } from "./core/bot";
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
type MarkedMove = { move: Move; annotation: MoveAnnotation; notation: string };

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

function notationPiece(type: Move["piece"]["type"], color: Color) {
  return symbols[color][type];
}

function formatChessingMove(board: Board, move: Move, rights: CastlingRights) {
  const from = squareName(move.from);
  const to = squareName(move.to);
  const moving = notationPiece(move.piece.type, move.piece.color);
  const captured = move.captured ? notationPiece(move.captured.type, move.captured.color) : "";
  const capture = move.captured !== null || !!move.isEnPassant;
  const nextBoard = applyMove(board, move);
  const nextRights = updateRights(rights, move);
  const nextEp = move.piece.type === "pawn" && Math.abs(move.to.row - move.from.row) === 2
    ? { row: (move.to.row + move.from.row) / 2, col: move.from.col } : null;
  const nextTurn = oppositeColor(move.piece.color);
  const nextStatus = getPositionStatus(nextBoard, nextTurn, nextRights, nextEp);
  const suffix = nextStatus === "checkmate" ? "#" : nextStatus === "check" ? "+" : "";
  const promotion = move.promotion ? "=" + notationPiece(move.promotion, move.piece.color) : "";
  return moving + from + (capture ? "x" + (captured || "♟") : "") + to + promotion + suffix;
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
  const [botEnabled, setBotEnabled] = useState(false);
  const [botProfileId, setBotProfileId] = useState("rookie");
  const activeBot = botProfiles.find(profile => profile.id === botProfileId) ?? botProfiles[0];
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activePage, setActivePage] = useState<"play" | "puzzles" | "learn" | "watch" | "coaches">("play");
  const [boardTheme, setBoardTheme] = useState<"green"|"blue"|"wood">("green");
  const [showCoordinates, setShowCoordinates] = useState(true);
  const onlineColor: Color | null = onlineGame ? (onlineGame.color === "w" ? "white" : "black") : null;
  const handleGameFound = useCallback((game: GameFound) => { setBotEnabled(false); setOnlineGame(game); setOnlineStatus("Playing "+game.opponent.username); setOnlineHistory([]); setBoard(createInitialBoard()); setTurn("white"); setMoveHistory([]); setCastlingRights(initialCastlingRights); setEnPassantTarget(null); setSelected(null); setLegalMoves([]); }, []);
  const handleGameState = useCallback((state: GameState) => { const next = boardFromFen(state.fen); setBoard(next.board); setOnlineHistory(state.history || []); setTurn(next.turn); setCastlingRights(next.rights); setEnPassantTarget(next.ep); setSelected(null); setLegalMoves([]); setOnlineStatus(state.status === "checkmate" ? "Checkmate" : state.status === "draw" ? "Draw" : state.status === "check" ? "Check" : "Live game"); }, []);
  const handleGameEnded = useCallback(() => { setBotEnabled(false); setOnlineGame(null); setOnlineStatus("Online game ended."); setSelected(null); setLegalMoves([]); }, []);

  const destinations = useMemo(() => new Set(legalMoves.map((move) => move.to.row * 8 + move.to.col)), [legalMoves]);
  const positionStatus = getPositionStatus(board, turn, castlingRights, enPassantTarget);
  const statusText = positionStatus === "checkmate" ? "Checkmate" : positionStatus === "stalemate" ? "Draw by stalemate" : positionStatus === "check" ? "Check" : (turn === "white" ? "White" : "Black") + " to move";
  const evaluation = useMemo(() => analysePosition(board, turn), [board, turn]);
  const lastMove = moveHistory[moveHistory.length - 1]?.move;
  const displayBoard = onlineGame && onlineColor === "black" ? [...board].reverse().map((row) => [...row].reverse()) : board;

  useEffect(() => {
    if (!botEnabled || onlineGame || turn !== "black" || positionStatus === "checkmate" || positionStatus === "stalemate") return;
    const timer = window.setTimeout(() => {
      const chosen = chooseBotMove(board, castlingRights, enPassantTarget, activeBot);
      if (!chosen) return;
      const annotation = annotateMove(board, chosen, "black");
      const notation = formatChessingMove(board, chosen, castlingRights);
      setMoveHistory(history => [...history, { move: chosen, annotation, notation }]);
      setBoard(current => applyMove(current, chosen));
      setCastlingRights(current => updateRights(current, chosen));
      setEnPassantTarget(chosen.piece.type === "pawn" && Math.abs(chosen.to.row-chosen.from.row) === 2 ? { row:(chosen.to.row+chosen.from.row)/2, col:chosen.from.col } : null);
      setTurn("white");
    }, activeBot.difficulty === "Easy" ? 550 : activeBot.difficulty === "Medium" ? 450 : 300);
    return () => window.clearTimeout(timer);
  }, [botEnabled, onlineGame, turn, board, castlingRights, enPassantTarget, positionStatus, activeBot]);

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
    const notation = formatChessingMove(board, completedMove, castlingRights);
    setMoveHistory((history) => [...history, { move: completedMove, annotation, notation }]);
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
    if (pendingPromotion || positionStatus === "checkmate" || positionStatus === "stalemate" || (onlineGame && turn !== onlineColor) || (botEnabled && turn === "black")) return;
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

  function startBotGame() { resetGame(); setBotEnabled(true); setOnlineGame(null); setOnlineStatus(""); }
  function startLocalGame() { resetGame(); setBotEnabled(false); setOnlineGame(null); }

  return (
    <main className="chessing-app">
      <header className="main-nav">
        <a className="brand" href="/">chessing<span>.</span></a>
        <nav className="main-links" aria-label="Main navigation">{(["play", "puzzles", "learn", "watch", "coaches"] as const).map(page => <button key={page} className={activePage === page ? "active" : ""} onClick={() => setActivePage(page)}>{page[0].toUpperCase() + page.slice(1)}</button>)}</nav>
        <div className="nav-actions"><span className="online-pill"><i /> {onlineGame ? "Live multiplayer" : "Chessing online"}</span><button className="nav-new-game" onClick={() => { startLocalGame(); setActivePage("play"); }}>＋ New game</button><button className="nav-settings" onClick={() => setSettingsOpen(v => !v)} aria-expanded={settingsOpen}>⚙ Settings</button></div>
      </header>

      <div className="workspace">
        <aside className="side-rail" aria-label="Game navigation">
          <button className={`rail-item ${activePage === "play" ? "selected" : ""}`} onClick={() => setActivePage("play")}><span>♟</span><small>Play</small></button>
          <button className={`rail-item ${activePage === "puzzles" ? "selected" : ""}`} onClick={() => setActivePage("puzzles")}><span>♞</span><small>Puzzles</small></button>
          <button className={`rail-item ${activePage === "learn" ? "selected" : ""}`} onClick={() => setActivePage("learn")}><span>▤</span><small>Learn</small></button>
          <button className={`rail-item ${activePage === "watch" ? "selected" : ""}`} onClick={() => setActivePage("watch")}><span>◉</span><small>Watch</small></button>
          <button className={`rail-item ${activePage === "coaches" ? "selected" : ""}`} onClick={() => setActivePage("coaches")}><span>★</span><small>Coaches</small></button>
          <div className="rail-bottom"><span className="avatar">C</span></div>
        </aside>

        {activePage === "play" ? <section className="play-area" id="play">
          <div className="game-column">
            <div className="player-strip opponent-strip">
              <div className="player-avatar dark-avatar">♚</div>
              <div className="player-details"><strong>{onlineGame ? onlineGame.opponent.username : botEnabled ? activeBot.name : "Local game"}</strong><small>{onlineGame ? "Online opponent" : botEnabled ? `Bot · ${activeBot.rating} rating` : "Two players · Local"}</small></div>
              <span className="player-rating">{onlineGame ? (onlineColor === "white" ? "BLACK" : "WHITE") : botEnabled ? activeBot.rating : "LOCAL"}</span>
            </div>

            <div className="board-wrap">
              <div className="eval-bar" aria-label={evaluation.label}>
                <div className="eval-black" style={{ height: evaluation.score >= 0 ? "50%" : `${Math.min(95, 50 + Math.abs(evaluation.score) / 30)}%` }} />
              </div>
              <div className="board-coordinates">
                <div className={`chessboard board-theme-${boardTheme}`} role="grid" aria-label="Chess board">
                  {displayBoard.map((row, rowIndex) => row.map((piece, colIndex) => {
                    const position = onlineGame && onlineColor === "black" ? { row: 7-rowIndex, col: 7-colIndex } : { row: rowIndex, col: colIndex };
                    const isSelected = selected !== null && samePosition(selected, position);
                    const isTarget = destinations.has(position.row * 8 + position.col);
                    const isLastMove = !!lastMove && (samePosition(lastMove.from, position) || samePosition(lastMove.to, position));
                    const isLight = (rowIndex + colIndex) % 2 === 0;
                    return <button className={`square ${isLight ? "light" : "dark"} ${isSelected ? "selected" : ""} ${isTarget ? "target" : ""} ${isLastMove ? "last-move" : ""}`} key={`${rowIndex}-${colIndex}`} onClick={() => chooseSquare(position)} role="gridcell" aria-label={`${squareName(position)}${piece ? ` ${piece.color} ${piece.type}` : ""}`}>
                      {showCoordinates && colIndex === 0 && <span className="coordinate rank">{8 - position.row}</span>}
                      {showCoordinates && rowIndex === 7 && <span className="coordinate file">{String.fromCharCode(97 + position.col)}</span>}
                      {piece && <img className="piece-image" src={`/pieces/${piece.color === "white" ? "w" : "b"}${({king:"K",queen:"Q",rook:"R",bishop:"B",knight:"N",pawn:"P"} as const)[piece.type]}.svg`} alt={`${piece.color} ${piece.type}`} draggable={false} />}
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
            <div className="board-actions"><button onClick={startLocalGame}>↻ Local game</button><button onClick={startBotGame}>♟ Play bot</button><span>{botEnabled && turn === "black" ? "Bot is thinking…" : "Click a piece, then a destination square."}</span></div>
            {pendingPromotion && <div className="promotion-panel" role="dialog" aria-modal="true" aria-label="Choose promotion"><strong>Promote pawn to</strong><div>{promotionChoices.map((choice) => <button key={choice} onClick={() => commitMove({ ...pendingPromotion, promotion: choice })} aria-label={`Promote to ${choice}`} title={choice}>{symbols[turn][choice]}</button>)}</div></div>}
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
              {onlineGame ? (onlineHistory.length === 0 ? <div className="empty-moves"><span>♟</span><strong>Waiting for the first move</strong><small>Moves from both players will appear here.</small></div> : <div className="move-table">{onlineHistory.map((san,index)=><div className="move-row" key={index}><span className="move-number">{Math.floor(index/2)+1}{index%2===0?".":"..."}</span><strong>{san}</strong></div>)}</div>) : moveHistory.length === 0 ? <div className="empty-moves"><span>♟</span><strong>Your game starts here</strong><small>Make a move to see the move list and engine review.</small></div> : <div className="move-table">{moveHistory.map((entry, index) => <div className={`move-row ${index === moveHistory.length - 1 ? "latest" : ""}`} key={index}><span className="move-number">{Math.floor(index / 2) + 1}{index % 2 === 0 ? "." : "..."}</span><strong>{entry.notation}</strong><span className="standard-mark">{entry.annotation.standardMark}</span>{entry.annotation.mark && <span className="custom-mark">{entry.annotation.mark}</span>}<small>{entry.annotation.label}</small></div>)}</div>}
            </section>
            {!onlineGame && <div className="review-key"><strong>MOVE MARKS</strong><div><span>!!</span> Brilliant <span>!</span> Excellent <span>?</span> Mistake <span>??</span> Blunder</div><small>Chessing custom labels appear beside standard notation when relevant.</small></div>}
            {settingsOpen && <section className="settings-panel"><div className="settings-heading"><strong>Game settings</strong><button onClick={() => setSettingsOpen(false)}>✕</button></div><label className="settings-option"><span>Opponent</span><select value={botEnabled ? "bot" : "local"} onChange={e => e.target.value === "bot" ? startBotGame() : startLocalGame()}><option value="local">Local two-player</option><option value="bot">Chessing bot</option></select></label><label className="settings-option"><span>Bot opponent</span><select value={botDifficulty} onChange={e => setBotProfileId(e.target.value)}>{botProfiles.map(profile => <option key={profile.id} value={profile.id}>{profile.name} · {profile.rating}</option>)}</select></label><label className="settings-option"><span>Board theme</span><select value={boardTheme} onChange={e => setBoardTheme(e.target.value as "green"|"blue"|"wood")}><option value="green">Green</option><option value="blue">Blue</option><option value="wood">Wood</option></select></label><label className="settings-check"><input type="checkbox" checked={showCoordinates} onChange={e => setShowCoordinates(e.target.checked)} /> Show board coordinates</label><small>Chessing uses its own search engine. These are original fan-made profiles, not imported Chess.com bots.</small></section>}
            <OnlinePanel onGameFound={handleGameFound} onGameState={handleGameState} onGameEnded={handleGameEnded} moveToSend={onlineMove} />
          </aside>
        </section> : activePage === "watch" ? <WatchPage /> : activePage === "coaches" ? <CoachesPage /> : <section className="content-page">
          <div className="page-heading">
            <div><span className="eyebrow">CHESSING / {activePage.toUpperCase()}</span>
              <h1>{activePage === "puzzles" ? "Train your tactical vision" : activePage === "learn" ? "Build your chess knowledge" : "Watch, study, improve"}</h1>
              <p>{activePage === "puzzles" ? "Spot the pattern. Calculate the line. Find the strongest move." : activePage === "learn" ? "Clear lessons and practical ideas to help you understand the game." : "Explore chess ideas, famous games and annotated positions."}</p>
            </div><button className="nav-new-game" onClick={() => setActivePage("play")}>Play chess</button>
          </div>
          {activePage === "puzzles" && <div className="feature-grid">
            <article className="feature-card feature-primary"><div className="feature-art">♞</div><span className="eyebrow">DAILY TRAINING</span><h2>Puzzle of the day</h2><p>Find the best move in a tactical position. Check forcing moves first: checks, captures and threats.</p><button className="feature-button" onClick={() => { startBotGame(); setActivePage("play"); }}>Practice against the bot</button></article>
            <article className="feature-card"><span className="feature-icon">⚡</span><span className="eyebrow">TACTICAL HABITS</span><h2>Quick tactics</h2><p>Train your eye to recognise forks, pins, skewers and discovered attacks.</p><button className="feature-button secondary" onClick={() => setActivePage("play")}>Open a board</button></article>
            <article className="feature-card"><span className="feature-icon">◷</span><span className="eyebrow">YOUR PROGRESS</span><h2>Review your games</h2><p>Use the Chessing move review to revisit decisions and understand turning points.</p><button className="feature-button secondary" onClick={() => setActivePage("play")}>Review moves</button></article>
          </div>}
          {activePage === "learn" && <div className="lesson-layout">
            <article className="feature-card lesson-card"><span className="eyebrow">LESSON 01</span><h2>Opening principles</h2><p>A good opening gives your pieces useful squares and your king a safe home.</p><ol><li>Control the centre with pawns and pieces.</li><li>Develop knights and bishops efficiently.</li><li>Castle and connect your rooks.</li><li>Avoid moving the same piece repeatedly without a reason.</li></ol><button className="feature-button" onClick={() => setActivePage("play")}>Try these ideas</button></article>
            <article className="feature-card lesson-card"><span className="eyebrow">OPENING SPOTLIGHT</span><h2>The Italian Game</h2><p>1. e4 e5 2. Nf3 Nc6 3. Bc4. White develops quickly and eyes the f7-square, while both sides contest the centre.</p><div className="opening-line"><span>1. e4</span><span>e5</span><span>2. Nf3</span><span>Nc6</span><span>3. Bc4</span></div><button className="feature-button secondary" onClick={() => setActivePage("play")}>Explore on the board</button></article>
          </div>}
          {activePage === "watch" && <div className="feature-grid">
            <article className="feature-card feature-primary"><div className="feature-art">▶</div><span className="eyebrow">GAME STUDY</span><h2>Replay and analyse</h2><p>Follow a game move by move and pause to predict what should happen next.</p><button className="feature-button" onClick={() => setActivePage("play")}>Open analysis board</button></article>
            <article className="feature-card"><span className="feature-icon">♜</span><span className="eyebrow">CHESS IDEAS</span><h2>Attacks and defence</h2><p>Study how players create threats, find resources and coordinate their pieces.</p><button className="feature-button secondary" onClick={() => setActivePage("learn")}>Browse lessons</button></article>
            <article className="feature-card"><span className="feature-icon">◎</span><span className="eyebrow">COMMUNITY</span><h2>Live chess</h2><p>Sign in to Chessing Online to find opponents and play real-time games.</p><button className="feature-button secondary" onClick={() => setActivePage("play")}>Find a game</button></article>
          </div>}
        </section>}
      </div>
    </main>
  );
}
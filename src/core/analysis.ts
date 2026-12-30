import { applyMove } from "./moves";
import { getAllLegalMoves, getPositionStatus, initialCastlingRights } from "./rules";
import type { Board, Color, Move } from "./types";

const values = { pawn: 100, knight: 320, bishop: 335, rook: 500, queen: 900, king: 20000 } as const;

export interface PositionEvaluation {
  score: number;
  label: string;
  bestMove: Move | null;
}

export interface MoveAnnotation {
  mark: "!!" | "!" | "!?" | "=" | "?!" | "?" | "??";
  label: string;
  centipawnLoss: number;
  beforeScore: number;
  afterScore: number;
}

export function evaluatePosition(board: Board): number {
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const piece = board[row][col];
    if (!piece) continue;
    const sign = piece.color === "white" ? 1 : -1;
    score += sign * values[piece.type];
    if (piece.type === "bishop") piece.color === "white" ? whiteBishops++ : blackBishops++;
    if (piece.type === "pawn") {
      const advance = piece.color === "white" ? 6 - row : row - 1;
      score += sign * advance * 7;
      if (col >= 2 && col <= 5) score += sign * 5;
    }
    if (piece.type === "knight" || piece.type === "bishop") {
      const center = 3.5 - (Math.abs(3.5 - row) + Math.abs(3.5 - col)) / 2;
      score += sign * center * (piece.type === "knight" ? 10 : 5);
    }
  }
  if (whiteBishops >= 2) score += 25;
  if (blackBishops >= 2) score -= 25;
  return Math.round(score);
}

function terminalScore(board: Board, turn: Color, ply: number): number | null {
  const status = getPositionStatus(board, turn);
  if (status === "checkmate") return turn === "white" ? -100000 + ply : 100000 - ply;
  if (status === "stalemate") return 0;
  return null;
}

function search(board: Board, turn: Color, depth: number, ply: number): number {
  const terminal = terminalScore(board, turn, ply);
  if (terminal !== null) return terminal;
  if (depth <= 0) return evaluatePosition(board);
  const moves = getAllLegalMoves(board, turn);
  if (turn === "white") {
    let best = -Infinity;
    for (const move of moves) best = Math.max(best, search(applyMove(board, move), "black", depth - 1, ply + 1));
    return best;
  }
  let best = Infinity;
  for (const move of moves) best = Math.min(best, search(applyMove(board, move), "white", depth - 1, ply + 1));
  return best;
}

export function analysePosition(board: Board, turn: Color): PositionEvaluation {
  const terminal = terminalScore(board, turn, 0);
  if (terminal !== null) return { score: terminal, label: terminal === 0 ? "Drawn position" : "Forced checkmate", bestMove: null };
  const moves = getAllLegalMoves(board, turn, initialCastlingRights);
  let bestMove: Move | null = null;
  let bestScore = turn === "white" ? -Infinity : Infinity;
  for (const move of moves) {
    const score = search(applyMove(board, move), turn === "white" ? "black" : "white", 1, 1);
    if ((turn === "white" && score > bestScore) || (turn === "black" && score < bestScore)) {
      bestScore = score;
      bestMove = move;
    }
  }
  const advantage = bestScore;
  const label = Math.abs(advantage) < 35 ? "Roughly equal" : advantage > 0 ? "White is better" : "Black is better";
  return { score: bestScore, label, bestMove };
}

export function annotateMove(before: Board, played: Move, mover: Color): MoveAnnotation {
  const best = analysePosition(before, mover);
  const after = applyMove(before, played);
  const afterScore = search(after, mover === "white" ? "black" : "white", 1, 1);
  const actualForMover = mover === "white" ? afterScore : -afterScore;
  const bestForMover = best.score * (mover === "white" ? 1 : -1);
  const loss = Math.max(0, Math.round(bestForMover - actualForMover));
  let mark: MoveAnnotation["mark"] = "=";
  let label = "Best or near-best";
  if (loss <= 10) { mark = "!"; label = "Excellent"; }
  else if (loss <= 30) { mark = "!?"; label = "Interesting"; }
  else if (loss <= 65) { mark = "="; label = "Playable"; }
  else if (loss <= 120) { mark = "?!"; label = "Dubious"; }
  else if (loss <= 250) { mark = "?"; label = "Mistake"; }
  else { mark = "??"; label = "Blunder"; }
  if (best.bestMove && best.bestMove.from.row === played.from.row && best.bestMove.from.col === played.from.col &&
      best.bestMove.to.row === played.to.row && best.bestMove.to.col === played.to.col) {
    mark = best.score > 99000 || best.score < -99000 ? "!!" : "!";
    label = best.score > 99000 || best.score < -99000 ? "Forced winning move" : "Engine's top move";
  }
  return { mark, label, centipawnLoss: loss, beforeScore: best.score, afterScore };
}

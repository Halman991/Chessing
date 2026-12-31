import { applyMove } from "./moves";
import { getAllLegalMoves, getPositionStatus, initialCastlingRights } from "./rules";
import type { Board, Color, Move } from "./types";

const values = { pawn: 100, knight: 320, bishop: 335, rook: 500, queen: 900, king: 20000 } as const;

export interface PositionEvaluation {
  score: number;
  label: string;
  bestMove: Move | null;
}

export type MoveMark = "Godly" | "Sacrifice" | "Setup" | "Unholy Blunder" | "Why?" | "Hanger";

export interface MoveAnnotation {
  mark: MoveMark | null;
  standardMark: "!!" | "!" | "!?" | "=" | "?!" | "?" | "??";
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
  const label = Math.abs(bestScore) < 35 ? "Roughly equal" : bestScore > 0 ? "White is better" : "Black is better";
  return { score: bestScore, label, bestMove };
}

function sameMove(a: Move, b: Move): boolean {
  return a.from.row === b.from.row && a.from.col === b.from.col &&
    a.to.row === b.to.row && a.to.col === b.to.col && a.promotion === b.promotion;
}

export function annotateMove(before: Board, played: Move, mover: Color): MoveAnnotation {
  const best = analysePosition(before, mover);
  const after = applyMove(before, played);
  const opponent = mover === "white" ? "black" : "white";
  const afterScore = search(after, opponent, 1, 1);
  const actualForMover = mover === "white" ? afterScore : -afterScore;
  const bestForMover = best.score * (mover === "white" ? 1 : -1);
  const loss = Math.max(0, Math.round(bestForMover - actualForMover));
  const isBest = best.bestMove !== null && sameMove(best.bestMove, played);
  const standardMark = loss <= 5 && isBest && Math.abs(afterScore) > 99000 ? "!!" : loss <= 10 ? "!" : loss <= 30 ? "!?" : loss <= 65 ? "=" : loss <= 120 ? "?!" : loss <= 250 ? "?" : "??";

  // A hanging piece is one the opponent can legally capture immediately.
  const hanging = played.piece.type !== "king" &&
    getAllLegalMoves(after, opponent).some(reply =>
      reply.to.row === played.to.row && reply.to.col === played.to.col &&
      reply.captured !== undefined
    );

  // A sacrifice deliberately offers material while keeping the position viable.
  if (hanging && played.piece.type !== "pawn" && loss <= 65) {
    return { mark: "Sacrifice", standardMark, label: "Material offered for compensation", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }
  if (hanging) {
    return { mark: "Hanger", standardMark, label: "This piece can be captured", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }

  // A setup prepares an immediate engine-recommended tactical follow-up.
  const followUp = analysePosition(after, opponent).bestMove;
  const preparesTactic = followUp !== null && (followUp.captured !== undefined || followUp.promotion !== undefined);
  if (preparesTactic && loss <= 65 && !isBest) {
    return { mark: "Setup", standardMark, label: "Sets up a strong follow-up", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }
  if (loss > 250) {
    return { mark: "Unholy Blunder", standardMark, label: "A move that seriously worsens the position", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }
  if (isBest && loss <= 10) {
    return { mark: "Godly", standardMark, label: "The engine's top move", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }
  if (loss > 120) {
    return { mark: "Why?", standardMark, label: "The engine cannot find a convincing reason for this move", centipawnLoss: loss, beforeScore: best.score, afterScore };
  }
  return { mark: null, standardMark, label: "The engine sees a better continuation", centipawnLoss: loss, beforeScore: best.score, afterScore };
}
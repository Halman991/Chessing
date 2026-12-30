import { applyMove, getPseudoLegalMoves } from "./moves";
import { isInsideBoard } from "./position";
import type { Board, Color, Move, Position } from "./types";

export type PositionStatus = "playing" | "check" | "checkmate" | "stalemate";

function pieceAttacks(board: Board, from: Position, target: Position): boolean {
  const piece = board[from.row][from.col];
  if (!piece) return false;
  const dr = target.row - from.row;
  const dc = target.col - from.col;
  const absRow = Math.abs(dr);
  const absCol = Math.abs(dc);

  if (piece.type === "pawn") {
    const direction = piece.color === "white" ? -1 : 1;
    return dr === direction && absCol === 1;
  }
  if (piece.type === "knight") return (absRow === 2 && absCol === 1) || (absRow === 1 && absCol === 2);
  if (piece.type === "king") return Math.max(absRow, absCol) === 1;

  const diagonal = absRow === absCol && absRow > 0;
  const straight = (dr === 0) !== (dc === 0);
  if (piece.type === "bishop" && !diagonal) return false;
  if (piece.type === "rook" && !straight) return false;
  if (piece.type === "queen" && !diagonal && !straight) return false;

  const rowStep = Math.sign(dr);
  const colStep = Math.sign(dc);
  let row = from.row + rowStep;
  let col = from.col + colStep;
  while (row !== target.row || col !== target.col) {
    if (board[row][col]) return false;
    row += rowStep;
    col += colStep;
  }
  return true;
}

export function isSquareAttacked(board: Board, target: Position, byColor: Color): boolean {
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if (board[row][col]?.color === byColor && pieceAttacks(board, { row, col }, target)) return true;
    }
  }
  return false;
}

export function isKingInCheck(board: Board, color: Color): boolean {
  let king: Position | null = null;
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (piece?.color === color && piece.type === "king") king = { row, col };
    }
  }
  return king !== null && isSquareAttacked(board, king, color === "white" ? "black" : "white");
}

export function getLegalMoves(board: Board, from: Position): Move[] {
  const piece = board[from.row]?.[from.col];
  if (!piece) return [];
  return getPseudoLegalMoves(board, from).filter((move) =>
    !isKingInCheck(applyMove(board, move), piece.color),
  );
}

export function getAllLegalMoves(board: Board, color: Color): Move[] {
  const moves: Move[] = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if (board[row][col]?.color === color) moves.push(...getLegalMoves(board, { row, col }));
    }
  }
  return moves;
}

export function getPositionStatus(board: Board, turn: Color): PositionStatus {
  const checked = isKingInCheck(board, turn);
  const hasMoves = getAllLegalMoves(board, turn).length > 0;
  if (!hasMoves) return checked ? "checkmate" : "stalemate";
  return checked ? "check" : "playing";
}

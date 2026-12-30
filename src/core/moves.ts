import { isInsideBoard } from "./position";
import type { Board, Color, Move, Piece, Position } from "./types";

function pushIfAvailable(board: Board, from: Position, row: number, col: number, moves: Move[]): boolean {
  const to = { row, col };
  if (!isInsideBoard(to)) return false;

  const piece = board[from.row][from.col];
  if (!piece) return false;

  const target = board[row][col];
  if (target?.color === piece.color) return false;

  moves.push({ from, to, piece, captured: target });
  return !target;
}

function rayMoves(board: Board, from: Position, directions: Position[], moves: Move[]): void {
  const piece = board[from.row][from.col];
  if (!piece) return;

  for (const direction of directions) {
    let row = from.row + direction.row;
    let col = from.col + direction.col;

    while (isInsideBoard({ row, col })) {
      const target = board[row][col];
      if (target?.color === piece.color) break;
      moves.push({ from, to: { row, col }, piece, captured: target });
      if (target) break;
      row += direction.row;
      col += direction.col;
    }
  }
}

const diagonal = [{ row: -1, col: -1 }, { row: -1, col: 1 }, { row: 1, col: -1 }, { row: 1, col: 1 }];
const straight = [{ row: -1, col: 0 }, { row: 1, col: 0 }, { row: 0, col: -1 }, { row: 0, col: 1 }];

export function getPseudoLegalMoves(board: Board, from: Position): Move[] {
  const piece = board[from.row]?.[from.col];
  if (!piece) return [];

  const moves: Move[] = [];

  if (piece.type === "rook") rayMoves(board, from, straight, moves);
  if (piece.type === "bishop") rayMoves(board, from, diagonal, moves);
  if (piece.type === "queen") rayMoves(board, from, [...straight, ...diagonal], moves);

  if (piece.type === "knight") {
    for (const [row, col] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      pushIfAvailable(board, from, from.row + row, from.col + col, moves);
    }
  }

  if (piece.type === "king") {
    for (const direction of [...straight, ...diagonal]) {
      pushIfAvailable(board, from, from.row + direction.row, from.col + direction.col, moves);
    }
  }

  if (piece.type === "pawn") {
    const direction = piece.color === "white" ? -1 : 1;
    const startRow = piece.color === "white" ? 6 : 1;
    const nextRow = from.row + direction;

    if (isInsideBoard({ row: nextRow, col: from.col }) && !board[nextRow][from.col]) {
      moves.push({ from, to: { row: nextRow, col: from.col }, piece, captured: null });
      const doubleRow = from.row + direction * 2;
      if (from.row === startRow && !board[doubleRow][from.col]) {
        moves.push({ from, to: { row: doubleRow, col: from.col }, piece, captured: null });
      }
    }

    for (const colOffset of [-1, 1]) {
      const col = from.col + colOffset;
      if (!isInsideBoard({ row: nextRow, col })) continue;
      const target = board[nextRow][col];
      if (target && target.color !== piece.color) {
        moves.push({ from, to: { row: nextRow, col }, piece, captured: target });
      }
    }
  }

  return moves;
}

export function applyMove(board: Board, move: Move): Board {
  const next = board.map((row) => row.slice());
  next[move.to.row][move.to.col] = move.piece;
  next[move.from.row][move.from.col] = null;
  return next;
}

export function getMovesForColor(board: Board, from: Position, color: Color): Move[] {
  const piece: Piece | null = board[from.row]?.[from.col] ?? null;
  return piece?.color === color ? getPseudoLegalMoves(board, from) : [];
}
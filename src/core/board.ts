import type { Board, Color, PieceType } from "./types";

const backRank: PieceType[] = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"];

export function createInitialBoard(): Board {
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));

  for (let col = 0; col < 8; col += 1) {
    board[0][col] = { color: "black", type: backRank[col] };
    board[1][col] = { color: "black", type: "pawn" };
    board[6][col] = { color: "white", type: "pawn" };
    board[7][col] = { color: "white", type: backRank[col] };
  }

  return board;
}

export function oppositeColor(color: Color): Color {
  return color === "white" ? "black" : "white";
}
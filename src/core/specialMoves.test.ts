import { describe, expect, it } from "vitest";
import { applyMove } from "./moves";
import { createInitialBoard } from "./board";
import { getLegalMoves, initialCastlingRights } from "./rules";
import type { Board, Position } from "./types";

function emptyBoard(): Board {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}
function movesFrom(board: Board, from: Position, enPassantTarget: Position | null = null) {
  return getLegalMoves(board, from, initialCastlingRights, enPassantTarget);
}

describe("special chess rules", () => {
  it("allows king-side and queen-side castling when the path is clear and safe", () => {
    const board = emptyBoard();
    board[7][4] = { color: "white", type: "king" };
    board[7][0] = { color: "white", type: "rook" };
    board[7][7] = { color: "white", type: "rook" };
    board[0][4] = { color: "black", type: "king" };
    const castles = movesFrom(board, { row: 7, col: 4 }).filter((move) => move.castle);
    expect(castles.map((move) => move.castle)).toEqual(["kingSide", "queenSide"]);
    const next = applyMove(board, castles[0]);
    expect(next[7][6]?.type).toBe("king");
    expect(next[7][5]?.type).toBe("rook");
    expect(next[7][7]).toBeNull();
  });

  it("does not allow castling through an attacked square", () => {
    const board = emptyBoard();
    board[7][4] = { color: "white", type: "king" };
    board[7][7] = { color: "white", type: "rook" };
    board[0][0] = { color: "black", type: "king" };
    board[0][5] = { color: "black", type: "rook" };
    expect(movesFrom(board, { row: 7, col: 4 }).some((move) => move.castle === "kingSide")).toBe(false);
  });

  it("generates and applies en passant", () => {
    const board = emptyBoard();
    board[7][4] = { color: "white", type: "king" };
    board[0][4] = { color: "black", type: "king" };
    board[3][4] = { color: "white", type: "pawn" };
    board[3][3] = { color: "black", type: "pawn" };
    const move = movesFrom(board, { row: 3, col: 4 }, { row: 2, col: 3 }).find((candidate) => candidate.isEnPassant);
    expect(move).toBeDefined();
    const next = applyMove(board, move!);
    expect(next[2][3]?.color).toBe("white");
    expect(next[3][3]).toBeNull();
  });

  it("promotes a pawn to the selected piece", () => {
    const board = createInitialBoard();
    const promotionBoard = emptyBoard();
    promotionBoard[7][4] = { color: "white", type: "king" };
    promotionBoard[0][4] = { color: "black", type: "king" };
    promotionBoard[1][0] = { color: "white", type: "pawn" };
    const move = movesFrom(promotionBoard, { row: 1, col: 0 }).find((candidate) => candidate.to.row === 0);
    expect(move).toBeDefined();
    const next = applyMove(promotionBoard, { ...move!, promotion: "knight" });
    expect(next[0][0]).toEqual({ color: "white", type: "knight" });
    expect(board[6][0]?.type).toBe("pawn");
  });

  it("still creates the normal initial position", () => {
    expect(createInitialBoard()[7][4]).toEqual({ color: "white", type: "king" });
  });
});
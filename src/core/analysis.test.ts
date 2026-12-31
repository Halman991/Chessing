import { describe, expect, it } from "vitest";
import { analysePosition, annotateMove, evaluatePosition } from "./analysis";
import { createInitialBoard } from "./board";
import { getLegalMoves } from "./rules";

describe("Chessing position evaluator", () => {
  it("recognises the initial position as balanced", () => {
    const board = createInitialBoard();
    expect(evaluatePosition(board)).toBe(0);
    const result = analysePosition(board, "white");
    expect(result.bestMove).not.toBeNull();
    expect(Math.abs(result.score)).toBeLessThan(100);
  });

  it("assigns one of Chessing's custom move marks", () => {
    const board = createInitialBoard();
    const move = getLegalMoves(board, { row: 6, col: 4 })[0];
    const annotation = annotateMove(board, move, "white");
    expect(["Godly", "Sacrifice", "Setup", "Unholy Blunder", "Why?", "Hanger", null]).toContain(annotation.mark);
    expect(["!!", "!", "!?", "=", "?!", "?", "??"]).toContain(annotation.standardMark);\n    expect(annotation.label.length).toBeGreaterThan(0);
    expect(annotation.centipawnLoss).toBeGreaterThanOrEqual(0);
  });
});
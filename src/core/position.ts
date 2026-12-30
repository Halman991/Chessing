import type { Position } from "./types";

export function samePosition(a: Position, b: Position): boolean {
  return a.row === b.row && a.col === b.col;
}

export function isInsideBoard(position: Position): boolean {
  return position.row >= 0 && position.row < 8 && position.col >= 0 && position.col < 8;
}

export function squareName(position: Position): string {
  return String.fromCharCode(97 + position.col) + String(8 - position.row);
}
export type Color = "white" | "black";
export type PieceType = "king" | "queen" | "rook" | "bishop" | "knight" | "pawn";
export interface Piece { color: Color; type: PieceType; }
export type Square = Piece | null;
export type Board = Square[][];
export interface Position { row: number; col: number; }
export interface CastlingRights { whiteKingSide: boolean; whiteQueenSide: boolean; blackKingSide: boolean; blackQueenSide: boolean; }
export interface Move {
  from: Position; to: Position; piece: Piece; captured: Piece | null;
  isEnPassant?: boolean; castle?: "kingSide" | "queenSide";
  promotion?: "queen" | "rook" | "bishop" | "knight";
}
export interface GameState {
  board: Board; turn: Color; selected: Position | null; history: Move[];
  castlingRights: CastlingRights; enPassantTarget: Position | null;
}
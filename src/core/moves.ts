import { isInsideBoard } from "./position";
import type { Board, Color, Move, Piece, Position } from "./types";
function pushIfAvailable(board: Board, from: Position, row: number, col: number, moves: Move[]): boolean {
  if (!isInsideBoard({ row, col })) return false;
  const piece = board[from.row][from.col]; if (!piece) return false;
  const target = board[row][col]; if (target?.color === piece.color) return false;
  moves.push({ from, to: { row, col }, piece, captured: target }); return !target;
}
function rayMoves(board: Board, from: Position, directions: Position[], moves: Move[]): void {
  const piece = board[from.row][from.col]; if (!piece) return;
  for (const d of directions) { let row=from.row+d.row, col=from.col+d.col;
    while (isInsideBoard({row,col})) { const target=board[row][col]; if(target?.color===piece.color) break;
      moves.push({from,to:{row,col},piece,captured:target}); if(target) break; row+=d.row; col+=d.col;
    }
  }
}
const diagonal=[{row:-1,col:-1},{row:-1,col:1},{row:1,col:-1},{row:1,col:1}];
const straight=[{row:-1,col:0},{row:1,col:0},{row:0,col:-1},{row:0,col:1}];
export function getPseudoLegalMoves(board:Board,from:Position,enPassantTarget:Position|null=null):Move[] {
  const piece=board[from.row]?.[from.col]; if(!piece) return []; const moves:Move[]=[];
  if(piece.type==="rook") rayMoves(board,from,straight,moves);
  if(piece.type==="bishop") rayMoves(board,from,diagonal,moves);
  if(piece.type==="queen") rayMoves(board,from,[...straight,...diagonal],moves);
  if(piece.type==="knight") for(const [r,c] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) pushIfAvailable(board,from,from.row+r,from.col+c,moves);
  if(piece.type==="king") for(const d of [...straight,...diagonal]) pushIfAvailable(board,from,from.row+d.row,from.col+d.col,moves);
  if(piece.type==="pawn") {
    const dir=piece.color==="white"?-1:1, start=piece.color==="white"?6:1, next=from.row+dir;
    if(isInsideBoard({row:next,col:from.col})&&!board[next][from.col]) {
      moves.push({from,to:{row:next,col:from.col},piece,captured:null});
      const twice=from.row+dir*2; if(from.row===start&&!board[twice][from.col]) moves.push({from,to:{row:twice,col:from.col},piece,captured:null});
    }
    for(const offset of [-1,1]) { const col=from.col+offset; if(!isInsideBoard({row:next,col})) continue;
      const target=board[next][col];
      if(target&&target.color!==piece.color) moves.push({from,to:{row:next,col},piece,captured:target});
      else if(enPassantTarget?.row===next&&enPassantTarget.col===col) {
        const adjacent=board[from.row][col]; if(adjacent?.type==="pawn"&&adjacent.color!==piece.color)
          moves.push({from,to:{row:next,col},piece,captured:adjacent,isEnPassant:true});
      }
    }
  }
  return moves;
}
export function applyMove(board:Board,move:Move):Board {
  const next=board.map(row=>row.slice()); next[move.from.row][move.from.col]=null;
  if(move.isEnPassant) next[move.from.row][move.to.col]=null;
  if(move.castle) { const row=move.from.row, rf=move.castle==="kingSide"?7:0, rt=move.castle==="kingSide"?5:3; next[row][rt]=next[row][rf]; next[row][rf]=null; }
  next[move.to.row][move.to.col]=move.promotion?{color:move.piece.color,type:move.promotion}:move.piece; return next;
}
export function getMovesForColor(board:Board,from:Position,color:Color):Move[] {
  const piece:Piece|null=board[from.row]?.[from.col]??null; return piece?.color===color?getPseudoLegalMoves(board,from):[];
}
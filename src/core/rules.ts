import { applyMove, getPseudoLegalMoves } from "./moves";
import type { Board, CastlingRights, Color, Move, Position } from "./types";
export type PositionStatus="playing"|"check"|"checkmate"|"stalemate";
export const initialCastlingRights:CastlingRights={whiteKingSide:true,whiteQueenSide:true,blackKingSide:true,blackQueenSide:true};
function pieceAttacks(board:Board,from:Position,target:Position):boolean {
 const p=board[from.row][from.col]; if(!p)return false; const dr=target.row-from.row,dc=target.col-from.col,ar=Math.abs(dr),ac=Math.abs(dc);
 if(p.type==="pawn")return dr===(p.color==="white"?-1:1)&&ac===1;
 if(p.type==="knight")return(ar===2&&ac===1)||(ar===1&&ac===2);
 if(p.type==="king")return Math.max(ar,ac)===1;
 const diag=ar===ac&&ar>0, straight=(dr===0)!==(dc===0);
 if(p.type==="bishop"&&!diag)return false; if(p.type==="rook"&&!straight)return false;
 if(p.type==="queen"&&!diag&&!straight)return false;
 const rs=Math.sign(dr),cs=Math.sign(dc);let r=from.row+rs,c=from.col+cs;
 while(r!==target.row||c!==target.col){if(board[r][c])return false;r+=rs;c+=cs;}return true;
}
export function isSquareAttacked(board:Board,target:Position,byColor:Color):boolean {
 for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.color===byColor&&pieceAttacks(board,{row:r,col:c},target))return true;return false;
}
export function isKingInCheck(board:Board,color:Color):boolean {
 let king:Position|null=null;for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c];if(p?.color===color&&p.type==="king")king={row:r,col:c};}
 return king!==null&&isSquareAttacked(board,king,color==="white"?"black":"white");
}
function castleMoves(board:Board,from:Position,rights:CastlingRights):Move[] {
 const king=board[from.row]?.[from.col];if(!king||king.type!=="king"||from.col!==4||isKingInCheck(board,king.color))return[];
 const row=king.color==="white"?7:0;if(from.row!==row)return[];const enemy=king.color==="white"?"black":"white";const out:Move[]=[];
 const ks=king.color==="white"?rights.whiteKingSide:rights.blackKingSide;
 const qs=king.color==="white"?rights.whiteQueenSide:rights.blackQueenSide;
 if(ks&&board[row][7]?.type==="rook"&&board[row][7]?.color===king.color&&!board[row][5]&&!board[row][6]&&!isSquareAttacked(board,{row,col:5},enemy)&&!isSquareAttacked(board,{row,col:6},enemy))
 out.push({from,to:{row,col:6},piece:king,captured:null,castle:"kingSide"});
 if(qs&&board[row][0]?.type==="rook"&&board[row][0]?.color===king.color&&!board[row][1]&&!board[row][2]&&!board[row][3]&&!isSquareAttacked(board,{row,col:3},enemy)&&!isSquareAttacked(board,{row,col:2},enemy))
 out.push({from,to:{row,col:2},piece:king,captured:null,castle:"queenSide"});return out;
}
export function getLegalMoves(board:Board,from:Position,rights:CastlingRights=initialCastlingRights,enPassantTarget:Position|null=null):Move[] {
 const piece=board[from.row]?.[from.col];if(!piece)return[];const pseudo=getPseudoLegalMoves(board,from,enPassantTarget);
 if(piece.type==="king")pseudo.push(...castleMoves(board,from,rights));
 return pseudo.filter(m=>m.captured?.type!=="king"&&!isKingInCheck(applyMove(board,m),piece.color));
}
export function getAllLegalMoves(board:Board,color:Color,rights:CastlingRights=initialCastlingRights,enPassantTarget:Position|null=null):Move[] {
 const out:Move[]=[];for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.color===color)out.push(...getLegalMoves(board,{row:r,col:c},rights,enPassantTarget));return out;
}
export function getPositionStatus(board:Board,turn:Color,rights:CastlingRights=initialCastlingRights,enPassantTarget:Position|null=null):PositionStatus {
 const check=isKingInCheck(board,turn),moves=getAllLegalMoves(board,turn,rights,enPassantTarget).length>0;
 return moves?(check?"check":"playing"):(check?"checkmate":"stalemate");
}
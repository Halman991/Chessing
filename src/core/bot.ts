import { applyMove } from "./moves";
import { evaluatePosition } from "./analysis";
import { getAllLegalMoves, getPositionStatus, initialCastlingRights } from "./rules";
import type { Board, CastlingRights, Color, Move, Position } from "./types";

export type BotStyle = "balanced" | "aggressive" | "tricky" | "chaotic";
export interface BotProfile {
  id: string;
  name: string;
  rating: string;
  difficulty: "Easy" | "Medium" | "Hard" | "Master";
  style: BotStyle;
  description: string;
  coach: string;
}
export const botProfiles: BotProfile[] = [
  { id:"rookie",name:"Rookie",rating:"400",difficulty:"Easy",style:"chaotic",description:"A friendly starter who makes human-like mistakes.",coach:"Chessing Coach" },
  { id:"levy-inspired",name:"Levy-inspired",rating:"1200",difficulty:"Medium",style:"balanced",description:"An unofficial fan-made coach-inspired opponent. Not the real person or an official Chess.com bot.",coach:"Levy-inspired Coach" },
  { id:"evil-levy-inspired",name:"Evil Levy-inspired",rating:"1800",difficulty:"Hard",style:"aggressive",description:"A sharper, more forcing fan-made opponent inspired by the Evil Levy concept.",coach:"Evil Levy-inspired Coach" },
  { id:"mittens-inspired",name:"Mittens-inspired",rating:"2200",difficulty:"Master",style:"tricky",description:"A tactical, trap-seeking fan-made opponent inspired by the Mittens concept.",coach:"Mittens-inspired Coach" },
  { id:"evil-mittens-inspired",name:"Evil Mittens-inspired",rating:"2500",difficulty:"Master",style:"aggressive",description:"A tougher experimental challenge inspired by the Evil Mittens concept.",coach:"Evil Mittens-inspired Coach" },
];

interface SearchState { board:Board; turn:Color; rights:CastlingRights; ep:Position|null; }
function nextRights(rights:CastlingRights, move:Move):CastlingRights {
  const r={...rights};
  if(move.piece.type==="king") {
    if(move.piece.color==="white"){r.whiteKingSide=false;r.whiteQueenSide=false;}
    else {r.blackKingSide=false;r.blackQueenSide=false;}
  }
  if(move.piece.type==="rook" || move.captured?.type==="rook") {
    const row=move.piece.type==="rook"?move.from.row:move.to.row;
    const col=move.piece.type==="rook"?move.from.col:move.to.col;
    if(row===7&&col===0)r.whiteQueenSide=false;
    if(row===7&&col===7)r.whiteKingSide=false;
    if(row===0&&col===0)r.blackQueenSide=false;
    if(row===0&&col===7)r.blackKingSide=false;
  }
  return r;
}
function after(state:SearchState,move:Move):SearchState {
  return {
    board:applyMove(state.board,move),
    turn:state.turn==="white"?"black":"white",
    rights:nextRights(state.rights,move),
    ep:move.piece.type==="pawn"&&Math.abs(move.to.row-move.from.row)===2
      ?{row:(move.to.row+move.from.row)/2,col:move.from.col}:null,
  };
}
function terminal(state:SearchState,ply:number):number|null {
  const status=getPositionStatus(state.board,state.turn,state.rights,state.ep);
  if(status==="checkmate") return state.turn==="white"?-100000+ply:100000-ply;
  if(status==="stalemate") return 0;
  return null;
}
function orderedMoves(state:SearchState):Move[] {
  return getAllLegalMoves(state.board,state.turn,state.rights,state.ep).sort((a,b)=>{
    const score=(m:Move)=>(m.captured?10*(m.captured.type==="queen"?9:m.captured.type==="rook"?5:m.captured.type==="bishop"||m.captured.type==="knight"?3:1):0)+(m.promotion?8:0);
    return score(b)-score(a);
  });
}
function minimax(state:SearchState,depth:number,alpha:number,beta:number,ply:number):number {
  const end=terminal(state,ply); if(end!==null)return end;
  if(depth===0)return evaluatePosition(state.board);
  const moves=orderedMoves(state);
  if(state.turn==="white") {
    let best=-Infinity;
    for(const move of moves){best=Math.max(best,minimax(after(state,move),depth-1,alpha,beta,ply+1));alpha=Math.max(alpha,best);if(beta<=alpha)break;}
    return best;
  }
  let best=Infinity;
  for(const move of moves){best=Math.min(best,minimax(after(state,move),depth-1,alpha,beta,ply+1));beta=Math.min(beta,best);if(beta<=alpha)break;}
  return best;
}
export function chooseBotMove(board:Board,rights:CastlingRights,ep:Position|null,profile:BotProfile):Move|null {
  const state:SearchState={board,turn:"black",rights,ep};
  const moves=orderedMoves(state); if(!moves.length)return null;
  const depth=profile.difficulty==="Easy"?1:profile.difficulty==="Medium"?2:3;
  const ranked=moves.map(move=>{
    const child=after(state,move);
    const score=minimax(child,depth-1,-Infinity,Infinity,1);
    const blackScore=-score;
    const captureBonus=profile.style==="aggressive"&&move.captured?35:0;
    const centerBonus=profile.style==="balanced"?(3.5-Math.abs(3.5-move.to.col))*2:0;
    const noise=profile.style==="chaotic"?(Math.random()*180-90):profile.style==="tricky"?(Math.random()*24-12):0;
    return {move,score:blackScore+captureBonus+centerBonus+noise};
  }).sort((a,b)=>b.score-a.score);
  const choiceCount=profile.difficulty==="Easy"?Math.min(7,ranked.length):profile.difficulty==="Medium"?Math.min(3,ranked.length):1;
  return ranked[Math.floor(Math.random()*choiceCount)]?.move??ranked[0].move;
}

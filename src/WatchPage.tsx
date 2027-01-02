import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";

const moves = ["e4","e5","Nf3","d6","d4","Bg4","dxe5","Bxf3","Qxf3","dxe5","Bc4","Nf6","Qb3","Qe7","Nc3","c6","Bg5","b5","Nxb5","cxb5","Bxb5+","Nbd7","O-O-O","Rd8","Rxd7","Rxd7","Rd1","Qe6","Bxd7+","Nxd7","Qb8+","Nxb8","Rd8#"];
const pieceSymbols:Record<string,string>={k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
function makeStates(){const game=new Chess();const states=[game.fen()];for(const san of moves){try{game.move(san);states.push(game.fen());}catch{break;}}return states;}
export default function WatchPage(){
  const states=useMemo(makeStates,[]);
  const [index,setIndex]=useState(0);
  const [playing,setPlaying]=useState(false);
  const game=useMemo(()=>new Chess(states[index]),[states,index]);
  useEffect(()=>{if(!playing)return;const timer=window.setInterval(()=>setIndex(i=>{if(i>=states.length-1){setPlaying(false);return i;}return i+1;}),1200);return()=>window.clearInterval(timer);},[playing,states.length]);
  const board=game.board();
  const turnText=index===0?"White to move":index%2===1?"Black to move":"White to move";
  return <section className="content-page watch-page">
    <div className="page-heading"><div><span className="eyebrow">CHESSING / WATCH</span><h1>Watch and replay</h1><p>Replay a complete classic attacking game, move by move. Pause, step through the score, or jump to any move.</p></div><span className="watch-live-tag">CLASSIC GAME</span></div>
    <div className="watch-layout">
      <article className="watch-board-card">
        <div className="watch-player"><span className="watch-avatar">♔</span><div><strong>Paul Morphy</strong><small>White · attacking side</small></div></div>
        <div className="watch-board" role="grid" aria-label="Replay chessboard">{board.map((rank,r)=>rank.map((piece,c)=><div className={`watch-square ${(r+c)%2===0?"watch-light":"watch-dark"}`} key={r+"-"+c}>{piece?<span className={piece.color==="w"?"watch-white-piece":"watch-black-piece"}>{pieceSymbols[piece.type]}</span>:null}</div>))}</div>
        <div className="watch-player"><span className="watch-avatar">♚</span><div><strong>Duke of Brunswick & Count Isouard</strong><small>Black · defending side</small></div></div>
        <div className="watch-controls"><button onClick={()=>{setPlaying(false);setIndex(0);}}>⟲ Start</button><button onClick={()=>{setPlaying(false);setIndex(i=>Math.max(0,i-1));}}>◀ Back</button><button className="watch-play" onClick={()=>setPlaying(v=>!v)}>{playing?"Ⅱ Pause":"▶ Play"}</button><button onClick={()=>{setPlaying(false);setIndex(i=>Math.min(states.length-1,i+1));}}>Next ▶</button><button onClick={()=>{setPlaying(false);setIndex(states.length-1);}}>End ⟫</button></div>
        <div className="watch-progress"><span style={{width:`${index/(states.length-1)*100}%`}}/></div>
        <div className="watch-position"><span>Move {Math.ceil(index/2)} / {Math.ceil((states.length-1)/2)}</span><strong>{game.isCheckmate()?"Checkmate":game.isCheck()?"Check":turnText}</strong></div>
      </article>
      <aside className="watch-score-card"><div className="panel-title"><span>GAME SCORE</span><strong>{index}/{states.length-1}</strong></div><div className="watch-score-list">{moves.slice(0,states.length-1).reduce<string[][]>((rows,san,i)=>{const n=Math.floor(i/2);if(!rows[n])rows[n]=[];rows[n].push(san);return rows;},[]).map((pair,i)=><div className={`watch-move-pair ${index>=i*2+1&&index<=i*2+2?"current":""}`} key={i}><span>{i+1}.</span><button disabled={index===i*2+1} onClick={()=>{setPlaying(false);setIndex(i*2+1);}}>{pair[0]}</button><button disabled={!pair[1]||index===i*2+2} onClick={()=>{setPlaying(false);setIndex(Math.min(states.length-1,i*2+2));}}>{pair[1]||"…"}</button></div>)}</div><p className="watch-caption">The Opera Game · Paris, 1858</p><p className="watch-note">A historical demonstration game, included as a built-in replay. Live broadcasts and external game imports are not connected yet.</p></aside>
    </div>
  </section>;
}

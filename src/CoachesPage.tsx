import { useState } from "react";
const coaches=[
 {id:"chessing",name:"Chessing Coach",tag:"Fundamentals",description:"Calm explanations of plans, safety, development and basic tactics.",tip:"Before moving, check your opponent's forcing replies: checks, captures and direct threats.",style:"♟"},
 {id:"levy",name:"Levy-inspired",tag:"Beginner friendly",description:"An unofficial fan-made coaching style with energetic, accessible explanations. Not the real person.",tip:"Look for checks, captures and threats first. Then ask what your opponent wants to do.",style:"🎙"},
 {id:"evil-levy",name:"Evil Levy-inspired",tag:"Tactical pressure",description:"An unofficial, tougher fan-made variation focused on punishment and forcing lines.",tip:"When your opponent leaves a piece loose, calculate whether you can win it without allowing a stronger tactic.",style:"☠"},
 {id:"mittens",name:"Mittens-inspired",tag:"Tactical puzzles",description:"An unofficial playful coach concept focused on traps, tactics and sharp patterns.",tip:"Do not grab the first tempting capture. Check whether the piece is poisoned and calculate the reply.",style:"🐈"},
 {id:"evil-mittens",name:"Evil Mittens-inspired",tag:"Advanced challenge",description:"An unofficial high-pressure coaching persona inspired by the Evil Mittens concept.",tip:"Calculate forcing continuations to the end. A flashy move is only strong if the final position works.",style:"♛"},
 {id:"hikaru",name:"Hikaru-inspired",tag:"Speed chess",description:"An unofficial study persona focused on quick pattern recognition and practical decisions.",tip:"Use familiar tactical patterns to narrow your candidate moves, but still verify the opponent’s best reply.",style:"⚡"},
 {id:"magnus",name:"Magnus-inspired",tag:"Positional play",description:"An unofficial study persona focused on patience, pressure and improving the worst-placed piece.",tip:"If there is no immediate tactic, improve your least active piece and keep small advantages alive.",style:"♞"},
 {id:"endgame",name:"Endgame Specialist",tag:"Endgames",description:"A Chessing original coach for king activity, pawn races and basic theoretical endings.",tip:"In king-and-pawn endings, count the tempi and calculate the king’s route before pushing a pawn.",style:"♙"},
 {id:"opening",name:"Opening Strategist",tag:"Opening plans",description:"A Chessing original coach for development, central control and opening plans.",tip:"Do not memorise moves without the idea. Know which central break or piece development your setup is preparing.",style:"📖"},
 {id:"tactics",name:"Tactics Trainer",tag:"Calculation",description:"A Chessing original coach for forks, pins, discovered attacks and mating patterns.",tip:"List every forcing check and capture before choosing a quiet move. Look for overloaded defenders.",style:"✦"},
];
export default function CoachesPage(){
 const [active,setActive]=useState("chessing");
 const coach=coaches.find(c=>c.id===active)??coaches[0];
 return <section className="content-page coaches-page"><div className="page-heading"><div><span className="eyebrow">CHESSING / COACHES</span><h1>Choose your coach</h1><p>Different coaching personalities, practical advice and training ideas. Fan-made personas are clearly labelled and are not affiliated with or endorsed by the people they reference.</p></div></div>
 <div className="coach-layout"><div className="coach-grid">{coaches.map(c=><button key={c.id} className={`coach-card ${active===c.id?"active":""}`} onClick={()=>setActive(c.id)}><span className="coach-avatar">{c.style}</span><span className="coach-tag">{c.tag}</span><strong>{c.name}</strong><small>{c.description}</small></button>)}</div>
 <article className="coach-detail"><span className="eyebrow">YOUR SELECTED COACH</span><div className="coach-detail-avatar">{coach.style}</div><h2>{coach.name}</h2><p>{coach.description}</p><div className="coach-tip"><span>COACHING TIP</span><strong>{coach.tip}</strong></div><button className="feature-button" onClick={()=>setActive("chessing")}>Reset to Chessing Coach</button></article></div>
 </section>;
}

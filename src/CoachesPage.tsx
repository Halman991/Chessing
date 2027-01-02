import { useState } from "react";
const coaches=[
 {id:"chessing",name:"Chessing Coach",tag:"Fundamentals",description:"Calm explanations of plans, safety, development and basic tactics.",tip:"Before moving, check your opponent's forcing replies: checks, captures and direct threats.",style:"♟"},
 {id:"levy",name:"Levy-inspired",tag:"Beginner friendly",description:"An unofficial fan-made coaching style with energetic, accessible explanations. Not the real person.",tip:"Look for checks, captures and threats first. Then ask what your opponent wants to do.",style:"🎙"},
 {id:"evil-levy",name:"Evil Levy-inspired",tag:"Tactical pressure",description:"An unofficial, tougher fan-made variation focused on punishment and forcing lines.",tip:"When your opponent leaves a piece loose, calculate whether you can win it without allowing a stronger tactic.",style:"☠"},
 {id:"mittens",name:"Mittens-inspired",tag:"Tactical puzzles",description:"An unofficial playful coach concept focused on traps, tactics and sharp patterns.",tip:"Do not grab the first tempting capture. Check whether the piece is poisoned and calculate the reply.",style:"🐈"},
 {id:"evil-mittens",name:"Evil Mittens-inspired",tag:"Advanced challenge",description:"An unofficial high-pressure coaching persona inspired by the Evil Mittens concept.",tip:"Calculate forcing continuations to the end. A flashy move is only strong if the final position works.",style:"♛"},
];
export default function CoachesPage(){
 const [active,setActive]=useState("chessing");
 const coach=coaches.find(c=>c.id===active)??coaches[0];
 return <section className="content-page coaches-page"><div className="page-heading"><div><span className="eyebrow">CHESSING / COACHES</span><h1>Choose your coach</h1><p>Different coaching personalities, practical advice and training ideas. Fan-made personas are clearly labelled and are not affiliated with or endorsed by the people they reference.</p></div></div>
 <div className="coach-layout"><div className="coach-grid">{coaches.map(c=><button key={c.id} className={`coach-card ${active===c.id?"active":""}`} onClick={()=>setActive(c.id)}><span className="coach-avatar">{c.style}</span><span className="coach-tag">{c.tag}</span><strong>{c.name}</strong><small>{c.description}</small></button>)}</div>
 <article className="coach-detail"><span className="eyebrow">YOUR SELECTED COACH</span><div className="coach-detail-avatar">{coach.style}</div><h2>{coach.name}</h2><p>{coach.description}</p><div className="coach-tip"><span>COACHING TIP</span><strong>{coach.tip}</strong></div><button className="feature-button" onClick={()=>setActive("chessing")}>Reset to Chessing Coach</button></article></div>
 </section>;
}

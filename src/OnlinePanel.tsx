import { useEffect, useRef, useState } from "react";

type Player={id:string;username:string};
export type GameFound={gameId:string;color:"w"|"b";opponent:Player};
export type GameState={fen:string;turn:"w"|"b";status?:string;history?:string[];lastMove?:{from:string;to:string;san:string}};
type Props={onGameFound:(game:GameFound)=>void;onGameState:(state:GameState)=>void;onGameEnded:()=>void;moveToSend:{gameId:string;from:string;to:string;promotion?:string;nonce:number}|null};
const request=async<T,>(path:string,token:string|undefined,body?:unknown):Promise<T>=>{const r=await fetch(path,{method:body?"POST":"GET",headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error||"Request failed");return data as T;};

export default function OnlinePanel({onGameFound,onGameState,onGameEnded,moveToSend}:Props){
 const [token,setToken]=useState(()=>localStorage.getItem("chessing-token")||"");
 const [me,setMe]=useState<Player|null>(null);
 const [username,setUsername]=useState("");const [password,setPassword]=useState("");
 const [mode,setMode]=useState<"login"|"register">("login");
 const [friendName,setFriendName]=useState("");
 const [friends,setFriends]=useState<Player[]>([]);const [incoming,setIncoming]=useState<Player[]>([]);
 const [outgoing,setOutgoing]=useState<Player[]>([]);
 const [message,setMessage]=useState("Sign in to use online Chessing.");
 const [busy,setBusy]=useState(false);const [queued,setQueued]=useState(false);const [activeGame,setActiveGame]=useState(false);
 const socket=useRef<WebSocket|null>(null);const lastNonce=useRef(0);
 async function refresh(t=token){if(!t)return;try{const data=await request<{friends:Player[];incoming:Player[];outgoing:Player[]}>("/api/friends",t);setFriends(data.friends);setIncoming(data.incoming);setOutgoing(data.outgoing);}catch(e){setMessage((e as Error).message);}}
 useEffect(()=>{if(!token)return;request<{user:Player}>("/api/me",token).then(d=>{setMe(d.user);setMessage("Connected as "+d.user.username);void refresh(token);}).catch(()=>{localStorage.removeItem("chessing-token");setToken("");setMe(null);});},[token]);
 useEffect(()=>{if(!token)return;const protocol=location.protocol==="https:"?"wss:":"ws:";const ws=new WebSocket(protocol+"//"+location.host+"/ws?token="+encodeURIComponent(token));socket.current=ws;ws.onmessage=e=>{try{const m=JSON.parse(e.data);if(m.type==="game:found"){setQueued(false);setActiveGame(true);setMessage("Matched with "+m.opponent.username);onGameFound(m as GameFound);}else if(m.type==="game:state"){onGameState(m as GameState);}else if(m.type==="game:ended"){setQueued(false);setActiveGame(false);setMessage("Game ended because the other player left.");onGameEnded();}}catch{setMessage("Received an unreadable game update.");}};ws.onclose=()=>{if(socket.current===ws)socket.current=null;};return()=>{ws.close();if(socket.current===ws)socket.current=null;};},[token,onGameFound,onGameState,onGameEnded]);
 useEffect(()=>{if(!moveToSend||moveToSend.nonce===lastNonce.current||socket.current?.readyState!==WebSocket.OPEN)return;lastNonce.current=moveToSend.nonce;socket.current.send(JSON.stringify({type:"game:move",gameId:moveToSend.gameId,from:moveToSend.from,to:moveToSend.to,promotion:moveToSend.promotion}));},[moveToSend]);
 async function signIn(){setBusy(true);try{const data=await request<{token:string;user:Player}>("/api/"+mode, "",{username,password});localStorage.setItem("chessing-token",data.token);setToken(data.token);setMe(data.user);setPassword("");setMessage("Welcome, "+data.user.username+".");}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function addFriend(){try{await request("/api/friends/request",token,{username:friendName});setFriendName("");setMessage("Friend request sent.");await refresh();}catch(e){setMessage((e as Error).message);}}
 async function accept(id:string){try{await request("/api/friends/accept",token,{userId:id});setMessage("Friend added.");await refresh();}catch(e){setMessage((e as Error).message);}}
 async function join(){setBusy(true);try{const r=await request<{queued:boolean;matched:boolean}>("/api/matchmaking/join",token,{});setQueued(r.queued);setMessage(r.queued?"Searching for an opponent…":"Match found. Connecting…");}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 async function leave(){try{await request("/api/matchmaking/leave",token,{});await request("/api/game/leave",token,{});}catch{}setQueued(false);setActiveGame(false);onGameEnded();setMessage("You left the queue or game.");}
 async function signOut(){await leave();try{await request("/api/logout",token,{});}catch{}localStorage.removeItem("chessing-token");setToken("");setMe(null);setFriends([]);setIncoming([]);setOutgoing([]);setMessage("Signed out.");}
 return <section className="online-panel">
  <div className="online-panel-heading"><div><span className="eyebrow">CHESSING ONLINE</span><h3>Play with people</h3></div><span className={"connection-dot "+(me?"connected":"")} /></div>
  {!me?<div className="account-form"><div className="auth-tabs"><button className={mode==="login"?"chosen":""} onClick={()=>setMode("login")}>Sign in</button><button className={mode==="register"?"chosen":""} onClick={()=>setMode("register")}>Create account</button></div><label>Username<input value={username} onChange={e=>setUsername(e.target.value)} minLength={3} maxLength={18} autoComplete="username" /></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} autoComplete={mode==="login"?"current-password":"new-password"} /></label><button className="online-primary" disabled={busy||!username||!password} onClick={()=>void signIn()}>{busy?"Please wait…":mode==="login"?"Sign in":"Create account"}</button><small>Passwords are hashed on the Chessing server. Never reuse an important password here.</small></div>
  :<><div className="account-bar"><span className="account-avatar">{me.username.slice(0,1).toUpperCase()}</span><div><strong>{me.username}</strong><small>Chessing player</small></div><button onClick={signOut}>Sign out</button></div>
   <div className="match-card"><div><strong>Quick matchmaking</strong><small>{queued?"Looking for another player…":"Find an opponent for a live game."}</small></div><button className="online-primary" onClick={()=>void (queued||activeGame?leave():join())} disabled={busy}>{activeGame?"Leave game":queued?"Cancel":"Play"}</button></div>
   <div className="friends-section"><div className="friends-title"><strong>Friends</strong><span>{friends.length}</span></div><div className="friend-add"><input placeholder="Player username" value={friendName} onChange={e=>setFriendName(e.target.value)} /><button onClick={()=>void addFriend()} disabled={!friendName.trim()}>Add</button></div>{friends.length?friends.map(f=><div className="friend-row" key={f.id}><span className="friend-dot" /><strong>{f.username}</strong><small>Friend</small></div>):<p className="no-friends">No friends yet. Add someone by username.</p>}
   {incoming.length>0&&<><div className="friends-title requests-title"><strong>Requests</strong><span>{incoming.length}</span></div>{incoming.map(f=><div className="friend-row" key={f.id}><strong>{f.username}</strong><button onClick={()=>void accept(f.id)}>Accept</button></div>)}</>}
   {outgoing.length>0&&<small className="pending-requests">Pending: {outgoing.map(f=>f.username).join(", ")}</small>}</div>
  </>}
  <p className="online-message" role="status">{message}</p>
 </section>;
}
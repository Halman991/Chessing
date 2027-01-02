import { createServer } from "node:http";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { Chess } from "chess.js";
import { WebSocket, WebSocketServer } from "ws";
type User={id:string;username:string;passwordHash:string;salt:string;friends:string[];incoming:string[];outgoing:string[]};
type Database={users:User[];sessions:Record<string,string>};
type Room={id:string;chess:Chess;players:Record<string,"w"|"b">};
const dataPath=join(dirname(fileURLToPath(import.meta.url)),"data","chessing.json");
let db:Database={users:[],sessions:{}};
const queue:string[]=[];
const rooms=new Map<string,Room>();
const roomForUser=new Map<string,string>();
const sockets=new Map<string,WebSocket>();
async function save(){await mkdir(dirname(dataPath),{recursive:true});await writeFile(dataPath,JSON.stringify(db,null,2));}
async function load(){try{db=JSON.parse(await readFile(dataPath,"utf8")) as Database;}catch{await save();}}
const send=(res:import("node:http").ServerResponse,status:number,value:unknown)=>{res.writeHead(status,{"content-type":"application/json","access-control-allow-origin":"*","access-control-allow-headers":"content-type,authorization","access-control-allow-methods":"GET,POST,OPTIONS"});res.end(JSON.stringify(value));};
async function readBody(req:import("node:http").IncomingMessage){let raw="";for await(const chunk of req){raw+=chunk;if(raw.length>16000)throw Error("Request too large");}return raw?JSON.parse(raw) as Record<string,unknown>:{};}
const byId=(id:string)=>db.users.find(u=>u.id===id);
const byName=(name:string)=>db.users.find(u=>u.username.toLowerCase()===name.toLowerCase());
const publicUser=(u:User)=>({id:u.id,username:u.username});
function getAuth(req:import("node:http").IncomingMessage){const token=req.headers.authorization?.replace(/^Bearer\s+/i,"")||"";const id=db.sessions[token];return id?byId(id):undefined;}
function sendUser(id:string,msg:unknown){const ws=sockets.get(id);if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(msg));}
function removeQueue(id:string){const i=queue.indexOf(id);if(i>=0)queue.splice(i,1);}
function pair(a:string,b:string){const id=randomBytes(9).toString("hex"),room:Room={id,chess:new Chess(),players:{[a]:"w",[b]:"b"}};rooms.set(id,room);roomForUser.set(a,id);roomForUser.set(b,id);for(const [player,opponent] of [[a,b],[b,a]])sendUser(player,{type:"game:found",gameId:id,color:room.players[player],opponent:publicUser(byId(opponent)!)});}
const webRoot=resolve(dirname(fileURLToPath(import.meta.url)),"..","dist");
const mimeTypes:Record<string,string>={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".ico":"image/x-icon",".json":"application/json"};
async function serveWeb(res:import("node:http").ServerResponse,pathname:string){
 let file=resolve(webRoot,"."+pathname);
 if(!file.startsWith(webRoot+sep)||!extname(file))file=join(webRoot,"index.html");
 try{const body=await readFile(file);res.writeHead(200,{"content-type":mimeTypes[extname(file)]||"application/octet-stream"});res.end(body);}
 catch{res.writeHead(404,{"content-type":"text/plain"});res.end("Not found");}
}
const server=createServer(async(req,res)=>{
 if(req.method==="OPTIONS"){res.writeHead(204,{"access-control-allow-origin":"*","access-control-allow-headers":"content-type,authorization","access-control-allow-methods":"GET,POST,OPTIONS"});res.end();return;}
 try{
  const url=new URL(req.url||"/","http://localhost");
  if(req.method==="GET"&&!url.pathname.startsWith("/api/"))return await serveWeb(res,url.pathname);
  if(req.method==="GET"&&url.pathname==="/api/health")return send(res,200,{ok:true,version:"0.2.0"});
  if(req.method==="POST"&&url.pathname==="/api/register"){
   const d=await readBody(req),username=String(d.username||"").trim(),password=String(d.password||"");
   if(!/^[a-zA-Z0-9_]{3,18}$/.test(username)||password.length<8)return send(res,400,{error:"Use a 3–18 character username and a password of at least 8 characters."});
   if(byName(username))return send(res,409,{error:"That username is already taken."});
   const salt=randomBytes(16).toString("hex"),id=randomBytes(12).toString("hex"),token=randomBytes(32).toString("hex");
   db.users.push({id,username,passwordHash:scryptSync(password,salt,64).toString("hex"),salt,friends:[],incoming:[],outgoing:[]});db.sessions[token]=id;await save();return send(res,201,{token,user:publicUser(byId(id)!)});
  }
  if(req.method==="POST"&&url.pathname==="/api/login"){
   const d=await readBody(req),u=byName(String(d.username||"")),password=String(d.password||"");
   if(!u||!timingSafeEqual(Buffer.from(u.passwordHash,"hex"),scryptSync(password,u.salt,64)))return send(res,401,{error:"Incorrect username or password."});
   const token=randomBytes(32).toString("hex");db.sessions[token]=u.id;await save();return send(res,200,{token,user:publicUser(u)});
  }
  const user=getAuth(req);if(!user)return send(res,401,{error:"Sign in first."});
  if(req.method==="POST"&&url.pathname==="/api/logout"){const token=req.headers.authorization?.replace(/^Bearer\s+/i,"")||"";delete db.sessions[token];await save();return send(res,200,{ok:true});}
  if(req.method==="GET"&&url.pathname==="/api/me")return send(res,200,{user:publicUser(user)});
  if(req.method==="GET"&&url.pathname==="/api/friends")return send(res,200,{friends:user.friends.map(id=>publicUser(byId(id)!)),incoming:user.incoming.map(id=>publicUser(byId(id)!)),outgoing:user.outgoing.map(id=>publicUser(byId(id)!))});
  if(req.method==="POST"&&url.pathname==="/api/friends/request"){
   const d=await readBody(req),target=byName(String(d.username||""));if(!target||target.id===user.id)return send(res,404,{error:"Player not found."});
   if(user.friends.includes(target.id))return send(res,409,{error:"Already friends."});
   if(user.incoming.includes(target.id)){user.incoming=user.incoming.filter(x=>x!==target.id);target.outgoing=target.outgoing.filter(x=>x!==user.id);user.friends.push(target.id);target.friends.push(user.id);await save();return send(res,200,{ok:true,accepted:true});}
   if(!user.outgoing.includes(target.id)){user.outgoing.push(target.id);target.incoming.push(user.id);await save();}return send(res,201,{ok:true});
  }
  if(req.method==="POST"&&url.pathname==="/api/friends/accept"){
   const d=await readBody(req),sender=byId(String(d.userId||""));if(!sender||!user.incoming.includes(sender.id))return send(res,404,{error:"Request not found."});
   user.incoming=user.incoming.filter(x=>x!==sender.id);sender.outgoing=sender.outgoing.filter(x=>x!==user.id);user.friends.push(sender.id);sender.friends.push(user.id);await save();return send(res,200,{ok:true});
  }
  if(req.method==="POST"&&url.pathname==="/api/matchmaking/join"){
   if(roomForUser.has(user.id))return send(res,409,{error:"Already in a game."});if(!queue.includes(user.id))queue.push(user.id);
   const opponent=queue.find(id=>id!==user.id);if(opponent){removeQueue(user.id);removeQueue(opponent);pair(opponent,user.id);return send(res,200,{queued:false,matched:true});}return send(res,200,{queued:true,matched:false});
  }
  if(req.method==="POST"&&url.pathname==="/api/matchmaking/leave"){removeQueue(user.id);return send(res,200,{queued:false});}
  if(req.method==="POST"&&url.pathname==="/api/game/leave"){const id=roomForUser.get(user.id);if(id){const room=rooms.get(id);if(room){for(const player of Object.keys(room.players)){sendUser(player,{type:"game:ended",reason:"opponent-left"});roomForUser.delete(player);}rooms.delete(id);}}return send(res,200,{ok:true});}
  return send(res,404,{error:"Route not found."});
 }catch(e){return send(res,400,{error:e instanceof Error?e.message:"Bad request."});}
});
const wss=new WebSocketServer({noServer:true});
server.on("upgrade",(req,socket,head)=>{const u=new URL(req.url||"/","http://localhost"),token=u.searchParams.get("token")||"",id=db.sessions[token];if(u.pathname!=="/ws"||!id){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>{(ws as WebSocket&{userId?:string}).userId=id;wss.emit("connection",ws,req);});});
wss.on("connection",(ws:WebSocket&{userId?:string})=>{
 const id=ws.userId!;sockets.set(id,ws);const roomId=roomForUser.get(id);if(roomId){const room=rooms.get(roomId);if(room){ws.send(JSON.stringify({type:"game:found",gameId:room.id,color:room.players[id],opponent:publicUser(byId(Object.keys(room.players).find(x=>x!==id)!)!)}));ws.send(JSON.stringify({type:"game:state",fen:room.chess.fen(),turn:room.chess.turn(),history:room.chess.history()}));}}
 ws.on("message",raw=>{try{const m=JSON.parse(String(raw)) as {type?:string;gameId?:string;from?:string;to?:string;promotion?:string};if(m.type!=="game:move"||!m.gameId||!m.from||!m.to)return;const room=rooms.get(m.gameId);if(!room||room.players[id]!==room.chess.turn())return;try{const move=room.chess.move({from:m.from,to:m.to,promotion:m.promotion});const state={type:"game:state",fen:room.chess.fen(),turn:room.chess.turn(),lastMove:{from:move.from,to:move.to,san:move.san},history:room.chess.history(),status:room.chess.isCheckmate()?"checkmate":room.chess.isDraw()?"draw":room.chess.isCheck()?"check":"playing"};for(const player of Object.keys(room.players))sendUser(player,state);}catch{/* Illegal moves are rejected. */}}catch{/* Ignore malformed messages. */}});
 ws.on("close",()=>{if(sockets.get(id)===ws)sockets.delete(id);});
});
await load();const port=Number(process.env.PORT||3001);server.listen(port,"0.0.0.0",()=>console.log("Chessing 0.2.0 listening on "+port));
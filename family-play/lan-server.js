import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import QRCode from 'qrcode';
import {FamilyWorld} from './family-world.js';

const rooms=new Map();
const fileTypes={html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',wav:'audio/wav',webmanifest:'application/manifest+json'};
const bind=process.env.BLOOM_FAMILY_BIND??'127.0.0.1';
const port=Number(process.env.BLOOM_FAMILY_PORT??4186);
const originFor=request=>'http://'+request.headers.host;
const send=(socket,message)=>{
  if(socket.readyState===WebSocket.OPEN && socket.bufferedAmount<512000)socket.send(JSON.stringify(message));
};
const server=createServer(async(request,response)=>{
  try{
    if(request.method!=='GET'&&request.method!=='HEAD')return response.writeHead(405).end();
    const pathname=new URL(request.url,originFor(request)).pathname;
    const invite=/^\/invite\/([a-f0-9]{32})\.png$/.exec(pathname);
    if(invite){
      if(!rooms.has(invite[1]))return response.writeHead(404).end();
      const url=originFor(request)+'/family.html#room='+invite[1];
      const bytes=await QRCode.toBuffer(url,{width:300,margin:4,errorCorrectionLevel:'M'});
      return response.writeHead(200,{'Content-Type':'image/png','Cache-Control':'no-store'}).end(bytes);
    }
    let file=pathname.slice(1)||'family.html';
    if(file==='solo.html')file='index.html';
    if(!/^(?:assets\/)?(?:[a-z0-9_-]+\.)+[a-z]+$/.test(file))return response.writeHead(404).end();
    const local=file==='family.html'||file==='family-client.js'||file==='family.css';
    const mime=fileTypes[file.split('.').at(-1)];
    if(!mime)return response.writeHead(404).end();
    const body=await readFile(new URL((local?'./':'../out/')+file,import.meta.url));
    response.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'}).end(request.method==='HEAD'?undefined:body);
  }catch{response.writeHead(404).end();}
});

const sockets=new WebSocketServer({noServer:true,maxPayload:1024,perMessageDeflate:false});
server.on('upgrade',(request,socket,head)=>{
  let path;
  try{path=new URL(request.url,originFor(request)).pathname;}catch{socket.destroy();return;}
  const match=/^\/socket\/(new|[a-f0-9]{32})$/.exec(path);
  if(!match||request.headers.origin!==originFor(request)){socket.destroy();return;}
  sockets.handleUpgrade(request,socket,head,peer=>{
    const create=match[1]==='new';
    const key=create?randomBytes(16).toString('hex'):match[1];
    const room=create?{world:new FamilyWorld(),peers:new Map(),frame:0}:rooms.get(key);
    if(!room){peer.close(4004,'Room closed');return;}
    if(room.peers.size>=3){peer.close(4003,'Room full');return;}
    if(create)rooms.set(key,room);
    const member={id:randomUUID(),socket:peer,movedAt:-Infinity,actions:0,windowAt:0,alive:true};
    room.peers.set(member.id,member);
    send(peer,{type:'welcome',id:member.id,key,creator:create,pastScores:room.world.departedScores});
    peer.on('pong',()=>{member.alive=true;});
    peer.on('error',()=>{peer.terminate();});
    const leaveWorld=()=>{
      const score=room.world.remove(member.id);
      if(score)for(const other of room.peers.values()){
        if(other!==member&&!other.finishing)send(other.socket,{type:'retired-score',score});
      }
    };
    peer.on('close',()=>{
      room.peers.delete(member.id);
      leaveWorld();
      if(!room.peers.size)rooms.delete(key);
    });
    peer.on('message',(raw,binary)=>{
      if(binary||member.finishing)return;
      let action;
      try{action=JSON.parse(raw);}catch{return;}
      if(!action||typeof action!=='object')return;
      if(action.type==='finish'){
        member.finishing=true;
        const recap={type:'recap',scores:room.world.recapRows()};
        leaveWorld();
        peer.send(JSON.stringify(recap),()=>peer.close(1000));
        return;
      }
      const now=performance.now();
      if(now-member.windowAt>=1000){member.windowAt=now;member.actions=0;}
      if(++member.actions>40)return;
      if(action.type==='select'){
        room.world.add(member.id,action.name);
      }else if(action.type==='move'){
        if(now-member.movedAt<55)return;
        member.movedAt=now;
        room.world.input(member.id,action);
      }else if(action.type==='attack'||action.type==='special'){
        room.world.input(member.id,action);
      }
    });
  });
});

setInterval(()=>{
  for(const room of rooms.values()){
    room.world.tick();
    if(++room.frame%3!==0)continue;
    const world=room.world.snapshot();
    for(const member of room.peers.values())if(!member.finishing)send(member.socket,world);
  }
},1000/30);
setInterval(()=>{
  for(const room of rooms.values()) for(const member of room.peers.values()){
    if(!member.alive){member.socket.terminate();continue;}
    member.alive=false;
    member.socket.ping();
  }
},12000);
server.listen(port,bind,()=>console.log('Unicorn Wonderland family rooms: http://'+bind+':'+port+'/'));
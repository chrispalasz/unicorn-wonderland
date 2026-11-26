import { settings as s } from './config.js';
import { frames,actorSheets,sprite } from './art.js';
import { prepareWalkCycles,poseWalk } from './walking.js';
import { configureButtons,characters,drawAttack,prepareNeck,spinNeck,Trail } from './characters.js';
import { Flowers } from './flowers.js';
import { Landscape } from './landscape.js';
import { AudioCues } from './audio.js';
import { Farewell } from './farewell.js';
import { Scoreboard,seatColor } from './scoreboard.js';

const el=id=>document.getElementById(id);
const audio=new AudioCues(el('sound')),farewell=new Farewell(el('farewell'));
const container=el('world'),totals=new Scoreboard(el('live-scores')),invite=el('invite');
const pastScores=new Map();
let socket, key, id, latest, scores=[], animal, manualClose=false, lastPacket=0, finishTimer;

function metrics(){
  const scale=Math.min(1,s.maxWidth/container.clientWidth,s.maxHeight/container.clientHeight);
  return {width:Math.max(1,Math.floor(container.clientWidth*scale)),height:Math.max(1,Math.floor(container.clientHeight*scale))};
}
function moveData(x,y,scene){
  for(const snack of scene.snacks.values()){
    if(Math.abs(x-snack.goalX)<26&&y>snack.goalY-50&&y<snack.goalY+10) return {x:snack.goalX,y:snack.goalY};
  }
  return {x,y};
}

class FamilyMeadow extends Phaser.Scene{
  constructor(){super('family');}
  preload(){
    for(const sheet of ['meadow-atlas','animal-duo','snack-trio']){
      const name=sheet==='meadow-atlas'?'meadow-art':sheet;
      if(!this.textures.exists(name))this.load.spritesheet(name,'./assets/'+sheet+'.png',{frameWidth:128,frameHeight:128});
    }
  }
  create(){
    prepareWalkCycles(this);prepareNeck(this);
    this.land=new Landscape(this);this.flowers=new Flowers(this);
    this.players=new Map();this.dinos=new Map();this.snacks=new Map();this.flowerRecords=new Map();this.effects=[];
    this.marker=this.add.graphics().setDepth(3000);this.blast=this.add.graphics().setDepth(3001);
    this.sparkles=this.add.graphics().setDepth(3002);this.markerAt=0;
    this.clock=0;this.attackReady=0;this.following=false;this.flowerFrame=0;this.seen=0;
    this.cameras.main.setBounds(0,0,s.width,s.height).centerOn(640,450);
    this.land.sync(this.cameras.main);
  }
  actor(name,x,y){
    const actor={name,goalX:x,goalY:y,x,y,altitude:0,clock:0,frame:null,stride:0,
      idleFrame:frames[name],idleSheet:actorSheets[name]??'meadow-art',
      sprite:sprite(this,x,y,name,characters[name]?.size??88),
      shadow:this.add.ellipse(x,y,53,14,0x38683f,.22)};
    if(name!=='rex')actor.trail=new Trail(this,name);
    if(name==='giraffe')actor.neck=this.add.image(0,0,'giraffe-neck').setOrigin(66/128,88/128)
      .setScale(characters.giraffe.size/128).setVisible(false);
    return actor;
  }
  discard(actor){
    actor.sprite.destroy();actor.shadow?.destroy();actor.trail?.graphics.destroy();actor.neck?.destroy();
  }
  syncActors(data,map,isPlayer){
    const present=new Set();
    for(const row of data){
      const [entity,name,x,y,lift,flip,moving,float,boost]=isPlayer?row:[row[0],'rex',...row.slice(1)];
      present.add(entity);
      let actor=map.get(entity);
      if(!actor){actor=this.actor(name,x,y);map.set(entity,actor);}
      Object.assign(actor,{goalX:x,goalY:y,lift,flip,moving,float,boost});
    }
    for(const [entity,actor] of map)if(!present.has(entity)){this.discard(actor);map.delete(entity);}
  }
  syncSnacks(rows){
    const present=new Set();
    for(const [slot,kind,x,y] of rows){
      present.add(slot);
      let snack=this.snacks.get(slot);
      const frame={strawberry:3,popcorn:0,icecream:1,candy:2}[kind];
      const sheet=kind==='strawberry'?'meadow-art':'snack-trio';
      if(!snack){
        snack={image:this.add.image(x,y,sheet,frame).setScale(49/128).setOrigin(.5,123/128)};
        this.snacks.set(slot,snack);
      }
      if(snack.kind!==kind)snack.image.setTexture(sheet,frame).setOrigin(.5,123/128);
      Object.assign(snack,{kind,goalX:x,goalY:y,phase:slot*1.37});snack.image.setDepth(y);
    }
    for(const [slot,snack] of this.snacks)if(!present.has(slot)){snack.image.destroy();this.snacks.delete(slot);}
  }
  syncFlowers(rows){
    const present=new Set();
    for(const [number,x,y,color,toppledAt,toppledUntil,lean] of rows){
      present.add(number);
      let flower=this.flowerRecords.get(number);
      if(!flower){flower={offset:number%23*23};this.flowerRecords.set(number,flower);}
      Object.assign(flower,{x,y,color,toppledAt,toppledUntil,lean});
      this.flowers.place(flower);
    }
    this.flowers.count=rows.length;
    for(const [number,flower] of this.flowerRecords)if(!present.has(number)){
      this.flowers.buckets.get(flower.cell)?.delete(flower);this.flowerRecords.delete(number);
    }
  }
  snapshot(world){
    this.clock=world.clock;
    this.syncActors(world.players,this.players,true);
    this.syncActors(world.dinosaurs,this.dinos,false);
    for(const score of world.scores ?? []){
      const actor=this.players.get(score.id);
      if(actor?.seat===score.seat)continue;
      if(actor){
        actor.seat=score.seat;
        actor.shadow.setStrokeStyle(2,Number.parseInt(seatColor(score.seat).slice(1),16),.67);
      }
    }
    this.syncSnacks(world.snacks);
    this.syncFlowers(world.flowers);
    for(const event of world.events){
      if(event.type==='attack'){
        this.effects.push({...event,at:this.clock});
        const actor=this.players.get(event.id);
        if(actor)actor.spinningAt=this.clock;
        if(event.id===id){
          this.attackReady=this.clock+s.cooldown;
          audio.play('attack-'+animal,false,event.count>0);
        }
      }else if(event.type==='special'){
        const actor=this.players.get(event.id);
        if(actor)this.effects.push({type:'special',name:actor.name,x:actor.goalX,y:actor.goalY,at:this.clock});
        if(event.id===id)audio.play('special-'+animal);
      }else if(event.type==='rex'){
        audio.voice('rex');
      }else if(event.type==='stomp'){
        audio.play('stomp');
      }else if(event.id===id){
        if(event.type==='snack'){audio.play('munch');audio.voice('snack',true);}
        if(event.type==='bump'){audio.play('bump');audio.voice('bump');}
        if(event.type==='giggle')audio.play('giggle');

      }
    }
  }
  pose(actor,dt){
    const factor=1-Math.exp(-dt/47);
    const x=actor.x+(actor.goalX-actor.x)*factor,y=actor.y+(actor.goalY-actor.y)*factor;
    const distance=Math.hypot(x-actor.x,y-actor.y);
    actor.x=x;actor.y=y;
    const altitude=actor.altitude+((actor.lift??0)-actor.altitude)*factor;
    actor.altitude=altitude;
    poseWalk(actor,actor.name==='shark'?Math.max(.55,distance):actor.moving&&!actor.float?distance:0);
    actor.sprite.setPosition(x,y-altitude).setDepth(y).setFlipX(actor.flip);
    actor.shadow.setPosition(x,y).setDepth(y-.1);
    actor.trail?.update(x,y,distance>.2?distance:0,this.clock);
    if(actor.neck)spinNeck(actor,actor.neck,x,y-altitude,(this.clock-(actor.spinningAt??-1000))/s.effectDuration);
  }
  update(_,elapsed){
    const delta=Math.min(elapsed,45);
    if(latest&&this.seen!==lastPacket){this.seen=lastPacket;this.snapshot(latest);}
    else this.clock+=delta;
    for(const actor of this.players.values())this.pose(actor,delta);
    for(const actor of this.dinos.values())this.pose(actor,delta);
    for(const snack of this.snacks.values())snack.image.setPosition(snack.goalX,snack.goalY+Math.sin(this.clock/350+snack.phase)*4);
    const local=this.players.get(id);
    if(local&&!this.following){
      this.following=true;
      this.cameras.main.centerOn(local.x,local.y).startFollow(local.shadow,true,.16,.16);
    }
    this.land.animate(this.cameras.main,this.clock);
    if(this.clock>=(this.flowerFrame??0)){
      this.flowerFrame=this.clock+80;
      this.flowers.refresh(this.clock,0);
    }
    this.blast.clear();
    this.effects=this.effects.filter(effect=>this.clock-effect.at<s.effectDuration);
    for(const effect of this.effects){
      const t=(this.clock-effect.at)/s.effectDuration;
      if(effect.type==='special'){
        const color={unicorn:0xffb9ea,giraffe:0xffe0a1,shark:0x9ee9ff}[effect.name];
        this.blast.lineStyle(3,color,1-t).strokeEllipse(effect.x,effect.y,20+65*t,10+28*t);
      }else drawAttack(this.blast,effect.name,effect.x,effect.y,t);
    }
    if(this.clock>=this.markerAt)this.marker.clear();
    el('attack').classList.toggle('boosted',Boolean(local?.boost));
    el('attack').classList.toggle('cooling',!local?.boost&&this.clock<this.attackReady);
    if(animal==='unicorn')el('special').setAttribute('aria-pressed',String(Boolean(local?.float)));
    this.sparkles.clear();
    if(local?.boost)for(let i=0;i<7;i++){
      const angle=i*2*Math.PI/7+this.clock/440;
      this.sparkles.fillStyle([0xff71af,0xffad57,0xffdf55,0x91ed89,0x66d5ff,0xc498ff,0xffffff][i],1)
        .fillCircle(local.x+Math.cos(angle)*33,local.y-local.altitude-28+Math.sin(angle)*27,3.3);
    }
  }
  destination(clientX,clientY){
    const bounds=game.canvas.getBoundingClientRect();
    const point=this.cameras.main.getWorldPoint((clientX-bounds.left)*game.scale.gameSize.width/bounds.width,
      (clientY-bounds.top)*game.scale.gameSize.height/bounds.height);
    const {x,y}=moveData(point.x,point.y,this);
    send({type:'move',x,y});
    this.marker.clear().lineStyle(3,0xfff9df,.95).strokeCircle(x,y,12);
    this.markerAt=this.clock+650;
  }
}
const game=new Phaser.Game({type:Phaser.CANVAS,parent:container,...metrics(),backgroundColor:'#a7d88b',
  banner:false,input:{mouse:false,touch:false,keyboard:false,gamepad:false}});
game.scene.add('family',FamilyMeadow);
new ResizeObserver(()=>{
  if(!game.canvas)return;
  const size=metrics();game.scale.resize(size.width,size.height);
  game.canvas.style.width=container.clientWidth+'px';
  game.canvas.style.height=container.clientHeight+'px';
  const scene=game.scene.getScene('family'), local=scene?.players?.get(id);
  if(local&&game.scene.isActive('family'))scene.cameras.main.centerOn(local.x,local.y);
}).observe(container);
function send(message){
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(message));
}
function setStatus(message){
  el('status').textContent=message;el('status').hidden=!message;
}
function cachedRecap(){
  const roster=new Map(scores.map(score=>[score.id,score]));
  for(const [player,score] of pastScores)roster.set(player,score);
  return [...roster.values()].sort((a,b)=>(a.order??a.seat)-(b.order??b.seat));
}
function connect(room){
  if(socket)return;
  manualClose=false;
  pastScores.clear();
  el('finish').disabled=false;
  setStatus(room?'Opening private room...':'Creating private room...');
  const peer=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/socket/'+(room||'new'));
  socket=peer;
  peer.onmessage=event=>{
    const message=JSON.parse(event.data);
    if(message.type==='welcome'){
      id=message.id;key=message.key;setStatus('');
      for(const score of message.pastScores??[])pastScores.set(score.id,score);
      el('modes').hidden=true;el('animals').hidden=false;el('lobby-share').hidden=false;
      if(message.creator)showInvite();
    }else if(message.type==='world'){
      latest=message;lastPacket++;
      scores=message.scores??[];
      totals.show(scores,id);
    }
    else if(message.type==='retired-score')pastScores.set(message.score.id,message.score);
    else if(message.type==='recap' && manualClose){
      clearTimeout(finishTimer);
      leave(message.scores,id);
    }
  };
  peer.onclose=event=>{
    if(socket!==peer)return;
    clearTimeout(finishTimer);
    const lastScores=cachedRecap(),local=id;
    socket=null;latest=null;scores=[];id=null;key=null;
    if(animal || !manualClose)leave(lastScores,local);
    if(event.code===4003)setStatus('This room is full.');
    else if(event.code===4004)setStatus('This room has closed.');
    else if(!manualClose)setStatus('Connection lost. Try the invite again.');
  };
}
function showInvite(){
  if(!key)return;
  const link=new URL('family.html',location.href);
  link.hash='room='+key;
  el('room-link').value=link.href;
  el('room-qr').src='./invite/'+key+'.png';
  if(!invite.open)invite.showModal();
}
function leave(scores,local){
  audio.stopVoice();audio.stopEffects();audio.setMusic(false,true);
  if(el('pause').open)el('pause').close();
  if(invite.open)invite.close();
  el('hud').hidden=true;el('animals').hidden=true;el('lobby-share').hidden=true;el('modes').hidden=false;
  if(game.scene.isActive('family'))game.scene.stop('family');
  if(!animal){el('cover').hidden=false;return;}
  const name=animal;animal=null;
  audio.play('farewell',true);audio.voice('farewell',true);
  farewell.show(name,scores,local,()=>{audio.stopVoice();el('cover').hidden=false;});
}
el('create').onclick=()=>connect();
el('lobby-share').onclick=showInvite;el('share').onclick=showInvite;
invite.addEventListener('click',event=>{if(event.target===invite)invite.close();});
el('room-link').onclick=()=>el('room-link').select();
for(const button of document.querySelectorAll('[data-character]')){
  button.onclick=()=>{
    if(!key||animal)return;
    animal=button.dataset.character;
    configureButtons(animal,el('attack'),el('special'));
    audio.unlock();audio.setMusic(true);
    send({type:'select',name:animal});
    el('cover').hidden=true;el('hud').hidden=false;
    game.scene.start('family');
  };
}
el('home').onclick=()=>el('pause').showModal();
el('resume').onclick=()=>el('pause').close();
el('finish').onclick=()=>{
  if(manualClose)return;
  manualClose=true;
  el('finish').disabled=true;
  send({type:'finish'});
  finishTimer=setTimeout(()=>{
    if(animal)leave(cachedRecap(),id);
    socket?.close(1000);
  },1400);
};
el('attack').onclick=()=>send({type:'attack'});
el('special').onclick=()=>send({type:'special'});
container.addEventListener('pointerdown',event=>{
  if(event.target!==game.canvas||event.button!==0||!event.isPrimary||!game.scene.isActive('family'))return;
  audio.unlock();
  game.scene.getScene('family').destination(event.clientX,event.clientY);
});
const invited=new URLSearchParams(location.hash.slice(1)).get('room');
if(invited&&/^[a-f0-9]{32}$/.test(invited))connect(invited);
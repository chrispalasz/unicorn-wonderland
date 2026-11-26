import { settings as s } from './config.js';
import { route,canTravelStraight } from './navigation.js';
import { frames,actorSheets,sprite } from './art.js';
import { Landscape } from './landscape.js';
import { Flowers } from './flowers.js';
import { Dinosaurs } from './dinosaurs.js';
import { Snacks } from './snacks.js';
import { AudioCues } from './audio.js';
import { Farewell } from './farewell.js';
import { Scoreboard } from './scoreboard.js';
import { poseWalk,prepareWalkCycles } from './walking.js';
import { characters,configureButtons,drawAttack,prepareNeck,spinNeck,Trail } from './characters.js';
const el = id => document.getElementById(id);
const audio=new AudioCues(el('sound'));
const farewell=new Farewell(el('farewell'));
const totals=new Scoreboard(el('live-scores'));
const snackColors=[0xff71af,0xffad57,0xffdf55,0x91ed89,0x66d5ff,0xc498ff,0xffffff];

class Meadow extends Phaser.Scene {
  constructor(){super('meadow');}
  init({name}){this.name=name;}
  preload(){
    if(!this.textures.exists('snack-trio')) this.load.spritesheet('snack-trio','./assets/snack-trio.png',{frameWidth:128,frameHeight:128});
    if(!this.textures.exists('animal-duo')) this.load.spritesheet('animal-duo','./assets/animal-duo.png',{frameWidth:128,frameHeight:128});
    if(!this.textures.exists('meadow-art')) this.load.spritesheet('meadow-art','./assets/meadow-atlas.png',{frameWidth:128,frameHeight:128});
  }
  create(){
    prepareWalkCycles(this);
    this.landscape=new Landscape(this);
    this.player=this.actor(640,450,this.name);
    this.floating=false;
    this.heading={x:1,y:0};
    this.dash=null;
    this.specialAt=-1000;
    this.trail=new Trail(this,this.name);
    this.specialEffect=this.add.graphics().setDepth(3000);
    this.neck=null;
    if(this.name==='giraffe'){
      prepareNeck(this);
      this.neck=this.add.image(0,0,'giraffe-neck').setOrigin(66/128,88/128).setScale(characters.giraffe.size/128).setVisible(false);
    }

    this.flowers=new Flowers(this);
    this.snacks=new Snacks(this);
    this.score={id:'solo',name:this.name,seat:0,snacks:0,flowers:0};
    totals.show([this.score],'solo');
    this.snackEffect=this.add.graphics().setDepth(3002);
    this.boostUntil=0;
    this.bitesAt=-1000;
    this.effect=this.add.graphics().setDepth(3001);
    this.marker=this.add.graphics().setDepth(3000);
    this.x=640;this.y=450;
    this.bump=null;this.bumpUntil=0;
    this.points=[];this.clock=0;this.attackAt=-1000;this.markerUntil=0;
    this.dinosaurs=new Dinosaurs(this,this.flowers);
    this.cameras.main.setBounds(0,0,s.width,s.height).startFollow(this.player.shadow,true,.14,.14);
    this.cameras.main.centerOn(this.x,this.y);
    this.landscape.sync(this.cameras.main);
    el('attack').classList.remove('cooling','boosted');
  }
  actor(x,y,key) {
    return {
      name:key, idleSheet:actorSheets[key] ?? 'meadow-art', idleFrame:frames[key], stride:0, frame:null,
      shadow:this.add.ellipse(x,y,58,15,0x38683f,.23),
      sprite:sprite(this,x,y,key,characters[key]?.size ?? 88)
    };
  }
  moveAt(canvasX,canvasY) {
    const target=this.cameras.main.getWorldPoint(canvasX,canvasY);
    this.snacks.target(target);
    this.points=route({x:this.x,y:this.y},target);
    const end=this.points.at(-1);
    this.marker.clear();
    if(end) {
      this.marker.lineStyle(3,0xffffef,.92).strokeCircle(end.x,end.y,12);
      this.markerUntil=this.clock+600;
    }
  }
  attack(){
    if(this.clock>=this.boostUntil && this.clock-this.attackAt<s.cooldown) return;
    this.attackAt=this.clock;
    this.burstX=this.x;this.burstY=this.y;
    const transformed=this.dinosaurs.transformInRange(this.x,this.y,s.attackRadius,this.clock);
    if(transformed){
      this.score.flowers+=transformed;
      totals.show([this.score],'solo');
    }
    audio.play('attack-'+this.name,false,transformed>0);
  }
  pose(actor,x,y,distance,lift=0){
    actor.shadow.setPosition(x,y).setDepth(y-.1);
    poseWalk(actor,distance);
    actor.sprite.setPosition(x,y-lift).setDepth(y);
  }
  special(){
    if(this.bump) return;
    if(this.name==='unicorn'){
      this.floating=!this.floating;
      el('special').setAttribute('aria-pressed',String(this.floating));
      if(!this.floating){audio.play('special-unicorn');return;}
    }
    if(this.dash) return;
    const next=this.points[0];
    let dx=next?next.x-this.x:this.heading.x;
    let dy=next?next.y-this.y:this.heading.y;
    const length=Math.hypot(dx,dy);
    if(!length){dx=this.heading.x;dy=this.heading.y;}
    const norm=Math.hypot(dx,dy);
    this.dash={started:this.clock,dx:dx/norm,dy:dy/norm};
    this.specialAt=this.clock;
    audio.play('special-'+this.name);
  }

  bumpFrom(x,y){
    if(this.clock<this.bumpUntil) return false;
    const dx=this.x-x,dy=this.y-y,length=Math.hypot(dx,dy);
    this.bumpUntil=this.clock+s.bumpProtection;
    this.bump={started:this.clock,dx:length>1?dx/length:-this.heading.x,dy:length>1?dy/length:-this.heading.y};
    this.dash=null;
    audio.play('bump');
    audio.voice('bump');
    return true;
  }


  movePlayer(dt){
    if(this.bump){
      const bump=this.bump;
      const progress=Math.min(1,(this.clock-bump.started)/s.bumpTravel);
      const previous=Math.max(0,(this.clock-bump.started-dt)/s.bumpTravel);
      const distance=s.bumpDistance*(progress-previous);
      const next={x:this.x+bump.dx*distance,y:this.y+bump.dy*distance};
      const allowed=canTravelStraight({x:this.x,y:this.y},next);
      if(allowed){this.x=next.x;this.y=next.y;}
      if(!allowed || progress>=1){
        this.bump=null;
        const destination=this.points.at(-1);
        if(destination) this.points=route({x:this.x,y:this.y},destination);
      }
      return 0;
    }
    if(this.dash){
      const dash=this.dash;
      const progress=Math.min(1,(this.clock-dash.started)/s.dashDuration);
      const prior=Math.max(0,(this.clock-dash.started-dt)/s.dashDuration);
      const distance=s.dashDistance*(progress-prior);
      const next={x:this.x+dash.dx*distance,y:this.y+dash.dy*distance};
      if(!dash.blocked && canTravelStraight({x:this.x,y:this.y},next)){
        this.x=next.x;this.y=next.y;
        if(Math.abs(dash.dx)>.1) this.player.sprite.setFlipX(dash.dx<0);
      }else dash.blocked=true;
      if(progress>=1){
        this.dash=null;
        const destination=this.points.at(-1);
        if(destination) this.points=route({x:this.x,y:this.y},destination);
      }
      return dash.blocked?0:distance;
    }
    const next=this.points[0];
    if(!next) return 0;
    const dx=next.x-this.x,dy=next.y-this.y,length=Math.hypot(dx,dy);
    const step=s.speed*(this.clock<this.boostUntil?s.snackSpeed:1)*dt/1000;
    if(length>.01) this.heading={x:dx/length,y:dy/length};
    if(Math.abs(dx)>.1) this.player.sprite.setFlipX(dx<0);
    if(length<=step){this.x=next.x;this.y=next.y;this.points.shift();}
    else{this.x+=dx*step/length;this.y+=dy*step/length;}
    return Math.min(step,length);
  }

  posePlayer(distance){
    let lift=characters[this.name].altitude;
    let gait=distance;
    if(this.name==='shark'){
      lift+=Math.sin(this.clock/145)*3;
      gait=distance || .7;
    }else if(this.floating){
      lift=22+Math.sin(this.clock/175)*3;
      gait=0;
    }else if(this.name==='giraffe' && this.dash){
      lift=Math.sin(Math.PI*(this.clock-this.dash.started)/s.dashDuration)*30;
      gait=0;
    }
    if(this.bump) lift+=Math.sin(Math.PI*Math.min(1,(this.clock-this.bump.started)/s.bumpTravel))*15;
    this.pose(this.player,this.x,this.y,gait,lift);
    const bite=Math.max(0,1-(this.clock-this.bitesAt)/220);
    const scale=characters[this.name].size/128;
    this.player.sprite.setScale(scale*(1+bite*.06),scale*(1-bite*.09));
    if(this.neck) spinNeck(this.player,this.neck,this.x,this.y-lift,(this.clock-this.attackAt)/s.effectDuration);
  }

  drawSpecial(){
    this.specialEffect.clear();
    const t=(this.clock-this.specialAt)/300;
    if(t>=1 || this.name==='unicorn') return;
    const color=this.name==='shark'?0x9ee9ff:0xffe5a8;
    this.specialEffect.lineStyle(3,color,1-t).strokeEllipse(this.x,this.y,20+70*t,10+27*t);
    for(let i=0;i<6;i++){
      const angle=i*Math.PI/3;
      this.specialEffect.fillStyle(color,1-t).fillCircle(this.x+Math.cos(angle)*(10+35*t),this.y+Math.sin(angle)*(8+17*t)-12*Math.sin(Math.PI*t),3);
    }
  }

  update(_,elapsed){
    const dt=Math.min(elapsed,40);this.clock+=dt;
    const traveled=this.movePlayer(dt);
    this.posePlayer(traveled);
    this.trail.update(this.x,this.y,traveled,this.clock);
    this.dinosaurs.update(this,this.cameras.main,this.clock,dt,()=>audio.voice('rex'),()=>audio.play('stomp'));
    if(this.flowers.checkContact(this.x,this.y)) audio.play('giggle');
    this.updateSnack();
    this.flowers.update(this.clock);
    this.landscape.animate(this.cameras.main,this.clock);
    if(this.markerUntil && this.clock>=this.markerUntil){this.marker.clear();this.markerUntil=0;}
    this.effect.clear();
    drawAttack(this.effect,this.name,this.burstX,this.burstY,(this.clock-this.attackAt)/s.effectDuration);
    this.drawSpecial();
    const boosted=this.clock<this.boostUntil;
    el('attack').classList.toggle('boosted',boosted);
    el('attack').classList.toggle('cooling',!boosted && this.clock-this.attackAt<s.cooldown);
  }
  updateSnack(){
    const eaten=this.snacks.update(this,this.clock);
    if(eaten){
      this.score.snacks+=eaten;
      totals.show([this.score],'solo');
      this.boostUntil=this.clock+s.snackDuration;
      this.bitesAt=this.clock;
      this.dinosaurs.reactToSnack(this,this.cameras.main,this.clock);
      audio.play('munch');
      audio.voice('snack',true);
    }
    this.snackEffect.clear();
    if(this.clock>=this.boostUntil) return;
    const elapsed=s.snackDuration-(this.boostUntil-this.clock);
    const radius=23+13*Math.min(elapsed/240,1);
    const centerY=this.player.sprite.y-28;
    for(const [i,color] of snackColors.entries()){
      const angle=i*Math.PI*2/snackColors.length+elapsed/420;
      const x=this.x+Math.cos(angle)*radius;
      const y=centerY+Math.sin(angle)*radius*.82;
      const sparkle=3+Math.sin(elapsed/110+i)*1.2;
      this.snackEffect.fillStyle(0xffffff,.82).fillCircle(x,y,sparkle+1);
      this.snackEffect.fillStyle(color,1).fillCircle(x,y,sparkle);
      if(i%2===0){
        this.snackEffect.lineStyle(1.6,color,.9).lineBetween(x-6,y,x+6,y);
        this.snackEffect.lineBetween(x,y-6,x,y+6);
      }
    }
  }
}
const parent=el('world');
function size(){
  const factor=Math.min(1,s.maxWidth/parent.clientWidth,s.maxHeight/parent.clientHeight);
  return {width:Math.max(1,Math.floor(parent.clientWidth*factor)),height:Math.max(1,Math.floor(parent.clientHeight*factor))};
}
const game=new Phaser.Game({type:Phaser.CANVAS,parent,...size(),backgroundColor:'#8cce82',scene:[], banner:false, render:{antialias:true},input:{mouse:false,touch:false,keyboard:false,gamepad:false}});
game.scene.add('meadow',Meadow);
const resize=new ResizeObserver(()=>{
  const {width,height}=size();
  game.scale.resize(width,height);
  game.canvas.style.width=parent.clientWidth+'px';
  game.canvas.style.height=parent.clientHeight+'px';
  game.scale.updateBounds();
  const scene=game.scene.getScene('meadow');
  if(scene?.player && game.scene.isActive('meadow')) scene.cameras.main.centerOn(scene.x,scene.y);
});
resize.observe(parent);
parent.addEventListener('pointerdown',event=>{
  const canvas=game.canvas;
  if(!event.isPrimary || event.button!==0 || event.target!==canvas || !game.scene.isActive('meadow')) return;

  // Client coordinates and the live rectangle share the same viewport origin.
  audio.unlock();
  const bounds=canvas.getBoundingClientRect();
  if(!bounds.width || !bounds.height) return;
  const x=(event.clientX-bounds.left)*game.scale.gameSize.width/bounds.width;
  const y=(event.clientY-bounds.top)*game.scale.gameSize.height/bounds.height;
  game.scene.getScene('meadow').moveAt(x,y);
});
for(const button of document.querySelectorAll('[data-character]')){
  button.onclick=()=>{
    audio.unlock();
    audio.setMusic(true);
    audio.play('tap',true);
    const name=button.dataset.character;
    configureButtons(name,el('attack'),el('special'));
    game.scene.start('meadow',{name});
    el('cover').hidden=true;
    el('hud').hidden=false;
  };
}
el('special').onclick=()=>{if(game.scene.isActive('meadow')) game.scene.getScene('meadow').special();};
el('attack').onclick=()=>{if(game.scene.isActive('meadow'))game.scene.getScene('meadow').attack();};
const dialog=el('pause');
el('home').onclick=()=>{
  audio.stopVoice();
  audio.stopEffects();
  audio.setMusic(false);
  audio.play('tap',true);
  game.scene.pause('meadow');
  dialog.showModal();
};
el('resume').onclick=()=>{
  audio.unlock();
  audio.play('tap',true);
  dialog.close();
};
dialog.addEventListener('close',()=>{
  if(el('hud').hidden) return;
  game.scene.resume('meadow');
  audio.setMusic(true);
});
el('finish').onclick=()=>{
  const {name,score}=game.scene.getScene('meadow');
  el('hud').hidden=true;
  game.scene.stop('meadow');
  dialog.close();
  audio.unlock();
  audio.stopVoice();
  audio.stopEffects();
  audio.setMusic(false,true);
  audio.play('farewell',true);
  audio.voice('farewell',true);
  farewell.show(name,[{...score}],'solo',()=>{
    audio.stopVoice();
    el('cover').hidden=false;
    el('cover').querySelector('[data-character='+name+']').focus({preventScroll:true});
  });
};
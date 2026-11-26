import { settings as s } from '../config.js';
import { route,canTravelStraight } from '../navigation.js';
import { Dinosaurs } from '../dinosaurs.js';
import { Snacks } from '../snacks.js';

const names=['unicorn','giraffe','shark'], dt=1000/30;
const seats=[[640,450],[600,455],[659,511]];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const round=n=>Math.round(n*10)/10;
function blank(){
  const object={y:0};
  for(const name of ['setVisible','setAlpha','setFlipX','setDepth','setTexture','setOrigin','setScale','setPosition','clear','fillStyle','fillCircle']) object[name]=()=>object;
  return object;
}
class WalkingFlowers{
  constructor(){this.items=new Map();this.next=1;}
  add(x,y){
    const flower={id:this.next++,x,y,color:Math.floor(Math.random()*6),dx:0,dy:0,turn:0,toppledUntil:0};
    this.items.set(flower.id,flower);
  }
  refresh(){}
  closest(x,y,radius){
    let nearest, limit=radius**2;
    for(const flower of this.items.values()){
      const d=(x-flower.x)**2+(y-flower.y)**2;
      if(!flower.toppledUntil&&d<limit){limit=d;nearest=flower;}
    }
    return nearest;
  }
  topple(flower,clock){
    flower.toppledAt=clock;
    flower.toppledUntil=clock+s.flowerToppleDuration;
    flower.lean=Math.random()<.5?-1:1;
  }
  update(clock){
    for(const f of this.items.values()){
      if(f.toppledUntil){
        if(clock>=f.toppledUntil) this.items.delete(f.id);
        continue;
      }
      if(clock>=f.turn){
        const a=Math.random()*Math.PI*2;
        f.dx=Math.cos(a);f.dy=Math.sin(a);f.turn=clock+950+Math.random()*1700;
      }
      const x=f.x+f.dx*s.flowerSpeed*dt/1000,y=f.y+f.dy*s.flowerSpeed*dt/1000;
      if(canTravelStraight(f,{x,y})){f.x=x;f.y=y;}else f.turn=clock;
    }
  }
}
function normalize(dx,dy){
  const n=Math.hypot(dx,dy);
  return n?{dx:dx/n,dy:dy/n}:{dx:1,dy:0};
}
function cameraFor(p){
  return {scrollX:Math.max(0,Math.min(s.width-750,p.x-375)),scrollY:Math.max(0,Math.min(s.height-430,p.y-215)),width:750,height:430};
}
export class FamilyWorld{
  constructor(){
    this.players=new Map();this.departedScores=[];this.nextPlayerOrder=0;this.clock=0;this.events=[];
    this.flowers=new WalkingFlowers();
    this.quietScene={
      add:{graphics:blank,image:blank},actor:()=>({sprite:blank(),shadow:blank()}),
      pose:(actor,x,y,step,lift=0)=>{actor.lift=lift;actor.moving=step>0;},
      cameras:{main:{scrollX:0,scrollY:0,width:s.width,height:s.height}}
    };
    this.dinosaurs=new Dinosaurs(this.quietScene,this.flowers);
    this.snacks=new Snacks(this.quietScene);
  }
  add(id,name){
    if(this.players.has(id)||!names.includes(name))return false;
    const used=new Set([...this.players.values()].map(p=>p.seat));
    const seat=seats.findIndex((_,i)=>!used.has(i));
    if(seat<0)return false;
    const [x,y]=seats[seat];
    const p={id,name,seat,order:this.nextPlayerOrder++,x,y,flip:false,heading:{dx:1,dy:0},path:[],altitude:name==='shark'?18:0,
      airborne:false,boost:0,snacksEaten:0,flowersMade:0,bumpUntil:0,ability:null,lastAttack:-1000,moving:false,contacts:new Set()};
    p.bumpFrom=(x,y)=>this.bump(p,x,y);
    this.players.set(id,p);
    return true;
  }
  remove(id){
    const player=this.players.get(id);
    if(!player)return;
    const score=this.scoreRow(player);
    this.departedScores.push(score);
    this.players.delete(id);
    return score;
  }
  event(type,p,extra={}){
    if(this.events.length<40)this.events.push({type,id:p?.id,...extra});
  }
  input(id,action){
    const p=this.players.get(id);
    if(!p)return;
    if(action.type==='move'){
      if(!Number.isFinite(action.x)||!Number.isFinite(action.y)||action.x<0||action.x>s.width||action.y<0||action.y>s.height)return;
      p.path=route(p,{x:action.x,y:action.y});
    }else if(action.type==='attack'){
      if(this.clock>=p.boost&&this.clock-p.lastAttack<s.cooldown)return;
      p.lastAttack=this.clock;
      const count=this.dinosaurs.transformInRange(p.x,p.y,s.attackRadius,this.clock);
      p.flowersMade+=count;
      this.event('attack',p,{x:p.x,y:p.y,name:p.name,count});
    }else if(action.type==='special'){
      if(p.ability?.kind==='bump')return;
      if(p.name==='unicorn'){
        p.airborne=!p.airborne;
        if(!p.airborne){this.event('special',p);return;}
      }
      if(p.ability)return;
      const next=p.path[0];
      const direction=next&&distance(next,p)>1?normalize(next.x-p.x,next.y-p.y):p.heading;
      p.ability={kind:'dash',at:this.clock,progress:0,distance:s.dashDistance,time:s.dashDuration,...direction};
      this.event('special',p);
    }
  }
  bump(p,x,y){
    if(this.clock<p.bumpUntil)return false;
    p.bumpUntil=this.clock+s.bumpProtection;
    const direction=distance(p,{x,y})>1?normalize(p.x-x,p.y-y):{dx:-p.heading.dx,dy:-p.heading.dy};
    p.ability={kind:'bump',at:this.clock,progress:0,distance:s.bumpDistance,time:s.bumpTravel,...direction};
    this.event('bump',p);
    return true;
  }
  move(p){
    p.moving=false;
    p.altitude=p.name==='shark'?18+Math.sin(this.clock/145)*3:p.airborne?22+Math.sin(this.clock/175)*3:0;
    if(p.ability){
      const ability=p.ability;
      const progress=Math.min(1,(this.clock-ability.at)/ability.time);
      const step=(progress-ability.progress)*ability.distance;
      const point={x:p.x+ability.dx*step,y:p.y+ability.dy*step};
      const allowed=canTravelStraight(p,point);
      if(allowed){p.x=point.x;p.y=point.y;p.moving=step>0;}
      ability.progress=progress;
      if(ability.kind==='bump'||p.name==='giraffe')p.altitude+=Math.sin(Math.PI*progress)*(ability.kind==='bump'?15:30);
      if(!allowed||progress>=1){
        p.ability=null;
        const destination=p.path.at(-1);
        if(destination)p.path=route(p,destination);
      }
      return;
    }
    const target=p.path[0];
    if(!target)return;
    const d=distance(p,target);
    const step=s.speed*(this.clock<p.boost?s.snackSpeed:1)*dt/1000;
    if(d>1){
      p.heading=normalize(target.x-p.x,target.y-p.y);
      if(Math.abs(p.heading.dx)>.08)p.flip=p.heading.dx<0;
    }
    if(d<=step){p.x=target.x;p.y=target.y;p.path.shift();}
    else{p.x+=p.heading.dx*step;p.y+=p.heading.dy*step;}
    p.moving=d>0;
  }
  tick(){
    if(!this.players.size)return;
    this.clock+=dt;
    const players=[...this.players.values()];
    const primary=players[Math.floor(this.clock/1400)%players.length];
    const camera=cameraFor(primary);
    this.dinosaurs.update(primary,camera,this.clock,dt,()=>{this.event('rex');return true;},
      ()=>this.event('stomp'),players,players.map(cameraFor));
    for(const p of players){
      this.move(p);
      const eaten=this.snacks.update(p,this.clock);
      if(eaten){
        p.snacksEaten+=eaten;
        p.boost=this.clock+s.snackDuration;
        this.dinosaurs.reactToSnack(p,cameraFor(p),this.clock);
        this.event('snack',p);
      }
      const contact=new Set();
      for(const flower of this.flowers.items.values()){
        if((flower.x-p.x)**2+(flower.y-p.y)**2>=22**2)continue;
        contact.add(flower.id);
        if(!p.contacts.has(flower.id)&&Math.random()<.25)this.event('giggle',p);
      }
      p.contacts=contact;
    }
    this.flowers.update(this.clock);
  }
  scoreRow(player){
    const {id,name,seat,order,snacksEaten,flowersMade}=player;
    return {id,name,seat,order,snacks:snacksEaten,flowers:flowersMade};
  }
  recapRows(){
    return [...this.departedScores,...this.scoreRows()].sort((a,b)=>a.order-b.order);
  }
  scoreRows(){
    return [...this.players.values()].sort((a,b)=>a.seat-b.seat)
      .map(p=>this.scoreRow(p));
  }
  snapshot(){
    const events=this.events.splice(0);
    return {type:'world',clock:this.clock,scores:this.scoreRows(),
      players:[...this.players.values()].map(p=>[p.id,p.name,round(p.x),round(p.y),round(p.altitude),p.flip,p.moving,p.airborne,p.boost>this.clock]),
      dinosaurs:this.dinosaurs.pool.flatMap((d,i)=>d.active?[[i,round(d.x),round(d.y),round(d.actor.lift??0),d.dx<0,!!d.actor.moving]]:[]),
      flowers:[...this.flowers.items.values()].map(f=>[f.id,round(f.x),round(f.y),f.color,f.toppledAt??0,f.toppledUntil,f.lean??1]),
      snacks:this.snacks.items.flatMap((item,i)=>item.active?[[i,item.kind,round(item.x),round(item.y)]]:[]),events};
  }
}
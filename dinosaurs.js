import { settings as s } from './config.js';
import { canTravelStraight } from './navigation.js';

const behavior=['wanderer','chaser','stomper'];
const randomBetween=(min,max)=>min+Math.random()*(max-min);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const usable=(x,y)=>canTravelStraight({x:x+.01,y},{x,y});
const inView=(d,c,pad=0)=>d.x>=c.scrollX-pad && d.x<=c.scrollX+c.width+pad &&
  d.y>=c.scrollY-pad && d.y<=c.scrollY+c.height+pad;

export class Dinosaurs{
  constructor(scene,flowers){
    this.scene=scene;
    this.flowers=flowers;
    this.pool=[];
    this.poolLimit=s.dinoPoolLimit;
    this.goal=4;
    this.pickAt=s.encounterDuration;
    this.spawnAt=s.dinoSpawnInterval;
    this.visibleCount=0;
    this.transformCount=0;
    this.snackUntil=0;
    this.snackTalkAt=0;
    this.snackLines=0;
    for(const [i,[x,y]] of [[735,450],[820,564],[465,350],[681,280]].entries()){
      this.spawn(x,y,0,behavior[i%3],false);
    }
  }

  spawn(x,y,clock,kind,entering=true){
    let d=this.pool.find(item=>!item.active);
    if(!d){
      if(this.pool.length>=this.poolLimit) return;
      const actor=this.scene.actor(x,y,'rex');
      d={actor};
      this.pool.push(d);
    }
    Object.assign(d,{active:true,x,y,kind,entering,entryPlayer:null,born:clock,thinkAt:clock+randomBetween(0,s.dinoThink),
      turnAt:clock,snackPlayer:null,snackUntil:0,exitUntil:0,retreatUntil:0,stompAt:0,stompFlower:null,dx:0,dy:0,speed:0,mode:'wander'});
    d.actor.sprite.setVisible(true).setAlpha(entering?.2:1);
    d.actor.shadow.setVisible(true).setAlpha(entering?.2:1);
    this.scene.pose(d.actor,x,y,0);
    return d;
  }

  release(d){
    d.active=false;
    d.stompFlower=null;
    d.actor.sprite.setVisible(false);
    d.actor.shadow.setVisible(false);
  }

  transformInRange(x,y,radius,clock){
    let count=0;
    for(const d of this.pool){
      if(!d.active || Math.hypot(d.x-x,d.y-y)>radius) continue;
      this.flowers.add(d.x,d.y,clock,false);
      this.release(d);
      count++;
    }
    if(count){
      this.flowers.refresh(clock,0);
      this.transformCount+=count;
      this.spawnAt=Math.min(this.spawnAt,clock+s.dinoSpawnInterval);
    }
    return count;
  }

  population(player,camera,clock,cameras,players){
    if(clock>=this.pickAt){
      const roll=Math.random();
      this.goal=roll<.05?1:roll<.70?Math.floor(randomBetween(3,6)):
        roll<.95?Math.floor(randomBetween(6,10)):Math.floor(randomBetween(10,17));
      this.pickAt=clock+s.encounterDuration+randomBetween(-2500,2500);
    }
    if(players?.length>1){
      this.multiplayerPopulation(players,cameras,clock);
      return;
    }
    this.poolLimit=s.dinoPoolLimit;
    let visible=0,incoming=0,departing=0;
    for(const d of this.pool){
      if(!d.active) continue;
      if(inView(d,camera)){visible++;if(d.exitUntil) departing++;}
      else if(d.entering || clock<d.snackUntil || inView(d,camera,120)) incoming++;
      else if(!inView(d,camera,270) && !cameras?.some(view=>inView(d,view,270)) && clock-d.born>2000) this.release(d);
      if(d.entering && clock-d.born>12500) d.entering=false;
    }
    this.visibleCount=visible;
    if(clock>=this.snackUntil && visible-departing>this.goal && (!this.exitAt || clock>=this.exitAt)){
      this.exitAt=clock+850;
      this.sendOneOut(player,camera,clock);
    }
    if(clock<this.spawnAt || visible+incoming>=this.goal) return;
    this.spawnAt=clock+(visible<=1?420:s.dinoSpawnInterval);
    const position=this.spawnPosition(player,camera);
    if(position){
      const count=this.pool.filter(d=>d.active).length;
      const choices=behavior.filter(kind=>!this.pool.some(d=>d.active&&d.kind===kind));
      const mix=choices.length && count>=2?choices:behavior;
      this.spawn(position.x,position.y,clock,mix[Math.floor(Math.random()*mix.length)]);
    }
  }

  multiplayerPopulation(players,cameras,clock){
    const extra=players.length-1;
    this.poolLimit=s.dinoPoolLimit+extra*s.familyDinoExtraPool;
    const roomGoal=Math.ceil(this.goal*(1+extra*s.familyDinoIncrease));
    const localGoal=Math.max(3,Math.min(7,Math.round(this.goal*.85)));
    const areas=players.map((player,i)=>({player,camera:cameras[i],count:0}));
    let available=0,visible=0;
    for(const d of this.pool){
      if(!d.active)continue;
      if(d.entering && clock-d.born>12500){d.entering=false;d.entryPlayer=null;}
      const seen=cameras.some(camera=>inView(d,camera));
      if(seen)visible++;
      const nearby=cameras.some(camera=>inView(d,camera,145));
      if(!nearby&&!d.entering&&clock>=d.snackUntil&&clock-d.born>2000){
        this.release(d);
        continue;
      }
      if(d.exitUntil)continue;
      if(nearby||d.entering||clock<d.snackUntil)available++;
      for(const area of areas){
        if(inView(d,area.camera,-28)||(d.entering&&d.entryPlayer===area.player))area.count++;
      }
    }
    this.visibleCount=visible;
    areas.sort((a,b)=>a.count-b.count);
    const least=areas[0];
    const needsMore=least.count<localGoal||available<roomGoal;
    if(needsMore && clock>=this.spawnAt){
      this.spawnAt=clock+Math.max(330,s.dinoSpawnInterval-extra*95);
      for(const area of areas){
        const point=this.spawnPosition(area.player,area.camera,players,cameras);
        if(!point)continue;
        const choices=behavior.filter(kind=>!this.pool.some(d=>d.active&&d.kind===kind&&inView(d,area.camera,100)));
        const mix=choices.length?choices:behavior;
        const d=this.spawn(point.x,point.y,clock,mix[Math.floor(Math.random()*mix.length)]);
        if(d)d.entryPlayer=area.player;
        break;
      }
    }else if(!needsMore&&available>roomGoal+1&&clock>=this.snackUntil&&clock>=(this.exitAt??0)){
      this.exitAt=clock+850;
      const busiest=areas.at(-1);
      this.sendOneOut(busiest.player,busiest.camera,clock,d=>
        areas.every(area=>area.count>localGoal||!inView(d,area.camera)));
    }
  }

  sendOneOut(player,camera,clock,canLeave){
    const left=camera.scrollX-38, right=camera.scrollX+camera.width+38;
    const top=camera.scrollY-38, bottom=camera.scrollY+camera.height+38;
    let best, destination, shortest=Infinity;
    for(const d of this.pool){
      if(!d.active || d.entering || d.exitUntil || d.stompAt || !inView(d,camera) || (canLeave&&!canLeave(d))) continue;
      for(const point of [{x:left,y:d.y},{x:right,y:d.y},{x:d.x,y:top},{x:d.x,y:bottom}]){
        const path=distance(d,point)+Math.max(0,125-distance(d,player));
        if(path<shortest && usable(point.x,point.y) && canTravelStraight(d,point)){
          best=d;destination=point;shortest=path;
        }
      }
    }
    if(best){
      best.exitTarget=destination;
      best.exitUntil=clock+6000;
    }
  }

  spawnPosition(player,camera,players,cameras){
    const min=s.edge+5,maxX=s.width-min,maxY=s.height-min;
    const left=camera.scrollX,top=camera.scrollY,right=left+camera.width,bottom=top+camera.height;
    const options=[];
    for(let i=0;i<4;i++){
      options.push(
        {x:left-randomBetween(38,77),y:randomBetween(top,bottom)},
        {x:right+randomBetween(38,77),y:randomBetween(top,bottom)},
        {x:randomBetween(left,right),y:top-randomBetween(40,80)},
        {x:randomBetween(left,right),y:bottom+randomBetween(40,80)}
      );
    }
    options.sort(()=>Math.random()-.5);
    for(let i=0;i<9;i++) options.push({x:randomBetween(left+20,right-20),y:randomBetween(top+35,bottom-25)});
    const valid=p=>p.x>=min && p.x<=maxX && p.y>=min && p.y<=maxY &&
      distance(p,player)>205 && !players?.some(member=>distance(p,member)<145) &&
      usable(p.x,p.y) && !this.pool.some(d=>d.active&&distance(d,p)<45);
    return (cameras&&options.find(p=>!cameras.some(view=>inView(p,view,28))&&valid(p))) ?? options.find(valid);
  }

  steer(d,x,y,speed,mode){
    const dx=x-d.x,dy=y-d.y,length=Math.hypot(dx,dy);
    if(length<4){d.speed=0;return;}
    d.dx=dx/length;d.dy=dy/length;d.speed=speed;d.mode=mode;
  }

  think(d,player,camera,clock,cameras){
    if(clock<d.retreatUntil || d.stompAt) return;
    if(clock<d.snackUntil){
      this.steer(d,player.x,player.y,s.snackSeekSpeed,'snack');
      return;
    }
    if(d.exitUntil){
      if(!inView(d,camera,28) && !cameras?.some(view=>inView(d,view,28))){this.release(d);return;}
      if(clock<d.exitUntil){
        this.steer(d,d.exitTarget.x,d.exitTarget.y,s.dinoRunSpeed,'exit');
        return;
      }
      d.exitUntil=0;
    }
    if(d.entering){
      const inside=inView(d,camera,-72);
      if(!inside){
        this.steer(d,player.x,player.y,s.dinoRunSpeed,'enter');
        return;
      }
      d.entering=false;
      d.entryPlayer=null;
      d.turnAt=clock;
    }
    if(d.kind==='chaser' && distance(d,player)<(d.mode==='chase'?s.dinoChaseRange+55:s.dinoChaseRange)){
      this.steer(d,player.x,player.y,s.dinoRunSpeed,'chase');
      return;
    }
    if(d.kind==='stomper'){
      const flower=this.flowers.closest(d.x,d.y,s.stomperRange,clock);
      if(flower){
        if(distance(d,flower)<=24){
          d.stompAt=clock;
          d.stompFlower=flower;
          d.speed=0;
        }else this.steer(d,flower.x,flower.y,s.dinosaurSpeed,'flower');
        return;
      }
    }
    if(d.mode==='wander' && clock<d.turnAt) return;
    const angle=Math.random()*Math.PI*2;
    d.dx=Math.cos(angle);d.dy=Math.sin(angle);
    d.speed=Math.random()<.24?0:s.dinosaurSpeed;
    d.mode='wander';
    d.turnAt=clock+randomBetween(750,2700);
  }

  reactToSnack(player,camera,clock){
    const group=this.pool.filter(d=>d.active && distance(d,player)<=s.snackSeekRange)
      .sort((a,b)=>distance(a,player)-distance(b,player));
    const goal=Math.random()<.16?Math.floor(randomBetween(6,10)):Math.floor(randomBetween(3,6));
    while(group.length<3 && group.length<goal){
      const point=this.spawnPosition(player,camera);
      if(!point) break;
      const d=this.spawn(point.x,point.y,clock,behavior[Math.floor(Math.random()*behavior.length)]);
      if(!d) break;
      group.push(d);
    }
    const until=clock+s.snackPursuit;
    for(const [i,d] of group.entries()){
      if(i>=goal) break;
      d.snackUntil=until;
      d.snackPlayer=player;
      d.entering=false;
      d.exitUntil=0;
      d.stompAt=0;
      d.stompFlower=null;
      d.retreatUntil=0;
      d.thinkAt=clock+Math.random()*135;
    }
    this.snackUntil=until;
    this.snackLines=group.length>0?2:0;
    this.snackTalkAt=clock+randomBetween(650,1100);
  }

  update(player,camera,clock,dt,voice,stomp,players,cameras){
    if(this.snackLines && clock<this.snackUntil && clock>=this.snackTalkAt){
      const nearby=this.pool.some(d=>d.active && clock<d.snackUntil && distance(d,player)<240);
      if(nearby && voice?.()){
        this.snackLines--;
        this.snackTalkAt=clock+randomBetween(1250,1750);
      }else this.snackTalkAt=clock+260;
    }
    if(clock>=this.populationAt || !this.populationAt){
      this.populationAt=clock+300;
      this.population(player,camera,clock,cameras,players);
    }
    for(const d of this.pool){
      if(!d.active) continue;
      let target=player;
      if(players?.length){
        if(clock<d.snackUntil && players.includes(d.snackPlayer))target=d.snackPlayer;
        else if(d.entering&&players.includes(d.entryPlayer))target=d.entryPlayer;
        else for(const candidate of players)if(distance(d,candidate)<distance(d,target))target=candidate;
      }
      if(clock>=d.thinkAt){
        d.thinkAt=clock+s.dinoThink;
        const targetCamera=cameras?.[players?.indexOf(target)]??camera;
        this.think(d,target,targetCamera,clock,cameras);
        if(!d.active) continue;
      }
      let lift=0;
      if(d.stompAt){
        const progress=(clock-d.stompAt)/s.stompAnimation;
        lift=13*Math.sin(Math.PI*Math.min(1,progress));
        if(progress>=.66 && d.stompFlower){
          if(distance(d,d.stompFlower)<40 && !d.stompFlower.toppledUntil){
            this.flowers.topple(d.stompFlower,clock);
            stomp?.();
          }
          d.stompFlower=null;
        }
        if(progress>=1){
          d.stompAt=0;
          d.turnAt=clock+550;
          d.mode='wander';
          d.speed=s.dinosaurSpeed*.65;
          d.dx=-d.dx;d.dy=-d.dy;
        }
      }
      const traveled=this.walk(d,dt);
      if(Math.abs(d.dx)>.07 && traveled>0) d.actor.sprite.setFlipX(d.dx<0);
      const alpha=d.born?Math.min(1,.2+(clock-d.born)/330):1;
      d.actor.sprite.setAlpha(alpha);
      d.actor.shadow.setAlpha(alpha);
      const running=clock<d.snackUntil;
      if(running && traveled) lift+=Math.abs(Math.sin(clock/83+d.born))*6;
      this.scene.pose(d.actor,d.x,d.y,(inView(d,camera,75)||cameras?.some(view=>inView(d,view,75)))?traveled:0,lift);
      if(clock>=d.retreatUntil && !d.stompAt && alpha>=.75 && distance(d,target)<s.dinoBumpRadius &&
        target.bumpFrom(d.x,d.y)){
        d.retreatUntil=clock+800;
        this.steer(d,d.x*2-target.x,d.y*2-target.y,s.dinosaurSpeed,'wander');
      }
    }
  }

  walk(d,dt){
    if(!d.speed) return 0;
    const step=d.speed*dt/1000;
    let x=d.x+d.dx*step,y=d.y+d.dy*step;
    if(!usable(x,y)){
      // Slide along the obstacle until the next steering decision.
      if(usable(x,d.y)) y=d.y;
      else if(usable(d.x,y)) x=d.x;
      else{
        d.turnAt=0;
        if(d.mode==='wander'){
          d.dx=-d.dx;d.dy=-d.dy;
        }else{
          const dx=d.dx;
          d.dx=-d.dy;d.dy=dx;
        }
        return 0;
      }
    }
    const traveled=Math.hypot(x-d.x,y-d.y);
    d.x=x;d.y=y;
    return traveled;
  }
}
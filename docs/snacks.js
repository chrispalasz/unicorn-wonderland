import { settings as s } from './config.js';
import { canTravelStraight } from './navigation.js';

const types=['strawberry','popcorn','icecream','candy'];
const artSize=49;
const at=(x,y)=>canTravelStraight({x:x+.01,y},{x,y});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export class Snacks{
  constructor(scene){
    this.scene=scene;
    this.sparkles=scene.add.graphics().setDepth(2800);
    this.items=Array.from({length:s.snackCount},(_,i)=>{
      const image=scene.add.image(0,0,'meadow-art',3).setOrigin(.5,123/128).setScale(artSize/128).setVisible(false);
      return {image,returnAt:0,active:false,phase:i*1.37};
    });
    for(const [i,item] of this.items.entries()){
      if(i===0) this.show(item,{x:574,y:495},'strawberry');
      else {
        const point=this.findPosition({x:640,y:450},i<4);
        if(point) this.show(item,point,types[i%types.length]);
      }
    }
  }

  findPosition(player,near){
    const edge=54;
    for(let i=0;i<48;i++){
      const point=near?{x:player.x+(Math.random()-.5)*540,y:player.y+(Math.random()-.5)*345}:
        {x:edge+Math.random()*(s.width-edge*2),y:edge+Math.random()*(s.height-edge*2)};
      if(point.x<edge || point.x>s.width-edge || point.y<edge || point.y>s.height-edge) continue;
      if(distance(point,player)<(near?110:155) || !at(point.x,point.y)) continue;
      if(!this.items.some(item=>item.active && distance(item,point)<92)) return point;
    }
  }

  show(item,point,kind){
    const index=types.indexOf(kind);
    item.x=point.x;item.y=point.y;item.kind=kind;item.active=true;
    item.image.setTexture(index===0?'meadow-art':'snack-trio',index===0?3:index-1)
      .setOrigin(.5,123/128).setPosition(point.x,point.y).setDepth(point.y).setVisible(true);
  }

  target(point){
    let best, bestDist=Infinity;
    for(const item of this.items){
      if(!item.active || Math.abs(point.x-item.x)>26 || point.y<item.image.y-50 || point.y>item.y+10) continue;
      const delta=Math.hypot(point.x-item.x,point.y-(item.image.y-21));
      if(delta<bestDist){best=item;bestDist=delta;}
    }
    if(best) point.set(best.x,best.y);
  }

  update(player,clock){
    const camera=this.scene.cameras.main;
    let eaten=0;
    this.sparkles.clear();
    for(const item of this.items){
      if(!item.active && clock>=item.returnAt){
        const point=this.findPosition(player,false);
        if(point) this.show(item,point,types[Math.floor(Math.random()*types.length)]);
        else item.returnAt=clock+450;
      }
      if(!item.active) continue;
      const onCamera=item.x>=camera.scrollX-55 && item.x<=camera.scrollX+camera.width+55 &&
        item.y>=camera.scrollY-55 && item.y<=camera.scrollY+camera.height+55;
      item.image.setVisible(onCamera);
      if(onCamera){
        item.image.y=item.y+Math.sin(clock/350+item.phase)*4;
        const glow=Math.max(0,Math.sin(clock/390+item.phase));
        if(glow>.72) this.sparkles.fillStyle(0xfff5c9,glow).fillCircle(item.x+18,item.image.y-37,2);
      }
      if(distance(item,player)<=s.snackRadius){
        item.active=false;
        item.image.setVisible(false);
        item.returnAt=clock+s.snackRespawn+Math.random()*2500;
        eaten++;
      }
    }
    return eaten;
  }
}
import { settings as s } from './config.js';
import { canTravelStraight } from './navigation.js';

const frameSize=128;
const frameCount=6;
const artSize=65;
const bucketSize=192;
const margin=72;
const fieldScale=.5;
function blink(flower,clock){
  if(!flower.toppledUntil) return 1;
  const t=clock-flower.toppledAt;
  return (t>=900 && t<1080) || (t>=1420 && t<1600) ? .08 : 1;
}
const palettes=[[255,145,195],[193,132,247],[246,79,109],[113,189,255],[255,219,86],[255,153,67]];
const tilt=(flower,clock)=>flower.toppledUntil>clock
  ? flower.lean*Math.min(1,(clock-flower.toppledAt)/230)*1.3 : 0;
const frameFor=(flower,clock)=>flower.color*frameCount+cycle(flower,clock);
const key=(x,y)=>Math.floor(x/bucketSize)+':'+Math.floor(y/bucketSize);
const cycle=(flower,clock)=>Math.floor((clock+flower.offset)/145)%frameCount;

function prepareFlowers(scene){
  if(scene.textures.exists('flower-walk')) return;
  const atlas=scene.textures.get('meadow-art').getSourceImage();
  const texture=scene.textures.createCanvas('flower-walk',frameSize*frameCount,frameSize*palettes.length);
  const ctx=texture.context;
  for(let frame=0;frame<frameCount;frame++){
    const x=frame*frameSize;
    const stride=Math.sin(frame*2*Math.PI/frameCount);
    ctx.save();
    ctx.translate(x,0);
    ctx.lineCap='round';
    for(const side of [-1,1]){
      const foot=61+side*9+side*stride*6;
      const toe=123-5*Math.max(0,side*stride);
      ctx.strokeStyle=side===1?'#5e903e':'#487635';
      ctx.lineWidth=7;
      ctx.beginPath();
      ctx.moveTo(62+side*3,108);
      ctx.quadraticCurveTo(foot,toe-4,foot+side*4,toe);
      ctx.stroke();
    }
    ctx.drawImage(atlas,256,0,128,128,4,0,120,114);
    ctx.restore();
    texture.add(frame,0,x,0,frameSize,frameSize);
    const original=ctx.getImageData(x,0,frameSize,frameSize);
    for(let color=1;color<palettes.length;color++){
      const pixels=ctx.createImageData(frameSize,frameSize);
      pixels.data.set(original.data);
      for(let i=0;i<pixels.data.length;i+=4){
        const r=original.data[i],g=original.data[i+1],b=original.data[i+2];
        const mask=Math.max(0,Math.min(1,(r-g-10)/22,(b-g-3)/18));
        if(!mask || !original.data[i+3]) continue;
        const shade=r/255;
        for(let channel=0;channel<3;channel++){
          pixels.data[i+channel]=original.data[i+channel]*(1-mask)+palettes[color][channel]*shade*mask;
        }
      }
      const y=color*frameSize;
      ctx.putImageData(pixels,x,y);
      texture.add(color*frameCount+frame,0,x,y,frameSize,frameSize);
    }
  }
  texture.refresh();
}

export class Flowers{
  constructor(scene){
    prepareFlowers(scene);
    this.scene=scene;
    this.buckets=new Map();
    this.visible=[];
    this.sprites=[];
    this.count=0;
    this.lastUpdate=0;
    this.overflow=null;
    this.touching=new Set();
    this.contacts=new Set();
    this.trampled=[];
  }

  add(x,y,clock,refresh=true){
    const flower={x,y,offset:Math.floor(Math.random()*900),turnAt:0,dx:0,dy:0,color:Math.floor(Math.random()*palettes.length),toppledUntil:0};
    this.place(flower);
    this.count++;
    if(refresh) this.refresh(clock,0);
    return flower;
  }

  place(flower){
    const cell=key(flower.x,flower.y);
    if(cell===flower.cell) return;
    if(flower.cell) this.buckets.get(flower.cell).delete(flower);
    if(!this.buckets.has(cell)) this.buckets.set(cell,new Set());
    this.buckets.get(cell).add(flower);
    flower.cell=cell;
  }

  update(clock){
    if(clock-this.lastUpdate<s.flowerTick) return;
    const delta=(clock-this.lastUpdate)/1000;
    this.lastUpdate=clock;
    this.refresh(clock,delta);
  }

  refresh(clock,delta){
    while(this.trampled.length && clock>=this.trampled[0].toppledUntil){
      const flower=this.trampled.shift();
      this.buckets.get(flower.cell).delete(flower);
      this.touching.delete(flower);
      this.contacts.delete(flower);
      flower.removed=true;
      this.count--;
    }
    const camera=this.scene.cameras.main;
    const left=camera.scrollX-margin, top=camera.scrollY-margin;
    const right=left+camera.width+margin*2, bottom=top+camera.height+margin*2;
    const visible=this.visible;
    visible.length=0;
    for(let row=Math.floor(top/bucketSize);row<=Math.floor(bottom/bucketSize);row++){
      for(let col=Math.floor(left/bucketSize);col<=Math.floor(right/bucketSize);col++){
        const bucket=this.buckets.get(col+':'+row);
        if(!bucket) continue;
        for(const flower of bucket){
          if(flower.x>=left && flower.x<=right && flower.y>=top && flower.y<=bottom) visible.push(flower);
        }
      }
    }

    const spriteCount=Math.min(visible.length,s.flowerSpriteLimit);
    for(let i=0;i<visible.length;i++){
      const flower=visible[i];
      if(delta) this.walk(flower,clock,delta);
      if(i>=spriteCount) continue;
      const image=this.sprites[i] ?? (this.sprites[i]=this.scene.add.image(0,0,'flower-walk',0)
        .setOrigin(.5,123/128).setScale(artSize/frameSize));
      image.setFrame(frameFor(flower,clock)).setRotation(tilt(flower,clock)).setAlpha(blink(flower,clock)).setPosition(flower.x,flower.y).setDepth(flower.y).setVisible(true);
    }
    for(let i=spriteCount;i<this.sprites.length;i++) this.sprites[i].setVisible(false);
    this.drawOverflow(visible,spriteCount,clock);
  }

  nearby(x,y,radius,visit){
    for(let row=Math.floor((y-radius)/bucketSize);row<=Math.floor((y+radius)/bucketSize);row++){
      for(let col=Math.floor((x-radius)/bucketSize);col<=Math.floor((x+radius)/bucketSize);col++){
        const bucket=this.buckets.get(col+':'+row);
        if(!bucket) continue;
        for(const flower of bucket){
          const distance=Math.hypot(flower.x-x,flower.y-y);
          if(distance<=radius) visit(flower,distance);
        }
      }
    }
  }

  closest(x,y,radius,clock){
    let closest, limit=radius;
    this.nearby(x,y,radius,(flower,distance)=>{
      if(distance<=limit && !flower.toppledUntil){closest=flower;limit=distance;}
    });
    return closest;
  }

  topple(flower,clock){
    if(flower.toppledUntil || flower.removed) return;
    flower.toppledAt=clock;
    flower.toppledUntil=clock+s.flowerToppleDuration;
    flower.lean=Math.random()<.5?-1:1;
    this.trampled.push(flower);
  }

  checkContact(x,y){
    this.contacts.clear();
    let giggle=false;
    this.nearby(x,y,22,flower=>{
      this.contacts.add(flower);
      if(!this.touching.has(flower) && Math.random()<s.flowerGiggleChance) giggle=true;
    });
    [this.touching,this.contacts]=[this.contacts,this.touching];
    return giggle;
  }

  walk(flower,clock,delta){
    if(flower.toppledUntil) return;
    if(clock>=flower.turnAt){
      const direction=Math.random()*Math.PI*2;
      flower.dx=Math.cos(direction);
      flower.dy=Math.sin(direction);
      flower.turnAt=clock+950+Math.random()*1700;
    }
    const next={x:flower.x+flower.dx*s.flowerSpeed*delta,y:flower.y+flower.dy*s.flowerSpeed*delta};
    if(canTravelStraight(flower,next)){
      flower.x=next.x;flower.y=next.y;
      this.place(flower);
    }else flower.turnAt=clock;
  }

  drawOverflow(flowers,start,clock){
    if(start===flowers.length){
      this.overflow?.setVisible(false);
      return;
    }
    if(!this.overflow){
      const textures=this.scene.textures;
      const sheet=textures.exists('flower-field') ? textures.get('flower-field') : textures.createCanvas('flower-field',s.width*fieldScale,s.height*fieldScale);
      this.overflow=this.scene.add.image(0,0,sheet.key).setOrigin(0).setScale(1/fieldScale).setDepth(-.5);
    }
    const sheet=this.overflow.texture, ctx=sheet.context;
    const source=this.scene.textures.get('flower-walk').getSourceImage();
    const size=artSize*fieldScale;
    ctx.clearRect(0,0,sheet.width,sheet.height);
    for(let i=start;i<flowers.length;i++){
      const flower=flowers[i];
      const angle=tilt(flower,clock);
      ctx.save();
      ctx.translate(flower.x*fieldScale,flower.y*fieldScale);
      ctx.rotate(angle);
      ctx.globalAlpha=blink(flower,clock);
      ctx.drawImage(source,cycle(flower,clock)*frameSize,flower.color*frameSize,frameSize,frameSize,
        -size/2,-size*123/128,size,size);
      ctx.restore();
    }
    this.overflow.setVisible(true);
  }
}
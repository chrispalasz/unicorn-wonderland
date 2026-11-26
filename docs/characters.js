import { settings as s } from './config.js';
export const characters={
  unicorn:{label:'Unicorn',size:88,altitude:0,attack:'Rainbow blast',special:'Toggle floating',attackIcon:'rainbow',specialIcon:'wings'},
  giraffe:{label:'Giraffe',size:103,altitude:0,attack:'Neck spin',special:'Jump dash',attackIcon:'spin',specialIcon:'jump'},
  shark:{label:'Shark',size:92,altitude:18,attack:'Water splash',special:'Swim dash',attackIcon:'splash',specialIcon:'dash'}
};
const rainbow=[0xfa88b9,0xffbc84,0xffe78b,0xa4efbe,0xa2dbff,0xc0a5ff];
const tau=Math.PI*2;
const icons={
  rainbow:'<g fill="none" stroke-linecap="round" stroke-width="3"><path stroke="#ee82ac" d="M8 34a16 16 0 0 1 32 0"/><path stroke="#f8c76e" d="M13 34a11 11 0 0 1 22 0"/><path stroke="#69c7b0" d="M18 34a6 6 0 0 1 12 0"/></g><path fill="#fff4b6" d="m37 5 2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>',
  wings:'<path fill="#f6bce1" stroke="#a870ae" stroke-width="2" d="M24 31C16 35 7 29 6 14c8-1 14 3 18 10 4-7 10-11 18-10-1 15-10 21-18 17Z"/><path fill="#fff8cb" d="m24 9 2 6 5 2-5 2-2 6-2-6-5-2 5-2Z"/>',
  spin:'<path fill="none" stroke="#aa632e" stroke-width="5" stroke-linecap="round" d="M36 18a13 13 0 1 0 0 13"/><path fill="#aa632e" d="m31 10 9 12-14 1z"/><circle cx="23" cy="25" r="4" fill="#e9ad55"/>',
  jump:'<path fill="none" stroke="#aa632e" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M11 35c5-14 10-21 23-22m-9-4 10 4-5 9"/><path stroke="#e4a54f" stroke-width="3" stroke-linecap="round" d="M12 41h24"/>',
  splash:'<path fill="#54afd9" stroke="#397da8" stroke-width="2" d="M9 32c3-5 8-7 11-5l5-13 4 13c7-3 10 1 12 5-3 6-25 8-32 0Z"/><circle fill="#a2edff" cx="14" cy="19" r="3"/><circle fill="#7bc9ed" cx="36" cy="18" r="4"/>',
  dash:'<path fill="none" stroke="#397da8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" d="M10 16h9M7 24h27m-8-8 9 8-9 8M10 32h9"/><path fill="#73d4ef" d="M38 34c5 6 4 10 0 10s-5-4 0-10Z"/>'
};
export function configureButtons(name,attack,special){
  const kit=characters[name];
  for(const [button,label,icon] of [[attack,kit.attack,kit.attackIcon],[special,kit.special,kit.specialIcon]]){
    button.setAttribute('aria-label',label);
    button.dataset.animal=name;
    button.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true">'+icons[icon]+'</svg>';
  }
  if(name==='unicorn') special.setAttribute('aria-pressed','false');
  else special.removeAttribute('aria-pressed');
}
export function prepareNeck(scene){
  if(scene.textures.exists('giraffe-neck')) return;
  const neck=scene.textures.createCanvas('giraffe-neck',128,128);
  const context=neck.context;
  context.beginPath();
  context.moveTo(0,0);
  context.lineTo(128,0);
  context.lineTo(128,63);
  context.lineTo(82,73);
  context.lineTo(80,88);
  context.lineTo(56,88);
  context.lineTo(56,77);
  context.lineTo(0,69);
  context.closePath();
  context.clip();
  context.drawImage(scene.textures.get('animal-duo').getSourceImage(),0,0,128,88,0,0,128,88);
  neck.refresh();
}
export function spinNeck(actor,neck,x,y,phase){
  const active=phase>=0 && phase<1;
  neck.setVisible(active);
  if(!active){
    if(actor.sprite.isCropped) actor.sprite.setCrop();
    return;
  }
  const flip=actor.sprite.flipX;
  actor.sprite.setCrop(0,88,128,40);
  neck.setPosition(x+(flip?-2:2),y-28).setDepth(y+.2).setFlipX(flip).setRotation(tau*phase*(flip?-1:1));
}
export function drawAttack(graphics,name,x,y,t){
  if(t>=1) return;
  const fade=1-t;
  const radius=15+(s.attackRadius-15)*t;
  if(name==='unicorn'){
    for(const [i,color] of rainbow.entries()){
      graphics.lineStyle(3,color,fade).strokeCircle(x,y,radius+i*3);
      const angle=i*tau/6+t;
      graphics.fillStyle(0xffffed,fade).fillCircle(x+radius*Math.cos(angle),y+radius*Math.sin(angle),4);
    }
    return;
  }
  if(name==='giraffe'){
    graphics.lineStyle(4,0xf9c569,fade).strokeEllipse(x,y,radius*2,radius*1.35);
    for(let i=0;i<8;i++){
      const angle=i*tau/8+t*4;
      const px=x+radius*Math.cos(angle),py=y+radius*.7*Math.sin(angle);
      graphics.fillStyle(i%2?0xd99453:0xffdf8a,fade).fillEllipse(px,py,9,5);
    }
    return;
  }
  graphics.lineStyle(7,0x72d9f8,fade*.8).strokeCircle(x,y,radius);
  graphics.lineStyle(2,0xd4f8ff,fade).strokeCircle(x,y,radius+4);
  for(let i=0;i<12;i++){
    const angle=i*tau/12;
    const px=x+(radius+7)*Math.cos(angle),py=y+(radius+7)*Math.sin(angle);
    graphics.fillStyle(0x89e3ff,fade).fillCircle(px,py,3+i%3);
    if(i%3===0) graphics.lineStyle(1,0xf0fcff,fade).strokeCircle(px-6,py-7,5);
  }
}
export class Trail{
  constructor(scene,name){
    this.graphics=scene.add.graphics().setDepth(-1);
    this.name=name;
    this.next=0;
    this.index=0;
    this.marks=Array.from({length:24},()=>({born:-1000,x:0,y:0}));
  }
  update(x,y,distance,clock){
    if(distance>0 && clock>=this.next){
      const mark=this.marks[this.index];
      mark.born=clock;mark.x=x;mark.y=y;
      this.index=(this.index+1)%this.marks.length;
      this.next=clock+48;
    }
    const g=this.graphics;
    g.clear();
    for(const mark of this.marks){
      const age=(clock-mark.born)/510;
      if(age>=1) continue;
      const alpha=(1-age)*.65;
      if(this.name==='unicorn'){
        for(const [i,color] of rainbow.entries()) g.fillStyle(color,alpha).fillCircle(mark.x,mark.y-5+i*2.2,5);
      }else if(this.name==='giraffe'){
        g.fillStyle(0xdeaa51,alpha).fillEllipse(mark.x,mark.y,17,10);
        g.fillStyle(0xa66c43,alpha).fillEllipse(mark.x-3,mark.y,7,4);
      }else{
        g.fillStyle(0x78cbea,alpha).fillEllipse(mark.x,mark.y,19,8);
        g.lineStyle(1,0xb9f0fc,alpha).strokeEllipse(mark.x,mark.y,13,5);
      }
    }
  }
}
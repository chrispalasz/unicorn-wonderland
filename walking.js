const frameSize=128;
const frameCount=8;
const walkRows=[
  {name:'unicorn',sheet:'meadow-art',index:0,legs:[[34,52,96,1],[52,73,97,-1],[73,99,94,-1]]},
  {name:'rex',sheet:'meadow-art',index:1,legs:[[22,56,94,1],[56,89,92,-1]]},
  {name:'giraffe',sheet:'animal-duo',index:0,legs:[[25,43,101,1],[43,56,101,-1],[56,70,101,-1],[70,85,101,1]]},
  {name:'shark',sheet:'animal-duo',index:1}
];
export function prepareWalkCycles(scene) {
  if(scene.textures.exists('walk-cycles')) return;
  const texture=scene.textures.createCanvas('walk-cycles',frameSize*frameCount,frameSize*walkRows.length);
  const ctx=texture.context;
  for(const [row,kit] of walkRows.entries()){
    const source=scene.textures.get(kit.sheet).getSourceImage();
    const leftEdge=kit.index*frameSize;
    for(let frame=0;frame<frameCount;frame++){
      const x=frame*frameSize,y=row*frameSize;
      const stride=Math.sin(frame*2*Math.PI/frameCount);
      ctx.drawImage(source,leftEdge,0,frameSize,frameSize,x,y,frameSize,frameSize);
      if(kit.legs){
        for(const [left,right,knee] of kit.legs) ctx.clearRect(x+left,y+knee,right-left,124-knee);
        for(const [left,right,knee,direction] of kit.legs) for(let line=knee;line<124;line++){
          const shift=Math.round(direction*stride*8*(line-knee)/(123-knee));
          ctx.drawImage(source,leftEdge+left,line,right-left,1,x+left+shift,y+line,right-left,1);
        }
      }else{
        ctx.clearRect(x,y,47,128);
        for(let col=0;col<47;col++){
          const shift=Math.round(stride*5*(47-col)/47);
          ctx.drawImage(source,leftEdge+col,44,1,80,x+col,y+44+shift,1,80);
        }
      }
      texture.add(kit.name+'-'+frame,0,x,y,frameSize,frameSize);
    }
  }
  texture.refresh();
}
export function poseWalk(actor,distance){
  if(distance>0) actor.stride=(actor.stride+distance)%(frameCount*7);
  const frame=distance>0 ? actor.name+'-'+Math.floor(actor.stride/7) : null;
  if(actor.frame===frame) return;
  actor.frame=frame;
  if(frame) actor.sprite.setTexture('walk-cycles',frame);
  else actor.sprite.setTexture(actor.idleSheet,actor.idleFrame);
  actor.sprite.setOrigin(.5,123/128);
}
import { Scoreboard } from './scoreboard.js';
const sparkles=[
  [18,48,0],[26,28,115],[38,16,420],[63,10,230],[75,25,360],[89,42,220],[78,63,550],[23,70,570],[56,23,760]
];
const blooms=[[16,63,0],[32,74,160],[68,74,230],[86,61,120]];
const colors=['#ec9ec8','#f9d36f','#9bd9c4','#bcb0f4','#9dddf7'];

export class Farewell{
  constructor(view){
    this.view=view;
    this.totals=new Scoreboard(view.querySelector('#final-scores'));
    view.querySelector('#end-game').addEventListener('click',()=>{
      if(!this.done)return;
      const done=this.done;
      this.done=null;
      view.hidden=true;
      done();
    });
    const art=view.querySelector('.farewell-art');
    const put=(kind,[x,y,delay],i)=>{
      const part=document.createElement('span');
      part.className=kind;
      part.style.setProperty('--x',x+'%');
      part.style.setProperty('--y',y+'%');
      part.style.setProperty('--wait',delay+'ms');
      part.style.setProperty('--color',colors[i%colors.length]);
      if(kind==='bye-flower') part.style.setProperty('--hue',[0,34,-43,105][i]+'deg');
      art.append(part);
    };
    blooms.forEach((point,i)=>put('bye-flower',point,i));
    sparkles.forEach((point,i)=>put('bye-spark',point,i));
  }

  show(name,scores,local,done){
    this.totals.show(scores,local);
    this.done=done;
    this.view.dataset.animal=name;
    this.view.hidden=false;
    this.view.focus({preventScroll:true});
  }
}
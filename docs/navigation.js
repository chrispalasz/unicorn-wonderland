import { settings, grove } from './config.js';
const cell = 28;
const cols = Math.ceil(settings.width / cell);
const rows = Math.ceil(settings.height / cell);
const at = index => ({x:(index % cols + .5)*cell,y:(Math.floor(index / cols)+.5)*cell});
function blocked(x,y) {
  return x < settings.edge || y < settings.edge || x > settings.width-settings.edge ||
    y > settings.height-settings.edge || grove.some(([tx,ty])=>(x-tx)**2+(y-ty)**2<37**2);
}
export function canTravelStraight(start,end) {
  const steps = Math.ceil(Math.hypot(end.x-start.x,end.y-start.y)/10);
  for(let n=1;n<=steps;n++) {
    if(blocked(start.x+(end.x-start.x)*n/steps,start.y+(end.y-start.y)*n/steps)) return false;
  }
  return true;
}
const usable = Array.from({length:cols*rows},(_,i)=>at(i)).filter(p=>!blocked(p.x,p.y));
function nearest(p, visibleFrom) {
  let best, distance = Infinity;
  for(const q of usable) {
    const next = Math.hypot(p.x-q.x,p.y-q.y);
    if(next < distance && (!visibleFrom || canTravelStraight(visibleFrom,q))) {best=q;distance=next;}
  }
  return best;
}
const key = p => Math.floor(p.y/cell)*cols+Math.floor(p.x/cell);
export function route(start,requested) {
  const target = blocked(requested.x,requested.y) ? nearest(requested) : requested;
  if(canTravelStraight(start,target)) return [target];
  const first = nearest(start,start), goal = nearest(target,target);
  if(!first || !goal) return [];
  const queue=[key(first)], parents=new Map([[key(first),-1]]);
  for(let i=0;i<queue.length;i++) {
    const index=queue[i];
    if(index===key(goal)) {
      const result=[target];
      for(let step=index;step!==-1;step=parents.get(step)) result.push(at(step));
      return result.reverse();
    }
    for(const next of [index-cols,index+cols,index-1,index+1]) {
      if(next<0 || next>=cols*rows || parents.has(next)) continue;
      if(Math.abs(next-index)===1 && Math.floor(next/cols)!==Math.floor(index/cols)) continue;
      if(!canTravelStraight(at(index),at(next))) continue;
      parents.set(next,index);
      queue.push(next);
    }
  }
  return [];
}
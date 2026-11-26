import { settings as s } from './config.js';
import { sprite } from './art.js';
import { grove,beds,shrubs,stones,routes,streams,pond,butterflies } from './world-layout.js';

const tileWidth=360, tileHeight=280, density=.8, overscan=82;
const treeSize=103;
const patches=[
  [230,173,170,105,'#59a66b71'],[515,674,220,110,'#72ad6677'],[757,184,174,104,'#f7e68e68'],
  [1253,252,217,185,'#72b59573'],[1793,221,319,170,'#7abea894'],[1923,602,267,154,'#acedb193'],
  [271,1001,222,202,'#e8db8194'],[599,1155,346,225,'#f4eb929b'],[1040,1163,300,156,'#e3dd9393'],
  [1854,1172,299,169,'#7ac68c85'],[1551,827,267,138,'#7ebe7399']
];
const bankPlants=[[1008,158],[970,278],[983,599],[868,840],[965,977],[1100,1081],[1099,1230],[1049,1332],
  [2092,111],[1993,281],[1881,361],[1710,589],[1613,756],[1660,860],[1621,940],[1430,1022],[1380,973],
  [1540,1025],[1514,1097],[1543,1165],[1746,1143],[1774,1096],[1676,1196]];
const pads=[[1560,1070],[1577,1087],[1665,1066],[1710,1087],[1747,1112],[1714,1151],[1609,1162],[1566,1140],[1495,1030],[1659,892]];
const ripples=[[1026,136],[997,212],[963,258],[931,314],[919,367],[922,422],[945,491],
  [969,544],[989,599],[1003,661],[979,730],[947,797],[934,889],[975,975],[1102,1098],[1112,1210],[1077,1298],
  [2096,94],[2065,192],[2007,251],[1912,317],[1852,357],[1771,441],[1711,552],[1666,661],[1659,749],
  [1678,847],[1657,954],[1244,1016],[1390,1007],[1511,1049],[1580,1124],[1630,1081],[1685,1136],[1723,1115]];

function oval(context,x,y,rx,ry,color){
  context.fillStyle=color;
  context.beginPath();
  context.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  context.fill();
}

function curve(context,points){
  context.beginPath();
  context.moveTo(...points[0]);
  for(let i=1;i<points.length-1;i++){
    const [x,y]=points[i], [nx,ny]=points[i+1];
    context.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2);
  }
  context.lineTo(...points.at(-1));
}

function ribbon(context,points,layers){
  curve(context,points);
  for(const [width,color] of layers){
    context.lineWidth=width;
    context.strokeStyle=color;
    context.stroke();
  }
}

function paintGround(context,x,y,scenery){
  context.scale(density,density);
  context.translate(-x,-y);
  const grass=context.createLinearGradient(0,0,s.width,s.height);
  grass.addColorStop(0,'#a7d88b');
  grass.addColorStop(.54,'#98cd7f');
  grass.addColorStop(1,'#a9d58b');
  context.fillStyle=grass;
  context.fillRect(x,y,tileWidth,tileHeight);
  for(const [cx,cy,rx,ry,color] of patches){
    if(cx+rx<x || cx-rx>x+tileWidth || cy+ry<y || cy-ry>y+tileHeight) continue;
    context.save();
    context.translate(cx,cy);
    context.scale(rx,ry);
    const wash=context.createRadialGradient(0,0,0,0,0,1);
    wash.addColorStop(0,color);
    wash.addColorStop(1,color.substring(0,7)+'00');
    context.fillStyle=wash;
    context.fillRect(-1,-1,2,2);
    context.restore();
  }
  // Repeated grass texture detail in world coordinates keeps adjacent sections seamless.
  for(let cy=Math.floor((y-12)/28)*28;cy<y+tileHeight+12;cy+=28){
    for(let cx=Math.floor((x-12)/42)*42;cx<x+tileWidth+12;cx+=42){
      const row=cy/28,col=cx/42;
      const gx=cx+((col*5+row*17)%39+39)%39;
      const gy=cy+((col*7+row*3)%24+24)%24;
      oval(context,gx,gy,3,1.2,(row+col)%3?'#ecf2bc65':'#528e5953');
    }
  }
  context.lineJoin='round';
  context.lineCap='round';
  for(const [i,path] of routes.entries()){
    const width=i===0?80:i===1?67:50;
    ribbon(context,path,[[width+5,'#80af75'],[width,'#cfad80'],[width-7,'#e5bf91'],[width-19,'#efd1a4']]);
  }

  for(const [i,stream] of streams.entries()){
    const width=i===0?76:i===1?62:45;
    ribbon(context,stream,[[width+13,'#79ab7a'],[width+8,'#bde2ad'],[width,'#5db9d4'],[width-10,'#70cbea'],[width-22,'#83d6ec']]);
  }
  const [px,py,rx,ry]=pond;
  oval(context,px,py,rx+11,ry+11,'#76a978');
  oval(context,px,py,rx+7,ry+7,'#bee5ab');
  oval(context,px,py,rx,ry,'#57b4d5');
  oval(context,px-2,py-3,rx-10,ry-10,'#70cbea');
  oval(context,px-4,py-6,rx-25,ry-19,'#83d6ec');

  context.strokeStyle='#d4f4f8ba';
  context.lineWidth=2;
  for(const [cx,cy] of ripples){
    context.beginPath();
    context.moveTo(cx-9,cy);
    context.quadraticCurveTo(cx,cy-3,cx+9,cy);
    context.stroke();
  }
  for(const [i,[cx,cy]] of pads.entries()){
    oval(context,cx,cy+2,11,6,'#4dabc2');
    oval(context,cx,cy,10,5,'#6bb983');
    oval(context,cx-2,cy-2,6,2,'#9ed58d');
    if(i%3===0){
      oval(context,cx,cy-3,4,3,'#f0add4');
      oval(context,cx,cy-4,2,2,'#ffe4a2');
    }
  }
  for(const [px,py] of bankPlants){
    oval(context,px,py,13,4,'#56855c45');
    context.strokeStyle='#65985f';
    context.lineWidth=2.4;
    for(const dx of [-7,1,8]){
      context.beginPath();
      context.moveTo(px,py);
      context.quadraticCurveTo(px+dx*.5,py-6,px+dx,py-14+Math.abs(dx)/3);
      context.stroke();
    }
    oval(context,px+8,py-12,1.9,3.4,'#bb895a');
  }
  for(const feature of scenery){
    const radius=feature.size*.305;
    if(feature.x+radius<x || feature.x-radius>x+tileWidth || feature.y+8<y || feature.y-8>y+tileHeight) continue;
    oval(context,feature.x,feature.y,radius,feature.size*.0675,'#35604131');
  }
}

export class Landscape{
  constructor(scene){
    this.scene=scene;
    this.tiles=new Map();
    this.features=new Map();
    this.scenery=[];
    this.window='';
    this.flutter=scene.add.graphics().setDepth(2800);
    this.flutterAt=0;
    for(const [list,name,size] of [[grove,'tree',treeSize],[shrubs,'bush',60],[stones,'rocks',36],[beds,'wildflowers',38]]){
      for(const [i,[x,y]] of list.entries()){
        const col=Math.floor(x/tileWidth), row=Math.floor(y/tileHeight), key=col+':'+row;
        if(!this.features.has(key)) this.features.set(key,[]);
        const feature={x,y,name,size:size*(.87+(i%5)*.064),flip:i%3===0};
        this.features.get(key).push(feature);
        this.scenery.push(feature);
      }
    }
    scene.events.once('shutdown',()=>{
      for(const key of this.tiles.keys()) this.unload(key);
    });
  }

  sync(camera){
    const left=Math.max(0,Math.floor((camera.scrollX-overscan)/tileWidth));
    const top=Math.max(0,Math.floor((camera.scrollY-overscan)/tileHeight));
    const right=Math.min(Math.ceil(s.width/tileWidth)-1,Math.floor((camera.scrollX+camera.width+overscan)/tileWidth));
    const bottom=Math.min(Math.ceil(s.height/tileHeight)-1,Math.floor((camera.scrollY+camera.height+overscan)/tileHeight));
    const view=left+':'+top+':'+right+':'+bottom;
    if(view===this.window) return;
    this.window=view;
    const wanted=new Set();
    for(let row=top;row<=bottom;row++) for(let col=left;col<=right;col++) wanted.add(col+':'+row);
    for(const key of this.tiles.keys()) if(!wanted.has(key)) this.unload(key);
    for(let row=top;row<=bottom;row++) for(let col=left;col<=right;col++){
      const key=col+':'+row;
      if(!this.tiles.has(key)) this.load(key,col*tileWidth,row*tileHeight);
    }
  }

  load(key,x,y){
    const scene=this.scene, name='land-'+key;
    const tile=scene.textures.createCanvas(name,tileWidth*density,tileHeight*density);
    paintGround(tile.context,x,y,this.scenery);
    tile.refresh();
    const objects=[scene.add.image(x,y,name).setOrigin(0).setDisplaySize(tileWidth,tileHeight).setDepth(-2)];
    for(const feature of this.features.get(key) ?? []){
      const {x,y,name,size,flip}=feature;
      objects.push(sprite(scene,x,y,name,size).setFlipX(flip).setDepth(y));
    }
    this.tiles.set(key,objects);
  }

  unload(key){
    for(const object of this.tiles.get(key)) object.destroy();
    this.tiles.delete(key);
    this.scene.textures.remove('land-'+key);
  }

  animate(camera,clock){
    this.sync(camera);
    if(clock<this.flutterAt) return;
    this.flutterAt=clock+75;
    const paint=this.flutter;
    paint.clear();
    for(const [i,[anchorX,anchorY]] of butterflies.entries()){
      const phase=clock/(710+i%3*95)+i*1.9;
      const x=anchorX+Math.cos(phase)*23,y=anchorY+Math.sin(phase*1.4)*12;
      if(x<camera.scrollX-20 || x>camera.scrollX+camera.width+20 || y<camera.scrollY-20 || y>camera.scrollY+camera.height+20) continue;
      const wing=2.6+Math.abs(Math.sin(clock/84+i))*4;
      paint.fillStyle([0xf6aaac,0xf2ce78,0xb69ae8][i%3],.9).fillEllipse(x-wing*.5,y-1,wing,7).fillEllipse(x+wing*.5,y+1,wing,7);
      paint.fillStyle(0x775c7b,.75).fillEllipse(x,y,2,5);
    }
  }
}
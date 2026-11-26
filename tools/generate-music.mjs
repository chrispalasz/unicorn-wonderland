import { writeFile } from 'node:fs/promises';

const rate=12000;
const beat=60/112;
const length=Math.round(rate*beat*32);
const mix=new Float32Array(length);
const melody=[
  [0,72],[1,76],[2,79],[3.25,81],[4,79],[5.5,76],[6.5,74],[7.25,71],
  [8,72],[9,76],[10,81],[11,79],[12,77],[13.25,76],[14,72],[15.25,74],
  [16,76],[17,79],[18,84],[19.25,83],[20,79],[21.5,76],[22.5,74],[23.25,71],
  [24,72],[25,77],[26,81],[27.25,79],[28,76],[29,74],[30,72]
];
const chords=[[48,55,64],[47,55,62],[45,52,60],[41,53,60],[48,55,64],[47,55,62],[41,53,60],[43,55,62]];
const tau=Math.PI*2;
function note(midi,at,beats,volume,profile){
  const start=Math.round(at*beat*rate), seconds=beats*beat;
  const frequency=440*2**((midi-69)/12);
  for(let n=0;n<seconds*rate;n++){
    const time=n/rate, phase=tau*frequency*time;
    const envelope=Math.min(1,time/.035)*Math.min(1,(seconds-time)/.12)*Math.exp(-time*(profile==='lead'?3.3:2.25));
    const signal=profile==='lead'
      ? Math.sin(phase)+.17*Math.sin(2*phase)*Math.exp(-time*7)+.10*Math.sin(3*phase)*Math.exp(-time*13)
      : Math.sin(phase)+.16*Math.sin(2*phase);
    mix[(start+n)%length]+=signal*envelope*volume;
  }
}
for(const [beatNumber,midi] of melody) note(midi,beatNumber,.86,.145,'lead');
for(const [bar,[bass,fifth,third]] of chords.entries()){
  const at=bar*4;
  note(bass,at,1.7,.17,'chord');
  note(fifth,at+.65,1.25,.092,'chord');
  note(third,at+1.4,1.4,.075,'chord');
  note(bass+12,at+2.4,1.35,.10,'chord');
  note(fifth,at+3.15,.65,.071,'chord');
}
const output=Buffer.alloc(44+length*2);
output.write('RIFF',0);output.writeUInt32LE(output.length-8,4);output.write('WAVEfmt ',8);
output.writeUInt32LE(16,16);output.writeUInt16LE(1,20);output.writeUInt16LE(1,22);
output.writeUInt32LE(rate,24);output.writeUInt32LE(rate*2,28);output.writeUInt16LE(2,32);output.writeUInt16LE(16,34);
output.write('data',36);output.writeUInt32LE(length*2,40);
for(let i=0;i<length;i++) output.writeInt16LE(Math.round(Math.max(-1,Math.min(1,mix[i]))*32767),44+i*2);
await writeFile(new URL('../assets/meadow-music.wav',import.meta.url),output);
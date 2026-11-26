import { copyFile,cp,mkdir,readFile,readdir,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const output=process.argv.includes('--art-preview') ? 'dist-art' : 'out';
const files=['index.html','style.css','config.js','navigation.js','game.js','art.js','walking.js','characters.js',
  'flowers.js','dinosaurs.js','audio.js','snacks.js','landscape.js','world-layout.js','farewell.js','scoreboard.js','offline.js','site.webmanifest'];

await mkdir(output,{recursive:true});
for(const file of files) await copyFile(file,output+'/'+file);
await copyFile('node_modules/phaser/dist/phaser.min.js',output+'/phaser.min.js');
await copyFile('node_modules/phaser/LICENSE.md',output+'/phaser-LICENSE.md');
await cp('assets',output+'/assets',{recursive:true});

const assets=(await readdir('assets')).filter(file=>/\.(png|wav)$/i.test(file)).map(file=>'assets/'+file);
const precache=['./',...files.filter(file=>file!=='index.html'),'phaser.min.js',...assets];
const worker=await readFile('service-worker.js','utf8');
const digest=createHash('sha256').update(worker);
for(const path of precache) digest.update(path).update(await readFile(output+'/'+(path==='./'?'index.html':path)));
const version=digest.digest('hex').slice(0,16);
await writeFile(output+'/sw.js','const version = '+JSON.stringify(version)+';\nconst precache = '+JSON.stringify(precache)+';\n'+worker);
console.log(output+' 路 '+version+' 路 '+precache.length+' offline files');
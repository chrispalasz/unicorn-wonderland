import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
const port = Number(process.env.PORT ?? 4173);
const host = process.env.BLOOM_BIND ?? '0.0.0.0';
const output=process.argv.includes('--art-preview') ? 'dist-art' : 'out';
const types = {webmanifest:'application/manifest+json; charset=utf-8',wav:'audio/wav',txt:'text/plain; charset=utf-8',png:'image/png',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',md:'text/plain; charset=utf-8'};
createServer(async (request,response)=>{
  const path = new URL(request.url,'http://localhost').pathname;
  const file = path === '/' ? 'index.html' : path.slice(1);
  if(!/^(?:assets\/)?[a-z\d_-]+\.[a-z\d.]+$/.test(file) || !types[file.split('.').at(-1)] || file.includes('..')) { response.writeHead(404).end(); return; }
  try {
    const body = await readFile(new URL('./'+output+'/'+file,import.meta.url));
    response.writeHead(200,{'Content-Type':types[file.split('.').at(-1)]}).end(body);
  } catch { response.writeHead(404).end(); }
}).listen(port,host,()=>{
  console.log('Local http://localhost:'+port);
  if(host==='127.0.0.1') return;
  for(const addresses of Object.values(networkInterfaces())) {
    for(const address of addresses ?? []) {
      if(address.family==='IPv4' && !address.internal) console.log('Same Wi-Fi http://'+address.address+':'+port);
    }
  }
});
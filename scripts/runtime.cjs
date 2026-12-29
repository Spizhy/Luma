// Optional fallback for networks where Electron's Node downloader stalls.
const fs=require('node:fs');const path=require('node:path');const {spawn}=require('node:child_process');const crypto=require('node:crypto');
const version=require('electron/package.json').version;
const filename=`electron-v${version}-win32-x64.zip`;
const url=`https://github.com/electron/electron/releases/download/v${version}/${filename}`;
function run(args){return new Promise((resolve,reject)=>{const p=spawn('curl.exe',args,{windowsHide:true,stdio:['ignore','pipe','inherit']});let out='';p.stdout.on('data',b=>out+=b);p.on('error',reject);p.on('exit',code=>code===0?resolve(out):reject(Error('curl exit '+code)));});}
(async()=>{
 const head=await run(['-I','-L','-sS','--fail',url]);const size=Number([...head.matchAll(/content-length:\s*(\d+)/gi)].at(-1)?.[1]);if(!size)throw Error('Missing size');
 const dir=path.resolve('artifacts/runtime');fs.mkdirSync(dir,{recursive:true});const chunk=1024*1024,count=Math.ceil(size/chunk);let next=0,done=0;
 await Promise.all(Array.from({length:8},async()=>{while(next<count){const i=next++,from=i*chunk,to=Math.min(size-1,from+chunk-1),part=path.join(dir,`${i}.part`);await run(['-L','-sS','--fail','--retry','2','--max-time','90','--range',`${from}-${to}`,url,'-o',part]);if(fs.statSync(part).size!==to-from+1)throw Error('Invalid range '+i);if(++done%20===0)console.log(`Downloaded ${done}/${count}`);}}));
 const archive=Buffer.concat(Array.from({length:count},(_,i)=>fs.readFileSync(path.join(dir,`${i}.part`))));
 const expected=require('electron/checksums.json')[filename];if(crypto.createHash('sha256').update(archive).digest('hex')!==expected)throw Error('Checksum mismatch');
 const zip=path.join(dir,filename);fs.writeFileSync(zip,archive);
 await require('@electron-internal/extract-zip').extract(zip,{dir:path.resolve('node_modules/electron/dist')});
 fs.writeFileSync('node_modules/electron/path.txt','electron.exe');console.log('Verified Electron runtime ready');
})().catch(e=>{console.error(e);process.exitCode=1;});

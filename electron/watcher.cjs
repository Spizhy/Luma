const fs=require('node:fs/promises');
const path=require('node:path');
const chokidar=require('chokidar');
const {parse}=require('./parser.cjs');
class Watcher {
  constructor(root,onEvent,onHealth){this.root=root;this.onEvent=onEvent;this.onHealth=onHealth;this.files=new Map();this.initial=[];this.ready=false;this.closed=false;}
  async start(){
    // Watch nearest existing ancestor, so a missing .codex/sessions can appear later.
    let parent=this.root;while(true){try{await fs.access(parent);break;}catch{const up=path.dirname(parent);if(up===parent)throw Error('Нет доступной папки');parent=up;}}
    this.onHealth(await fs.access(this.root).then(()=>null,()=> 'Ожидание папки .codex/sessions'));
    this.watcher=chokidar.watch(parent,{ignoreInitial:false,usePolling:false,ignored:(p,st)=>{p=path.resolve(p);const rel=path.relative(this.root,p);const ancestor=this.root===p || this.root.startsWith(p+path.sep);if(ancestor)return false;if(rel.startsWith('..') || path.isAbsolute(rel))return true;return !!st?.isFile() && !/^rollout-.*\.jsonl$/.test(path.basename(p));}});
    this.watcher.on('add',(p,st)=>{if(!this.valid(p))return;if(!this.ready)this.initial.push({p,time:st?.mtimeMs||0});else this.queue(p,false);});
    this.watcher.on('change',p=>{if(this.valid(p))this.queue(p,false);});
    this.watcher.on('unlink',p=>this.files.delete(p));
    this.watcher.on('error',e=>this.onHealth('Ошибка наблюдения: '+e.message));
    this.watcher.on('ready',async()=>{for(const {p} of this.initial.sort((a,b)=>b.time-a.time).slice(0,30)) await this.queue(p,true);this.initial=[];this.ready=true;});
  }
  valid(p){return p.startsWith(this.root+path.sep) && /^rollout-.*\.jsonl$/.test(path.basename(p));}
  queue(p,historical){let f=this.files.get(p);if(!f){f={offset:0,tail:Buffer.alloc(0),chain:Promise.resolve(),ino:null};this.files.set(p,f);}f.chain=f.chain.then(()=>this.read(p,f,historical)).catch(e=>{if(e.code!=='ENOENT')this.onHealth('Не удалось прочитать журнал: '+e.message);});return f.chain;}
  async read(p,f,historical){
    if(this.closed)return;
    const handle=await fs.open(p,'r');try{
      const st=await handle.stat();if(st.size<f.offset || (f.ino!==null && st.ino!==f.ino)){f.offset=0;f.tail=Buffer.alloc(0);}f.ino=st.ino;
      if(historical && f.offset===0 && st.size>4*1024*1024){
        const head=Buffer.alloc(64*1024);const {bytesRead}=await handle.read(head,0,head.length,0);const end=head.subarray(0,bytesRead).indexOf(10);
        if(end!==-1){const meta=parse(head.subarray(0,end).toString('utf8'));if(meta?.type==='meta')this.onEvent(p,meta,true);}
        f.offset=st.size-4*1024*1024;f.skip=true;
      }
      while(f.offset<st.size){const b=Buffer.alloc(Math.min(256*1024,st.size-f.offset));const {bytesRead}=await handle.read(b,0,b.length,f.offset);if(!bytesRead)break;f.offset+=bytesRead;
        const joined=Buffer.concat([f.tail,b.subarray(0,bytesRead)]);let start=0,end;
        while((end=joined.indexOf(10,start))!==-1){if(f.skip)f.skip=false;else {const event=parse(joined.subarray(start,end).toString('utf8'));if(event)this.onEvent(p,event,historical);}start=end+1;}
        f.tail=joined.subarray(start);if(f.tail.length>8*1024*1024){f.tail=Buffer.alloc(0);f.skip=true;}
      }
      this.onHealth(null);
    }finally{await handle.close();}
  }
  async close(){this.closed=true;await this.watcher?.close();}
}
module.exports={Watcher};


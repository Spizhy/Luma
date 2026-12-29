class State {
  sessions=new Map(); limits=null; limitsAt=0;
  apply(file,e,historical=false) {
    if(!e) return;
    let s=this.sessions.get(file);
    if(!s) {s={id:file,project:'Codex',status:'idle',at:0,started:0,steps:[],label:'Ожидание Codex'};this.sessions.set(file,s);}
    if(e.type==='meta') {s.id=e.id || file;s.project=e.project;return;}
    if(e.type==='limits') {if(e.limits && (!e.limits.limit_id || e.limits.limit_id==='codex') && e.at>=this.limitsAt){this.limits=e.limits;this.limitsAt=e.at;}return;}
    // Late tool events can arrive after task_complete. Only a new turn reopens it.
    if(s.ended && s.started<=s.ended && ['step','result'].includes(e.type))return;
    if(e.type==='done' && e.answer?.trim())s.lastAnswer=e.answer;
    if(e.type==='done' && s.status==='done')return;
    s.at=e.at;
    if(e.type==='start'){s.status='working';s.started=e.at;s.ended=0;s.label='Думает…';}
    if(['done','error','approval'].includes(e.type)){s.status=e.type;s.label=e.label;if(e.type!=='approval')s.ended=e.at;}
    if(e.type==='step') {
      if(s.status!=='working'){s.status='working';s.started=e.at;}
      s.label=e.label;
      const old=s.steps.find(x=>e.id && x.id===e.id);
      if(old) Object.assign(old,e); else s.steps.push({...e});
      s.steps=s.steps.slice(-60);
    }
    if(e.type==='result') {const step=s.steps.find(x=>e.id && x.id===e.id);if(step){step.done=true;step.duration=Math.max(0,e.at-step.at);}}
    if(this.sessions.size>100){const oldest=[...this.sessions.entries()].sort((a,b)=>a[1].at-b[1].at)[0];this.sessions.delete(oldest[0]);}
    return !historical && ['done','error','approval'].includes(e.type) ? {status:e.type,label:e.label,project:s.project} : null;
  }
  snapshot(now=Date.now()) {
    const sessions=[...this.sessions.values()].map(s=>({...s,status:s.status==='done' && now-s.at>6500?'idle':s.status==='working' && now-s.at>30*60e3?'idle':s.status}));
    sessions.sort((a,b)=>(b.started || b.at)-(a.started || a.at));
    return {sessions:sessions.slice(0,3),limits:this.limits,limitsAt:this.limitsAt};
  }
}
module.exports={State};



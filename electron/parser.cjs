const short = v => String(v ?? '').replace(/\s+/g,' ').slice(0,180);
function classify(name, args) {
  const text = typeof args === 'string' ? args : JSON.stringify(args ?? {});
  let a; try { a=JSON.parse(text); } catch { a={cmd:text}; }
  const cmd = a.cmd || a.command || a.path || a.file_path || '';
  if (/patch|edit|write/i.test(name)) return {kind:'write',label:'Редактирует ' + short(a.path || a.file_path || name)};
  if (/search|find|browse|web/i.test(name) || /^(rg|grep)\s/.test(cmd)) return {kind:'search',label:'Поиск: '+short(a.query || cmd || name)};
  if (/read|view/i.test(name) || /^(cat|Get-Content|type)\s/.test(cmd)) return {kind:'read',label:'Читает '+short(cmd || name)};
  return {kind:'command',label:'Команда: '+short(cmd || name)};
}
function parseUnsafe(line) {
  let e; try { e=JSON.parse(line); } catch { return null; }
  if(!e || typeof e !== 'object')return null;
  const p=e.payload; if (!p || typeof p !== 'object') return null;
  const at=Date.parse(e.timestamp); if (!Number.isFinite(at)) return null;
  const base={at};
  if(e.type==='session_meta') return {...base,type:'meta',id:p.id,project:short(p.cwd?.split(/[\\/]/).filter(Boolean).pop() || 'Codex'),cwd:p.cwd};
  if(e.type==='event_msg') {
    if(p.type==='token_count') return {...base,type:'limits',limits:p.rate_limits};
    if(p.type==='task_started') return {...base,type:'start'};
    if(p.type==='task_complete') return {...base,type:'done',answer:typeof p.last_agent_message==='string'?p.last_agent_message.slice(0,24000):undefined,label:short(p.last_agent_message || 'Задача завершена')};
    if(p.type==='turn_aborted') return {...base,type:'error',label:'Ход прерван'};
    if(p.type==='error') return {...base,type:'error',label:short(p.message || 'Ошибка Codex')};
    if(/approval_request|request_approval/.test(p.type)) return {...base,type:'approval',label:'Требуется подтверждение в Codex'};
    if(p.type==='item_completed' || p.type==='item_started') {
      const i=p.item || {}, done=p.type==='item_completed';
      const duration=Number.isFinite(p.completed_at_ms) && Number.isFinite(p.started_at_ms) ? Math.max(0,p.completed_at_ms-p.started_at_ms) : undefined;
      let action;
            if(done && i.type==='AgentMessage' && i.phase==='final_answer'){
        const answer=i.content?.filter(c=>c.type==='Text').map(c=>c.text).join('\n').slice(0,24000);
        return {...base,type:'done',answer,label:short(answer || 'Задача завершена')};
      }
      if(i.type==='Reasoning') action={kind:'thought',label:'Думает…'};
      if(i.type==='CommandExecution') action=classify('command',{cmd:Array.isArray(i.command)?i.command.at(-1):i.command});
      if(i.type==='FileChange') action={kind:'write',label:'Изменяет файлы: '+short(Object.keys(i.changes || {}).join(', '))};
      if(i.type==='Extension') action=classify(i.kind || 'tool',{query:i.query});
      if(i.type==='AgentMessage' && i.phase==='commentary') action={kind:'message',label:short(i.content?.filter(c=>c.type==='Text').map(c=>c.text).join(' '))};
      if(action) return {...base,type:'step',id:i.id,...action,done,duration,failed:i.status==='failed' || (typeof i.exit_code==='number' && i.exit_code!==0)};
    }
  }
  if(e.type==='response_item') {
    if(p.type==='message' && p.role==='assistant' && p.phase==='final_answer'){
      const answer=Array.isArray(p.content)?p.content.filter(item=>item.type==='output_text').map(item=>item.text).join('\n').slice(0,24000):'';
      return {...base,type:'done',answer,label:short(answer || 'Задача завершена')};
    }
    if(p.type==='function_call' || p.type==='custom_tool_call') return {...base,type:'step',id:p.call_id || p.id,...classify(p.name || '',p.arguments || p.input),done:false};
    if(p.type==='function_call_output' || p.type==='custom_tool_call_output') return {...base,type:'result',id:p.call_id || p.id};
  }
  return null;
}
function parse(line){try{return parseUnsafe(line);}catch{return null;}}
module.exports={parse,classify};




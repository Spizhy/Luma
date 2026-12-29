import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import {Brand,Player,type Track} from './player';
type Step={id?:string;at:number;kind:string;label:string;done:boolean;failed?:boolean;duration?:number};
type Session={id:string;project:string;status:string;at:number;started:number;ended?:number;lastAnswer?:string;label:string;steps:Step[]};
type Limit={used_percent:number;window_minutes:number;resets_at:number};
type Snapshot={sessions:Session[];limits:Record<string,Limit>|null;limitsAt:number;health:string|null;settings:{size:number;position:string;hover:boolean;hideIdle:boolean}};
declare global {interface Window{island:{media:()=>Promise<Track|null>;mediaCommand:(value:string)=>void;get:()=>Promise<Snapshot>;hit:(v:boolean)=>void;focus:()=>void;menu:()=>void;on:(event:string,fn:(v:any)=>void)=>()=>void}}}
const initial:Snapshot={sessions:[],limits:null,limitsAt:0,health:null,settings:{size:1,position:'top',hover:false,hideIdle:false}};
const symbols:Record<string,string>={read:'▤',write:'↗',command:'›_',search:'⌕',thought:'◌',message:'≡'};
function duration(ms:number){if(ms>0&&ms<1000)return '<1 с';const s=Math.max(0,Math.floor(ms/1000));return s<60?`${s} с`:`${Math.floor(s/60)} м ${s%60} с`;}
function resetTime(timestamp:number,now:number){const m=Math.ceil((timestamp*1000-now)/60000);if(m<=0)return 'ожидаем обновления';if(m<60)return `${m} мин`;if(m<1440)return `${Math.floor(m/60)} ч ${m%60} мин`;return `${Math.floor(m/1440)} д ${Math.floor(m%1440/60)} ч`;}
function Meter({minutes,title,data,now}:{minutes:number;title:string;data:Snapshot;now:number}){
 const value=Object.values(data.limits || {}).find((v:any)=>v && v.window_minutes===minutes && typeof v.used_percent==='number' && Number.isFinite(v.used_percent) && Number.isFinite(v.resets_at));
 const expired=value && value.resets_at*1000<=now;
 const percent=value&&!expired?Math.round((100-Math.max(0,Math.min(100,value.used_percent)))*10)/10:null;
 return <div className="meter" title={value?`Использовано ${value.used_percent}%. Запись: ${new Date(data.limitsAt).toLocaleString('ru-RU')}`:''}><div className="meter-label"><span>{title}</span><strong>{percent===null?'нет данных':`${percent}% осталось`}</strong></div><div className="track" role="progressbar" aria-label={`${title}: остаток`} aria-valuenow={percent??undefined} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${percent??0}%`,background:'#ffffff'}}/></div><small>{expired?'Ожидаем обновления Codex':value?`Сброс: ${resetTime(value.resets_at,now)}`:'Ожидание данных Codex'}</small></div>;
}
function App(){
 const [data,setData]=useState(initial),[expanded,setExpanded]=useState(false),[selected,setSelected]=useState<string|null>(null),[now,setNow]=useState(Date.now());
 const [musicOpen,setMusicOpen]=useState(false);
 const capsule=useRef<HTMLElement>(null),hoverTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const active=data.sessions[0],session=data.sessions.find(s=>s.id===selected)||active;
 const status=active?.status || 'idle',idle=status==='idle';
 useEffect(()=>{window.island.get().then(setData);return window.island.on('state',setData);},[]);
 useEffect(()=>{const a=window.island.on('expand',()=>{setMusicOpen(false);setExpanded(true);window.island.focus();});const b=window.island.on('collapse',()=>{setExpanded(false);setMusicOpen(false);});return ()=>{a();b();};},[]);
 useEffect(()=>{if(!expanded)return;setNow(Date.now());const t=setInterval(()=>setNow(Date.now()),1000);return ()=>clearInterval(t);},[expanded]);
 useEffect(()=>{let hit=false;const move=(e:PointerEvent)=>{const next=(e.target instanceof Element && e.target.hasPointerCapture(e.pointerId))||!!document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-island-hit]');if(next!==hit){hit=next;window.island.hit(hit);}};const leave=()=>{hit=false;window.island.hit(false);};window.addEventListener('pointermove',move);document.addEventListener('mouseleave',leave);return ()=>{window.removeEventListener('pointermove',move);document.removeEventListener('mouseleave',leave);};},[]);


 const open=()=>{setMusicOpen(false);setExpanded(v=>!v);window.island.focus();};
 return <main className={`${data.settings.position.startsWith('bottom')?'bottom':''} ${data.settings.position.endsWith('-left')?'left':data.settings.position.endsWith('-right')?'right':''}`} style={{'--scale':data.settings.size} as React.CSSProperties} onKeyDown={e=>{if(e.key==='Escape')setMusicOpen(false);}}><div className="island-pair">
 <section data-island-hit ref={capsule} className={`island ${status} ${expanded?'expanded':''} ${(idle||musicOpen)&&!expanded?'idle':''} ${''}`} onPointerEnter={()=>{if(data.settings.hover)hoverTimer.current=setTimeout(()=>{if(!musicOpen){setExpanded(true);window.island.focus();}},350);}} onPointerLeave={()=>{if(hoverTimer.current)clearTimeout(hoverTimer.current);}} onKeyDown={e=>{if(e.key==='Escape')setExpanded(false);}}>
 <button className="summary" aria-expanded={expanded} aria-label={expanded?'Свернуть Codex Island':'Раскрыть Codex Island'} onClick={open}>
 <span className="indicator" aria-hidden="true">{(idle||musicOpen)&&!expanded?<Brand/>:status==='done'?<svg viewBox="0 0 24 24"><path d="m5 12 4 4 10-10"/></svg>:status==='error'?'!':status==='approval'?'?':<span/>}</span>
 <span className="summary-text">{expanded?<><b>Codex</b><span className="live">{status==='working'?'В РАБОТЕ':status==='done'?'ГОТОВО':status==='idle'?'ОЖИДАНИЕ':status==='error'?'ОШИБКА':'ПОДТВЕРЖДЕНИЕ'}</span></>:<span>{active?.label || 'Codex'}</span>}</span><span className="chevron">{expanded?'−':'⌄'}</span>
 </button>
 <div className="detail-wrap" aria-hidden={!expanded} inert={!expanded}><div className="details">
 <div className="project"><div><small>ТЕКУЩАЯ СЕССИЯ</small><h1>{session?.project || 'Ожидание Codex'}</h1></div><span className="elapsed">{session?.started?duration((session.status==='working'?now:session.ended || session.at)-session.started):'—'}</span></div>
 {data.health&&<p className="health" role="status">{data.health}</p>}
 {data.sessions.length>1&&<nav aria-label="Последние три чата">{data.sessions.map(s=><button key={s.id} className={s.id===session?.id?'selected':''} onClick={()=>setSelected(s.id)} title={`${s.project} · ${new Date(s.started || s.at).toLocaleString('ru-RU')}`}>{s.status==='working'?'● ':''}{s.project}<small>{new Date(s.started || s.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</small></button>)}</nav>}
 <div className="feed" aria-label="Последний ответ и действия">{session?.lastAnswer&&<article className="last-answer"><h2>Последний ответ</h2><p>{session.lastAnswer}</p></article>}{session?.steps.length?session.steps.slice(-30).reverse().map((step,i)=><div className={`step ${step.failed?'failed':''}`} key={`${step.id || step.at}-${i}`}><span className="step-icon">{symbols[step.kind] || '·'}</span><div><p title={step.label}>{step.label}</p><small>{new Date(step.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}{step.failed?' · ошибка команды':''}</small></div><span className="step-time">{step.duration!==undefined?duration(step.duration):step.done?'✓':'…'}</span></div>):<div className="empty">Действия появятся здесь,<br/>когда Codex начнёт работу.</div>}</div>
 <div className="limits-heading"><small>ЛИМИТЫ CODEX</small><span title={data.limitsAt?new Date(data.limitsAt).toLocaleString('ru-RU'):''}>{data.limitsAt?'из журнала':'нет данных'}</span></div>
 <div className="limits"><Meter minutes={300} title="5 часов" data={data} now={now}/><Meter minutes={10080} title="Неделя" data={data} now={now}/></div>
 <footer><span><i/> Локальные журналы · без отправки данных</span><button aria-label="Настройки" title="Настройки в трее" onClick={()=>window.island.menu()}>⚙</button></footer>
 </div></div>
 </section><Player idle={idle&&!expanded} open={musicOpen} onOpen={()=>{setExpanded(false);setMusicOpen(v=>!v);window.island.focus();}}/></div></main>;
}
createRoot(document.getElementById('root')!).render(<App/>);





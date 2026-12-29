import React,{useEffect,useRef,useState} from 'react';
export type Track={title:string;artist:string;cover:string|null;playing:boolean;position:number;duration:number;at:number;next:boolean;previous:boolean;toggle:boolean;seek:boolean};
export function Brand({music=false}:{music?:boolean}){
 return music?<img className="yandex-mark" src="./yandex-music.svg" alt="Яндекс Музыка"/>:<img className="chat-mark" src="./codex.svg" alt="Codex"/>;
}
const stamp=(ms:number)=>{const s=Math.floor(Math.max(0,ms)/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
function PauseIcon(){
 return <svg className="pause-icon" viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="3" width="4" height="14" rx="1"/><rect x="12" y="3" width="4" height="14" rx="1"/></svg>;
}
function NextIcon({previous=false}:{previous?:boolean}){
 return <svg className="next-icon" viewBox="0 0 20 20" aria-hidden="true"><path d={previous?"m13 4-6 6 6 6":"m7 4 6 6-6 6"} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}
export function Player({open,onOpen,idle}:{open:boolean;onOpen:()=>void;idle:boolean}){
 const [track,setTrack]=useState<Track|null>(null);
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{window.island.media().then(setTrack);return window.island.on('media',setTrack);},[]);
 useEffect(()=>{if(!open||!track?.playing)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),100);return ()=>clearInterval(timer);},[open,track?.playing]);
 const [keepControls,setKeepControls]=useState(false);
 const compact=idle&&!open&&!!track&&(track.playing||keepControls);
 useEffect(()=>{if(!track)setKeepControls(false);},[track]);
 const cover=(open||compact||track?.playing)?track?.cover:null;
 const prior=useRef<{key:string;cover:string}|null>(null);
 const [flip,setFlip]=useState<{from:string;to:string;id:number}|null>(null);
 const key=track?JSON.stringify([track.title,track.artist]):'';
 useEffect(()=>{
   const old=prior.current;
   prior.current=cover?{key,cover}:null;
   if(old&&cover&&key!==old.key)setFlip({from:old.cover,to:cover,id:Date.now()});
   else setFlip(null);
 },[key,cover]);
 const duration=track?.duration||0;
 const elapsed=track?.playing&&track.at>0?Math.max(0,now-track.at):0;
 const actualPosition=Math.min(duration,Math.max(0,(track?.position||0)+elapsed));
 const [draft,setDraft]=useState<number|null>(null);
 const [pending,setPending]=useState<{target:number;at:number;previous:number}|null>(null);
 const pointer=useRef<number|null>(null);
 const draftValue=useRef<number|null>(null);

 useEffect(()=>{setDraft(null);setPending(null);pointer.current=null;draftValue.current=null;},[key,open]);
 useEffect(()=>{
   if(!pending)return;
   if(track && (track.at>pending.previous || Math.abs(track.position-pending.target)<300)){
     setPending(null);
     return;
   }
   const timeout=setTimeout(()=>setPending(null),2500);
   return ()=>clearTimeout(timeout);
 },[pending,track]);
 const position=draft ?? (pending
   ? Math.min(duration,pending.target+(track?.playing?Math.max(0,now-pending.at):0))
   : actualPosition);
 function seek(value:number){
   const target=Math.round(Math.max(0,Math.min(duration,value)));
   setPending({target,at:Date.now(),previous:track?.at||0});
   window.island.mediaCommand('seek:'+target);
 }
 function finishSeek(commit:boolean){
   if(pointer.current===null)return;
   const value=draftValue.current;
   pointer.current=null;
   draftValue.current=null;
   setDraft(null);
   if(commit&&value!==null)seek(value);
 }

 const send=(command:string)=>window.island.mediaCommand(command);
 return <section className={`music ${open?'music-open':compact?'music-compact':''}`} data-island-hit aria-label="Музыкальный плеер">
   <div className="music-top"><button className="music-head" aria-expanded={open} aria-label={open?'Свернуть плеер':'Открыть плеер'} onClick={onOpen}>
     <span className="music-cover">{flip?<span key={flip.id} className="cover-flip" onAnimationEnd={()=>setFlip(null)}><img alt="" src={flip.from}/><img alt="" className="cover-back" src={flip.to}/></span>:cover?<img alt="" src={cover}/>:<Brand music/>}</span>
     {open&&<><span className="music-name"><b>{track?.title||'Яндекс Музыка'}</b><small>{track?.artist||'Нет активного трека'}</small></span><span className={`music-wave ${track?.playing?'moving':''}`} aria-hidden="true"><i/><i/><i/><i/></span></>}
   </button>
   {compact&&<div className="music-quick">
     <button aria-label={track?.playing?'Пауза':'Воспроизвести'} disabled={!track?.toggle} onClick={()=>{setKeepControls(true);send('toggle');}}>{track?.playing?<PauseIcon/>:'▶'}</button>
     <button aria-label="Следующий трек" disabled={!track?.next} onClick={()=>send('next')}><NextIcon/></button>
   </div>}</div>
   <div className="music-fold" inert={!open} aria-hidden={!open}><div className="music-body">
    <div className="music-timeline"><span>{duration?stamp(position):'—'}</span><label className={`seek-track ${draft!==null||pending?'seek-direct':''}`}>
      <span className="seek-fill" style={{width:`${duration?position/duration*100:0}%`}}/>
      <input aria-label="Позиция трека" aria-valuetext={stamp(position)} type="range" min="0" max={duration||1} step="any" value={position} disabled={!track?.seek||!duration}
       onPointerDown={event=>{pointer.current=event.pointerId;draftValue.current=Number(event.currentTarget.value);setDraft(draftValue.current);event.currentTarget.setPointerCapture(event.pointerId);}}
       onChange={event=>{const value=Number(event.currentTarget.value);if(pointer.current===null)seek(value);else{draftValue.current=value;setDraft(value);}}}
       onPointerUp={()=>finishSeek(true)} onPointerCancel={()=>finishSeek(false)} onLostPointerCapture={()=>finishSeek(false)}
       onKeyDown={event=>{
         const values:Record<string,number>={ArrowLeft:position-5000,ArrowDown:position-5000,ArrowRight:position+5000,ArrowUp:position+5000,Home:0,End:duration};
         if(Object.hasOwn(values,event.key)){event.preventDefault();seek(values[event.key]);}
       }}/>
     </label><span>{duration?'−'+stamp(duration-position):'—'}</span></div>
    <div className="music-buttons"><button aria-label="Предыдущий трек" disabled={!track?.previous} onClick={()=>send('previous')}><NextIcon previous/></button><button className="music-play" aria-label={track?.playing?'Пауза':'Воспроизвести'} disabled={!track?.toggle} onClick={()=>send('toggle')}>{track?.playing?<PauseIcon/>:'▶'}</button><button aria-label="Следующий трек" disabled={!track?.next} onClick={()=>send('next')}><NextIcon/></button></div>
   </div></div>
 </section>;
}








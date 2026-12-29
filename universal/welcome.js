const el=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const chapters=[
 ['Добро пожаловать в Luma','Следите за работой ИИ и управляйте музыкой прямо с рабочего стола.'],
 ['Задача на виду','Капсула показывает, что делает помощник. Нажмите на неё, чтобы открыть историю действий.'],
 ['Ответ уже здесь','Когда работа закончится, появится галочка. Внутри капсулы можно прочитать и скопировать ответ Codex.'],
 ['Музыка под рукой','Нажмите на обложку, чтобы раскрыть плеер. Когда ИИ свободен, пауза и следующий трек доступны сразу.']
];
let index=0,paused=reduced,provider='codex',timer,operation;
const tabs=chapters.map(([title],i)=>{
 const button=document.createElement('button');
 button.setAttribute('aria-label',title);
 button.onclick=()=>show(i);
 el('steps').append(button);
 return button;
});
function schedule(){
 clearTimeout(timer);
 if(!paused&&!el('tour').hidden)timer=setTimeout(()=>show((index+1)%chapters.length),6200);
}
function show(i){
 index=i;
 el('pair').dataset.mode=i;
 const copy=el('copy');
 copy.querySelector('h1').textContent=chapters[i][0];
 copy.querySelector('p').textContent=chapters[i][1];
 if(!reduced)copy.animate([{opacity:0,transform:'translateY(12px)',filter:'blur(5px)'},{opacity:1,transform:'none',filter:'none'}],{duration:480,easing:'ease-out'});
 tabs.forEach((tab,n)=>{tab.classList.toggle('active',n===i);tab.setAttribute('aria-pressed',String(n===i));});
 el('next').textContent=i===3?'Настроить　→':'Далее　→';
 el('operation').textContent='Читаю проект';
 clearTimeout(operation);
 if(i===1&&!paused)operation=setTimeout(()=>el('operation').textContent='Проверяю изменения',2900);
 schedule();
}
function pause(){
 document.body.classList.toggle('paused',paused);

 el('pause').setAttribute('aria-label',paused?'Продолжить обзор':'Приостановить обзор');
 if(paused)clearTimeout(operation);
 schedule();
 draw(performance.now());
}
function configure(on){
 el('tour').hidden=on;
 el('settings').hidden=!on;
 if(!reduced)(on?el('settings'):el('tour')).animate([{opacity:0,transform:'translateY(18px) scale(.98)'},{opacity:1,transform:'none'}],{duration:510,easing:'cubic-bezier(.2,.8,.2,1)'});
 if(on){clearTimeout(timer);clearTimeout(operation);el(provider).focus();}
 else{show(0);el('next').focus();draw(performance.now());}
}
el('pause').onclick=()=>{paused=!paused;pause();};
el('skip').onclick=()=>configure(true);
el('back').onclick=()=>configure(false);
el('next').onclick=()=>index===3?configure(true):show(index+1);
document.addEventListener('keydown',event=>{
 if(el('tour').hidden){if(event.key==='Escape')configure(false);return;}
 if(event.key==='ArrowRight')el('next').click();
 if(event.key==='ArrowLeft')show(Math.max(0,index-1));
});
function select(id){
 provider=id;
 const choice=['codex','claude','antigravity'].indexOf(id);
 document.querySelector('nav').style.setProperty('--choice',choice);
 if(!reduced)el('hint').animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:380});
 for(const button of document.querySelectorAll('nav button'))button.setAttribute('aria-pressed',String(button.id===id));
 el('hint').textContent=id==='codex'?'Luma читает локальные журналы Codex.':'Luma добавит обработчики событий в настройки '+el(id).textContent+'. После подключения перезапустите помощника.';
}
for(const button of document.querySelectorAll('nav button'))button.onclick=()=>select(button.id);
select(provider);
const positionSelect=el('position');
positionSelect.hidden=true;
const place=document.createElement('button'),places=document.createElement('div');
place.id='place';
places.id='places';
places.popover='auto';
places.setAttribute('role','menu');
places.setAttribute('aria-label','Положение капсулы');
place.setAttribute('aria-haspopup','menu');
place.setAttribute('aria-controls','places');
place.setAttribute('aria-expanded','false');
positionSelect.after(place);
document.body.append(places);
place.popoverTargetElement=places;
function syncPlace(){
 if(positionSelect.selectedIndex<0)positionSelect.selectedIndex=0;
 place.textContent=positionSelect.selectedOptions[0].text;
 el('preview').dataset.position=positionSelect.value;
 for(const item of places.children)item.setAttribute('aria-checked',String(item.value===positionSelect.value));
}
for(const option of positionSelect.options){
 const item=document.createElement('button');
 item.textContent=option.text;
 item.value=option.value;
 item.tabIndex=-1;
 item.setAttribute('role','menuitemradio');
 item.onclick=()=>{
  positionSelect.value=item.value;
  syncPlace();
  places.hidePopover();
  place.focus();
 };
 places.append(item);
}
syncPlace();
places.onbeforetoggle=e=>place.setAttribute('aria-expanded',String(e.newState==='open'));
places.ontoggle=e=>{
 if(e.newState==='open')places.children[positionSelect.selectedIndex].focus({preventScroll:true});
};
place.onkeydown=e=>{
 if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();places.showPopover();}
};
places.onkeydown=e=>{
 const items=[...places.children],i=items.indexOf(e.target);
 const next={ArrowDown:(i+1)%items.length,ArrowUp:(i+items.length-1)%items.length,Home:0,End:items.length-1}[e.key];
 if(next!==undefined){e.preventDefault();items[next].focus();}
 if(e.key==='Escape'||e.key==='Tab'){
  e.stopPropagation();
  places.hidePopover();
  place.focus();
 }
};
window.welcome.read().then(settings=>{
 for(const id of ['hover','sound','autostart'])el(id).checked=!!settings[id];
 el('position').value=settings.position||'top';syncPlace();
 if(settings.provider){select(settings.provider);configure(true);}
 el('save').disabled=false;
}).catch(()=>el('error').textContent='Не удалось загрузить настройки. Откройте окно повторно.');
el('save').onclick=async()=>{
 el('save').disabled=true;
 el('save').textContent='Запускаем…';
 try{
  if(await window.welcome.save({provider,position:el('position').value,hover:el('hover').checked,sound:el('sound').checked,autostart:el('autostart').checked}))return;
 }catch{}
 el('error').textContent='Не удалось подключиться. Проверьте доступ к настройкам и повторите.';
 el('save').textContent='Повторить';
 el('save').disabled=false;
};
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');

const target={x:0,y:0};
const cursor={x:0,y:0};
let frame,last=0,phase=0;
document.addEventListener('pointermove',event=>{
 const rect=canvas.getBoundingClientRect();
 if(!rect.width)return;
 target.x=Math.max(-1,Math.min(1,(event.clientX-rect.left)*2/rect.width-1));
 target.y=Math.max(-1,Math.min(1,(event.clientY-rect.top)*2/rect.height-1));
});
document.documentElement.onpointerleave=()=>{target.x=target.y=0;};
function draw(now){
 cancelAnimationFrame(frame);
 if(el('tour').hidden)return;
 const moving=!paused&&!reduced;
 if(moving)frame=requestAnimationFrame(draw);
 const dt=moving?Math.min(50,now-last):0;
 last=now;
 phase+=dt*.00038;
 const ease=1-Math.exp(-dt/240);
 cursor.x+=(target.x-cursor.x)*ease;
 cursor.y+=(target.y-cursor.y)*ease;
 const w=canvas.clientWidth,h=canvas.clientHeight,scale=devicePixelRatio;
 if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  ctx.scale(scale,scale);
  ctx.font='10px Consolas, monospace';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillStyle='white';
 }
 ctx.clearRect(0,0,w,h);
 const t=phase;
 const px=(cursor.x+1)*w/2,py=(cursor.y+1)*h/2;
 for(let x=0;x<w;x+=9){
  const u=x/w;
  for(let row=0;row<23;row++){
   const v=row/22;
   const y=h*(.51+.18*Math.sin(7*u+t+v*2.7)+.10*Math.cos(12*u-t*.6-v*3)+(v-.5)*.64);
   const dx=x-px,dy=y-py;
   const force=Math.exp(-(dx*dx+dy*dy)/9000);
   const glow=Math.sin(v*Math.PI)**2*(.55+.45*Math.cos(10*u+v*5+t));
   ctx.globalAlpha=Math.min(.94,.07+glow*.62+force*.6);
   const index=Math.min(8,Math.floor(7*glow+force*5+Math.sin(x+row)**2));
   ctx.fillText('..:;=+*#@'[index],x+dx*force*.45,y+dy*force*.45);
  }
 }
}
window.onresize=()=>draw(performance.now());
show(0);pause();





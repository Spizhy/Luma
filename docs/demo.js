const modes=document.querySelector('.modes');
const pair=document.querySelector('.pair');
const buttons=[...modes.children];
function position(){
 const selected=buttons[Number(pair.dataset.mode)];
 modes.style.setProperty('--x',selected.offsetLeft+'px');
 modes.style.setProperty('--w',selected.offsetWidth+'px');
}
buttons.forEach((b,i)=>b.onclick=()=>{
 pair.dataset.mode=i;
 buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
 position();
});
new ResizeObserver(position).observe(modes);
document.fonts.ready.then(position);
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const motion=document.querySelector('#motion');
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
let w,h,last=0,phase=.6,frame=0,x=-500,y=-500,tx=x,ty=y;
window.addEventListener('pointermove',e=>{
 const rect=canvas.getBoundingClientRect();
 tx=e.clientX;ty=e.clientY-rect.top;
});
document.documentElement.onpointerleave=()=>{tx=ty=-500};
function draw(){
 ctx.clearRect(0,0,w,h);
 const step=w<680?6:9;
 const glyphs='..:;+*#@';
 for(let i=0;i<w;i+=step){
  const u=i/w;
  for(let j=0;j<29;j++){
   const v=j/28;
   const a=phase+u*7.1+v*2.7;
   const top=h*(.51+.18*Math.sin(a)+.11*Math.cos(12*u-phase*.6-v*3)+(v-.5)*.63);
   const dx=i-x,dy=top-y,force=Math.exp(-(dx*dx+dy*dy)/12500);
   const glow=Math.sin(v*Math.PI)**2*(.55+.45*Math.cos(10*u+v*5+phase));
   const brightness=Math.min(1,glow+.7*force);
   ctx.globalAlpha=.09+brightness*.84;
   ctx.fillText(glyphs[Math.floor(6.6*brightness+Math.sin(j*32+i)**2)],i+dx*force*.36,top+dy*force*.36);
  }
 }
}
new ResizeObserver(()=>{
 w=canvas.clientWidth;h=canvas.clientHeight;
 const scale=Math.min(2,devicePixelRatio);
 canvas.width=w*scale;canvas.height=h*scale;
 ctx.scale(scale,scale);ctx.font=(w<680?8:11)+'px Consolas, monospace';ctx.fillStyle='white';
 draw();
}).observe(canvas);
function animate(now){
 frame=requestAnimationFrame(animate);
 const dt=Math.min(60,now-last);
 if(dt<24)return;
 last=now;phase+=dt*.00032;
 const ease=1-Math.exp(-dt/150);
 x+=(tx-x)*ease;y+=(ty-y)*ease;
 draw();
}
function update(){
 cancelAnimationFrame(frame);
 document.body.classList.toggle('paused',paused);
 motion.setAttribute('aria-label',paused?'Включить анимацию':'Остановить анимацию');
 motion.querySelector('path').setAttribute('d',paused?'M5 3L17 10L5 17Z':'M4 3h4v14H4zm8 0h4v14h-4z');
 if(!paused)frame=requestAnimationFrame(animate);
}
motion.onclick=()=>{paused=!paused;update()};
update();

const film=document.querySelector('#film');
const watch=document.querySelector('.watch');
const video=film.querySelector('video');
const errorMessage=film.querySelector('.film-error');
let closing=false;
if(typeof film.showModal==='function'){
 watch.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  film.showModal();
  cancelAnimationFrame(frame);
  document.body.classList.add('paused');
  film.getBoundingClientRect();
  film.classList.add('visible');
  errorMessage.hidden=true;
  if(!video.src||video.error)video.src=watch.href;
  video.play().catch(()=>{ /* Native controls remain available if playback needs a second gesture. */ });
 });
 video.addEventListener('error',()=>{errorMessage.hidden=false});
 const closeFilm=async()=>{
  if(closing||!film.open)return;
  closing=true;
  video.pause();
  film.classList.remove('visible');
  const shell=film.querySelector('.film-shell');
  await Promise.allSettled(shell.getAnimations().map(anim=>anim.finished));
  film.close();
  if(video.readyState)video.currentTime=0;
  closing=false;
  update();
 };
 film.querySelector('button').onclick=closeFilm;
 film.oncancel=event=>{event.preventDefault();closeFilm()};
 film.onclick=event=>{if(event.target===film)closeFilm()};
}

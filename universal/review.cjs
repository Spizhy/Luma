const {chromium}=require('playwright');
const assert=require('assert');
const url=require('url').pathToFileURL(require('path').resolve('artifacts/universal/electron/welcome.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'msedge'});
 try{
 for(const [width,height] of [[960,720],[640,600]]){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:width===640?'reduce':'no-preference'});
 await page.addInitScript(()=>{window.welcome={read:async()=>({}),save:async options=>{window.saved=options;return false;}}});
 await page.goto(url);
 await page.mouse.move(160,220);
 await page.waitForTimeout(900);
 await page.screenshot({path:'artifacts/tour'+width+'.png'});
 await page.keyboard.press('Tab');
 assert(await page.evaluate(()=>document.activeElement.matches(':focus-visible')));
 for(let i=1;i<=3;i++){
 await page.keyboard.press('ArrowRight');
 await page.waitForTimeout(width===640?40:850);
 assert.equal(await page.locator('#pair').getAttribute('data-mode'),String(i));
 }
 await page.screenshot({path:'artifacts/music'+width+'.png'});
 await page.click('#next');
 await page.click('#antigravity');
 await page.screenshot({path:'artifacts/config'+width+'.png'});
 console.log(width,await page.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]));
 await page.click('#place');
 await page.waitForSelector('#places:popover-open');
 await page.waitForTimeout(330);
 await page.screenshot({path:'artifacts/menu'+width+'.png'});
 await page.click('#places button[value="top-left"]',{timeout:2000});
 assert.equal(await page.inputValue('#position'),'top-left');
 await page.focus('#place');
 await page.keyboard.press('Space'); await page.waitForSelector('#places button:focus');
 await page.keyboard.press('ArrowDown');
 await page.keyboard.press('Enter');
 assert.equal(await page.inputValue('#position'),'top-right');
 for(const value of ['top','bottom-right','bottom','bottom-left','top-left','top-right']){
  await page.click('#place');
  await page.click('#places button[value="'+value+'"]');
  if(width===960 && value==='bottom-right'){
   await page.waitForTimeout(100);
   assert(await page.locator('#mini').evaluate(e=>e.getAnimations().some(a=>a.transitionProperty==='transform')));
  }
  await page.waitForTimeout(width===960?600:50);
  const frame=await page.locator('#preview').boundingBox();
  const mini=await page.locator('#mini').boundingBox();
  const dx=mini.x+mini.width/2-frame.x-frame.width/2;
  const dy=mini.y+mini.height/2-frame.y-frame.height/2;
  assert(Math.abs(dx-(value.endsWith('left')?-1:value.endsWith('right')?1:0)*(frame.width/2-35))<1);
  assert(Math.abs(dy-(value.startsWith('bottom')?22:-22))<1);
 }
 await page.click('#save');
 await page.waitForSelector('#error:not(:empty)');
 assert.equal(await page.evaluate(()=>window.saved.position),'top-right');
 assert.equal(await page.evaluate(()=>window.saved.provider),'antigravity');
 await page.click('#back');
 await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});





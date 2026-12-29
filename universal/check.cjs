const {_electron}=require('playwright');
const path=require('path'),fs=require('fs'),assert=require('assert');
(async()=>{
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const profile=fs.mkdtempSync(path.resolve('artifacts/setup-test-'));
 const app=await _electron.launch({executablePath:path.resolve('node_modules/electron/dist/electron.exe'),args:['--user-data-dir='+profile,path.resolve('artifacts/universal')],env});
 try{
 const page=await app.firstWindow();
 page.setDefaultTimeout(6000);
 for(const id of ['claude','antigravity','codex']){
 await page.locator('#'+id).click();
 await page.locator('.demo.running').waitFor();
 assert((await page.locator('.demo').innerText()).includes(await page.locator('#'+id).innerText()));
 }
 console.log('Three providers OK',await page.evaluate(()=>[document.body.scrollHeight,innerHeight]));
 await page.locator('#hover').check();
 await app.evaluate(({app})=>{app.relaunch=()=>{};app.quit=()=>{};});
 await page.locator('#save').click();
 await page.waitForTimeout(300);
 const data=JSON.parse(fs.readFileSync(path.join(profile,'settings.json')));
 assert(data.provider==='codex'&&data.hover);
 console.log('Settings saved');
 }finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
})().catch(e=>{console.error(e);process.exit(1)});

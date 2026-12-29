const {_electron}=require('playwright');const path=require('node:path');const fs=require('node:fs/promises');const os=require('node:os');const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
async function launch(extra={}){const env={...process.env,...extra};delete env.ELECTRON_RUN_AS_NODE;return _electron.launch({executablePath:path.join(root,'node_modules/electron/dist/electron.exe'),args:[root],env,timeout:30000});}
const event=payload=>JSON.stringify({timestamp:new Date().toISOString(),type:'event_msg',payload})+'\n';
(async()=>{
 await fs.mkdir(path.join(root,'artifacts'),{recursive:true});
 const app=await launch();try{
   const page=await app.firstWindow();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.waitForFunction(async()=> (await window.island.get()).sessions.length>0,{timeout:15000});
   await page.locator('.summary').click();await page.waitForTimeout(600);
   await page.screenshot({path:path.join(root,'artifacts/live-expanded.png'),omitBackground:true});
   const actual=await page.evaluate(async()=>{const s=await window.island.get();return {sessions:s.sessions.length,projects:s.sessions.map(x=>x.project),limits:s.limits,health:s.health};});
   assert.ok(actual.sessions>0);assert.equal(actual.health,null);assert.deepEqual(errors,[]);
   const window=await app.evaluate(({BrowserWindow})=>{const w=BrowserWindow.getAllWindows()[0];return {alwaysOnTop:w.isAlwaysOnTop(),bounds:w.getBounds(),resizable:w.isResizable(),webPreferences:w.webContents.getLastWebPreferences()};});
   assert.equal(window.alwaysOnTop,true);assert.equal(window.webPreferences.nodeIntegration,false);assert.equal(window.webPreferences.sandbox,true);
   console.log('Live logs:',JSON.stringify(actual));
 }finally{await app.close();}
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'island-e2e-'));const file=path.join(temp,'rollout-test.jsonl');
 await fs.writeFile(file,JSON.stringify({timestamp:new Date().toISOString(),type:'session_meta',payload:{id:'test',cwd:'C:\\Test project'}})+'\n');
 const fixture=await launch({CODEX_ISLAND_SESSIONS:temp});try{
   const page=await fixture.firstWindow();await page.waitForTimeout(700);
   await fs.appendFile(file,event({type:'task_started'}));await page.locator('.island.working').waitFor();
   await fs.appendFile(file,event({type:'item_completed',started_at_ms:1000,completed_at_ms:2300,item:{type:'CommandExecution',id:'cmd',command:['npm test'],status:'completed',exit_code:0}}));
   await page.locator('.summary').click();await page.getByText('Команда: npm test',{exact:true}).waitFor();
   await fs.appendFile(file,event({type:'token_count',rate_limits:{primary:{used_percent:38,window_minutes:300,resets_at:Math.floor(Date.now()/1000)+3600},secondary:{used_percent:6,window_minutes:10080,resets_at:Math.floor(Date.now()/1000)+86400}}}));
   await page.getByText('62% осталось',{exact:true}).waitFor();
   await fs.appendFile(file,event({type:'task_complete',last_agent_message:'Тестовая задача завершена'}));await page.locator('.island.done').waitFor();
   await page.locator('.summary').click();await page.locator('.island.idle').waitFor({timeout:10000});
   await page.screenshot({path:path.join(root,'artifacts/idle.png'),omitBackground:true});
   const cpu=await fixture.evaluate(async({app})=>{app.getAppMetrics();await new Promise(r=>setTimeout(r,2000));return app.getAppMetrics().map(m=>({type:m.type,cpu:m.cpu.percentCPUUsage,memoryKB:m.memory.workingSetSize}));});
   await fs.appendFile(file,event({type:'approval_request'}));await page.locator('.island.approval').waitFor();
   await fs.appendFile(file,event({type:'error',message:'Тестовая ошибка'}));await page.locator('.island.error').waitFor();
   console.log('E2E: Working, step, limits, Done → Idle, approval, error PASS; idle metrics',JSON.stringify(cpu));
 }finally{await fixture.close();await fs.rm(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});


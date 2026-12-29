const {_electron}=require('playwright');
const path=require('path'),fs=require('fs');
(async()=>{
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const profile=fs.mkdtempSync(path.resolve('artifacts/packaged-test-'));
 const app=await _electron.launch({executablePath:path.resolve('release/AI/win-unpacked/AI Island.exe'),args:['--user-data-dir='+profile],env,timeout:15000});
 try{
 const page=await app.firstWindow();
 await page.locator('#antigravity').click({timeout:5000});
 await page.waitForTimeout(1200);
 await page.screenshot({path:'release/AI/Welcome.png',fullPage:true});
 }finally{await app.close();}
})().catch(e=>{console.error(e);process.exit(1)});

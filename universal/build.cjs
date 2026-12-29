const fs=require('fs'),path=require('path'),esbuild=require('esbuild');
const dir='artifacts/universal';
const read=file=>fs.readFileSync(file,'utf8');
const write=(file,data)=>fs.writeFileSync(dir+'/'+file,data);
fs.mkdirSync(dir+'/dist',{recursive:true});
for(const folder of ['assets','electron'])fs.cpSync(folder,dir+'/'+folder,{recursive:true});
for(const name of ['spotify.svg','soundcloud.svg','welcome.html','welcome.css','welcome.js','welcome-preload.cjs','setup.cjs'])fs.copyFileSync('universal/'+name,dir+'/electron/'+name);
fs.copyFileSync('friends/bridge.ps1',dir+'/electron/bridge.ps1');
const pkg=require('../package.json');
pkg.name='luma';
pkg.version='1.4.4';
pkg.description=pkg.author=pkg.build.productName='Luma';
pkg.build.appId='local.ai.island';
pkg.build.directories.output=process.env.ISLAND_OUT||path.resolve('release/AI');
pkg.build.electronDist=path.resolve('node_modules/electron/dist');
pkg.build.npmRebuild=false;
pkg.build.nsis.oneClick=true;
pkg.build.nsis.runAfterFinish=true;
delete pkg.build.nsis.allowToChangeInstallationDirectory;
write('package.json',JSON.stringify(pkg,null,2));
write('electron/connect.cjs',read('friends/connect.cjs')
 .replace(/const provider=.*?;/,'module.exports=function integration(provider){')
 .replace('module.exports={configure,start};','return {configure,start};}')
 .replace(/dialog.showMessageBox.*?;\s*$/m,'return true;')
 .replace('antigravity-island-desktop','ai-island-desktop')
 .replaceAll('IslandHooks','UniversalIslandHooks')
 .replace('pipe\\island-', 'pipe\\universal-island-'));
write('electron/bridge.ps1',read('friends/bridge.ps1').replace('"island-$Provider','"universal-island-$Provider'));
let main=read('electron/main.cjs')
 .replace('const defaults=',"const setup=require('./setup.cjs');\nconst defaults=")
 .replace('then(start)','then(()=>setup.selected?start():setup.open())')
 .replace('const defaults={','const defaults={provider:setup.selected,brand:setup.brand,')
 .replace("  {label:'Открыть Codex Island'", "  {label:'Настройки и выбор ИИ',click:setup.open},\n  {label:'Открыть Luma'")
 .replace('local.codex.island','local.ai.island')
 .replace('Codex Island · активность Codex','Luma')
 .replace('  const root=process.env', "  if(setup.selected==='codex'){\n  const root=process.env")
 .replace("  for(const event of ['display-added'", "  }else{\n    const integration=require('./connect.cjs')(setup.selected);\n"+read('friends/events.txt').replace("'Codex · '+label","setup.brand+' · '+label").replace("message.project||'Codex'","message.project||setup.brand")+"\n  }\n  for(const event of ['display-added'")
 .replace('()=>win?.showInactive()', '()=>setup.open()');
write('electron/main.cjs',main);
let ui=read('src/app.tsx').replace('<b>Codex</b>','<b>{data.settings.brand}</b>').replace('<Brand/>',"<>{data.settings.provider==='codex'?<Brand/>:data.settings.brand?.[0]}</>")
 .replace('Ожидание Codex\'}</h1>',"Ожидание '+data.settings.brand}</h1>")
 .replace('когда Codex начнёт работу.', 'когда агент начнёт работу.')
 .replace(' <div className="limits-heading">'," {data.settings.provider==='codex'&&<><div className=\"limits-heading\">")
 .replace(' <footer>', ' </>}<footer>').replace('Локальные журналы · без отправки данных','{data.settings.brand} · локально').replaceAll('Codex Island','Luma');
esbuild.buildSync({stdin:{contents:ui,resolveDir:path.resolve('src'),loader:'tsx'},bundle:true,minify:true,outfile:dir+'/dist/app.js'});
write('dist/index.html',read('src/index.html').replaceAll('Codex Island','Luma'));
for(const asset of ['codex.svg','yandex-music.svg'])fs.copyFileSync('src/'+asset,dir+'/dist/'+asset);









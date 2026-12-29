const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert');
const root=fs.mkdtempSync(path.resolve('artifacts/hook-test-'));
os.homedir=()=>root;
process.env.CLAUDE_CONFIG_DIR=path.join(root,'.claude');
require.cache[require.resolve('electron')]={exports:{app:{getPath:()=>root},dialog:{showErrorBox:(_,message)=>{throw Error(message)}}}};
const integration=require('../artifacts/universal/electron/connect.cjs');
for(const id of ['claude','antigravity']){
 const config=path.join(root,id==='claude'?'.claude/settings.json':'.gemini/config/hooks.json');
 fs.mkdirSync(path.dirname(config),{recursive:true});
 fs.writeFileSync(config,'{"original":true}');
 const agent=integration(id);
 assert(agent.configure(true));
 assert(agent.configure(true));
 const data=JSON.parse(fs.readFileSync(config));
 assert((data.hooks||data['ai-island-desktop']).Stop.length===1);
 assert(agent.configure(false));
 assert(JSON.parse(fs.readFileSync(config)).original);
 console.log(id,'OK');
}

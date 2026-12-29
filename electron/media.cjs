const {spawn}=require('node:child_process');
const readline=require('node:readline');
function startMedia(script,update){
  const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script],{windowsHide:true,stdio:['pipe','pipe','ignore']});
  const clear=()=>update(null);
  child.on('error',clear);
  child.on('exit',clear);
  child.stdin.on('error',()=>{});
  readline.createInterface({input:child.stdout}).on('line',line=>{
    try{update(JSON.parse(line));}catch{}
  });
  return {
    command(value){
      if(typeof value==='string' && /^(toggle|next|previous|seek:[0-9]{1,10})$/.test(value) && child.stdin.writable)child.stdin.write(value+'\n');
    },
    close(){child.stdin.end();child.kill();}
  };
}
module.exports={startMedia};

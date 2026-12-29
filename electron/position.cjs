const positions={top:'Сверху по центру',bottom:'Снизу по центру','top-left':'Слева сверху','top-right':'Справа сверху','bottom-left':'Слева снизу','bottom-right':'Справа снизу'};
function bounds(area,size,position){
  const width=Math.min(Math.round(550*size),area.width),height=Math.min(Math.round(600*size),area.height);
  return {x:position.endsWith('-left')?area.x:position.endsWith('-right')?area.x+area.width-width:Math.round(area.x+(area.width-width)/2),y:position.startsWith('bottom')?area.y+area.height-height:area.y,width,height};
}
module.exports={positions,bounds};


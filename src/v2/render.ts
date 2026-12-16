import { BUILDING, BUILDING_NAMES, ERAS, FACTIONS, MAPS, RESOURCE_NAMES, UNIT, UNIT_NAMES, WORLD, type BuildingState, type BuildingType, type Point, type RTSGame, type Team, type UnitState } from './sim'

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n))
const resourceColor={food:'#e9c67a',wood:'#84b787',stone:'#aebbc5',metal:'#8bb5cf',fuel:'#ddaa79'}
const unitGlyph={worker:'◆',infantry:'✦',archer:'➶',cavalry:'♞',cannon:'●',warship:'▲',aircraft:'✈'}
const buildingGlyph:Record<BuildingType,string>={hq:'◆',barracks:'⚔',range:'➶',stable:'♞',forge:'⚙',dock:'⚓',airfield:'✈',house:'⌂',outpost:'▲',tower:'♜'}
const R=(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,color:string)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
const T=(ctx:CanvasRenderingContext2D,v:string,x:number,y:number,size:number,color:string,bold=700)=>{ctx.fillStyle=color;ctx.font=`${bold} ${size}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(v,x,y)}

export class Renderer {
  canvas:HTMLCanvasElement
  ctx:CanvasRenderingContext2D
  width=0
  height=0
  dpr=1
  camera={x:0,y:0,zoom:1}
  hover:Point|null=null
  buildGhost:BuildingType|null=null
  drag: {a:Point;b:Point}|null=null
  private decorations:Array<{x:number;y:number;kind:number;size:number}>=[]
  constructor(canvas:HTMLCanvasElement){this.canvas=canvas;this.ctx=canvas.getContext('2d')!;this.resize();this.center(610,700)
    let seed=934752
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
    for(let i=0;i<300;i++){const x=rand()*WORLD.width,y=rand()*(WORLD.height-25);this.decorations.push({x,y,kind:rand()<.76?0:1,size:4+rand()*10})}
  }
  resize(){this.width=innerWidth;this.height=innerHeight;this.dpr=Math.min(2,devicePixelRatio||1);this.canvas.width=Math.floor(this.width*this.dpr);this.canvas.height=Math.floor(this.height*this.dpr);this.canvas.style.width=`${this.width}px`;this.canvas.style.height=`${this.height}px`;this.clampCamera()}
  center(x:number,y:number){this.camera.x=x-this.width/(2*this.camera.zoom);this.camera.y=y-this.height/(2*this.camera.zoom);this.clampCamera()}
  clampCamera(){const maxX=Math.max(0,WORLD.width-this.width/this.camera.zoom),maxY=Math.max(0,WORLD.height-this.height/this.camera.zoom);this.camera.x=clamp(this.camera.x,0,maxX);this.camera.y=clamp(this.camera.y,0,maxY)}
  pan(dx:number,dy:number){this.camera.x+=dx/this.camera.zoom;this.camera.y+=dy/this.camera.zoom;this.clampCamera()}
  zoomAt(amount:number,x:number,y:number){const p=this.toWorld(x,y);this.camera.zoom=clamp(this.camera.zoom*amount,.65,1.8);this.camera.x=p.x-x/this.camera.zoom;this.camera.y=p.y-y/this.camera.zoom;this.clampCamera()}
  toWorld(x:number,y:number){return{x:this.camera.x+x/this.camera.zoom,y:this.camera.y+y/this.camera.zoom}}
  minimapRect(){return{x:22,y:this.height-405,w:224,h:146}}
  minimapClick(x:number,y:number){const r=this.minimapRect();if(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)return false;this.center((x-r.x)/r.w*WORLD.width,(y-r.y)/r.h*WORLD.height);return true}
  private terrain(time:number,seaY:number){const c=this.ctx
    c.fillStyle='#405e47';c.fillRect(0,0,WORLD.width,WORLD.height)
    for(let y=0;y<seaY;y+=80)for(let x=0;x<WORLD.width;x+=80){const v=(Math.sin(x*.017+y*.02)+Math.sin(x*.037-y*.013))*8;c.fillStyle=v>3?'#4b6c4c':v< -3?'#3a5c45':'#416448';c.fillRect(x,y,80,80)}
    c.fillStyle='#837957';c.beginPath();c.moveTo(0,seaY-75);for(let x=0;x<=WORLD.width;x+=30)c.lineTo(x,seaY-48+Math.sin(x*.012)*21+Math.sin(x*.033)*9);c.lineTo(WORLD.width,seaY+35);c.lineTo(0,seaY+35);c.fill()
    const sea=c.createLinearGradient(0,seaY,0,WORLD.height);sea.addColorStop(0,'#276277');sea.addColorStop(1,'#153e5e');c.fillStyle=sea;c.fillRect(0,seaY+10,WORLD.width,WORLD.height-seaY)
    c.strokeStyle='#ffffff16';c.lineWidth=2;for(let y=seaY+55;y<WORLD.height;y+=52)for(let x=30;x<WORLD.width;x+=120){c.beginPath();const offset=Math.sin(time*1.2+x*.01+y*.03)*10;c.moveTo(x+offset,y);c.quadraticCurveTo(x+36+offset,y-5,x+67+offset,y);c.stroke()}
    c.fillStyle='#695e43';c.beginPath();c.ellipse(1090,410,135,63,-.25,0,Math.PI*2);c.fill()
    c.fillStyle='#8a7b53';c.beginPath();c.ellipse(1090,403,112,46,-.25,0,Math.PI*2);c.fill()
    for(const d of this.decorations){if(d.y>=seaY)continue;c.fillStyle=d.kind===0?'#294d39':'#7a846e';c.beginPath();c.arc(d.x,d.y,d.size,0,Math.PI*2);c.fill();if(d.kind===0){c.fillStyle='#5a8055';c.beginPath();c.arc(d.x-3,d.y-4,d.size*.72,0,Math.PI*2);c.fill()}}
    c.fillStyle='#645b43';c.globalAlpha=.38;c.beginPath();c.moveTo(290,720);c.bezierCurveTo(700,680,700,500,1100,420);c.bezierCurveTo(1500,500,1500,680,1910,720);c.lineWidth=70;c.strokeStyle='#bbab7a';c.stroke();c.globalAlpha=1
  }
  private territories(game:RTSGame,team:Team){const c=this.ctx;for(const b of game.buildings){if(b.progress<1||!['hq','outpost'].includes(b.type))continue;const r=b.type==='hq'?420:320;c.fillStyle=game.isAlly(b.team,team)?'#87d5d008':'#ef8d7e08';c.strokeStyle=game.isAlly(b.team,team)?'#87d5d025':'#ef8d7e25';c.lineWidth=2;c.beginPath();c.arc(b.x,b.y,r,0,Math.PI*2);c.fill();c.stroke()}}
  private resources(game:RTSGame){const c=this.ctx;for(const n of game.nodes){if(n.amount<=0)continue;const col=resourceColor[n.type];c.fillStyle='#182a2880';c.beginPath();c.ellipse(n.x,n.y+12,27,11,0,0,Math.PI*2);c.fill();c.fillStyle=col;c.beginPath();if(n.type==='wood'){c.arc(n.x,n.y,17,0,Math.PI*2)}else if(n.type==='food'){c.ellipse(n.x,n.y,19,14,0,0,Math.PI*2)}else{c.moveTo(n.x,n.y-19);c.lineTo(n.x+20,n.y+10);c.lineTo(n.x-20,n.y+10);c.closePath()}c.fill();c.strokeStyle='#f9ebbe75';c.lineWidth=2;c.stroke();T(c,n.type==='food'?'✿':n.type==='wood'?'♣':n.type==='fuel'?'◉':'◆',n.x,n.y,16,'#1a3435');c.fillStyle='#152d31';c.fillRect(n.x-20,n.y+22,40,4);c.fillStyle=col;c.fillRect(n.x-20,n.y+22,40*n.amount/n.maxAmount,4)}}
  private building(b:BuildingState,game:RTSGame,team:Team){const c=this.ctx,s=BUILDING[b.type],r=s.radius,col=game.isAlly(b.team,team)?FACTIONS[game.factions[b.team]].color:'#e17c6d';c.fillStyle='#16252688';c.beginPath();c.ellipse(b.x,b.y+24,r+12,18,0,0,Math.PI*2);c.fill();R(c,b.x-r,b.y-r*.6,r*2,r*1.35,8,game.isAlly(b.team,team)?'#385c62':'#6a4b48');c.fillStyle=col;c.beginPath();c.moveTo(b.x-r-7,b.y-r*.5);c.lineTo(b.x,b.y-r-17);c.lineTo(b.x+r+7,b.y-r*.5);c.closePath();c.fill();R(c,b.x-r*.55,b.y-3,r*1.1,12,3,'#1d343b');T(c,buildingGlyph[b.type],b.x,b.y+8,24,'#e9e7ce');if(b.progress<1){c.fillStyle='#111e25ad';c.fillRect(b.x-r,b.y-r,r*2,r*2);T(c,`${Math.floor(b.progress*100)}%`,b.x,b.y,15,'#ffdfa3')}
    this.hpBar(b.x,b.y-r-28,r*1.65,b.hp,b.maxHp,game.isAlly(b.team,team)?team:(team===0?1:0),team)
    if(game.selected.has(b.id)){c.strokeStyle='#ffe098';c.lineWidth=2;c.strokeRect(b.x-r-10,b.y-r-28,r*2+20,r*2+40)}
  }
  private hpBar(x:number,y:number,w:number,value:number,max:number,team:Team,perspective:Team=0){const c=this.ctx;R(c,x-w/2,y,w,5,2,'#18272d');R(c,x-w/2,y,w*clamp(value/max,0,1),5,2,team===perspective?'#8fe2b2':'#ec8778')}
  private meleeCue(u:UnitState,game:RTSGame){if(UNIT[u.type].range>50||u.attackTimer<=0)return;const target=game.units.find(v=>v.id===u.targetId)??game.buildings.find(v=>v.id===u.targetId);if(!target)return;const d=Math.hypot(target.x-u.x,target.y-u.y);if(d>UNIT[u.type].range+55)return;const c=this.ctx,angle=Math.atan2(u.y-target.y,u.x-target.x),life=clamp(u.attackTimer/UNIT[u.type].cooldown,0,1);c.save();c.globalAlpha=Math.sin(life*Math.PI)*.85;c.strokeStyle='#fff0b7';c.lineWidth=3;c.beginPath();c.arc(target.x,target.y,15,angle-.8,angle+.8);c.stroke();c.restore()}
  private unit(u:UnitState,game:RTSGame,time:number,team:Team){const c=this.ctx,s=UNIT[u.type],col=FACTIONS[game.factions[u.team]].color,r=u.type==='warship'?24:u.type==='cannon'?19:u.type==='aircraft'?17:u.type==='cavalry'?17:13;const bob=u.type==='aircraft'?Math.sin(time*5+u.id)*4:0;c.fillStyle='#14212488';c.beginPath();c.ellipse(u.x,u.y+12,r+3,7,0,0,Math.PI*2);c.fill();c.save();c.translate(u.x,u.y+bob);if(u.type==='warship'){c.fillStyle=col;c.beginPath();c.moveTo(-r,-7);c.lineTo(r,-7);c.lineTo(r*.6,12);c.lineTo(-r*.6,12);c.closePath();c.fill();R(c,-4,-15,8,12,2,'#e0d3ad')}else if(u.type==='aircraft'){c.fillStyle=col;c.beginPath();c.moveTo(0,-20);c.lineTo(6,-2);c.lineTo(22,5);c.lineTo(18,11);c.lineTo(0,6);c.lineTo(-18,11);c.lineTo(-22,5);c.lineTo(-6,-2);c.closePath();c.fill()}else if(u.type==='cannon'){c.fillStyle='#2a3638';c.beginPath();c.arc(-11,10,7,0,Math.PI*2);c.arc(11,10,7,0,Math.PI*2);c.fill();R(c,-16,-4,32,13,4,col);R(c,4,-10,24,6,2,'#b9bfc1')}else{c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();c.strokeStyle='#faf4d5';c.lineWidth=2;c.stroke();T(c,unitGlyph[u.type],0,1,u.type==='cavalry'?22:17,'#1a3440')}c.restore();if(u.hp<u.maxHp||u.team!==0)this.hpBar(u.x,u.y-r-15,r*2.2,u.hp,u.maxHp,game.isAlly(u.team,team)?team:(team===0?1:0),team);if(game.selected.has(u.id)){c.strokeStyle='#ffe6a4';c.lineWidth=2;c.beginPath();c.ellipse(u.x,u.y,r+8,r+5,0,0,Math.PI*2);c.stroke()}}
  private fx(game:RTSGame){const c=this.ctx;for(const p of game.projectiles){c.fillStyle=p.color;c.beginPath();c.arc(p.x,p.y,p.type==='cannon'||p.type==='warship'?6:3,0,Math.PI*2);c.fill()}for(const e of game.effects){const life=e.time/e.maxTime;c.globalAlpha=life;if(e.type==='damage'){T(c,e.label??'',e.x,e.y-(1-life)*28,e.size,e.color,900)}else{c.strokeStyle=e.color;c.lineWidth=e.type==='blast'?7:3;c.beginPath();c.arc(e.x,e.y,e.size*(1.1-life*.7),0,Math.PI*2);c.stroke()}c.globalAlpha=1}}
  private fog(game:RTSGame,team:Team){const c=this.ctx;c.save();c.fillStyle='rgba(3,9,15,.84)';c.fillRect(0,0,WORLD.width,WORLD.height);c.globalCompositeOperation='destination-out'
    const reveal=(x:number,y:number,r:number)=>{const g=c.createRadialGradient(x,y,r*.55,x,y,r);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.72,'rgba(0,0,0,.96)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
    for(const u of game.units)if(game.isAlly(u.team,team))reveal(u.x,u.y,u.type==='aircraft'?360:u.type==='archer'?260:u.type==='warship'?280:u.type==='worker'?190:220)
    for(const b of game.buildings)if(game.isAlly(b.team,team)&&b.progress>=1)reveal(b.x,b.y,b.type==='hq'?380:b.type==='outpost'?300:b.type==='tower'?260:160)
    c.restore()
  }
  private ghost(game:RTSGame,team:Team){if(!this.buildGhost||!this.hover)return;const c=this.ctx,r=BUILDING[this.buildGhost].radius;const x=this.hover.x,y=this.hover.y;const valid=game.era[team]>=BUILDING[this.buildGhost].era&&y<(this.buildGhost==='dock'?MAPS[game.mapId].seaY+60:MAPS[game.mapId].seaY-45);c.globalAlpha=.55;R(c,x-r,y-r,r*2,r*2,8,valid?'#a5e6c4':'#ff8f84');T(c,buildingGlyph[this.buildGhost],x,y,28,'#12333d');c.globalAlpha=1}
  private selection(){if(!this.drag)return;const c=this.ctx,a=this.drag.a,b=this.drag.b;c.strokeStyle='#ffe2a0';c.lineWidth=2;c.setLineDash([9,5]);c.strokeRect(a.x,a.y,b.x-a.x,b.y-a.y);c.setLineDash([])}
  private mini(game:RTSGame,team:Team){const c=this.ctx,r=this.minimapRect();c.setTransform(this.dpr,0,0,this.dpr,0,0);R(c,r.x-5,r.y-5,r.w+10,r.h+10,11,'#0b1825da');R(c,r.x,r.y,r.w,r.h,5,'#49674e');c.fillStyle='#2b667d';c.fillRect(r.x,r.y+MAPS[game.mapId].seaY/WORLD.height*r.h,r.w,(WORLD.height-MAPS[game.mapId].seaY)/WORLD.height*r.h);for(const b of game.buildings){if(b.team!==team&&!game.isVisible(team,b))continue;c.fillStyle=game.isAlly(b.team,team)?'#8adae4':'#f19582';c.fillRect(r.x+b.x/WORLD.width*r.w-2,r.y+b.y/WORLD.height*r.h-2,5,5)}for(const u of game.units){if(u.team!==team&&!game.isVisible(team,u))continue;c.fillStyle=game.isAlly(u.team,team)?'#9be3de':'#ffb59a';c.fillRect(r.x+u.x/WORLD.width*r.w,r.y+u.y/WORLD.height*r.h,2,2)}c.strokeStyle='#ffffffc5';c.lineWidth=1;c.strokeRect(r.x+this.camera.x/WORLD.width*r.w,r.y+this.camera.y/WORLD.height*r.h,this.width/this.camera.zoom/WORLD.width*r.w,this.height/this.camera.zoom/WORLD.height*r.h);T(c,ERAS[game.era[team]],r.x+r.w/2,r.y-17,12,'#f5dda4')}
  render(game:RTSGame|null,time:number,team:Team=0){const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.fillStyle='#0b1d26';c.fillRect(0,0,this.width,this.height);c.setTransform(this.dpr*this.camera.zoom,0,0,this.dpr*this.camera.zoom,-this.camera.x*this.dpr*this.camera.zoom,-this.camera.y*this.dpr*this.camera.zoom);this.terrain(time,game?MAPS[game.mapId].seaY:WORLD.seaY);if(game){this.territories(game,team);this.resources(game);for(const b of game.buildings)this.building(b,game,team);for(const u of game.units){this.unit(u,game,time,team);this.meleeCue(u,game)}this.fx(game);this.fog(game,team);this.ghost(game,team);this.selection();this.mini(game,team)}else{this.miniEmpty()}}
  private miniEmpty(){const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);T(c,'南海爭霸',this.width/2,this.height/2,55,'#f0ddb6')}
}

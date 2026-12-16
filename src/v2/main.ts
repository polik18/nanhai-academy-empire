import { BUILDING, BUILDING_NAMES, ERAS, ERA_COST, FACTIONS, RESOURCE_NAMES, RTSGame, UNIT, UNIT_NAMES, WORLD, type BuildingType, type Faction, type Point, type Resource, type UnitType } from './sim'
import { Renderer } from './render'
import { GameAudio } from './audio'
import './style.css'

const app=document.querySelector<HTMLDivElement>('#app')!
app.innerHTML=`<div id="game-root">
  <canvas id="world" aria-label="南海爭霸戰場"></canvas>
  <div id="top-hud" class="hud hidden"><div class="mark">◆ <b>南海爭霸</b><small>V2 戰爭試玩</small></div><div id="resource-hud"></div><div class="top-actions"><span id="population">0 / 20</span><button id="sound" title="音效開關">♪</button><button id="fullscreen" title="全螢幕">⛶</button><button id="menu-button" title="選單">☰</button></div></div>
  <div id="bottom-hud" class="hud hidden"><div class="selection-panel"><div class="label">目前選取</div><strong id="selection-name">未選取</strong><small id="selection-detail">左鍵選取 · 右鍵下令</small><div id="selection-bars"></div></div><div class="command-panel"><div class="command-tabs"><button class="tab active" data-tab="build">建造</button><button class="tab" data-tab="train">訓練</button><button class="tab" data-tab="era">時代</button></div><div id="command-grid"></div></div><div class="info-panel"><span class="label">戰況</span><strong id="era-label">開拓紀</strong><small id="time-label">00:00</small><div id="battle-info">建立經濟，發展軍隊，摧毀對手主城。</div></div></div>
  <div id="hint" class="hidden"></div><div id="toast" class="hidden"></div>
  <div id="intro" class="overlay"><div class="intro-panel"><span class="overline">ORIGINAL REAL-TIME STRATEGY</span><h1>南海<span>爭霸</span></h1><p>拓荒、築城、征戰。集結陸海空三軍，奪取資源與領土，摧毀對手主城。</p><div class="faction-heading">選擇你的勢力</div><div id="faction-options"></div><label class="mode-choice">對戰模式<select id="match-size"><option value="2">標準 1v1</option><option value="4">四方混戰（你＋3 AI）</option></select></label><div class="intro-actions"><button id="play" class="gold-button">開始戰役 <span>→</span></button><a href="/legacy.html" class="legacy-link">舊版 WebRTC 1v1 原型</a></div><div class="intro-foot">V2 提供 1v1 與四方 AI 混戰；真人多人連線仍在開發。三種族皆可發展陸、海、空軍。</div></div></div>
  <div id="result" class="overlay hidden"><div class="result-card"><span id="result-kicker">戰役結束</span><h2 id="result-title"></h2><p id="result-copy"></p><button id="again" class="gold-button">再戰一局</button></div></div>
  <div id="pause" class="overlay hidden"><div class="pause-card"><h2>戰場選單</h2><p>方向鍵或 W／S／Q／D 移動視角，滑鼠滾輪縮放，左鍵選取或框選，右鍵移動／採集／攻擊。A 全選軍隊，Ctrl+1–4 設編隊，1–4 呼叫編隊。</p><div class="checkpoint-actions"><button id="save-checkpoint" class="gold-button">儲存戰局</button><button id="load-checkpoint" class="gold-button">載入戰局</button></div><button id="resume" class="gold-button">返回戰場</button><a href="/legacy.html">舊版連線原型</a></div></div>
</div>`

const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const renderer=new Renderer(canvas)
const audio=new GameAudio()
let game:RTSGame|null=null
let chosen:Faction='jianguo'
let matchSize=2
let buildMode:BuildingType|null=null
let tab:'build'|'train'|'era'='build'
let dragging:Point|null=null
let lastTime=0,accumulator=0,lastHud=0
let paused=false
let toastUntil=0
const keys=new Set<string>()
const groups:Record<string,number[]>={}

function toast(message:string){const el=document.getElementById('toast')!;el.textContent=message;el.classList.remove('hidden');toastUntil=performance.now()+2800}
function hideToast(t:number){if(t>toastUntil)document.getElementById('toast')!.classList.add('hidden')}
function costText(data:Record<Resource,number>){return (Object.keys(RESOURCE_NAMES) as Resource[]).filter(k=>data[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${data[k]}`).join(' · ')||'免費'}
function icon(type:string){return ({worker:'◆',infantry:'⚔',archer:'➶',cavalry:'♞',cannon:'●',warship:'⚓',aircraft:'✈',barracks:'⚔',range:'➶',stable:'♞',forge:'⚙',dock:'⚓',airfield:'✈',house:'⌂',outpost:'▲',tower:'♜'} as Record<string,string>)[type]||'◆'}

const options=document.getElementById('faction-options')!
for(const [id,f] of Object.entries(FACTIONS) as Array<[Faction,typeof FACTIONS[Faction]]>){const b=document.createElement('button');b.className='faction-choice';b.dataset.faction=id;b.innerHTML=`<span class="faction-sigil" style="--faction:${f.color}">${id==='jianguo'?'盾':id==='guoyu'?'翼':'潮'}</span><span><strong>${f.name}</strong><small>${f.slogan}</small></span><span class="choice-check">✓</span>`;b.addEventListener('click',()=>{chosen=id;options.querySelectorAll<HTMLButtonElement>('button').forEach(v=>v.classList.toggle('active',v.dataset.faction===id))});options.append(b)}
options.querySelector<HTMLButtonElement>('[data-faction=jianguo]')!.classList.add('active')
document.getElementById('match-size')!.addEventListener('change',e=>{matchSize=Number((e.target as HTMLSelectElement).value)})

function start(){game=new RTSGame(chosen,'jianguo',true,matchSize);paused=false;buildMode=null;renderer.buildGhost=null;renderer.center(610,700);document.getElementById('intro')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');audio.unlock().catch(()=>toast('背景音樂無法播放，請檢查音訊檔或瀏覽器設定'));toast('工人採集後須運回主城或前哨；發展軍隊並摧毀敵方主城！');updateHud()}
document.getElementById('play')!.addEventListener('click',start)
document.getElementById('again')!.addEventListener('click',()=>{document.getElementById('intro')!.classList.remove('hidden');document.getElementById('result')!.classList.add('hidden')})
document.getElementById('sound')!.addEventListener('click',()=>{const muted=audio.toggleMute();document.getElementById('sound')!.textContent=muted?'♪̸':'♪';toast(muted?'聲音已關閉':'聲音已開啟')})
document.getElementById('fullscreen')!.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else document.getElementById('game-root')!.requestFullscreen().catch(()=>toast('瀏覽器未允許全螢幕'))})
document.getElementById('menu-button')!.addEventListener('click',()=>{paused=true;document.getElementById('pause')!.classList.remove('hidden')})
document.getElementById('resume')!.addEventListener('click',()=>{paused=false;document.getElementById('pause')!.classList.add('hidden')})
const CHECKPOINT_KEY='nanhai-v2-checkpoint-v2'
document.getElementById('save-checkpoint')!.addEventListener('click',()=>{
  if(!game)return
  try{localStorage.setItem(CHECKPOINT_KEY,JSON.stringify(game.checkpoint()));toast('戰局已儲存在此裝置')}
  catch{toast('儲存失敗：瀏覽器無法使用本機儲存空間')}
})
document.getElementById('load-checkpoint')!.addEventListener('click',()=>{
  if(!game)return
  try{
    const saved=localStorage.getItem(CHECKPOINT_KEY)
    if(!saved){toast('找不到已儲存的戰局');return}
    if(!game.restoreCheckpoint(JSON.parse(saved))){toast('戰局資料損毀或版本不相容');return}
    lastTime=0;accumulator=0;renderer.center(1100,700);updateHud();toast('已載入儲存的戰局')
  }catch{toast('載入失敗：儲存資料無法讀取')}
})
document.querySelectorAll<HTMLButtonElement>('.tab').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab as typeof tab;document.querySelectorAll('.tab').forEach(v=>v.classList.toggle('active',v===b));renderCommands()}))

function actionButton(name:string,glyph:string,cost:string,locked:boolean,handler:()=>void){const b=document.createElement('button');b.className='command-button'+(locked?' locked':'');b.disabled=locked;b.innerHTML=`<span>${glyph}</span><strong>${name}</strong><small>${cost}</small>`;b.addEventListener('click',handler);return b}
function renderCommands(){const grid=document.getElementById('command-grid')!;grid.replaceChildren();if(!game)return
  if(tab==='build'){for(const type of ['house','barracks','range','outpost','tower','stable','forge','dock','airfield'] as BuildingType[]){const s=BUILDING[type];grid.append(actionButton(BUILDING_NAMES[type],icon(type),game.era[0]<s.era?`${ERAS[s.era]}解鎖`:costText(s.cost),game.era[0]<s.era,()=>{buildMode=type;renderer.buildGhost=type;toast(`選擇地點建造${BUILDING_NAMES[type]}，右鍵取消`)}))}}
  else if(tab==='train'){for(const type of ['worker','infantry','archer','cavalry','cannon','warship','aircraft'] as UnitType[]){const s=UNIT[type];grid.append(actionButton(UNIT_NAMES[type],icon(type),game.era[0]<s.era?`${ERAS[s.era]}解鎖`:costText(s.cost),game.era[0]<s.era,()=>{if(game?.train(type))toast(`${UNIT_NAMES[type]}已加入訓練佇列`);else toast('資源、人口或對應建築不足')}))}}
  else{const next=game.era[0]+1;if(next<=3)grid.append(actionButton(`進入${ERAS[next]}`,'✦',costText(ERA_COST[next]),false,()=>{if(game?.advance()){toast(`時代進化：${ERAS[game.era[0]]}`);renderCommands()}else toast('升級資源不足')}));else grid.append(actionButton('已達最高時代','✦','蒼穹紀',true,()=>{}));const help=document.createElement('p');help.className='era-help';help.textContent='時代升級解鎖新建築與兵種。食物、木材、石材、金屬先行；燃料在後期開採。';grid.append(help)}
}
function updateHud(){if(!game)return
  const r=document.getElementById('resource-hud')!;r.replaceChildren();for(const key of Object.keys(RESOURCE_NAMES) as Resource[]){const el=document.createElement('div');el.className='resource-chip '+key;el.innerHTML=`<span>${key==='food'?'✿':key==='wood'?'♣':key==='stone'?'◆':key==='metal'?'▣':'◉'}</span><small>${RESOURCE_NAMES[key]}</small><strong>${Math.floor(game.wallets[0][key])}</strong>`;r.append(el)}
  document.getElementById('population')!.textContent=`人口 ${game.population(0)} / ${game.populationCap(0)}`
  document.getElementById('era-label')!.textContent=ERAS[game.era[0]]
  document.getElementById('time-label')!.textContent=`${String(Math.floor(game.time/60)).padStart(2,'0')}:${String(Math.floor(game.time%60)).padStart(2,'0')}`
  const selected=[...game.units,...game.buildings].filter(v=>game!.selected.has(v.id))
  document.getElementById('selection-name')!.textContent=selected.length===0?'未選取':selected.length>1?`已選取 ${selected.length} 個單位`:('queue'in selected[0]?BUILDING_NAMES[selected[0].type as BuildingType]:UNIT_NAMES[selected[0].type as UnitType])
  document.getElementById('selection-detail')!.textContent=selected.length===1?`耐久 ${Math.ceil(selected[0].hp)} / ${Math.ceil(selected[0].maxHp)}${'carrying'in selected[0]&&selected[0].carrying>0?` · 運送${RESOURCE_NAMES[selected[0].carryResource!] } ${Math.floor(selected[0].carrying)}`:''}`:selected.length>1?'右鍵移動／攻擊 · Ctrl+數字設定編隊':'左鍵選取 · 右鍵下令'
  document.getElementById('selection-bars')!.innerHTML=selected.length===1?`<span style="width:${Math.max(0,selected[0].hp/selected[0].maxHp*100)}%"></span>`:''
  document.getElementById('battle-info')!.textContent=game.winner===0?'勝利！敵方主城已倒下。':game.winner===1?'戰敗。重整軍隊再戰。':`我軍 ${game.units.filter(u=>u.team===0).length} · 敵軍 ${game.units.filter(u=>u.team!==0).length} · 敵方時代 ${[...new Set(game.era.slice(1))].map(era=>ERAS[era]).join('／')}`
  renderCommands()
}

function eventPoint(e:MouseEvent):Point{return renderer.toWorld(e.clientX,e.clientY)}
canvas.addEventListener('mousedown',e=>{if(!game||paused||game.winner!==null)return;if(e.button===0){if(renderer.minimapClick(e.clientX,e.clientY))return;const p=eventPoint(e);if(buildMode){if(game.build(buildMode,p.x,p.y)){toast(`${BUILDING_NAMES[buildMode]}開始建造`);buildMode=null;renderer.buildGhost=null}else toast('需要工人、足夠資源、科技與我方建造範圍');updateHud();return}dragging=p;renderer.drag={a:p,b:p}}})
canvas.addEventListener('mousemove',e=>{renderer.hover=eventPoint(e);if(dragging)renderer.drag={a:dragging,b:eventPoint(e)}})
window.addEventListener('mouseup',e=>{if(!game||!dragging||e.button!==0)return;const p=eventPoint(e);if(Math.hypot(p.x-dragging.x,p.y-dragging.y)>15)game.selectRect(dragging,p,e.shiftKey);else game.select(p.x,p.y,e.shiftKey);dragging=null;renderer.drag=null;updateHud()})
canvas.addEventListener('contextmenu',e=>{e.preventDefault();if(buildMode){buildMode=null;renderer.buildGhost=null;toast('已取消建造');return}if(game&&!paused){const p=eventPoint(e);game.command(p.x,p.y)}})
canvas.addEventListener('wheel',e=>{e.preventDefault();renderer.zoomAt(e.deltaY<0?1.1:.9,e.clientX,e.clientY)},{passive:false})
window.addEventListener('resize',()=>renderer.resize())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;const key=e.key.toLowerCase();keys.add(key);if(key==='escape'){if(buildMode){buildMode=null;renderer.buildGhost=null}else if(!document.getElementById('pause')!.classList.contains('hidden')){paused=false;document.getElementById('pause')!.classList.add('hidden')}else if(game){paused=true;document.getElementById('pause')!.classList.remove('hidden')}}if(key==='a'&&game)game.selectAll();if(['1','2','3','4'].includes(key)&&game){if(e.ctrlKey){groups[key]=[...game.selected];toast(`編隊 ${key} 已設定`)}else{game.selected=new Set(groups[key]?.filter(id=>game!.units.some(u=>u.id===id))??[])}}updateHud()})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
function cameraMove(dt:number){let x=0,y=0;if(keys.has('w')||keys.has('arrowup'))y--;if(keys.has('s')||keys.has('arrowdown'))y++;if(keys.has('q')||keys.has('arrowleft'))x--;if(keys.has('d')||keys.has('arrowright'))x++;if(x||y)renderer.pan(x*520*dt,y*520*dt)}
function loop(time:number){const dt=lastTime?Math.min(.2,(time-lastTime)/1000):0;lastTime=time;cameraMove(dt);if(game&&!paused&&game.winner===null){accumulator+=dt;let count=0;while(accumulator>=.05&&count<5){game.update(.05);accumulator-=.05;count++}const events=game.drainEvents();for(const e of events){audio.play(e.type);if(e.type==='advance'&&e.team===0)toast(`進入${ERAS[game.era[0]]}`);if(e.type==='warning')toast(e.message??'操作未成功：檢查資源、人口或選取單位');if(e.type==='win'){document.getElementById('result-title')!.textContent=game.winner===0?'征服勝利':'戰役失利';document.getElementById('result-copy')!.textContent=game.winner===0?'敵方主城已倒下，領土由你掌控。':'主城已失守。調整經濟與軍隊編組，再挑戰一次。';document.getElementById('result')!.classList.remove('hidden')}}audio.update(dt,events.some(e=>e.type==='hit'||e.type==='blast'))}
  if(game&&time-lastHud>220){updateHud();lastHud=time}renderer.render(game,time/1000);hideToast(time);requestAnimationFrame(loop)}
requestAnimationFrame(loop)

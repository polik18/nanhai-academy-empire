import { BUILDING, BUILDING_NAMES, ERAS, ERA_COST, FACTIONS, MAPS, RESOURCE_NAMES, RTSGame, TECHNOLOGIES, UNIT, UNIT_NAMES, WORLD, loadReplay, type BuildingType, type Faction, type MapId, type Point, type Resource, type UnitType, type Team, type TechId } from './sim'
import { Renderer } from './render'
import { GameAudio } from './audio'
import { V2Multiplayer } from './network'
import './style.css'

const app=document.querySelector<HTMLDivElement>('#app')!
app.innerHTML=`<div id="game-root">
  <canvas id="world" aria-label="南海爭霸戰場"></canvas>
  <div id="top-hud" class="hud hidden"><div class="mark">◆ <b>南海爭霸</b><small>V2 戰爭試玩</small></div><div id="resource-hud"></div><div class="top-actions"><span id="population">0 / 20</span><button id="sound" title="音效開關">♪</button><button id="fullscreen" title="全螢幕">⛶</button><button id="menu-button" title="選單">☰</button></div></div>
  <div id="bottom-hud" class="hud hidden"><div class="selection-panel"><div class="label">目前選取</div><strong id="selection-name">未選取</strong><small id="selection-detail">左鍵選取 · 右鍵下令</small><div id="selection-bars"></div></div><div class="command-panel"><div class="command-tabs"><button class="tab active" data-tab="build">建造</button><button class="tab" data-tab="train">訓練</button><button class="tab" data-tab="era">時代</button><button class="tab" data-tab="research">研究</button></div><div id="command-grid"></div></div><div class="info-panel"><span class="label">戰況</span><strong id="era-label">開拓紀</strong><small id="time-label">00:00</small><div id="battle-info">建立經濟，發展軍隊，摧毀對手主城。</div></div></div>
  <div id="hint" class="hidden"></div><div id="toast" class="hidden"></div>
  <div id="intro" class="overlay"><div class="intro-panel"><span class="overline">ORIGINAL REAL-TIME STRATEGY</span><h1>南海<span>爭霸</span></h1><p>拓荒、築城、征戰。集結陸海空三軍，奪取資源與領土，摧毀對手主城。</p><div class="faction-heading">選擇你的勢力</div><div id="faction-options"></div><label class="mode-choice">戰場地圖<select id="map-choice"><option value="strait">海峽</option><option value="lowland">大陸</option><option value="isles">群島</option></select></label><label class="mode-choice">單人戰局<select id="match-size"><option value="2">1v1 對抗 AI</option><option value="4">四方混戰（你＋3 AI）</option></select></label><label class="mode-choice">多人隊伍<select id="team-mode"><option value="ffa">自由混戰</option><option value="2v2">2v2 聯盟</option></select></label><div class="intro-actions"><button id="play" class="gold-button">單人對抗 AI <span>→</span></button></div><div class="network-panel"><button id="create-room" class="gold-button">建立真人房間</button><label>房間代碼<input id="room-code" maxlength="6" autocomplete="off" placeholder="輸入代碼"></label><button id="join-room" class="gold-button">加入房間</button><button id="start-online" class="gold-button hidden">開始多人戰局</button><small id="network-status">真人連線使用瀏覽器直連；房主可等待玩家或讓空席由 AI 接手。</small></div><div class="intro-foot">單人支援四方 AI 混戰；多人可選自由混戰或 2v2 聯盟。</div></div></div>
  <div id="result" class="overlay hidden"><div class="result-card"><span id="result-kicker">戰役結束</span><h2 id="result-title"></h2><p id="result-copy"></p><button id="again" class="gold-button">再戰一局</button></div></div>
  <div id="pause" class="overlay hidden"><div class="pause-card"><h2>戰場選單</h2><p>方向鍵或 W／S／Q／D 移動視角，滑鼠滾輪縮放，左鍵選取或框選，右鍵移動／採集／攻擊。運輸船靠岸後，選陸軍右鍵點船登船；選船右鍵點陸地卸載（最多四名）。A 全選軍隊，Ctrl+1–4 設編隊，1–4 呼叫編隊。</p><div class="checkpoint-actions"><button id="save-checkpoint" class="gold-button">儲存戰局</button><button id="load-checkpoint" class="gold-button">載入戰局</button><button id="export-replay" class="gold-button">匯出重播</button><button id="choose-replay" class="gold-button">載入重播</button><input id="replay-file" class="hidden" type="file" accept="application/json,.json"></div><button id="reconnect" class="gold-button hidden">重新連線並還原戰局</button><button id="surrender" class="gold-button surrender-button">投降</button><button id="resume" class="gold-button">返回戰場</button><a href="/legacy.html">舊版連線原型</a></div></div>
</div>`

const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const renderer=new Renderer(canvas)
const audio=new GameAudio()
let game:RTSGame|null=null
let chosen:Faction='jianguo'
let matchSize=2
let teamMode:'ffa'|'2v2'|'4v4'='ffa'
let roomCapacity:2|4|8=2
let chosenMap:MapId='strait'
const network=new V2Multiplayer()
let online=false,started=false,playerTeam:Team=0,hostHumans=new Map<string,Team>(),peerFactions=new Map<string,Faction>(),lastSync=0
let buildMode:BuildingType|null=null
let tab:'build'|'train'|'era'|'research'='build'
let dragging:Point|null=null
let lastTime=0,accumulator=0,lastHud=0
let paused=false
let replayMode=false,replayFinishNotified=false
let toastUntil=0
const keys=new Set<string>()
const groups:Record<string,number[]>={}

function toast(message:string){const el=document.getElementById('toast')!;el.textContent=message;el.classList.remove('hidden');toastUntil=performance.now()+2800}
function hideToast(t:number){if(t>toastUntil)document.getElementById('toast')!.classList.add('hidden')}
function costText(data:Record<Resource,number>){return (Object.keys(RESOURCE_NAMES) as Resource[]).filter(k=>data[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${data[k]}`).join(' · ')||'免費'}
function icon(type:string){return ({worker:'◆',infantry:'⚔',archer:'➶',cavalry:'♞',cannon:'●',transport:'⛵',gunboat:'◀',warship:'⚓',aircraft:'✈',interceptor:'✦',bomber:'✈',barracks:'⚔',range:'➶',stable:'♞',forge:'⚙',dock:'⚓',airfield:'✈',house:'⌂',farm:'✿',outpost:'▲',tower:'♜'} as Record<string,string>)[type]||'◆'}

const options=document.getElementById('faction-options')!
for(const [id,f] of Object.entries(FACTIONS) as Array<[Faction,typeof FACTIONS[Faction]]>){const b=document.createElement('button');b.className='faction-choice';b.dataset.faction=id;b.innerHTML=`<span class="faction-sigil" style="--faction:${f.color}">${id==='jianguo'?'盾':id==='guoyu'?'翼':'潮'}</span><span><strong>${f.name}</strong><small>${f.slogan}</small></span><span class="choice-check">✓</span>`;b.addEventListener('click',()=>{chosen=id;options.querySelectorAll<HTMLButtonElement>('button').forEach(v=>v.classList.toggle('active',v.dataset.faction===id))});options.append(b)}
options.querySelector<HTMLButtonElement>('[data-faction=jianguo]')!.classList.add('active')
document.getElementById('match-size')!.addEventListener('change',e=>{matchSize=Number((e.target as HTMLSelectElement).value)})
const teamModeSelect=document.getElementById('team-mode') as HTMLSelectElement
teamModeSelect.append(new Option('4v4 聯盟','4v4'))
const roomSizeSelect=document.createElement('select')
roomSizeSelect.id='room-size'
for(const count of [2,4,8] as const)roomSizeSelect.add(new Option(`${count} 席`,String(count)))
const roomSizeLabel=document.createElement('label')
roomSizeLabel.append('真人房間席位',roomSizeSelect)
document.querySelector('.network-panel')!.prepend(roomSizeLabel)
roomSizeSelect.addEventListener('change',()=>{roomCapacity=Number(roomSizeSelect.value) as 2|4|8})
teamModeSelect.addEventListener('change',()=>{
  teamMode=teamModeSelect.value as 'ffa'|'2v2'|'4v4'
  if(teamMode==='2v2'||teamMode==='4v4'){
    roomCapacity=teamMode==='2v2'?4:8
    roomSizeSelect.value=String(roomCapacity)
    roomSizeSelect.disabled=true
  }else{
    roomCapacity=Number(roomSizeSelect.value) as 2|4|8
    roomSizeSelect.disabled=false
  }
})
document.getElementById('map-choice')!.addEventListener('change',e=>{chosenMap=(e.target as HTMLSelectElement).value as MapId})

function beginMatch(count:number,aiTeams:Team[]){const alliances=Array.from({length:count},(_,team)=>online&&teamMode==='2v2'&&count===4?(team===0||team===3?0:1):online&&teamMode==='4v4'&&count===8?(team<4?0:1):team);game=new RTSGame(chosen,'jianguo',aiTeams.length>0,count,aiTeams,alliances,chosenMap);started=true;paused=false;buildMode=null;renderer.buildGhost=null;const home=game.buildings.find(building=>building.type==='hq'&&building.team===playerTeam);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);document.getElementById('intro')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');document.querySelector('.checkpoint-actions')!.classList.toggle('hidden',online);audio.unlock().catch(()=>toast('背景音樂無法播放，請檢查音訊檔或瀏覽器設定'));toast(`戰場：${MAPS[game.mapId].name}。工人採集後須運回主城或前哨；摧毀對手主城取得勝利！`);updateHud()}
function start(){network.close();hostHumans.clear();peerFactions.clear();online=false;started=false;playerTeam=0;document.getElementById('start-online')!.classList.add('hidden');beginMatch(matchSize,Array.from({length:matchSize-1},(_,i)=>i+1) as Team[])}
function status(message:string){const el=document.getElementById('network-status');if(el)el.textContent=message}
function act(action:Record<string,unknown>){if(!game)return;if(online&&network.role==='guest')network.send({type:'action',action});else if(online&&network.role==='host')return;else if(action.kind==='command')game.command(Number(action.x),Number(action.y),playerTeam,action.ids as number[]);else if(action.kind==='train')game.train(action.unit as UnitType,playerTeam);else if(action.kind==='advance')game.advance(playerTeam);else if(action.kind==='build')game.build(action.building as BuildingType,Number(action.x),Number(action.y),playerTeam,action.ids as number[])}
network.onStatus=status
network.onPeerJoined=(peerId,team)=>{const seat=team as Team;hostHumans.set(peerId,seat);if(started&&game)game.setAiTeams(Array.from({length:network.capacity-1},(_,i)=>i+1).filter(t=>![...hostHumans.values()].includes(t as Team)) as Team[]);status(`玩家 ${team+1} 已加入房間（席位 ${team+1}），等待開戰`)}
network.onPeerLeft=peerId=>{const team=hostHumans.get(peerId);hostHumans.delete(peerId);if(game&&started&&team!==undefined)game.setAiTeams(Array.from({length:network.capacity-1},(_,i)=>i+1).filter(t=>![...hostHumans.values()].includes(t as Team)) as Team[]);status(`玩家 ${peerId} 離線；空席由 AI 接手`)}
network.onReady=peerId=>{if(network.role==='host'){if(started&&game)network.send({type:'start',state:game.checkpointFor(hostHumans.get(peerId) as Team)},peerId);else{network.send({type:'lobby',capacity:network.capacity},peerId);status(`真人已連線 ${network.connectedCount} 人，可開始戰局`)}}else{document.getElementById('reconnect')!.classList.add('hidden');network.send({type:'hello',faction:chosen})}}
network.onDisconnect=()=>{if(online){status('連線中斷');if(network.role==='guest'){document.getElementById('reconnect')!.classList.remove('hidden');toast('已與房主斷線；可從戰場選單重新加入房間')}}}
network.onPacket=(packet,peerId)=>{
  if(!packet||typeof packet!=='object')return
  const p=packet as Record<string,unknown>
  if(network.role==='host'){
    const team=hostHumans.get(peerId);if(team===undefined)return
    if(p.type==='hello'&&!started&&typeof p.faction==='string'&&p.faction in FACTIONS){peerFactions.set(peerId,p.faction as Faction);game?.setFaction(team,p.faction as Faction);return}
    if(p.type==='action'&&started&&game&&p.action&&typeof p.action==='object'){
      const a=p.action as Record<string,unknown>
      if(a.kind==='command'&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)&&a.ids.length<=200)game.command(Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[])
      if(a.kind==='train'&&typeof a.unit==='string'&&a.unit in UNIT)game.train(a.unit as UnitType,team)
      if(a.kind==='advance')game.advance(team)
      if(a.kind==='research'&&typeof a.tech==='string'&&a.tech in TECHNOLOGIES)game.research(a.tech as TechId,team)
    if(a.kind==='surrender')game.surrender(team)
      if(a.kind==='build'&&typeof a.building==='string'&&a.building in BUILDING&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids))game.build(a.building as BuildingType,Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[])
      network.send({type:'snapshot',state:game.checkpointFor(team)},peerId)
    }
  }else if(p.type==='start'&&p.state){const cp=p.state as any;const count=cp?.state?.factions?.length;if(Number.isInteger(count)){online=true;playerTeam=network.team as Team;beginMatch(count,[]);game!.restoreCheckpoint(cp);updateHud();status(`多人戰局進行中 · 席位 ${playerTeam+1}`)}}
  else if(p.type==='snapshot'&&p.state&&game){const selected=[...game.selected];game.restoreCheckpoint(p.state);game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud()}
}
document.getElementById('play')!.addEventListener('click',start)
document.getElementById('create-room')!.addEventListener('click',async()=>{try{online=true;playerTeam=0;await network.create(roomCapacity);status(`房間代碼：${network.code} · 分享代碼給朋友`);const button=document.getElementById('start-online')!;button.classList.remove('hidden');button.onclick=()=>{if(started)return;const aiTeams=Array.from({length:roomCapacity-1},(_,i)=>i+1).filter(t=>![...hostHumans.values()].includes(t as Team));beginMatch(roomCapacity,aiTeams as Team[]);hostHumans.forEach((team,peerId)=>{game!.setFaction(team,peerFactions.get(peerId)??chosen);network.send({type:'start',state:game!.checkpointFor(team)},peerId)});status('戰局開始；房主負責模擬與同步');document.getElementById('intro')!.classList.add('hidden')}}catch(error){online=false;status(String(error))}})
document.getElementById('join-room')!.addEventListener('click',async()=>{const code=(document.getElementById('room-code') as HTMLInputElement).value;try{online=true;await network.join(code);playerTeam=network.team as Team;status(`已加入房間 ${network.code}，席位 ${playerTeam+1}；等待房主開戰`)}catch(error){online=false;status(String(error))}})
document.getElementById('reconnect')!.addEventListener('click',async()=>{const code=network.code;if(!code){status('找不到房間代碼，請回到主畫面重新加入');return}const button=document.getElementById('reconnect') as HTMLButtonElement;button.disabled=true;status('正在重新連線並取得最新戰局…');try{await network.join(code);playerTeam=network.team as Team;online=true;status(`已重新連線至房間 ${network.code}，正在還原席位 ${playerTeam+1}`)}catch(error){status('重新連線失敗：'+String(error));button.classList.remove('hidden')}finally{button.disabled=false}})
document.getElementById('again')!.addEventListener('click',()=>{network.close();hostHumans.clear();peerFactions.clear();online=false;started=false;document.getElementById('start-online')!.classList.add('hidden');document.getElementById('intro')!.classList.remove('hidden');document.getElementById('result')!.classList.add('hidden')})
document.getElementById('sound')!.addEventListener('click',()=>{const muted=audio.toggleMute();document.getElementById('sound')!.textContent=muted?'♪̸':'♪';toast(muted?'聲音已關閉':'聲音已開啟')})
document.getElementById('fullscreen')!.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else document.getElementById('game-root')!.requestFullscreen().catch(()=>toast('瀏覽器未允許全螢幕'))})
document.getElementById('menu-button')!.addEventListener('click',()=>{paused=true;document.getElementById('pause')!.classList.remove('hidden')})
document.getElementById('resume')!.addEventListener('click',()=>{paused=false;document.getElementById('pause')!.classList.add('hidden')})
document.getElementById('surrender')!.addEventListener('click',()=>{if(!game||replayMode)return;if(online&&network.role==='guest')act({kind:'surrender'});else game.surrender(playerTeam);paused=false;document.getElementById('pause')!.classList.add('hidden');toast(online&&teamMode==='2v2'?'已提交聯盟投降':'已提交投降')})
const CHECKPOINT_KEY='nanhai-v2-checkpoint-v9'
document.getElementById('save-checkpoint')!.addEventListener('click',()=>{
  if(!game)return
  try{localStorage.setItem(CHECKPOINT_KEY,JSON.stringify(game.checkpoint()));toast('戰局已儲存在此裝置')}
  catch{toast('儲存失敗：瀏覽器無法使用本機儲存空間')}
})
document.getElementById('load-checkpoint')!.addEventListener('click',()=>{
  if(!game||replayMode)return
  try{
    const saved=localStorage.getItem(CHECKPOINT_KEY)
    if(!saved){toast('找不到已儲存的戰局');return}
    if(!game.restoreCheckpoint(JSON.parse(saved))){toast('戰局資料損毀或版本不相容');return}
    lastTime=0;accumulator=0;renderer.center(1100,700);updateHud();toast('已載入儲存的戰局')
  }catch{toast('載入失敗：儲存資料無法讀取')}
})
document.getElementById('export-replay')!.addEventListener('click',()=>{
  if(!game||online||replayMode){toast('重播匯出目前僅支援單人戰局');return}
  const data=game.replayData();if(!data){toast('目前無法匯出這場重播');return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`nanhai-replay-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();URL.revokeObjectURL(url);toast('重播檔已匯出')
})
document.getElementById('choose-replay')!.addEventListener('click',()=>{if(online){toast('多人戰局目前不支援載入重播');return}(document.getElementById('replay-file') as HTMLInputElement).click()})
document.getElementById('replay-file')!.addEventListener('change',async event=>{
  const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];if(!file)return
  try{const replay=loadReplay(JSON.parse(await file.text()));if(!replay){toast('重播檔損毀或版本不相容');return}network.close();online=false;playerTeam=0;game=replay;started=true;paused=false;replayMode=true;replayFinishNotified=false;buildMode=null;renderer.buildGhost=null;lastTime=0;accumulator=0;document.getElementById('pause')!.classList.add('hidden');document.getElementById('intro')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===0);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);updateHud();toast('重播播放中')}catch{toast('重播檔無法讀取')}finally{input.value=''}
})
document.querySelectorAll<HTMLButtonElement>('.tab').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab as typeof tab;document.querySelectorAll('.tab').forEach(v=>v.classList.toggle('active',v===b));renderCommands()}))

function actionButton(name:string,glyph:string,cost:string,locked:boolean,handler:()=>void){const b=document.createElement('button');b.className='command-button'+(locked?' locked':'');b.disabled=locked;b.innerHTML=`<span>${glyph}</span><strong>${name}</strong><small>${cost}</small>`;b.addEventListener('click',handler);return b}
function renderCommands(){const grid=document.getElementById('command-grid')!;grid.replaceChildren();if(!game)return;if(replayMode){const message=document.createElement('p');message.className='era-help';message.textContent=game.replayComplete?`重播已結束 · 狀態驗證${game.replayVerified?'通過':'失敗'}`:'正在播放戰局重播';grid.append(message);return}
  if(tab==='build'){for(const type of ['house','farm','barracks','range','outpost','tower','stable','forge','dock','airfield'] as BuildingType[]){const s=BUILDING[type];grid.append(actionButton(BUILDING_NAMES[type],icon(type),game.era[playerTeam]<s.era?`${ERAS[s.era]}解鎖`:costText(s.cost),game.era[playerTeam]<s.era,()=>{buildMode=type;renderer.buildGhost=type;toast(`選擇地點建造${BUILDING_NAMES[type]}，右鍵取消`)}))}}
  else if(tab==='train'){for(const type of ['worker','infantry','archer','cavalry','cannon','transport','gunboat','warship','aircraft','interceptor','bomber'] as UnitType[]){const s=UNIT[type];grid.append(actionButton(UNIT_NAMES[type],icon(type),game.era[playerTeam]<s.era?`${ERAS[s.era]}解鎖`:costText(s.cost),game.era[playerTeam]<s.era,()=>{if(online&&network.role==='guest'){act({kind:'train',unit:type});toast(`${UNIT_NAMES[type]}訓練命令已送出`);return}if(game?.train(type,playerTeam))toast(`${UNIT_NAMES[type]}已加入訓練佇列`);else toast('資源、人口或對應建築不足')}))}}
  else if(tab==='era'){const next=game.era[playerTeam]+1;if(next<=3)grid.append(actionButton(`進入${ERAS[next]}`,'✦',costText(ERA_COST[next]),false,()=>{if(online&&network.role==='guest'){act({kind:'advance'});return}if(game?.advance(playerTeam)){toast(`時代進化：${ERAS[game.era[playerTeam]]}`);renderCommands()}else toast('升級資源不足')}));else grid.append(actionButton('已達最高時代','✦','蒼穹紀',true,()=>{}));const help=document.createElement('p');help.className='era-help';help.textContent='時代升級解鎖新建築與兵種。食物、木材、石材、金屬先行；燃料在後期開採。';grid.append(help)}
  else{for(const [tech,s] of Object.entries(TECHNOLOGIES) as Array<[TechId,typeof TECHNOLOGIES[TechId]]>){const ready=game.era[playerTeam]>=s.era&&game.buildings.some(b=>b.team===playerTeam&&b.type===s.building&&b.progress>=1)&&game.canAfford(playerTeam,s.cost)&&!game.hasTech(playerTeam,tech);const hint=game.hasTech(playerTeam,tech)?'已研發':game.era[playerTeam]<s.era?`${ERAS[s.era]}解鎖`:!game.buildings.some(b=>b.team===playerTeam&&b.type===s.building&&b.progress>=1)?`需要${BUILDING_NAMES[s.building]}`:costText(s.cost);grid.append(actionButton(s.name,'✦',`${s.description} · ${hint}`,!ready,()=>{if(online&&network.role==='guest'){act({kind:'research',tech});toast(`研發命令已送出：${s.name}`);return}if(game?.research(tech,playerTeam)){toast(`已研發：${s.name}`);renderCommands()}else toast('研發條件未滿足')}))}}
}
function updateHud(){if(!game)return
  const r=document.getElementById('resource-hud')!;r.replaceChildren();for(const key of Object.keys(RESOURCE_NAMES) as Resource[]){const el=document.createElement('div');el.className='resource-chip '+key;el.innerHTML=`<span>${key==='food'?'✿':key==='wood'?'♣':key==='stone'?'◆':key==='metal'?'▣':'◉'}</span><small>${RESOURCE_NAMES[key]}</small><strong>${Math.floor(game.wallets[playerTeam][key])}</strong>`;r.append(el)}
  document.getElementById('population')!.textContent=`人口 ${game.population(playerTeam)} / ${game.populationCap(playerTeam)}`
  document.getElementById('era-label')!.textContent=ERAS[game.era[playerTeam]]
  document.getElementById('time-label')!.textContent=`${String(Math.floor(game.time/60)).padStart(2,'0')}:${String(Math.floor(game.time%60)).padStart(2,'0')}`
  const selected=[...game.units,...game.buildings].filter(v=>game!.selected.has(v.id))
  document.getElementById('selection-name')!.textContent=selected.length===0?'未選取':selected.length>1?`已選取 ${selected.length} 個單位`:('queue'in selected[0]?BUILDING_NAMES[selected[0].type as BuildingType]:UNIT_NAMES[selected[0].type as UnitType])
  document.getElementById('selection-detail')!.textContent=selected.length===1?`耐久 ${Math.ceil(selected[0].hp)} / ${Math.ceil(selected[0].maxHp)}${selected[0].type==='transport'?` · 載員 ${game.units.filter(u=>u.embarkedOn===selected[0].id).length}/4`:''}${'carrying'in selected[0]&&selected[0].carrying>0?` · 運送${RESOURCE_NAMES[selected[0].carryResource!] } ${Math.floor(selected[0].carrying)}`:''}`:selected.length>1?'右鍵移動／攻擊 · Ctrl+數字設定編隊':'左鍵選取 · 右鍵下令'
  document.getElementById('selection-bars')!.innerHTML=selected.length===1?`<span style="width:${Math.max(0,selected[0].hp/selected[0].maxHp*100)}%"></span>`:''
  document.getElementById('battle-info')!.textContent=game.didWin(playerTeam)?'勝利！敵方聯盟主城已倒下。':game.winner!==null?'戰敗。重整軍隊再戰。':`地圖 ${MAPS[game.mapId].name} · 我方 ${game.units.filter(u=>game!.isAlly(u.team,playerTeam)).length} · 敵方 ${game.units.filter(u=>!game!.isAlly(u.team,playerTeam)).length} · 敵方時代 ${game.era.filter((_,team)=>!game!.isAlly(team as Team,playerTeam)).map(era=>ERAS[era]).join('／')}`
  if(game.winner!==null){document.getElementById('result-title')!.textContent=game.didWin(playerTeam)?'征服勝利':'戰役失利';document.getElementById('result-copy')!.textContent=game.didWin(playerTeam)?'敵方聯盟主城已倒下，領土由我方掌控。':'主城已失守。調整經濟與軍隊編組，再挑戰一次。';document.getElementById('result')!.classList.remove('hidden')}
  renderCommands()
}

function eventPoint(e:MouseEvent):Point{return renderer.toWorld(e.clientX,e.clientY)}
canvas.addEventListener('mousedown',e=>{if(!game||paused||game.winner!==null)return;if(e.button===0){if(renderer.minimapClick(e.clientX,e.clientY))return;const p=eventPoint(e);if(buildMode){if(online&&network.role==='guest'){act({kind:'build',building:buildMode,x:p.x,y:p.y,ids:[...game.selected]});toast(`${BUILDING_NAMES[buildMode]}建造命令已送出`);buildMode=null;renderer.buildGhost=null;return}if(game.build(buildMode,p.x,p.y,playerTeam,[...game.selected])){toast(`${BUILDING_NAMES[buildMode]}開始建造`);buildMode=null;renderer.buildGhost=null}else toast('需要工人、足夠資源、科技與我方建造範圍');updateHud();return}dragging=p;renderer.drag={a:p,b:p}}})
canvas.addEventListener('mousemove',e=>{renderer.hover=eventPoint(e);if(dragging)renderer.drag={a:dragging,b:eventPoint(e)}})
window.addEventListener('mouseup',e=>{if(!game||!dragging||e.button!==0)return;const p=eventPoint(e);if(Math.hypot(p.x-dragging.x,p.y-dragging.y)>15)game.selectRect(dragging,p,e.shiftKey,playerTeam);else game.select(p.x,p.y,e.shiftKey,playerTeam);dragging=null;renderer.drag=null;updateHud()})
canvas.addEventListener('contextmenu',e=>{e.preventDefault();if(replayMode)return;if(buildMode){buildMode=null;renderer.buildGhost=null;toast('已取消建造');return}if(game&&!paused){const p=eventPoint(e);if(online&&network.role==='guest')act({kind:'command',x:p.x,y:p.y,ids:[...game.selected]});else if(!online||network.role==='host')game.command(p.x,p.y,playerTeam)}})
canvas.addEventListener('wheel',e=>{e.preventDefault();renderer.zoomAt(e.deltaY<0?1.1:.9,e.clientX,e.clientY)},{passive:false})
window.addEventListener('resize',()=>renderer.resize())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;const key=e.key.toLowerCase();keys.add(key);if(key==='escape'){if(buildMode){buildMode=null;renderer.buildGhost=null}else if(!document.getElementById('pause')!.classList.contains('hidden')){paused=false;document.getElementById('pause')!.classList.add('hidden')}else if(game){paused=true;document.getElementById('pause')!.classList.remove('hidden')}}if(key==='a'&&game)game.selectAll(playerTeam);if(['1','2','3','4'].includes(key)&&game){if(e.ctrlKey){groups[key]=[...game.selected];toast(`編隊 ${key} 已設定`)}else{game.selected=new Set(groups[key]?.filter(id=>game!.units.some(u=>u.id===id))??[])}}updateHud()})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
function cameraMove(dt:number){let x=0,y=0;if(keys.has('w')||keys.has('arrowup'))y--;if(keys.has('s')||keys.has('arrowdown'))y++;if(keys.has('q')||keys.has('arrowleft'))x--;if(keys.has('d')||keys.has('arrowright'))x++;if(x||y)renderer.pan(x*520*dt,y*520*dt)}
function loop(time:number){const dt=lastTime?Math.min(.2,(time-lastTime)/1000):0;lastTime=time;cameraMove(dt);if(game&&!paused&&game.winner===null&&(!online||network.role==='host'||replayMode)){accumulator+=dt;let count=0;while(accumulator>=.05&&count<5){game.update(.05);accumulator-=.05;count++}const events=game.drainEvents();for(const e of events){audio.play(e.type);if(e.type==='advance'&&e.team===playerTeam)toast(`進入${ERAS[game.era[playerTeam]]}`);if(e.type==='warning')toast(e.message??'操作未成功：檢查資源、人口或選取單位');if(e.type==='win'){document.getElementById('result-title')!.textContent=game.didWin(playerTeam)?'征服勝利':'戰役失利';document.getElementById('result-copy')!.textContent=game.didWin(playerTeam)?'敵方聯盟主城已倒下，領土由我方掌控。':'主城已失守。調整經濟與軍隊編組，再挑戰一次。';document.getElementById('result')!.classList.remove('hidden');if(online&&network.role==='host')for(const [peerId,team] of hostHumans)network.send({type:'snapshot',state:game!.checkpointFor(team)},peerId)}}audio.update(dt,events.some(e=>e.type==='hit'||e.type==='blast'))}
  if(replayMode&&game?.replayComplete&&!replayFinishNotified){replayFinishNotified=true;toast(game.replayVerified?'重播結束：狀態驗證通過':'重播結束：狀態驗證失敗')}
  if(game&&time-lastHud>220){updateHud();lastHud=time}renderer.render(game,time/1000,playerTeam);hideToast(time);requestAnimationFrame(loop)}
requestAnimationFrame(loop)
setInterval(()=>{if(!game||!online||network.role!=='host'||!started)return;for(const [peerId,team] of hostHumans)network.send({type:'snapshot',state:game.checkpointFor(team)},peerId)},150)

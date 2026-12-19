import { applyCheckpointDelta, checkpointTransfer, BUILDING, BUILDING_NAMES, ERAS, ERA_COST, FACTIONS, MAPS, RESOURCE_NAMES, RTSGame, TECHNOLOGIES, TRAIN_TIME, UNIT, UNIT_NAMES, WORLD, loadReplay, type BattleEvent, type BuildingType, type Faction, type GameCheckpoint, type MapId, type Point, type Resource, type UnitType, type Team, type TechId, type UnitState, type TradeDeal } from './sim'
import { Renderer } from './render'
import { GameAudio } from './audio'
import { ACTIVE_GAME_ART_ASSETS, ACTIVE_GAME_ART_URLS } from './art-manifest'
import { preloadImageUrls } from './art-loader'
import { V2Multiplayer, type V2LobbyPlayer, type V2LobbyMode } from './network'
import './style.css'

const app=document.querySelector<HTMLDivElement>('#app')!
app.innerHTML=`<div id="game-root">
  <canvas id="world" aria-label="南海爭霸戰場"></canvas>
  <div id="air-raid-banner" class="air-raid-banner hidden" role="alert" aria-live="assertive"><strong>空襲警報</strong><span>附近有敵機威脅，請疏散人員至防空洞</span></div><div id="top-hud" class="hud hidden"><div class="mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 28 7v8c0 7-5 12-12 15C9 27 4 22 4 15V7z"/><path d="M7 17c4-4 7 4 11 0s6 1 7 2"/></svg><b>南海爭霸</b><small>即時戰略</small></div><div id="resource-hud"></div><div class="top-actions"><span id="network-quality" class="network-quality hidden" role="status"></span><span id="population">人口 0 / 20</span><button id="battle-info-toggle" class="battle-info-toggle" type="button" aria-expanded="false" aria-controls="battle-info">戰況</button><button id="matchmaking-toggle" class="matchmaking-toggle" type="button">公開邀請</button><button id="sound" title="點擊啟用背景音樂與遊戲音效" aria-label="點擊啟用背景音樂與遊戲音效" data-audio-ready="false" aria-pressed="false">啟用聲音</button><button id="fullscreen" title="切換全螢幕">全螢幕</button><button id="menu-button" title="開啟戰場選單">選單</button></div></div>
  <div id="bottom-hud" class="hud hidden"><div class="selection-panel"><div class="label">目前選取</div><div id="selection-art" aria-hidden="true"></div><strong id="selection-name">未選取</strong><small id="selection-detail">左鍵選取 · 右鍵下令</small><button id="clear-selection" class="clear-selection hidden" type="button" aria-label="取消選取" title="取消選取，不會下達移動命令">取消選取</button><div id="behavior-controls" class="behavior-controls hidden"><button data-behavior="attack" title="主動搜尋並追擊附近敵軍">攻擊</button><button data-behavior="defense" title="守住目前位置，只在防區內接敵">防禦</button><button data-behavior="patrol" title="右鍵指定巡邏路線終點">巡邏</button><button data-demolish-mode title="選取作戰部隊後指定一座己方建築拆除；主城不能拆除">拆除</button></div><div id="selection-bars"></div></div><div class="command-panel"><div id="command-context" class="command-context">選取建築或部隊，查看可用操作</div><div class="command-tabs"><button class="tab active" data-tab="build">建造</button><button class="tab" data-tab="train">訓練</button><button class="tab" data-tab="era">時代</button><button class="tab" data-tab="research">研究</button><button class="tab" data-tab="market">市場</button></div><div id="command-grid"></div></div><div class="info-panel"><span class="label">戰況</span><strong id="era-label">拓荒時代</strong><small id="time-label">00:00</small><div id="battle-info">建立經濟，發展軍隊，摧毀對手主城。</div></div></div>
  <div id="map-help" aria-label="地圖操作提示">右鍵短按下令、右鍵或中鍵拖曳平移 · 滾輪平滑縮放 · 滑鼠移到畫面邊緣可自動平移</div><div id="hint" class="hidden"></div><div id="toast" class="hidden"></div>
  <div id="intro" class="overlay"><div class="intro-panel"><span class="overline">築城拓土・逐鹿南海</span><h1>南海<span>爭霸</span></h1><p>拓荒、築城、征戰。集結陸海空三軍，奪取資源與領土，摧毀對手主城。</p><div class="site-view-count" data-stats-path="/nanhai-academy-empire/">瀏覽統計載入中</div><div class="faction-heading">選擇你的勢力</div><div id="faction-options"></div><label class="nickname-choice" for="player-nickname">主堡顯示名稱<input id="player-nickname" maxlength="16" autocomplete="nickname" placeholder="輸入你的暱稱（最多 16 字）"></label><label class="mode-choice">戰場地圖<select id="map-choice"><option value="strait">海峽</option><option value="lowland">大陸</option><option value="isles">群島</option></select></label><label class="mode-choice">單人戰局<select id="match-size"><option value="2">1v1 對抗 AI</option><option value="4">四方混戰（你＋3 AI）</option></select></label><label class="mode-choice">AI 難度<select id="ai-difficulty"><option value="easy" selected>容易（預設）</option><option value="standard">標準</option><option value="hard">困難</option></select></label><label class="mode-choice">多人隊伍<select id="team-mode"><option value="ffa">自由混戰</option><option value="2v2">2v2 聯盟</option></select></label><div class="intro-audio"><button id="intro-sound" class="gold-button secondary-button" type="button" aria-pressed="false">試聽戰鬥音效並啟用聲音</button><small>點擊後會依序播放刀劍、弓箭與馬蹄聲；瀏覽器需先由玩家點擊才能播放。</small></div><section class="audio-settings intro-audio-settings" aria-label="本機音樂與音效設定"><small class="audio-local-note">只影響這部裝置；不會更改房間其他玩家的聲音。</small><label class="audio-toggle" for="intro-music-enabled">背景音樂<input id="intro-music-enabled" type="checkbox" aria-label="開啟背景音樂"></label><label class="audio-toggle" for="intro-sfx-enabled">戰鬥音效<input id="intro-sfx-enabled" type="checkbox" aria-label="開啟戰鬥音效"></label><label for="intro-music-volume">音樂音量 <output id="intro-music-volume-value"></output></label><input id="intro-music-volume" type="range" min="0" max="100" aria-label="背景音樂音量"><label for="intro-sfx-volume">音效音量 <output id="intro-sfx-volume-value"></output></label><input id="intro-sfx-volume" type="range" min="0" max="100" aria-label="戰鬥音效音量"></section><div class="intro-actions"><button id="play" class="gold-button">單人對抗 AI <span>→</span></button><button id="tutorial-start" class="gold-button secondary-button">實戰教學</button></div><div class="network-panel"><div class="network-heading">想和朋友一起玩？</div><div class="network-choice"><button id="create-room" class="gold-button">建立真人房間</button><button id="join-room-open" class="gold-button secondary-button">加入真人房間</button></div><div id="join-room-panel" class="join-room-panel hidden"><label for="room-code">輸入朋友分享的房間代碼</label><input id="room-code" maxlength="6" autocomplete="off" placeholder="六位房間代碼" aria-label="房間代碼"><div class="join-actions"><button id="join-room" class="gold-button">加入房間</button><button id="cancel-join-room" class="gold-button secondary-button">返回</button></div></div><div id="room-share" class="room-share hidden"><span>把這組代碼傳給朋友</span><strong id="room-share-code"></strong><label for="invite-nickname">公開邀請顯示名稱<input id="invite-nickname" maxlength="24" placeholder="姓名或匿稱（可留空）"></label><button id="copy-room-code" class="gold-button secondary-button">複製房間代碼</button><button id="publish-invite" class="gold-button secondary-button">公開邀請</button><button id="play-ai-while-waiting" class="gold-button">先玩 AI，邀請繼續等待</button><small>朋友按「加入真人房間」輸入此代碼即可加入。請保持房間頁面開啟。公開後，邀請碼與你填寫的稱呼會顯示在首頁 30 分鐘。</small></div><div id="public-invites" class="public-invites"><div class="public-invite-heading"><strong>目前公開邀請</strong><button id="refresh-invites" class="gold-button secondary-button">重新整理</button></div><div id="public-invite-list" role="list" aria-label="目前可加入的公開邀請"></div><small>每 8 秒自動更新；房間開戰、房主離開或 30 分鐘後會自動下架。</small></div><div class="public-match-panel"><small>加入公開邀請房間即表示同意公開保留參賽暱稱與勝負；勾選後同意顯示網路估算城市（不讀 GPS）。</small><label class="share-city-choice"><input id="share-city" type="checkbox" checked>同意在公開戰績顯示網路估算城市（不讀 GPS，可取消勾選）</label><div class="history-heading"><strong>南海風雲錄</strong><small>最近十場公開邀請戰績</small></div><div id="public-match-list" role="list" aria-label="南海風雲錄，最近十場公開戰績"></div></div><button id="ready-online" class="gold-button hidden">準備開戰</button><button id="start-online" class="gold-button hidden" disabled>開始多人戰局</button><div id="room-roster" class="room-roster hidden" role="list" aria-label="房間席位狀態"></div><div class="network-guide"><strong>真人玩家直接連線</strong>：建立房間的一方負責模擬戰局，其他玩家輸入分享代碼加入；不需要建立遊戲帳號。</div><small id="network-status">請選擇「建立真人房間」或「加入真人房間」。</small></div><div class="intro-foot">單人支援四方 AI 混戰；多人可選 FFA、2v2、3v3 或 4v4。</div></div></div>
  <div id="tutorial-overlay" class="overlay hidden" role="dialog" aria-modal="false" aria-labelledby="tutorial-title"><div class="result-card tutorial-card"><span id="tutorial-progress">實戰教學 1 / 4</span><h2 id="tutorial-title"></h2><p id="tutorial-copy"></p><div class="tutorial-actions"><button id="tutorial-back" class="gold-button secondary-button">上一步</button><button id="tutorial-next" class="gold-button" disabled>下一步</button><button id="tutorial-close" class="gold-button secondary-button">結束教學</button></div></div></div>
  <div id="result" class="overlay hidden"><div class="result-card"><span id="result-kicker">戰役結束</span><h2 id="result-title"></h2><p id="result-copy"></p><div class="result-actions"><button id="again" class="gold-button">再戰一局</button><button id="return-main-menu" class="gold-button secondary-button">返回主畫面</button></div></div></div>
  <div id="pause" class="overlay hidden"><div class="pause-card"><h2>戰場選單</h2><p>方向鍵或 W／S／Q／D 移動視角；按住滑鼠右鍵或中鍵拖曳可平移，短按右鍵移動／採集／攻擊，滾輪縮放，左鍵選取或框選；按住 Shift 再右鍵可攻擊移動，部隊會沿途交戰並繼續前進。運輸船靠岸後，選陸軍右鍵點船登船；選船右鍵點陸地卸載（最多四名）。A 全選軍隊，P 再右鍵設定巡邏路線的另一端，G 再右鍵指定守衛位置，Ctrl+1–4 設編隊，1–4 呼叫編隊。</p><div class="audio-settings"><label for="music-volume">背景音樂 <output id="music-volume-value"></output></label><input id="music-volume" type="range" min="0" max="100" aria-label="背景音樂音量"><label for="sfx-volume">戰鬥音效 <output id="sfx-volume-value"></output></label><input id="sfx-volume" type="range" min="0" max="100" aria-label="戰鬥音效音量"></div><button id="preview-naval-audio" class="gold-button" type="button">試聽海戰音效（開炮與命中）</button><div class="checkpoint-actions"><button id="save-checkpoint" class="gold-button">儲存戰局</button><button id="load-checkpoint" class="gold-button">載入戰局</button><button id="export-replay" class="gold-button">匯出重播</button><button id="choose-replay" class="gold-button">載入重播</button><input id="replay-file" class="hidden" type="file" accept="application/json,.json"></div><button id="reconnect" class="gold-button hidden">重新連線並還原戰局</button><button id="surrender" class="gold-button surrender-button">投降</button><button id="resume" class="gold-button">返回戰場</button><button id="leave-match" class="gold-button secondary-button">結束戰局並返回主畫面</button><a href="./legacy.html">舊版連線原型</a></div></div>
</div>
  <div id="challenge-prompt" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="challenge-title"><div class="result-card challenge-card"><span>公開邀請</span><h2 id="challenge-title">有人應邀挑戰</h2><p id="challenge-copy"></p><p>為了公平，選擇應戰後會結束目前 AI 戰局，並從全新 1 對 1 戰局開始。</p><div class="result-actions"><button id="accept-challenge" class="gold-button">結束 AI 戰局，開始真人對戰</button><button id="decline-challenge" class="gold-button secondary-button">繼續和 AI 玩，邀請保持開啟</button></div></div></div>`
const statsTracker=document.createElement('script');statsTracker.src='https://polik18.github.io/assets/site-stats.js?v=20261217-1';document.head.append(statsTracker)

const chatDock=document.createElement('aside');chatDock.id='chat-dock';chatDock.className='chat-dock hidden';chatDock.innerHTML='<button id="chat-toggle" class="gold-button secondary-button" type="button" aria-expanded="false">聊天室</button><div id="chat-notice" class="chat-notice hidden" role="status" aria-live="polite"><span id="chat-notice-copy"></span><button id="chat-notice-view" type="button">查看</button><button id="chat-notice-dismiss" type="button" aria-label="關閉聊天通知">×</button></div><div id="chat-panel" class="chat-panel hidden"><div class="chat-heading">房間文字聊天</div><div id="chat-log" class="chat-log" role="log" aria-live="off"></div><form id="chat-form" class="chat-form"><input id="chat-input" maxlength="240" autocomplete="off" aria-label="輸入聊天訊息" placeholder="輸入訊息…"><button class="gold-button" type="submit">送出</button></form></div>'
document.getElementById('game-root')!.append(chatDock)
let unreadChat=0,chatNoticeTimer=0
type ChatPacket={type:'chat';messageId:string;nickname:string;team:number;text:string;recipientCount?:number}
type ChatDelivery={packet:ChatPacket;total:number;targets:Set<number>;acked:Set<number>;sourcePeerId?:string;timer:number}
const seenChatMessages=new Set<string>(),chatDeliveries=new Map<string,ChatDelivery>(),authorityChatAcks=new Map<string,Set<number>>()
let chatMessageSequence=0
const bottomHud=document.getElementById('bottom-hud')!
function updateChatHudClearance(){const height=bottomHud.getBoundingClientRect().height;if(height>0)chatDock.style.setProperty('--chat-bottom-clearance',`${Math.ceil(height+12)}px`)}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateChatHudClearance).observe(bottomHud)
window.addEventListener('resize',updateChatHudClearance)

const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const mapHelp=document.getElementById('map-help')!
const touchControls='ontouchstart'in window||navigator.maxTouchPoints>0
if(touchControls)mapHelp.textContent='點選單位後點地面下令 · 拖曳平移 · 雙指縮放 · 雙擊同兵種全選'
const renderer=new Renderer(canvas,true)
const artLoading=document.createElement('div');artLoading.id='art-loading';artLoading.className='';artLoading.setAttribute('role','status');artLoading.innerHTML='<strong>正在整備戰場</strong><progress max="100" value="0"></progress><output>0%</output><small>各軍正在整裝，戰場即將開放。</small><button id="art-retry" type="button" hidden>重新整備</button>';document.body.append(artLoading)
let artLoaded=false,failedArtUrls:string[]=[],artPreload:Promise<boolean>
let pendingStart:{checkpoint:GameCheckpoint;message:string;gateId?:string}|null=null
const artProgress=artLoading.querySelector('progress') as HTMLProgressElement
const artProgressLabel=artLoading.querySelector('output') as HTMLOutputElement
const artStatus=artLoading.querySelector('small') as HTMLElement
const artRetryButton=artLoading.querySelector('#art-retry') as HTMLButtonElement
async function loadGameArt(urls:readonly string[],stage:'menu'|'battlefield'){
  artRetryButton.hidden=true
  artStatus.textContent=stage==='menu'?'各方將領正在集結…':'各軍正在集結；可先選擇勢力、調整軍樂，或邀請戰友。'
  artLoading.querySelector('strong')!.textContent=stage==='menu'?'正在召集指揮官':'正在整備戰場'
  artProgress.value=0
  const results=await preloadImageUrls(urls,undefined,(completed,total)=>{
    artProgress.value=total?Math.min(99,completed/total*100):0
    artProgressLabel.value=`${completed}/${total}`
  })
  failedArtUrls=results.filter(result=>!result.loaded).map(result=>result.url)
  if(failedArtUrls.length){
    artLoaded=false
    artProgress.value=99
    artProgressLabel.value='補給中斷'
    artStatus.textContent=`${failedArtUrls.length} 項戰場圖像尚未到位。請確認網路暢通，再按「重新整備」繼續集結。`
    console.warn('Battlefield artwork failed to load',failedArtUrls)
    artRetryButton.hidden=false
    artLoading.classList.remove('hidden')
    return false
  }
  artLoaded=stage==='battlefield'
  artProgress.value=100
  artProgressLabel.value=stage==='menu'?'集結完畢':'戰備就緒'
  artLoading.classList.add('hidden')
  return true
}
async function prepareGameArt(){
  artLoaded=false
  const menuUrls=ACTIVE_GAME_ART_URLS.filter(url=>url.includes('nanhai-faction-portraits-v2'))
  if(!await loadGameArt(menuUrls,'menu'))return false
  artLoading.dataset.menuReady='true'
  // Start renderer requests only after the menu's portrait has decoded.
  renderer.loadArt()
  return loadGameArt(ACTIVE_GAME_ART_URLS,'battlefield')
}
artPreload=prepareGameArt()
artRetryButton.addEventListener('click',()=>{if(failedArtUrls.length){artRetryButton.hidden=true;artPreload=prepareGameArt();void artPreload.then(ready=>{if(ready&&pendingStart){const pending=pendingStart;void receiveStartCheckpoint(pending.checkpoint,pending.message,pending.gateId)}})}})
const audio=new GameAudio()
let audioUnlockPromise:Promise<void>|null=null
function unlockAudio(){if(!audioUnlockPromise)audioUnlockPromise=audio.unlock().then(()=>{const button=document.getElementById('sound');button?.setAttribute('data-audio-ready','true');button?.setAttribute('aria-pressed','true');button?.setAttribute('aria-label','背景音樂與遊戲音效已開啟');if(button){button.textContent='聲音開';button.title='背景音樂與遊戲音效已開啟'}audio.commandFeedback('rally');const introButton=document.getElementById('intro-sound');if(introButton){introButton.textContent='音樂與音效已啟用';introButton.setAttribute('aria-pressed','true')}document.removeEventListener('pointerdown',unlockAudioFromGesture,true);document.removeEventListener('keydown',unlockAudioFromGesture,true)}).catch(error=>{audioUnlockPromise=null;document.getElementById('sound')?.setAttribute('data-audio-ready','false');throw error});return audioUnlockPromise}
function unlockAudioFromGesture(event:Event){if(event.target instanceof Element&&event.target.closest('.audio-settings'))return;void unlockAudio().catch(error=>console.warn('Audio could not unlock after a user gesture',error))}
document.addEventListener('pointerdown',unlockAudioFromGesture,true)
document.addEventListener('keydown',unlockAudioFromGesture,true)
function feedbackAtDestination(x:number,y:number,mode:string){const markerMode=mode==='attack-move'?'attack-move':mode==='patrol'?'patrol':mode==='rally'?'rally':'move';renderer.commandMarker(x,y,markerMode);audio.commandFeedback(markerMode)}
let game:RTSGame|null=null
if(import.meta.env.DEV)(window as Window&{__gameDebug?:{tick:()=>number|null;screenPointFor:(type:BuildingType,team:Team)=>Point|null;centerOn:(type:BuildingType,team:Team)=>boolean}}).__gameDebug={tick:()=>game?.tick??null,screenPointFor:(type,team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team);return building?{x:(building.x-renderer.camera.x)*renderer.camera.zoom,y:(building.y-renderer.camera.y)*renderer.camera.zoom}:null},centerOn:(type,team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team);if(!building)return false;renderer.center(building.x,building.y);return true}}
let authorityCheckpoint:GameCheckpoint|null=null
const peerCheckpoints=new Map<string,GameCheckpoint>()
const peerSnapshotCounts=new Map<string,number>()
const peerResyncPending=new Set<string>()
let chosen:Faction='jianguo'
let matchSize=2
let aiDifficulty:'easy'|'standard'|'hard'='easy'
let teamMode:'ffa'|'2v2'|'3v3'|'4v4'='ffa'
let roomCapacity:2|4|6|8=2
let chosenMap:MapId='strait'
const network=new V2Multiplayer()
if(import.meta.env.DEV)(window as Window&{__gameNetwork?:V2Multiplayer}).__gameNetwork=network
const authConfigured=Boolean(import.meta.env.VITE_AUTH_SERVER_URL)
const authorityTransport=import.meta.env.VITE_AUTH_TRANSPORT==='websocket'?'WSS':'WebRTC DataChannel'
const multiplayerHelp=document.querySelector('.network-panel small')
if(multiplayerHelp)multiplayerHelp.textContent=authConfigured?`目前使用 ${authorityTransport} 連接權威伺服器；伺服器負責模擬戰局，支援斷線重連與 AI 接手。`:'建立房間召集戰友，或輸入房間代碼加入戰局。玩家彼此連線作戰；房主離開會結束本局。'
let actionSequence=0
const pendingActionTimers=new Map<string,number>()
const pendingActionLabels=new Map<string,string>()
let online=false,started=false,roomReady=false,playerTeam:Team=0,hostHumans=new Map<string,Team>(),peerFactions=new Map<string,Faction>(),peerNicknames=new Map<string,string>(),peerReady=new Map<string,boolean>(),lobbyPlayers:V2LobbyPlayer[]=[],localReady=false,lastSync=0
let matchmakingAiGame=false,pendingChallengePeer:string|null=null
let battleHolding=false,battleGateId='',battleCountdown=0,lastHostSnapshot=0,battleRecovery=false,resumeRequested=false
let battleReadyPeers=new Set<string>()
const battleGate=document.createElement('div');battleGate.id='battle-gate';battleGate.className='overlay hidden';battleGate.setAttribute('role','dialog');battleGate.setAttribute('aria-modal','true');battleGate.innerHTML='<div class="result-card"><h2>各軍正在整備</h2><p id="battle-gate-copy" role="status"></p><button id="battle-wait" class="gold-button">等待戰友歸隊</button><button id="battle-reconnect" class="gold-button secondary-button">重新連線</button><button id="battle-new-ai" class="gold-button secondary-button">結束本局，另開 AI 戰局</button><button id="battle-leave" class="gold-button secondary-button">結束本局，返回主畫面</button></div>';document.body.append(battleGate)
function showBattleGate(message:string){window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=true;battleGate.classList.remove('hidden');document.getElementById('battle-reconnect')!.classList.toggle('hidden',network.role!=='guest');document.getElementById('battle-gate-copy')!.textContent=message}
function clearBattleGate(){battleRecovery=false;resumeRequested=false;window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=false;battleGateId='';battleReadyPeers.clear();battleGate.classList.add('hidden')}
function holdBattleStart(){
  window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=true
  if(network.role==='host'){battleGateId=`${Date.now()}-${Math.random().toString(36).slice(2)}`;battleReadyPeers=new Set(hostHumans.keys())}
  showBattleGate(network.role==='host'?'等待所有戰友完成戰場整備；雙方就緒後才會倒數開戰。':'戰場已備妥，等待所有戰友就緒後一同開戰。')
}
function countDownBattle(id:string){
  if(id!==battleGateId)return
  battleRecovery=false;resumeRequested=false
  window.clearInterval(battleCountdown)
  const until=performance.now()+3000
  showBattleGate('全軍就緒，3 秒後開戰！')
  battleCountdown=window.setInterval(()=>{
    if(id!==battleGateId){window.clearInterval(battleCountdown);return}
    const remaining=Math.ceil((until-performance.now())/1000)
    if(remaining<=0){window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=false;battleGate.classList.add('hidden');lastTime=0;accumulator=0;lastHostSnapshot=performance.now();status(network.role==='host'?(game?.tick===0?'公平新戰局已開始，指揮官請下令！':'戰友已歸隊，戰局繼續。'):`多人戰局進行中 · 席位 ${playerTeam+1}`);toast('全軍出擊！')}
    else document.getElementById('battle-gate-copy')!.textContent=`全軍就緒，${remaining} 秒後開戰！`
  },100)
}
function releaseReadyBattle(){if(network.role!=='host'||!battleHolding||battleCountdown||battleReadyPeers.size||document.visibilityState==='hidden')return;network.send({type:'battle-go',gateId:battleGateId});countDownBattle(battleGateId)}
function hostUnavailable(message:string){battleRecovery=true;resumeRequested=false;showBattleGate(message)}
function noteHostSnapshot(){lastHostSnapshot=performance.now();if(battleRecovery&&!resumeRequested&&network.role==='guest'){resumeRequested=true;network.send({type:'request-resume'})}}
function notifyHostPause(){if(!online||network.authoritative||network.role!=='host'||!started||matchmakingAiGame)return;holdBattleStart();showBattleGate('指揮官暫離，戰局已暫停；回到戰場後等待各軍就緒。');network.send({type:'host-paused',gateId:battleGateId})}
function requestBattleResume(){
  if(!online||network.authoritative||network.role!=='host'||!started||matchmakingAiGame)return
  holdBattleStart();for(const [peerId] of hostHumans)sendPeerCheckpoint(peerId,'start',true);releaseReadyBattle()
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')notifyHostPause();else if(network.role==='guest'&&online&&battleHolding&&battleGateId)network.send({type:'battle-ready',gateId:battleGateId});else requestBattleResume()})
document.getElementById('battle-wait')!.addEventListener('click',()=>{if(network.role==='host')requestBattleResume();else{document.getElementById('battle-gate-copy')!.textContent='戰局保持暫停，正在等待房主歸隊；也可重新連線或結束本局。';if(network.connectedCount)network.send({type:'request-resume'})}})
document.getElementById('battle-reconnect')!.addEventListener('click',()=>{document.getElementById('battle-gate-copy')!.textContent='正在重新聯繫房主，請稍候…';document.getElementById('reconnect')!.click()})
document.getElementById('battle-new-ai')!.addEventListener('click',()=>{returnToMainMenu();start()})
document.getElementById('battle-leave')!.addEventListener('click',returnToMainMenu)
setInterval(()=>{if(online&&!network.authoritative&&network.role==='guest'&&started&&game?.winner===null&&!game?.draw&&performance.now()-lastHostSnapshot>5000)hostUnavailable('已暫停等待房主：房主可能暫離或斷線。可等待歸隊，或結束本局另開 AI 戰局；新戰局不延續本局戰績。')},1000)
let joinAttemptPending=false,joinSequence=0
const joinRequestStatus=document.createElement('div');joinRequestStatus.id='join-request-status';joinRequestStatus.className='join-request-status hidden';joinRequestStatus.setAttribute('role','status')
const joinRequestCopy=document.createElement('strong');const cancelJoin=document.createElement('button');cancelJoin.type='button';cancelJoin.textContent='取消應戰';cancelJoin.className='gold-button secondary-button';joinRequestStatus.append(joinRequestCopy,cancelJoin)
document.getElementById('network-status')!.before(joinRequestStatus)
function updateJoinRequest(message:string,pending=true){
  joinAttemptPending=pending
  joinRequestCopy.textContent=message
  joinRequestStatus.classList.toggle('hidden',!message)
  cancelJoin.hidden=!pending
  const join=document.getElementById('join-room') as HTMLButtonElement
  ;(document.getElementById('create-room') as HTMLButtonElement).disabled=pending
  join.disabled=pending;join.textContent=pending?'挑戰已送出，等待回應':'加入房間'
  join.setAttribute('aria-busy',String(pending))
  ;(document.getElementById('room-code') as HTMLInputElement).disabled=pending
  document.querySelectorAll<HTMLButtonElement>('[data-public-join]').forEach(button=>{button.disabled=pending;button.textContent=pending?'已有挑戰等待回應':'加入應戰'})
}
cancelJoin.addEventListener('click',()=>{pendingStart=null;joinSequence++;network.close();online=false;roomReady=false;localReady=false;readyButton.classList.add('hidden');roomRoster.classList.add('hidden');chatDock.classList.add('hidden');updateJoinRequest('已取消應戰，可重新選擇對手。',false);status('已取消應戰。')})
const lobbyLatencies=new Map<number,number>()
let lastLobbyLatencyBroadcast=0
const roomRoster=document.getElementById('room-roster')!
let buildMode:BuildingType|null=null
let tab:'build'|'train'|'era'|'research'|'market'='build'
let commandContextKey=''
let commandGridDeferred=false
let commandGridPointerReleased=false
let commandGridPointerInside=false
let commandGridPointerDown=false
const commandGrid=document.getElementById('command-grid')!
commandGrid.addEventListener('pointerenter',()=>{commandGridPointerInside=true;commandGridDeferred=true})
commandGrid.addEventListener('pointerleave',()=>{commandGridPointerInside=false;if(commandGridDeferred&&!commandGridPointerDown&&!commandGridPointerReleased){commandGridDeferred=false;updateHud()}})
commandGrid.addEventListener('focusout',event=>{if(!commandGrid.contains(event.relatedTarget as Node|null)&&commandGridDeferred){commandGridDeferred=false;updateHud()}})
commandGrid.addEventListener('pointerdown',()=>{commandGridPointerDown=true})
function finishCommandGridPointer(event:PointerEvent){
  if(!commandGridPointerDown)return
  commandGridPointerDown=false
  // Keep the pressed card alive until its click runs. Pointerup and click can
  // arrive in separate tasks on slower browsers; a timer here removed the card.
  if(event.target instanceof Node&&commandGrid.contains(event.target))return
  commandGridPointerReleased=true
  setTimeout(()=>{
    if(event.pointerType==='touch')commandGridPointerInside=false
    if(commandGrid.contains(document.activeElement))(document.activeElement as HTMLElement).blur()
    if(commandGridDeferred){commandGridDeferred=false;updateHud()}
  },0)
}
window.addEventListener('pointerup',finishCommandGridPointer)
window.addEventListener('pointercancel',finishCommandGridPointer)
let dragging:Point|null=null
let edgePointer:Point={x:-100,y:-100}
let pointerOnWorld=false
let panLast:Point|null=null
let panOrigin:Point|null=null
let panMoved=false
let panButton:1|2|null=null
let panResetTimer=0
let lastTime=0,accumulator=0,lastHud=0
let paused=false
let replayMode=false,replayFinishNotified=false,replayPlaying=true,replaySpeed=1
let tutorialActive=false,tutorialIndex=0,tutorialStepDone=false,tutorialInitialInfantry=0
let toastUntil=0
let touchGesture:{x:number;y:number;lastX:number;lastY:number;moved:boolean}|null=null
let pinchState:{distance:number;midpoint:Point}|null=null
let lastTouchTap:{x:number;y:number;time:number}|null=null
let patrolCommandPending=false,guardCommandPending=false,demolishCommandPending=false
const keys=new Set<string>()
const groups:Record<string,number[]>={}

function toast(message:string){const el=document.getElementById('toast')!;el.textContent=message;el.classList.remove('hidden');toastUntil=performance.now()+2800}
function syncChatUnread(){const button=document.getElementById('chat-toggle')!;button.textContent=unreadChat?`聊天室（${unreadChat}）`:'聊天室';document.getElementById('chat-log')!.setAttribute('aria-live',document.getElementById('chat-panel')!.classList.contains('hidden')?'off':'polite')}
function markChatRead(){unreadChat=0;document.getElementById('chat-notice')!.classList.add('hidden');window.clearTimeout(chatNoticeTimer);syncChatUnread()}
function resetChatRoom(){document.getElementById('chat-log')!.replaceChildren();document.getElementById('chat-panel')!.classList.add('hidden');document.getElementById('chat-toggle')!.setAttribute('aria-expanded','false');chatDock.classList.remove('open');for(const delivery of chatDeliveries.values())window.clearTimeout(delivery.timer);chatDeliveries.clear();authorityChatAcks.clear();seenChatMessages.clear();unreadChat=0;markChatRead()}
function addChatMessage(nickname:string,text:string,incoming=false,senderTeam?:number,messageId?:string,deliveryText?:string){if(messageId&&seenChatMessages.has(messageId))return false;if(messageId){seenChatMessages.add(messageId);if(seenChatMessages.size>500)seenChatMessages.delete(seenChatMessages.values().next().value!)}const log=document.getElementById('chat-log')!,row=document.createElement('p');row.className='chat-message';if(messageId)row.dataset.messageId=messageId;const name=document.createElement('strong');name.textContent=nickname.slice(0,16);const body=document.createElement('span');body.textContent=text.slice(0,240);row.append(name,body);if(deliveryText){const delivery=document.createElement('small');delivery.className='chat-delivery';delivery.textContent=deliveryText;row.append(delivery)}log.append(row);while(log.childElementCount>60){const removed=log.firstElementChild as HTMLElement|null;const removedId=removed?.dataset.messageId;if(removedId){const pending=chatDeliveries.get(removedId);if(pending)window.clearTimeout(pending.timer);chatDeliveries.delete(removedId);authorityChatAcks.delete(removedId)}removed?.remove()}log.scrollTop=log.scrollHeight;if(incoming&&senderTeam!==playerTeam){const panel=document.getElementById('chat-panel')!;if(!panel.classList.contains('hidden')&&document.visibilityState==='visible'){markChatRead();return true}unreadChat++;syncChatUnread();document.getElementById('chat-notice-copy')!.textContent=`${nickname.slice(0,16)}：${text.slice(0,100)}`;document.getElementById('chat-notice')!.classList.remove('hidden');window.clearTimeout(chatNoticeTimer);chatNoticeTimer=window.setTimeout(()=>document.getElementById('chat-notice')!.classList.add('hidden'),5000)}return true}
function chatStatusNode(messageId:string){return document.querySelector<HTMLElement>(`#chat-log [data-message-id="${CSS.escape(messageId)}"] .chat-delivery`)}
function setChatDeliveryStatus(messageId:string,delivered:number,total:number,complete=false){const node=chatStatusNode(messageId);if(node)node.textContent=complete?`已送達 ${delivered}/${total}`:delivered?`已送達 ${delivered}/${total} · 等待中`:'傳送中';const pending=chatDeliveries.get(messageId);if(pending){pending.total=total;if(complete){window.clearTimeout(pending.timer);pending.timer=0;return}window.clearTimeout(pending.timer);pending.timer=window.setTimeout(()=>{const status=chatStatusNode(messageId);if(!status)return;status.textContent=delivered?`已送達 ${delivered}/${total}，尚未全員確認`:'已送出，尚未確認';if(!status.parentElement?.querySelector('[data-chat-retry]')){const retry=document.createElement('button');retry.type='button';retry.dataset.chatRetry=messageId;retry.textContent='重試';retry.className='chat-retry';status.after(retry)}},5000)}}
function addChatDelivery(packet:ChatPacket,total:number,targets:number[],sourcePeerId?:string,acked:number[]=[]){const delivery:ChatDelivery={packet,total:Math.max(1,total),targets:new Set(targets),acked:new Set(acked),sourcePeerId,timer:0};chatDeliveries.set(packet.messageId,delivery);setChatDeliveryStatus(packet.messageId,delivery.acked.size,delivery.total,delivery.acked.size>=delivery.total);return delivery}
function finishHostChatDelivery(messageId:string,delivery:ChatDelivery){const delivered=delivery.acked.size,complete=delivered>=delivery.total;setChatDeliveryStatus(messageId,delivered,delivery.total,complete);if(delivery.sourcePeerId)network.send({type:'chat-status',messageId,delivered,total:delivery.total,complete},delivery.sourcePeerId)}
function retryChatDelivery(messageId:string){const delivery=chatDeliveries.get(messageId);if(!delivery)return;window.clearTimeout(delivery.timer);if(network.role==='host'&&!network.authoritative){for(const [peerId,team] of hostHumans)if(delivery.targets.has(team)&&!delivery.acked.has(team))network.send(delivery.packet,peerId)}else network.send(delivery.packet);setChatDeliveryStatus(messageId,delivery.acked.size,delivery.total,false)}
document.getElementById('chat-log')!.addEventListener('click',event=>{const target=event.target as HTMLElement;const messageId=target.closest<HTMLButtonElement>('[data-chat-retry]')?.dataset.chatRetry;if(messageId)retryChatDelivery(messageId)})
function newChatMessageId(){return `${Date.now().toString(36)}-${(++chatMessageSequence).toString(36)}-${crypto.randomUUID()}`}
const replicatedAudioTypes=new Set<BattleEvent['type']>(['work','shot','hit','blast','heal','hoof','recycle','air-raid','air-raid-clear'])
function relayBattleAudio(event:BattleEvent){if(!replicatedAudioTypes.has(event.type))return;for(const [peerId] of hostHumans)network.send({type:'battle-audio',event},peerId)}
function playReplicatedBattleAudio(value:unknown){if(Array.isArray(value)){for(const event of value)playReplicatedBattleAudio(event);return}if(!value||typeof value!=='object')return;const event=value as Partial<BattleEvent>;if(typeof event.type==='string'&&replicatedAudioTypes.has(event.type as BattleEvent['type']))audio.play(event as BattleEvent)}
function sendChatMessage(text:string){const clean=text.trim().slice(0,240);if(!clean||!online)return false;const messageId=newChatMessageId(),packet:ChatPacket={type:'chat',messageId,nickname:playerNickname(),team:playerTeam,text:clean};if(network.authoritative||network.role==='guest'){if(!network.send(packet)){toast('聊天訊息未送出：連線尚未就緒，訊息仍保留在輸入框');return false}const total=Math.max(1,(game?.factions.length??2)-1||network.connectedCount);addChatMessage(playerNickname(),clean,false,playerTeam,messageId,'傳送中');addChatDelivery(packet,total,[],undefined);return true}else if(network.role==='host'){const targets=[...hostHumans.values()],total=targets.length;if(!total||!network.send(packet)){toast('目前沒有可送達的真人玩家；訊息仍保留在輸入框');return false}addChatMessage(playerNickname(),clean,false,playerTeam,messageId,total?'傳送中':'');addChatDelivery(packet,total,targets);return true}else{toast('請先加入真人房間才能聊天');return false}}
document.getElementById('chat-toggle')!.addEventListener('click',()=>{const panel=document.getElementById('chat-panel')!,button=document.getElementById('chat-toggle')!,opening=panel.classList.contains('hidden');panel.classList.toggle('hidden',!opening);chatDock.classList.toggle('open',opening);button.setAttribute('aria-expanded',String(opening));syncChatUnread();if(opening){markChatRead();(document.getElementById('chat-input') as HTMLInputElement).focus()}})
document.getElementById('chat-notice-view')!.addEventListener('click',()=>{if(document.getElementById('chat-panel')!.classList.contains('hidden'))document.getElementById('chat-toggle')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));else markChatRead()})
document.getElementById('chat-notice-dismiss')!.addEventListener('click',()=>document.getElementById('chat-notice')!.classList.add('hidden'))
document.getElementById('chat-form')!.addEventListener('submit',event=>{event.preventDefault();const input=document.getElementById('chat-input') as HTMLInputElement;if(sendChatMessage(input.value))input.value=''})
function hideToast(t:number){if(t>toastUntil)document.getElementById('toast')!.classList.add('hidden')}
function costText(data:Record<Resource,number>){return (Object.keys(RESOURCE_NAMES) as Resource[]).filter(k=>data[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${data[k]}`).join(' · ')||'免費'}
const unitSpriteIndex:Record<string,number>={worker:0,infantry:1,archer:2,cavalry:3,cannon:4,transport:5,gunboat:6,fastboat:7,warship:8,destroyer:9,armoredship:10,aircraft:11,interceptor:12,bomber:13,'aa-vehicle':4}
const buildingSpriteCell:Record<string,[number,number]>={hq:[0,0],barracks:[1,0],range:[2,0],stable:[3,0],forge:[0,1],dock:[1,1],airfield:[2,1],house:[3,1],farm:[0,2],outpost:[1,2],tower:[2,2],windfarm:[3,2]}
const unitSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-units-atlas-jianguo-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-units-atlas-guoyu-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-units-atlas-shiyou-v1.webp',import.meta.url).href}
const modernUnitSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-units-atlas-jianguo-modern-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-units-atlas-guoyu-modern-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-units-atlas-shiyou-modern-v1.webp',import.meta.url).href}
const buildingSheetUrl=new URL('../assets/nanhai-building-atlas-v3.webp',import.meta.url).href
const churchImageUrl=new URL('../assets/nanhai-church-v1.webp',import.meta.url).href
const windfarmImageUrl=new URL('../assets/nanhai-windfarm-v1.webp',import.meta.url).href
const buildingEraSheetUrls=[buildingSheetUrl,new URL('../assets/nanhai-building-atlas-industrial-v1.webp',import.meta.url).href,new URL('../assets/nanhai-building-atlas-modern-v1.webp',import.meta.url).href,new URL('../assets/nanhai-building-atlas-renewable-v1.webp',import.meta.url).href]
const aaVehicleSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-aa-jianguo-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-aa-guoyu-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-aa-shiyou-v1.webp',import.meta.url).href}
const resourceSheetUrl=new URL('../assets/nanhai-resource-atlas-v1.webp',import.meta.url).href
const mineImageUrl=new URL('../assets/nanhai-mine-v1.webp',import.meta.url).href
const quarryImageUrl=new URL('../assets/nanhai-quarry-v1.webp',import.meta.url).href
const shelterImageUrl=new URL('../assets/nanhai-shelter-v1.webp',import.meta.url).href
function icon(type:string){
  if(type==='shelter')return `<span class="command-art building-art" role="img" aria-label="防空洞插畫" style="background-image:url('${shelterImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='mine'||type==='quarry'){const artUrl=type==='quarry'?quarryImageUrl:mineImageUrl;return `<span class="command-art building-art" role="img" aria-label="${type==='mine'?'礦坑':'石礦'}插畫" style="background-image:url('${artUrl}');background-size:contain;background-position:center"></span>`}
  if(type==='church')return `<span class="command-art building-art" role="img" aria-label="教堂插畫" style="background-image:url('${churchImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='windfarm'&&(game?.era[playerTeam]??0)===0)return `<span class="command-art building-art" role="img" aria-label="風力發電站插畫" style="background-image:url('${windfarmImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='aa-vehicle'){const faction=game?.factions[playerTeam]??chosen;return `<span class="command-art unit-art" style="background-image:url('${aaVehicleSheetUrls[faction]}');background-size:contain;background-position:center"></span>`}
  if(type in unitSpriteIndex){const index=unitSpriteIndex[type],x=-(index%4)*35,y=-Math.floor(index/4)*35,faction=game?.factions[playerTeam]??chosen,sheet=(game?.era[playerTeam]??0)>=2?modernUnitSheetUrls[faction]:unitSheetUrls[faction];return `<span class="command-art unit-art" style="background-image:url('${sheet}');background-position:${x}px ${y}px"></span>`}
  const typeCell=type in buildingSpriteCell?buildingSpriteCell[type]:type==='market'?[1,1]:type==='research'?[0,1]:[0,0],column=typeCell[0],row=typeCell[1]
  return `<span class="command-art building-art" style="background-image:url('${buildingSheetUrl}');background-position:${-column*35}px ${-row*35}px"></span>`
}
function resourceArt(resource:Resource){
  const index=(Object.keys(RESOURCE_NAMES) as Resource[]).indexOf(resource)
  return `<span class="resource-art" role="img" aria-label="${RESOURCE_NAMES[resource]}" style="background-image:url('${resourceSheetUrl}');background-size:500% 100%;background-position:${index*25}% center"></span>`
}

const nicknameInput=document.getElementById('player-nickname') as HTMLInputElement
const options=document.getElementById('faction-options')!
nicknameInput.value=localStorage.getItem('nanhai-player-nickname')??''
function playerNickname(){const value=nicknameInput.value.trim().replace(/[<>]/g,'').slice(0,16);return value||'玩家'}
nicknameInput.addEventListener('input',()=>{nicknameInput.value=nicknameInput.value.slice(0,16);localStorage.setItem('nanhai-player-nickname',nicknameInput.value.trim())})
const factionPortraitSheet=new URL('../assets/nanhai-faction-portraits-v2.webp',import.meta.url).href
for(const [id,f] of Object.entries(FACTIONS) as Array<[Faction,typeof FACTIONS[Faction]]>){const b=document.createElement('button');b.className=`faction-choice ${id}`;b.dataset.faction=id;b.innerHTML=`<span class="faction-portrait" style="--faction:${f.color}"><img class="portrait-sheet ${id}" src="${factionPortraitSheet}" alt="${f.name}角色插畫"></span><span><strong>${f.name}</strong><small>${f.slogan}</small></span><span class="choice-check">✓</span>`;options.append(b)}
options.querySelector<HTMLButtonElement>('[data-faction=jianguo]')!.classList.add('active')
function selectFaction(id:Faction){chosen=id;options.querySelectorAll<HTMLButtonElement>('button').forEach(v=>v.classList.toggle('active',v.dataset.faction===id));if(online&&!started){localReady=false;if(network.authoritative||network.role==='guest')network.send({type:'hello',faction:chosen,nickname:playerNickname()});else if(network.role==='host')broadcastPeerLobby();renderLobbyControls()}}
Array.from(options.querySelectorAll<HTMLButtonElement>('button')).forEach(button=>button.addEventListener('click',()=>selectFaction(button.dataset.faction as Faction)))
document.getElementById('match-size')!.addEventListener('change',e=>{matchSize=Number((e.target as HTMLSelectElement).value)})
document.getElementById('ai-difficulty')!.addEventListener('change',e=>{aiDifficulty=(e.target as HTMLSelectElement).value as typeof aiDifficulty})
const teamModeSelect=document.getElementById('team-mode') as HTMLSelectElement
teamModeSelect.append(new Option('4v4 聯盟','4v4'))
teamModeSelect.append(new Option('3v3 聯盟','3v3'))
const roomSizeSelect=document.createElement('select')
roomSizeSelect.id='room-size'
for(const count of [2,4,6,8] as const)roomSizeSelect.add(new Option(`${count} 席`,String(count)))
const roomSizeLabel=document.createElement('label')
roomSizeLabel.append('真人房間席位',roomSizeSelect)
document.querySelector('.network-panel')!.prepend(roomSizeLabel)
roomSizeSelect.addEventListener('change',()=>{roomCapacity=Number(roomSizeSelect.value) as 2|4|6|8})
teamModeSelect.addEventListener('change',()=>{
  teamMode=teamModeSelect.value as 'ffa'|'2v2'|'3v3'|'4v4'
  if(teamMode==='2v2'||teamMode==='3v3'||teamMode==='4v4'){
    roomCapacity=teamMode==='2v2'?4:teamMode==='3v3'?6:8
    roomSizeSelect.value=String(roomCapacity)
    roomSizeSelect.disabled=true
  }else{
    roomCapacity=Number(roomSizeSelect.value) as 2|4|6|8
    roomSizeSelect.disabled=false
  }
})
document.getElementById('map-choice')!.addEventListener('change',e=>{chosenMap=(e.target as HTMLSelectElement).value as MapId})

async function receiveStartCheckpoint(checkpoint:GameCheckpoint, message:string,gateId?:string){const count=checkpoint?.state?.factions?.length;if(!Number.isInteger(count))return;const pending={checkpoint,message,gateId};pendingStart=pending;if(!artLoaded)artLoading.classList.remove('hidden');await artPreload;if(pendingStart!==pending)return;if(!artLoaded||!network.role||network.role==='host')return;updateJoinRequest('',false);online=true;playerTeam=network.team as Team;beginMatch(count!,[]);const restored=Boolean(game?.restoreCheckpoint(checkpoint));if(restored){pendingStart=null;authorityCheckpoint=checkpoint;lastHostSnapshot=performance.now();if(gateId){battleGateId=gateId;if(document.visibilityState!=='hidden')network.send({type:'battle-ready',gateId})}else clearBattleGate();updateHud();status(gateId?'戰場已備妥，等待全軍就緒後開戰。':message)}}
function beginMatch(count:number,aiTeams:Team[]){if(!artLoaded){artLoading.classList.remove('hidden');void artPreload.then(ready=>{if(ready)beginMatch(count,aiTeams)});return}if(online&&!network.authoritative&&!matchmakingAiGame)holdBattleStart();else clearBattleGate();replayMode=false;replayPlaying=false;replayFinishNotified=false;authorityCheckpoint=null;const alliances=Array.from({length:count},(_,team)=>online&&teamMode==='2v2'&&count===4?(team===0||team===3?0:1):online&&teamMode==='3v3'&&count===6?(team<3?0:1):online&&teamMode==='4v4'&&count===8?(team<4?0:1):team);game=new RTSGame(chosen,'jianguo',aiTeams.length>0,count,aiTeams,alliances,chosenMap,!online&&aiTeams.length?aiDifficulty:'standard');game.setPlayerName(playerTeam,playerNickname());canvas.dataset.playerName=game.playerNames[playerTeam];canvas.setAttribute('aria-label',`${game.playerNames[playerTeam]}的南海爭霸戰場`);for(const [peerId,seat] of hostHumans){game.setPlayerName(seat,peerNicknames.get(peerId)??`玩家 ${seat+1}`);const faction=peerFactions.get(peerId);if(faction)game.setFaction(seat,faction)}started=true;document.getElementById('game-root')!.append(chatDock);chatDock.classList.remove('in-lobby');chatDock.classList.add('in-match');paused=false;buildMode=null;renderer.buildGhost=null;readyButton.classList.add('hidden');startOnlineButton.classList.add('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===playerTeam);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);document.getElementById('intro')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const matchmakingToggle=document.getElementById('matchmaking-toggle')!;matchmakingToggle.classList.toggle('hidden',online&&!matchmakingAiGame||tutorialActive||replayMode);updateMatchmakingButton();updateChatHudClearance();document.querySelector('.checkpoint-actions')!.classList.toggle('hidden',online);unlockAudio().catch(()=>toast('背景音樂無法播放，請檢查音訊檔或瀏覽器設定'));toast(tutorialActive?'練習戰場已開始；完成右側步驟即可熟悉基本操作。':`戰場：${MAPS[game.mapId].name}。工人採集後須運回主城或前哨；摧毀對手主城取得勝利！`);updateHud()}
function start(){pendingStart=null;network.close();matchmakingAiGame=false;pendingChallengePeer=null;(document.getElementById('share-city') as HTMLInputElement).disabled=false;hostHumans.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();lobbyPlayers=[];roomReady=false;online=false;started=false;playerTeam=0;document.getElementById('start-online')!.classList.add('hidden');document.getElementById('ready-online')!.classList.add('hidden');beginMatch(matchSize,Array.from({length:matchSize-1},(_,i)=>i+1) as Team[])}
function returnToMainMenu(){
  pendingStart=null
  if(online&&network.role==='host'&&started&&!network.authoritative)network.send({type:'host-left'})
  clearBattleGate()
  joinSequence++;updateJoinRequest('',false)
  network.close();matchmakingAiGame=false;pendingChallengePeer=null;(document.getElementById('share-city') as HTMLInputElement).disabled=false;chatDock.classList.add('hidden');chatDock.classList.remove('open','in-match');resetChatRoom();for(const timer of pendingActionTimers.values())clearTimeout(timer);pendingActionTimers.clear();pendingActionLabels.clear();game=null;authorityCheckpoint=null;peerCheckpoints.clear();peerSnapshotCounts.clear();peerResyncPending.clear();hostHumans.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();lobbyPlayers=[];lobbyLatencies.clear();roomReady=false;localReady=false;online=false;started=false;paused=false;replayMode=false;replayPlaying=true;replayFinishNotified=false;tutorialActive=false;buildMode=null;patrolCommandPending=false;guardCommandPending=false;lastTouchTap=null;touchGesture=null;pinchState=null;dragging=null;renderer.buildGhost=null
  closeTutorial();document.getElementById('pause')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('air-raid-banner')!.classList.add('hidden');document.getElementById('intro')!.classList.remove('hidden');document.getElementById('top-hud')!.classList.add('hidden');document.getElementById('bottom-hud')!.classList.add('hidden')
  for(const id of ['room-share','ready-online','start-online','reconnect','room-roster'])document.getElementById(id)!.classList.add('hidden')
  document.getElementById('join-room-panel')!.classList.add('hidden');(document.getElementById('room-code') as HTMLInputElement).value='';document.getElementById('room-share-code')!.textContent='';document.querySelector('.checkpoint-actions')!.classList.remove('hidden')
  status('已返回主畫面；可開始單人戰局，或建立／加入真人房間。')
}
function status(message:string){const el=document.getElementById('network-status');if(el)el.textContent=message}
function updateMatchmakingButton(){const button=document.getElementById('matchmaking-toggle') as HTMLButtonElement|null;if(!button)return;const published=(document.getElementById('publish-invite') as HTMLButtonElement|null)?.dataset.published==='true';button.textContent=published?'取消公開邀請':'公開邀請';button.setAttribute('aria-pressed',String(published))}
function showChallengePrompt(peerId:string){if(!matchmakingAiGame||!started||!game)return;if(pendingChallengePeer&&pendingChallengePeer!==peerId){network.kickPeer(peerId);return}if(pendingChallengePeer===peerId&&!document.getElementById('challenge-prompt')!.classList.contains('hidden')){network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);return}pendingChallengePeer=peerId;const name=peerNicknames.get(peerId)||`玩家 ${hostHumans.get(peerId)!+1}`;document.getElementById('challenge-copy')!.textContent=`${name} 已加入公開邀請房間。你可以結束目前 AI 戰局，重新開始一場公平的真人對戰；或繼續與 AI 玩，並保留這個公開邀請。`;document.getElementById('challenge-prompt')!.classList.remove('hidden');network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);toast(`${name} 已應邀；請選擇是否結束 AI 戰局應戰。`)}
function declineChallenge(){const peerId=pendingChallengePeer;if(!peerId)return;pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden');network.kickPeer(peerId);status('已婉拒這位玩家並繼續 AI 戰局；公開邀請仍有效。');toast('繼續與 AI 對戰；公開邀請仍有效。')}
function acceptChallenge(){const peerId=pendingChallengePeer;if(!peerId||!hostHumans.has(peerId)){toast('應邀玩家已離開，請重新整理邀請清單再試一次。');document.getElementById('challenge-prompt')!.classList.add('hidden');pendingChallengePeer=null;return}const faction=peerFactions.get(peerId)??'jianguo',nickname=peerNicknames.get(peerId)??`玩家 ${hostHumans.get(peerId)!+1}`;pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden');network.lockRoom();(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published='false';matchmakingAiGame=false;roomCapacity=2;teamMode='ffa';online=true;beginMatch(2,[]);const team=hostHumans.get(peerId)!;game!.setFaction(team,faction);game!.setPlayerName(team,nickname);const sent=sendPeerCheckpoint(peerId,'start',true);status(sent?`已接受 ${nickname} 的挑戰；公平新戰局已建立，等待各軍就緒。`:'真人戰局已建立，但初始同步失敗，請檢查連線。');toast(sent?`已接受應戰：${nickname}，全軍就緒後開始公平 1 對 1！`:'初始戰局同步失敗，請稍後重新連線。');updateMatchmakingButton()}
async function startAiWhileWaiting(){if(!roomReady||network.role!=='host'||(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published!=='true'){toast('請先建立房間並公開邀請，再開始 AI 戰局。');return}if(hostHumans.size){toast('已有玩家加入房間；請先開始真人戰局或請對方離開。');return}matchmakingAiGame=true;online=true;localReady=false;beginMatch(matchSize,Array.from({length:matchSize-1},(_,index)=>index+1) as Team[]);const button=document.getElementById('matchmaking-toggle') as HTMLButtonElement;button.classList.remove('hidden');updateMatchmakingButton();toast('AI 戰局已開始；公開邀請仍在等待，玩家加入時會通知你。')}
function stopMatchmaking(){if(pendingChallengePeer)network.kickPeer(pendingChallengePeer);pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden');if((document.getElementById('publish-invite') as HTMLButtonElement).dataset.published==='true')network.unpublishInvite();network.close();hostHumans.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();roomReady=false;online=false;matchmakingAiGame=false;if(game&&started)game.setAiTeams(Array.from({length:game.playerNames.length-1},(_,index)=>index+1) as Team[]);const publishButton=document.getElementById('publish-invite') as HTMLButtonElement;publishButton.dataset.published='false';publishButton.textContent='公開邀請';const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement;toggle.textContent='公開邀請';toggle.setAttribute('aria-pressed','false');void refreshPublicInvites();toast('已取消公開邀請；AI 戰局繼續進行。')}
async function toggleMatchmaking(){if(matchmakingAiGame||network.role==='host'&&roomReady){stopMatchmaking();return}if(!started||!game||online||replayMode||tutorialActive){toast('請先開始單人 AI 戰局，再建立公開邀請。');return}const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement;toggle.disabled=true;toggle.textContent='正在建立邀請…';try{await network.create(2,(document.getElementById('share-city') as HTMLInputElement).checked);roomCapacity=2;roomReady=true;online=true;matchmakingAiGame=true;toggle.classList.remove('hidden');network.publishInvite(playerNickname());status(`公開邀請正在上架；房間代碼 ${network.code}。有人加入時會詢問你是否開始真人對戰。`);toast(`正在公開邀請，房間代碼 ${network.code}`)}catch(error){online=false;roomReady=false;matchmakingAiGame=false;toggle.textContent='公開邀請';toast(`公開邀請建立失敗：${String(error)}`)}finally{toggle.disabled=false}}
let inviteRefreshPending=false
let inviteRefreshRequested=false
let lastInviteListSignature:string|null=null
async function refreshPublicInvites(){const list=document.getElementById('public-invite-list');if(!list)return;if(inviteRefreshPending){inviteRefreshRequested=true;return}inviteRefreshPending=true;if(!list.childElementCount){const loading=document.createElement('div');loading.className='public-invite-empty';loading.textContent='正在讀取公開邀請…';list.append(loading)}try{const invites=await network.publicInvites(),signature=JSON.stringify(invites);if(signature===lastInviteListSignature)return;lastInviteListSignature=signature;list.replaceChildren();if(!invites.length){const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='目前沒有公開中的邀請';list.append(empty);return}for(const invite of invites){const card=document.createElement('div');card.className='public-invite-card';card.setAttribute('role','listitem');const title=document.createElement('strong');title.textContent=`${invite.nickname} · ${invite.players}/${invite.capacity} 人`;const detail=document.createElement('small');const minutes=Math.max(1,Math.ceil((invite.expiresAt-Date.now())/60000));detail.textContent=`房間碼 ${invite.code} · 尚餘 ${invite.available} 席 · 約 ${minutes} 分鐘後失效`;const join=document.createElement('button');join.className='gold-button';join.dataset.publicJoin=invite.code;join.disabled=joinAttemptPending;join.textContent=joinAttemptPending?'已有挑戰等待回應':'加入應戰';join.addEventListener('click',()=>{if(joinAttemptPending)return;(document.getElementById('room-code') as HTMLInputElement).value=invite.code;document.getElementById('join-room-panel')!.classList.remove('hidden');document.getElementById('join-room')!.dispatchEvent(new MouseEvent('click',{bubbles:true}))});card.append(title,detail,join);list.append(card)}}catch(error){if(!list.querySelector('.public-invite-card')){list.replaceChildren();const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='公開邀請清單暫時無法載入；可稍後重新整理。';list.append(empty)}console.warn('Public invite listing unavailable',error)}finally{inviteRefreshPending=false;if(inviteRefreshRequested){inviteRefreshRequested=false;void refreshPublicInvites()}}}
async function refreshPublicHistory(){const list=document.getElementById('public-match-list');if(!list)return;list.replaceChildren();const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='正在讀取戰績…';list.append(empty);try{const matches=await network.publicMatches();list.replaceChildren();if(!matches.length){empty.textContent='目前還沒有公開邀請戰績';list.append(empty);return}for(const match of matches){const card=document.createElement('div');card.className='public-invite-card public-match-card';card.setAttribute('role','listitem');const time=new Date(match.playedAt).toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'});const title=document.createElement('strong');title.textContent=`${time} · ${match.map}`;const players=document.createElement('small');players.textContent=match.players.map(player=>`${player.name}${player.city?`（${player.city.country} · ${player.city.city}）`:'（所在地未公開）'}`).join('、');const result=document.createElement('small');result.className='public-match-result';result.textContent=match.draw?'戰平':`${match.winner??'勝方'} 擊敗 ${match.defeated?.join('、')||'對手'}`;card.append(title,players,result);list.append(card)}}catch(error){list.replaceChildren();empty.textContent='南海風雲錄暫時無法載入；可稍後重新整理。';list.append(empty);console.warn('Public match history unavailable',error)}}
function sendPeerCheckpoint(peerId:string,type:'start'|'snapshot'='snapshot',forceFull=false){if(!game)return false;const team=hostHumans.get(peerId);if(team===undefined)return false;const checkpoint=game.checkpointFor(team),previous=peerCheckpoints.get(peerId),count=peerSnapshotCounts.get(peerId)??0,scheduledFull=forceFull||peerResyncPending.has(peerId)||!previous||count%40===39,transfer=checkpointTransfer(previous,checkpoint,scheduledFull);if(!transfer)return true;const full=transfer.kind==='full',sent=full?network.send({type,state:checkpoint,...(type==='start'&&battleHolding?{gateId:battleGateId}:{})},peerId):network.send({type:'snapshot-delta',delta:transfer.delta},peerId);if(sent){peerCheckpoints.set(peerId,checkpoint);peerSnapshotCounts.set(peerId,full?0:count+1);if(full)peerResyncPending.delete(peerId)}return sent}
const readyButton=document.getElementById('ready-online') as HTMLButtonElement
const startOnlineButton=document.getElementById('start-online') as HTMLButtonElement
const publicInvitePanel=document.getElementById('public-invites')
const siteViewCount=document.querySelector('.site-view-count')
if(publicInvitePanel&&siteViewCount)siteViewCount.after(publicInvitePanel)
function peerLobby():V2LobbyPlayer[]{return Array.from({length:network.capacity},(_,team)=>{const peer=[...hostHumans].find(([,seat])=>seat===team)?.[0];return{team,connected:team===0||peer!==undefined,ready:team===0?localReady:peerReady.get(peer??'')??false,faction:team===0?chosen:peerFactions.get(peer??'')??'jianguo',nickname:team===0?playerNickname():peerNicknames.get(peer??'')??`玩家 ${team+1}`,latency:lobbyLatencies.get(team)??null}})}
function renderRoomRoster(){
  roomRoster.replaceChildren()
  const seats=Array.from({length:network.capacity},(_,team)=>lobbyPlayers.find(player=>player.team===team)??{team,connected:false,ready:false,faction:'jianguo',latency:null})
  for(const player of seats){
    const seat=document.createElement('div');seat.className=`lobby-seat${player.connected?' connected':''}${player.ready?' ready':''}`;seat.dataset.seat=String(player.team+1);seat.setAttribute('role','listitem')
    const mode=teamMode as V2LobbyMode
    const side=mode==='2v2'?(player.team===0||player.team===3?1:2):mode==='3v3'?(player.team<3?1:2):mode==='4v4'?(player.team<4?1:2):player.team+1
    const teamName=mode==='ffa'?`第 ${side} 隊`:`${side===1?'甲':'乙'}隊`
    const factionName=FACTIONS[player.faction as Faction]?.name??'未選勢力'
    const readiness=!player.connected?'空席 · AI 接手':player.ready?'已準備':'等待準備'
    const measuredLatency=lobbyLatencies.get(player.team)??player.latency
    const latency=player.connected&&typeof measuredLatency==='number'&&Number.isFinite(measuredLatency)?`${Math.round(measuredLatency)} ms`:'測量中'
    for(const value of [`${player.nickname??(player.team===0?'房主':'玩家 '+(player.team+1))} · ${teamName}`,factionName,readiness,latency]){const cell=document.createElement('span');cell.textContent=value;seat.append(cell)}
    if(network.role==='host'&&!network.authoritative&&!started&&player.connected&&player.team!==0){const kick=document.createElement('button');kick.type='button';kick.className='lobby-kick';kick.textContent='踢出';kick.setAttribute('aria-label',`踢出${player.nickname??`玩家 ${player.team+1}`}`);kick.addEventListener('click',()=>{if(network.kickPeer(`p${player.team}`))toast(`已將${player.nickname??`玩家 ${player.team+1}`}移出房間；此房間內無法再次加入`) });seat.append(kick)}
    roomRoster.append(seat)
  }
}
function renderLobbyControls(){
  const lobbyActive=online&&!started&&roomReady
  const canShow=lobbyActive&&(network.role==='host'||network.connectedCount>0)
  const canPrepareWhileConnecting=lobbyActive&&!network.authoritative&&network.role==='guest'
  readyButton.classList.toggle('hidden',!canShow&&!canPrepareWhileConnecting)
  startOnlineButton.classList.toggle('hidden',!online||started||network.role!=='host'||!roomReady)
  roomRoster.classList.toggle('hidden',!canShow)
  chatDock.classList.toggle('hidden',!online||!roomReady)
  chatDock.classList.toggle('in-match',started)
  chatDock.classList.toggle('in-lobby',lobbyActive&&!started)
  if(lobbyActive)document.querySelector('.network-panel')?.append(chatDock)
  else if(started)document.getElementById('game-root')?.append(chatDock)
  if(!online||started)return
  readyButton.textContent=localReady?'取消準備':'準備開戰'
  if(!canShow){status(`已加入房間 ${network.code}，正在建立直連；可先按「準備開戰」`);return}
  const active=lobbyPlayers.filter(player=>player.connected)
  const ready=active.filter(player=>player.ready).length
  const host=network.role==='host'&&(network.authoritative?network.team===0:true)
  startOnlineButton.disabled=!host||active.length===0||ready!==active.length
  startOnlineButton.textContent=`開始多人戰局（已準備 ${ready}/${active.length}）`
  const connected=lobbyPlayers.filter(player=>player.connected).length
  renderRoomRoster()
  status(`房間代碼：${network.code} · 真人 ${connected}/${network.capacity} · ${ready}/${connected} 人已準備${connected<network.capacity?' · 空席由 AI 接手':''}`)
}
function broadcastPeerLobby(target?:string){
  if(network.authoritative||network.role!=='host'||started)return
  lobbyPlayers=peerLobby();renderLobbyControls()
  for(const peerId of hostHumans.keys())if(!target||target===peerId)network.send({type:'lobby',capacity:network.capacity,mode:teamMode,players:lobbyPlayers},peerId)
}
function setLocalReady(){
  localReady=!localReady
  if(network.authoritative||network.role==='guest')network.send({type:'ready',ready:localReady})
  else if(network.role==='host')broadcastPeerLobby()
  if(network.role!=='host'){
    const player=lobbyPlayers.find(value=>value.team===network.team)
    if(player)player.ready=localReady
  }
  renderLobbyControls()
}
readyButton.addEventListener('click',setLocalReady)
async function launchOnline(){if(!artLoaded){artLoading.classList.remove('hidden');if(!await artPreload)return}
  if(started||!lobbyPlayers.some(player=>player.connected)||lobbyPlayers.some(player=>player.connected&&!player.ready)){toast('所有已連線玩家都要先按「準備開戰」');return}
  if(network.authoritative){network.send({type:'start',map:chosenMap,mode:teamMode});status('已送出開戰指令，正在初始化權威戰局');return}
  network.lockRoom()
  const aiTeams=Array.from({length:roomCapacity-1},(_,i)=>i+1).filter(team=>![...hostHumans.values()].includes(team as Team)) as Team[]
  beginMatch(roomCapacity,aiTeams)
  hostHumans.forEach((team,peerId)=>{game!.setFaction(team,peerFactions.get(peerId)??chosen);sendPeerCheckpoint(peerId,'start',true)})
  releaseReadyBattle()
  status('各軍正在整備，全員就緒後才會開戰。')
}
startOnlineButton.addEventListener('click',launchOnline)
network.onLobby=(players,mode)=>{lobbyPlayers=players;if(mode)teamMode=mode;if(network.authoritative){const own=players.find(player=>player.team===network.team);if(own)localReady=own.ready}renderLobbyControls()}
const tutorialSteps=[
  ['選取拓荒者',touchControls?'在基地附近點選一名拓荒者。這場練習不會有敵軍攻擊。':'在基地附近左鍵選取一名拓荒者。這場練習不會有敵軍攻擊。','已選取拓荒者'],
  ['下達採集指令',touchControls?'保持拓荒者選取，點擊附近的食物或木材資源。拓荒者會採集並把資源運回主城。':'保持拓荒者選取，右鍵點擊附近的食物或木材資源。拓荒者會採集並把資源運回主城。','拓荒者已接到命令'],
  ['建造民居','打開「建造」分頁，選擇民居，再點擊主城附近的空地。建築範圍由主城與前哨提供。','民居已開始建造'],
  ['訓練步兵','打開「訓練」分頁，讓兵營訓練一名步兵。完成後即可開始你的第一場正式戰役。','步兵已加入訓練佇列']
]
function renderTutorial(){const step=tutorialSteps[tutorialIndex];document.getElementById('tutorial-progress')!.textContent=`實戰教學 ${tutorialIndex+1} / ${tutorialSteps.length}${tutorialStepDone?' · 已完成':''}`;document.getElementById('tutorial-title')!.textContent=step[0];document.getElementById('tutorial-copy')!.textContent=tutorialStepDone?step[2]:step[1];(document.getElementById('tutorial-back') as HTMLButtonElement).disabled=tutorialIndex===0;(document.getElementById('tutorial-next') as HTMLButtonElement).disabled=!tutorialStepDone;document.getElementById('tutorial-next')!.textContent=tutorialIndex===tutorialSteps.length-1?'開始正式戰役':'下一步'}
function closeTutorial(){tutorialActive=false;const overlay=document.getElementById('tutorial-overlay')!;overlay.classList.add('hidden');overlay.classList.remove('tutorial-practice')}
document.getElementById('tutorial-start')!.addEventListener('click',async()=>{if(!artLoaded)artLoading.classList.remove('hidden');if(!await artPreload)return;network.close();online=false;started=false;playerTeam=0;tutorialActive=true;tutorialIndex=0;tutorialStepDone=false;beginMatch(2,[]);tutorialInitialInfantry=game?.units.filter(unit=>unit.team===0&&unit.type==='infantry').length??0;const overlay=document.getElementById('tutorial-overlay')!;overlay.classList.add('tutorial-practice');renderTutorial();overlay.classList.remove('hidden')})
document.getElementById('tutorial-back')!.addEventListener('click',()=>{if(tutorialIndex>0){tutorialIndex--;tutorialStepDone=false;renderTutorial()}})
document.getElementById('tutorial-next')!.addEventListener('click',()=>{if(!tutorialStepDone)return;if(tutorialIndex<tutorialSteps.length-1){tutorialIndex++;tutorialStepDone=false;renderTutorial()}else{closeTutorial();start()}})
document.getElementById('tutorial-close')!.addEventListener('click',closeTutorial)
function actionLabel(action:Record<string,unknown>){if(action.kind==='train')return UNIT_NAMES[action.unit as UnitType]??'部隊';if(action.kind==='advance')return '時代升級';if(action.kind==='research')return TECHNOLOGIES[action.tech as TechId]?.name??'科技研發';if(action.kind==='build')return BUILDING_NAMES[action.building as BuildingType]??'建築';if(action.kind==='cancel-construction')return '取消施工';if(action.kind==='trade')return '市場交易';if(action.kind==='shelter')return action.enter?'進入防空洞':'撤出避難人員';if(action.kind==='command'&&action.mode==='demolish')return '拆除己方建築';if(action.kind==='command')return action.mode==='attack-move'||action.mode==='behavior-attack'?'攻擊模式':action.mode==='patrol'?'巡邏模式':action.mode==='guard'||action.mode==='behavior-defense'?'防禦模式':action.mode==='rally'?'設定集合點':'移動命令';return '遊戲命令'}
function actionSuccessMessage(action:Record<string,unknown>){if(action.kind==='train')return `${actionLabel(action)}已加入訓練佇列`;if(action.kind==='advance')return '時代升級已開始，研究完成後解鎖';if(action.kind==='research')return `已開始研發：${actionLabel(action)}`;if(action.kind==='build')return `已開始建造：${actionLabel(action)}`;if(action.kind==='cancel-construction')return '已取消施工，未施工材料已返還';if(action.kind==='trade')return '市場交易已完成';if(action.kind==='shelter')return action.enter?'人員已進入防空洞':'人員已撤出防空洞';if(action.kind==='command')return `已下達：${actionLabel(action)}`;if(action.kind==='surrender')return '投降命令已接受';return `${actionLabel(action)}命令已接受`}
function finishAction(requestId:string,ok:boolean,message:string){const timer=pendingActionTimers.get(requestId);if(timer)clearTimeout(timer);pendingActionTimers.delete(requestId);pendingActionLabels.delete(requestId);toast(message|| (ok?'命令已執行':'操作未成功，請檢查資源與條件'))}
function sendPlayerAction(action:Record<string,unknown>){const requestId=`${Date.now()}-${++actionSequence}`,label=actionLabel(action);if(!network.send({type:'action',action,requestId})){toast('命令沒有送出：目前未連線，請檢查房間狀態');return}pendingActionLabels.set(requestId,label);const timer=window.setTimeout(()=>finishAction(requestId,false,`${label}沒有收到房主回覆，請確認房主仍在遊戲中。`),5000);pendingActionTimers.set(requestId,timer);toast(`${label}已送出，等待房主確認`)}
function act(action:Record<string,unknown>){if(!game||battleHolding)return;if(online&&(network.authoritative||network.role==='guest'))sendPlayerAction(action);else if(online&&network.role==='host')return;else if(action.kind==='command')game.command(Number(action.x),Number(action.y),playerTeam,action.ids as number[],action.mode==='attack-move'?'attack-move':action.mode==='patrol'?'patrol':action.mode==='guard'?'guard':action.mode==='rally'?'rally':action.mode==='behavior-attack'?'behavior-attack':action.mode==='behavior-defense'?'behavior-defense':action.mode==='demolish'?'demolish':'move');else if(action.kind==='train')game.train(action.unit as UnitType,playerTeam,Number.isInteger(action.producerId)?Number(action.producerId):undefined);else if(action.kind==='advance')game.advance(playerTeam);else if(action.kind==='research')game.research(action.tech as TechId,playerTeam);else if(action.kind==='trade')game.trade(action.deal as TradeDeal,playerTeam);else if(action.kind==='build')game.build(action.building as BuildingType,Number(action.x),Number(action.y),playerTeam,action.ids as number[]);else if(action.kind==='cancel-construction')game.cancelConstruction(Number(action.buildingId),playerTeam);else if(action.kind==='shelter'&&Number.isInteger(action.buildingId)){if(action.enter)game.shelterWorkers(Number(action.buildingId),action.ids as number[],playerTeam);else game.evacuateShelter(Number(action.buildingId),playerTeam)}}
document.querySelector<HTMLButtonElement>('[data-demolish-mode]')!.addEventListener('click',()=>{if(!game)return;const units=game.units.filter(unit=>game!.selected.has(unit.id)&&unit.team===playerTeam&&unit.type!=='worker'&&unit.type!=='transport');if(!units.length){toast('請先選取作戰部隊，再選擇拆除目標');return}demolishCommandPending=true;patrolCommandPending=false;guardCommandPending=false;toast('拆除模式已開啟：右鍵點選一座己方建築；主城不能拆除')})
document.querySelectorAll<HTMLButtonElement>('[data-behavior]').forEach(button=>button.addEventListener('click',()=>{if(!game)return;const units=game.units.filter(unit=>game!.selected.has(unit.id)&&unit.team===playerTeam&&unit.type!=='worker'&&unit.type!=='transport');if(!units.length){toast('請先選取作戰部隊');return}const behavior=button.dataset.behavior;if(behavior==='patrol'){patrolCommandPending=true;guardCommandPending=false;toast('巡邏模式：右鍵指定路線終點');return}const point=units.reduce((sum,unit)=>({x:sum.x+unit.x/units.length,y:sum.y+unit.y/units.length}),{x:0,y:0});const mode=behavior==='defense'?'behavior-defense':'behavior-attack';act({kind:'command',x:point.x,y:point.y,ids:units.map(unit=>unit.id),mode});toast(`已切換${behavior==='defense'?'防禦':'攻擊'}模式`);updateHud()}))
network.onStatus=message=>{status(message);if(roomReady&&online&&network.role==='guest'&&(message.includes('戰局已開始')||message.includes('房主已將你移出'))){joinSequence++;updateJoinRequest(message,false);online=false;roomReady=false;localReady=false;readyButton.classList.add('hidden');roomRoster.classList.add('hidden');chatDock.classList.add('hidden');toast(message);network.close()}}
network.onInviteStatus=result=>{const button=document.getElementById('publish-invite') as HTMLButtonElement;if(result.published!==undefined)button.dataset.published=String(result.published);button.textContent=button.dataset.published==='true'?'取消公開邀請':'公開邀請';button.disabled=false;button.removeAttribute('aria-busy');updateMatchmakingButton();status(result.message);toast(result.message);void refreshPublicInvites()}
network.onMatchStatus=result=>{status(result.message);if(result.ok)void refreshPublicHistory()}
network.onLatency=(peerId,milliseconds)=>{const badge=document.getElementById('network-quality')!;if(!online)return;badge.textContent=`${peerId==='權威伺服器'?'伺服器':peerId} ${Math.round(milliseconds)} ms`;badge.classList.remove('hidden','quality-good','quality-warn','quality-bad');badge.classList.add(milliseconds<120?'quality-good':milliseconds<250?'quality-warn':'quality-bad');if(network.authoritative){lobbyLatencies.set(network.team,Math.round(milliseconds));if(roomReady&&!started)renderLobbyControls()}else if(network.role==='host'){const team=hostHumans.get(peerId);if(team!==undefined){lobbyLatencies.set(team,Math.round(milliseconds));const now=Date.now();if(roomReady&&!started&&now-lastLobbyLatencyBroadcast>=4000){lastLobbyLatencyBroadcast=now;broadcastPeerLobby()}}}else if(network.role==='guest'){lobbyLatencies.set(network.team,Math.round(milliseconds));if(roomReady&&!started)renderLobbyControls()}}
network.onPeerJoined=(peerId,team)=>{const seat=team as Team;hostHumans.set(peerId,seat);peerReady.set(peerId,false);if(matchmakingAiGame&&started&&game){pendingChallengePeer=peerId;network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId)}else if(started&&game)game.setAiTeams(Array.from({length:network.capacity-1},(_,i)=>i+1).filter(t=>![...hostHumans.values()].includes(t as Team)) as Team[]);else broadcastPeerLobby()}
network.onPeerLeft=peerId=>{battleReadyPeers.delete(peerId);releaseReadyBattle();if(pendingChallengePeer===peerId){pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden')}const team=hostHumans.get(peerId);hostHumans.delete(peerId);peerCheckpoints.delete(peerId);peerSnapshotCounts.delete(peerId);peerResyncPending.delete(peerId);peerReady.delete(peerId);peerFactions.delete(peerId);if(game&&started&&team!==undefined){const seatCount=matchmakingAiGame?game.playerNames.length:network.capacity;game.setAiTeams(Array.from({length:seatCount-1},(_,i)=>i+1).filter(t=>![...hostHumans.values()].includes(t as Team)) as Team[]);status(`玩家 ${peerId} 離線；空席由 AI 接手`)}else{broadcastPeerLobby();status(`玩家 ${peerId} 已離開房間`)}}
network.onReady=peerId=>{if(network.authoritative){renderLobbyControls();return}if(network.role==='host'){if(matchmakingAiGame&&started&&game){pendingChallengePeer=peerId;network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);return}if(started&&game){const team=hostHumans.get(peerId);if(team!==undefined)game.setFaction(team,peerFactions.get(peerId)??'jianguo');const sent=sendPeerCheckpoint(peerId,'start',true);status(sent?`玩家 ${peerId} 已重連，正在同步戰局`:`玩家 ${peerId} 已重連，但戰局快照傳送失敗`);return}broadcastPeerLobby(peerId)}else{document.getElementById('reconnect')!.classList.add('hidden');network.send({type:'hello',faction:chosen,nickname:playerNickname()});if(localReady)network.send({type:'ready',ready:true});renderLobbyControls()}}
network.onDisconnect=()=>{if(online&&started&&network.role==='guest'&&!network.authoritative&&game?.winner===null&&!game?.draw)hostUnavailable('與房主的聯繫中斷，戰局已暫停。可等待歸隊，或結束本局另開 AI 戰局。');if(joinAttemptPending&&!started){joinSequence++;updateJoinRequest('挑戰連線中斷，請重新加入或選擇其他對手。',false);online=false;roomReady=false;network.close()}if(online){status('連線中斷');const badge=document.getElementById('network-quality')!;badge.textContent='連線中斷';badge.classList.remove('hidden','quality-good','quality-warn');badge.classList.add('quality-bad');if(network.role==='guest'||network.authoritative){document.getElementById('reconnect')!.classList.remove('hidden');toast('連線已中斷；可從戰場選單重新加入房間')}}}
function hostReceiveChat(peerId:string,team:number,p:Record<string,unknown>){const text=String(p.text??'').trim().slice(0,240);if(!text)return;const messageId=typeof p.messageId==='string'&&p.messageId.length<=128?p.messageId:'';const nickname=String(p.nickname||peerNicknames.get(peerId)||`玩家 ${team+1}`).slice(0,16);if(!messageId){addChatMessage(nickname,text,true,team);network.send({type:'chat',nickname,team,text});return}const existing=chatDeliveries.get(messageId);if(existing){for(const [targetPeer,targetTeam] of hostHumans)if(targetPeer!==peerId&&existing.targets.has(targetTeam)&&!existing.acked.has(targetTeam))network.send(existing.packet,targetPeer);finishHostChatDelivery(messageId,existing);return}const targets=[0,...[...hostHumans].filter(([targetPeer])=>targetPeer!==peerId).map(([,targetTeam])=>targetTeam)],packet:ChatPacket={type:'chat',messageId,nickname,team,text};addChatMessage(nickname,text,true,team,messageId,`已送達 1/${targets.length}`);const delivery=addChatDelivery(packet,targets.length,targets,peerId,[0]);for(const [targetPeer] of hostHumans)if(targetPeer!==peerId)network.send(packet,targetPeer);finishHostChatDelivery(messageId,delivery)}
function hostReceiveChatAck(peerId:string,p:Record<string,unknown>){if(typeof p.messageId!=='string')return;const delivery=chatDeliveries.get(p.messageId),team=hostHumans.get(peerId);if(!delivery||team===undefined||!delivery.targets.has(team))return;delivery.acked.add(team);finishHostChatDelivery(p.messageId,delivery)}
function receiveChat(p:Record<string,unknown>){const text=typeof p.text==='string'?p.text.slice(0,240):'',team=Number.isInteger(p.team)?Number(p.team):undefined;if(!text)return;const messageId=typeof p.messageId==='string'&&p.messageId.length<=128?p.messageId:undefined;const nickname=String(p.nickname||`玩家 ${(team??0)+1}`).slice(0,16);if(!messageId){addChatMessage(nickname,text,true,team);return}if(team===playerTeam){addChatMessage(nickname,text,false,team,messageId);if(network.authoritative&&Number.isInteger(p.recipientCount)){const delivery=chatDeliveries.get(messageId);if(delivery){delivery.total=Math.max(1,Number(p.recipientCount));const acked=authorityChatAcks.get(messageId)?.size??0;setChatDeliveryStatus(messageId,acked,delivery.total,acked>=delivery.total)}}return}addChatMessage(nickname,text,true,team,messageId);if(network.authoritative){const total=Number.isInteger(p.recipientCount)?Math.max(1,Number(p.recipientCount)):Math.max(1,(game?.factions.length??2)-1||1),teams=authorityChatAcks.get(messageId)??new Set<number>();authorityChatAcks.set(messageId,teams);setChatDeliveryStatus(messageId,teams.size,total,teams.size>=total)}network.send({type:'chat-ack',messageId})}
function receiveAuthorityChatAck(p:Record<string,unknown>){if(typeof p.messageId!=='string'||!Number.isInteger(p.team))return;const delivery=chatDeliveries.get(p.messageId);if(!delivery)return;const acked=authorityChatAcks.get(p.messageId)??new Set<number>();acked.add(Number(p.team));authorityChatAcks.set(p.messageId,acked);const total=Number.isInteger(p.recipientCount)?Math.max(1,Number(p.recipientCount)):delivery.total;setChatDeliveryStatus(p.messageId,acked.size,total,acked.size>=total)}
network.onPacket=(packet,peerId)=>{
  if(!packet||typeof packet!=='object')return
  const p=packet as Record<string,unknown>
  if(network.authoritative){
    if(p.type==='battle-audio'){playReplicatedBattleAudio(p.events);return}
    if(Array.isArray(p.audioEvents))playReplicatedBattleAudio(p.audioEvents)
    if(p.type==='chat'&&typeof p.text==='string'){receiveChat(p);return}
    if(p.type==='chat-ack'){receiveAuthorityChatAck(p);return}
    if(p.type==='action-accepted'){const requestId=String(p.requestId??'');finishAction(requestId,true,`${pendingActionLabels.get(requestId)??'遊戲'}命令已接受`);return}
    if(p.type==='error'&&p.requestId){finishAction(String(p.requestId),false,String(p.message??'操作未成功，請檢查資源與條件'));return}
    if(p.type==='start'&&p.state){void receiveStartCheckpoint(p.state as GameCheckpoint,`權威戰局進行中 · 席位 ${network.team+1}`)}
    else if(p.type==='snapshot'&&p.state&&game){const selected=[...game.selected],cp=p.state as GameCheckpoint;if(game.restoreCheckpoint(cp)){noteHostSnapshot();authorityCheckpoint=cp;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud()}}
    else if(p.type==='snapshot-delta'&&p.delta&&game){const next=authorityCheckpoint&&applyCheckpointDelta(authorityCheckpoint,p.delta);if(!next){network.send({type:'resync'});return}const selected=[...game.selected];if(game.restoreCheckpoint(next)){noteHostSnapshot();authorityCheckpoint=next;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud()}else network.send({type:'resync'})}
    return
  }
  if(network.role==='host'){
    const team=hostHumans.get(peerId);if(team===undefined)return
    if(p.type==='request-resume'&&started&&game){if(!battleHolding)requestBattleResume();else sendPeerCheckpoint(peerId,'start',true);return}
    if(p.type==='battle-ready'&&battleHolding&&p.gateId===battleGateId){battleReadyPeers.delete(peerId);releaseReadyBattle();return}
    if(p.type==='chat'&&typeof p.text==='string'){hostReceiveChat(peerId,team,p);return}
    if(p.type==='chat-ack'){hostReceiveChatAck(peerId,p);return}
    if(p.type==='resync'&&started&&game){peerResyncPending.add(peerId);sendPeerCheckpoint(peerId,'snapshot',true);return}
    if(p.type==='hello'&&typeof p.faction==='string'&&p.faction in FACTIONS){peerFactions.set(peerId,p.faction as Faction);if(typeof p.nickname==='string')peerNicknames.set(peerId,p.nickname.trim().slice(0,16)||`玩家 ${team+1}`);if(matchmakingAiGame&&started&&game){showChallengePrompt(peerId);return}game?.setFaction(team,p.faction as Faction);if(started&&game){game.setPlayerName(team,peerNicknames.get(peerId)??`玩家 ${team+1}`);sendPeerCheckpoint(peerId,'start',true);return}peerReady.set(peerId,false);broadcastPeerLobby();return}
    if(p.type==='ready'&&!started&&typeof p.ready==='boolean'){peerReady.set(peerId,p.ready);broadcastPeerLobby();return}
    if(p.type==='action'&&started&&game&&!battleHolding&&p.action&&typeof p.action==='object'){
      const a=p.action as Record<string,unknown>
      let ok=false
      let reason='操作未成功：請檢查資源、人口、時代、建築與建造範圍。'
      if(a.kind==='command'&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)&&a.ids.length<=200){const ids=a.ids.filter(Number.isInteger) as number[];const mode=a.mode==='attack-move'?'attack-move':a.mode==='patrol'?'patrol':a.mode==='guard'?'guard':a.mode==='rally'?'rally':a.mode==='behavior-attack'?'behavior-attack':a.mode==='behavior-defense'?'behavior-defense':a.mode==='demolish'?'demolish':'move';if(mode==='rally'){ok=game.command(Number(a.x),Number(a.y),team,ids,'rally');reason='集合點設定失敗：請選取己方生產建築。'}else if(game.units.some(unit=>ids.includes(unit.id)&&unit.team===team&&!unit.buildingId)){ok=game.command(Number(a.x),Number(a.y),team,ids,mode);reason='行為模式或命令未能套用。'}else if(game.units.some(unit=>ids.includes(unit.id)&&unit.team===team&&unit.buildingId))reason='拓荒者正在施工，建築完成後才能下達其他命令。';else reason='沒有可下令的己方部隊：請先選取單位。'}
      else if(a.kind==='train'&&typeof a.unit==='string'&&a.unit in UNIT){const producerId=Number.isInteger(a.producerId)?Number(a.producerId):undefined;reason=game.trainFailureReason(a.unit as UnitType,team,producerId);ok=game.train(a.unit as UnitType,team,producerId)}
      else if(a.kind==='shelter'&&Number.isInteger(a.buildingId)&&Array.isArray(a.ids)&&a.ids.length<=8&&typeof a.enter==='boolean'){ok=a.enter?game.shelterWorkers(Number(a.buildingId),a.ids.filter(Number.isInteger) as number[],team):game.evacuateShelter(Number(a.buildingId),team);reason='防空洞操作失敗：請確認是己方防空洞、容量未滿且選取了工人。'}
      else if(a.kind==='advance'){ok=game.advance(team);reason='升級失敗：請確認升級所需資源。'}
      else if(a.kind==='research'&&typeof a.tech==='string'&&a.tech in TECHNOLOGIES){ok=game.research(a.tech as TechId,team);reason='研發失敗：請確認時代、研究建築與資源。'}
      else if(a.kind==='trade'&&['food-metal','wood-energy','metal-food'].includes(String(a.deal))){ok=game.trade(a.deal as TradeDeal,team);reason='交易失敗：請先研發區域貿易並確認持有足夠資源。'}
      else if(a.kind==='surrender'){ok=game.surrender(team);reason='目前無法投降。'}
      else if(a.kind==='build'&&typeof a.building==='string'&&a.building in BUILDING&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)){reason=game.buildFailureReason(a.building as BuildingType,Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[]);ok=game.build(a.building as BuildingType,Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[])}
      else if(a.kind==='cancel-construction'&&Number.isInteger(a.buildingId)){ok=game.cancelConstruction(Number(a.buildingId),team);reason='只能取消尚未完工的己方建築。'}
      network.send({type:'action-result',requestId:typeof p.requestId==='string'?p.requestId:'',ok,message:ok?actionSuccessMessage(a):reason},peerId)
      sendPeerCheckpoint(peerId,'snapshot',true)
    }
  }else if(p.type==='battle-go'&&typeof p.gateId==='string'){countDownBattle(p.gateId)}
  else if(p.type==='host-paused'&&typeof p.gateId==='string'){window.clearInterval(battleCountdown);battleGateId=p.gateId;showBattleGate('房主暫離，戰局已暫停；等待房主返回後一起恢復。')}
  else if(p.type==='host-left'){hostUnavailable('房主已離開，本局已中止。可返回主畫面，或另開 AI 戰局；不會把中斷算作你的戰敗。')}
  else if(p.type==='matchmaking-wait'&&network.role==='guest'){updateJoinRequest('挑戰已送出，房主正在決定是否結束 AI 戰局；請等待回應。');status('挑戰已送出，房主正在決定是否應戰。')}
  else if(p.type==='battle-audio'&&network.role==='guest')playReplicatedBattleAudio(p.events??p.event)
  else if(p.type==='lobby'&&!started&&Array.isArray(p.players)){lobbyPlayers=p.players as V2LobbyPlayer[];if(p.mode==='2v2'||p.mode==='3v3'||p.mode==='4v4'||p.mode==='ffa')teamMode=p.mode;const own=lobbyPlayers.find(player=>player.team===network.team);if(own)localReady=own.ready;renderLobbyControls()}
  else if(p.type==='chat'&&typeof p.text==='string')receiveChat(p)
  else if(p.type==='chat-status'&&typeof p.messageId==='string'&&Number.isInteger(p.delivered)&&Number.isInteger(p.total))setChatDeliveryStatus(p.messageId,Number(p.delivered),Number(p.total),p.complete===true)
  else if(p.type==='chat-ack')receiveAuthorityChatAck(p)
  else if(p.type==='start'&&p.state){void receiveStartCheckpoint(p.state as GameCheckpoint,`多人戰局進行中 · 席位 ${network.team+1}`,typeof p.gateId==='string'?p.gateId:undefined)}
  else if(p.type==='action-result'){finishAction(String(p.requestId??''),p.ok===true,String(p.message??''))}
  else if(p.type==='snapshot'&&p.state&&game){const selected=[...game.selected],cp=p.state as GameCheckpoint;if(game.restoreCheckpoint(cp)){noteHostSnapshot();authorityCheckpoint=cp;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud()}}
  else if(p.type==='snapshot-delta'&&p.delta&&game){const next=authorityCheckpoint&&applyCheckpointDelta(authorityCheckpoint,p.delta);if(!next){network.send({type:'resync'});return}const selected=[...game.selected];if(game.restoreCheckpoint(next)){noteHostSnapshot();authorityCheckpoint=next;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud()}else network.send({type:'resync'})}
}
document.getElementById('play')!.addEventListener('click',start)
document.getElementById('play-ai-while-waiting')!.addEventListener('click',()=>void startAiWhileWaiting())
document.getElementById('matchmaking-toggle')!.addEventListener('click',()=>void toggleMatchmaking())
document.getElementById('accept-challenge')!.addEventListener('click',acceptChallenge)
document.getElementById('decline-challenge')!.addEventListener('click',declineChallenge)
document.getElementById('join-room-open')!.addEventListener('click',()=>{document.getElementById('join-room-panel')!.classList.remove('hidden');document.getElementById('room-code')!.focus();status('請輸入朋友分享的六位房間代碼。')})
document.getElementById('cancel-join-room')!.addEventListener('click',()=>{document.getElementById('join-room-panel')!.classList.add('hidden');status('請選擇「建立真人房間」或「加入真人房間」。')})
document.getElementById('publish-invite')!.addEventListener('click',()=>{const button=document.getElementById('publish-invite') as HTMLButtonElement;if(button.disabled)return;const wasPublished=button.dataset.published==='true';button.disabled=true;button.textContent=wasPublished?'正在取消公開…':'正在公開邀請…';button.setAttribute('aria-busy','true');const sent=wasPublished?network.unpublishInvite():network.publishInvite((document.getElementById('invite-nickname') as HTMLInputElement).value.trim()||playerNickname()||'匿名房主');if(!sent){button.disabled=false;button.removeAttribute('aria-busy');button.textContent=wasPublished?'取消公開邀請':'公開邀請';toast('邀請設定沒有送出：請確認房間仍開啟且網路連線正常');return}window.setTimeout(()=>{if(!button.disabled)return;button.disabled=false;button.removeAttribute('aria-busy');button.textContent=button.dataset.published==='true'?'取消公開邀請':'公開邀請';toast('尚未收到邀請服務回覆；請重新整理邀請清單後再試一次')},5000)})
document.getElementById('refresh-invites')!.addEventListener('click',()=>{void refreshPublicInvites();void refreshPublicHistory()})
document.getElementById('copy-room-code')!.addEventListener('click',async()=>{const code=document.getElementById('room-share-code')!.textContent??'';try{await navigator.clipboard.writeText(code);toast('房間代碼已複製，傳給朋友即可加入。')}catch{const input=document.createElement('textarea');input.value=code;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const copied=document.execCommand('copy');input.remove();toast(copied?'房間代碼已複製，傳給朋友即可加入。':`房間代碼：${code}，可直接選取複製。`)}})
document.getElementById('create-room')!.addEventListener('click',async()=>{try{resetChatRoom();online=true;roomReady=false;localReady=false;playerTeam=0;hostHumans.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();document.getElementById('join-room-panel')!.classList.add('hidden');if(authConfigured)await network.createAuthoritative(roomCapacity,chosenMap,teamMode,chosen);else await network.create(roomCapacity,(document.getElementById('share-city') as HTMLInputElement).checked);(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;roomReady=true;document.getElementById('room-share-code')!.textContent=network.code;document.getElementById('room-share')!.classList.remove('hidden');if(!network.authoritative)lobbyPlayers=peerLobby();renderLobbyControls()}catch(error){online=false;roomReady=false;(document.getElementById('share-city') as HTMLInputElement).disabled=false;status(String(error))}})
document.getElementById('join-room')!.addEventListener('click',async()=>{if(joinAttemptPending)return;pendingStart=null;const attempt=++joinSequence;updateJoinRequest('正在傳送挑戰，請稍候…');const code=(document.getElementById('room-code') as HTMLInputElement).value.trim().toUpperCase();try{resetChatRoom();online=true;roomReady=false;localReady=false;if(authConfigured)await network.joinAuthoritative(code,chosen);else await network.join(code,(document.getElementById('share-city') as HTMLInputElement).checked);if(attempt!==joinSequence)return;(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;roomReady=true;updateJoinRequest('挑戰已送出，正在等待房主回應。');playerTeam=network.team as Team;renderLobbyControls();status(network.authoritative?`已加入房間 ${network.code}，席位 ${playerTeam+1}；等待房主開戰`:`已加入房間 ${network.code}，席位 ${playerTeam+1}；正在建立直連，可先按「準備開戰」`)}catch(error){if(attempt!==joinSequence)return;updateJoinRequest('挑戰未送達，請確認房間代碼後再試一次。',false);online=false;roomReady=false;(document.getElementById('share-city') as HTMLInputElement).disabled=false;const message=String(error);status(message);toast(message)}})
document.getElementById('reconnect')!.addEventListener('click',async()=>{const code=network.code;if(!code){status('找不到房間代碼，請回到主畫面重新加入');return}const button=document.getElementById('reconnect') as HTMLButtonElement;button.disabled=true;status('正在重新連線並取得最新戰局…');try{if(network.authoritative)await network.joinAuthoritative(code,chosen);else await network.join(code,(document.getElementById('share-city') as HTMLInputElement).checked);(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;playerTeam=network.team as Team;online=true;status(`已重新連線至房間 ${network.code}，正在還原席位 ${playerTeam+1}`)}catch(error){status('重新連線失敗：'+String(error));button.classList.remove('hidden')}finally{button.disabled=false}})
document.getElementById('again')!.addEventListener('click',()=>{
  if(!online){start();return}
  network.close();hostHumans.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();lobbyPlayers=[];roomReady=false;online=false;started=false
  document.getElementById('start-online')!.classList.add('hidden');document.getElementById('ready-online')!.classList.add('hidden');document.getElementById('intro')!.classList.remove('hidden');document.getElementById('result')!.classList.add('hidden');status('多人戰局已結束；可重新建立房間或加入好友。')
})
void refreshPublicInvites();void refreshPublicHistory();window.setInterval(()=>{if(document.visibilityState==='visible')void refreshPublicInvites()},8_000);window.setInterval(()=>{if(document.visibilityState==='visible')void refreshPublicHistory()},30_000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void refreshPublicInvites();void refreshPublicHistory()}})
document.getElementById('return-main-menu')!.addEventListener('click',returnToMainMenu)
document.getElementById('intro-sound')!.addEventListener('click',async()=>{try{enableAllAudio();await unlockAudio();const previewed=await audio.previewBattleSounds();if(previewed){const button=document.getElementById('intro-sound')!;button.textContent='音樂與音效已開啟（已試聽）';button.setAttribute('aria-pressed','true')}toast(previewed?'已試聽刀劍、弓箭與馬蹄聲；背景音樂和戰鬥音效已開啟':'音效無法啟動，請檢查瀏覽器設定')}catch{toast('聲音啟動失敗，請確認瀏覽器允許播放聲音')}})
document.getElementById('sound')!.addEventListener('click',async()=>{const button=document.getElementById('sound')!;if(button.getAttribute('data-audio-ready')!=='true'){try{await unlockAudio();toast('背景音樂與遊戲音效已啟用')}catch{toast('聲音啟動失敗，請確認瀏覽器允許播放聲音')}return}const muted=audio.toggleMute();button.textContent=muted?'聲音關':'聲音開';button.title=muted?'開啟背景音樂與遊戲音效':'關閉背景音樂與遊戲音效';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(!muted));toast(muted?'背景音樂與遊戲音效已關閉':'背景音樂與遊戲音效已開啟')})
document.getElementById('preview-naval-audio')!.addEventListener('click',async()=>{const button=document.getElementById('preview-naval-audio') as HTMLButtonElement;button.disabled=true;button.textContent='正在載入海戰音效…';try{const played=await audio.previewNavalBattle();toast(played?'正在播放海戰音效：開炮後接續命中':'海戰錄音無法載入，請檢查網路或重新載入遊戲')}catch{toast('海戰音效預覽失敗，請重新載入遊戲')}finally{button.disabled=false;button.textContent='試聽海戰音效（開炮與命中）'}})
document.getElementById('battle-info-toggle')!.addEventListener('click',()=>{const button=document.getElementById('battle-info-toggle')!,panel=document.querySelector('.info-panel')!,open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));panel.classList.toggle('mobile-info-open',open)})
document.getElementById('clear-selection')!.addEventListener('click',()=>{if(!game||!game.selected.size)return;game.selected.clear();lastTouchTap=null;patrolCommandPending=false;guardCommandPending=false;updateHud();toast('已取消選取；不會下達移動命令')})
const musicSliders=[document.getElementById('music-volume'),document.getElementById('intro-music-volume')].filter((value):value is HTMLInputElement=>value instanceof HTMLInputElement)
const sfxSliders=[document.getElementById('sfx-volume'),document.getElementById('intro-sfx-volume')].filter((value):value is HTMLInputElement=>value instanceof HTMLInputElement)
const musicLevels=[document.getElementById('music-volume-value'),document.getElementById('intro-music-volume-value')].filter((value):value is HTMLOutputElement=>value instanceof HTMLOutputElement)
const sfxLevels=[document.getElementById('sfx-volume-value'),document.getElementById('intro-sfx-volume-value')].filter((value):value is HTMLOutputElement=>value instanceof HTMLOutputElement)
const musicToggles=[document.getElementById('intro-music-enabled') as HTMLInputElement]
const sfxToggles=[document.getElementById('intro-sfx-enabled') as HTMLInputElement]
function showMusicVolume(value:number){for(const slider of musicSliders)slider.value=String(value);for(const level of musicLevels)level.textContent=`${value}%`}
function showSfxVolume(value:number){for(const slider of sfxSliders)slider.value=String(value);for(const level of sfxLevels)level.textContent=`${value}%`}
function showAudioEnabled(){for(const toggle of musicToggles)toggle.checked=audio.enabled.music;for(const toggle of sfxToggles)toggle.checked=audio.enabled.sfx}
function enableAllAudio(){if(audio.muted)audio.toggleMute();audio.setMusicEnabled(true);audio.setSfxEnabled(true);showAudioEnabled();const button=document.getElementById('sound');if(button){button.textContent='聲音開';button.title='背景音樂與遊戲音效已開啟';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed','true')}}
showMusicVolume(Math.round(audio.volumes.music*100));showSfxVolume(Math.round(audio.volumes.sfx*100));showAudioEnabled()
for(const slider of musicSliders)slider.addEventListener('input',()=>{const value=Number(slider.value);audio.setMusicVolume(value/100);showMusicVolume(value)})
for(const slider of sfxSliders)slider.addEventListener('input',()=>{const value=Number(slider.value);audio.setSfxVolume(value/100);showSfxVolume(value)})
for(const toggle of musicToggles)toggle.addEventListener('change',()=>{audio.setMusicEnabled(toggle.checked);if(toggle.checked)void unlockAudio().catch(error=>console.warn('Audio could not unlock after enabling music',error))})
for(const toggle of sfxToggles)toggle.addEventListener('change',()=>{audio.setSfxEnabled(toggle.checked);if(toggle.checked)void unlockAudio().catch(error=>console.warn('Audio could not unlock after enabling effects',error))})
document.getElementById('fullscreen')!.addEventListener('click',()=>{if(document.fullscreenElement)document.exitFullscreen();else document.getElementById('game-root')!.requestFullscreen().catch(()=>toast('瀏覽器未允許全螢幕'))})
document.getElementById('menu-button')!.addEventListener('click',()=>{paused=true;document.getElementById('pause')!.classList.remove('hidden')})
document.getElementById('resume')!.addEventListener('click',()=>{paused=false;document.getElementById('pause')!.classList.add('hidden')})
document.getElementById('leave-match')!.addEventListener('click',()=>{if(window.confirm('結束目前戰局並返回主畫面？未儲存的進度會遺失。'))returnToMainMenu()})
document.getElementById('surrender')!.addEventListener('click',()=>{if(!game||replayMode)return;if(online&&(network.role==='guest'||network.authoritative))act({kind:'surrender'});else game.surrender(playerTeam);paused=false;document.getElementById('pause')!.classList.add('hidden');toast(online&&teamMode!=='ffa'?'已提交聯盟投降':'已提交投降')})
const CHECKPOINT_KEY='nanhai-v2-checkpoint-v9'
const checkpointActions=document.querySelector('.checkpoint-actions')!
const exportSaveButton=document.createElement('button');exportSaveButton.id='download-checkpoint';exportSaveButton.className='gold-button';exportSaveButton.textContent='下載存檔';checkpointActions.insertBefore(exportSaveButton,document.getElementById('export-replay'))
const importSaveButton=document.createElement('button');importSaveButton.id='upload-checkpoint';importSaveButton.className='gold-button';importSaveButton.textContent='上傳存檔';checkpointActions.insertBefore(importSaveButton,document.getElementById('export-replay'))
const checkpointFile=document.createElement('input');checkpointFile.id='checkpoint-file';checkpointFile.type='file';checkpointFile.accept='application/json,.json';checkpointFile.className='hidden';checkpointActions.append(checkpointFile)
exportSaveButton.addEventListener('click',()=>{if(!game||online||replayMode){toast(!game?'目前沒有可下載的戰局。':online?'多人戰局目前不支援下載存檔。':'重播期間不能下載戰局存檔。');return}const data=game.checkpoint(),url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`nanhai-save-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('戰局存檔已下載')})
importSaveButton.addEventListener('click',()=>{if(online){toast('多人戰局不能載入單人存檔');return}checkpointFile.click()})
checkpointFile.addEventListener('change',async()=>{const file=checkpointFile.files?.[0];if(!file)return;try{if(online)throw new Error('多人戰局不能載入單人存檔');const candidate=new RTSGame('jianguo');if(!candidate.restoreCheckpoint(JSON.parse(await file.text())))throw new Error('存檔損毀或版本不相容');game=candidate;playerTeam=0;started=true;paused=false;replayMode=false;lastTime=0;accumulator=0;document.getElementById('pause')!.classList.add('hidden');document.getElementById('intro')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===playerTeam);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);updateHud();toast('已從上傳檔案還原戰局')}catch(error){toast(error instanceof Error?`載入存檔失敗：${error.message}`:'載入存檔失敗：檔案無法讀取')}finally{checkpointFile.value=''}})
document.getElementById('save-checkpoint')!.addEventListener('click',()=>{
  if(!game){toast('目前沒有可儲存的戰局；請先開始一場單人遊戲。');return}
  try{localStorage.setItem(CHECKPOINT_KEY,JSON.stringify(game.checkpoint()));toast('戰局已儲存在此裝置')}
  catch{toast('儲存失敗：瀏覽器無法使用本機儲存空間')}
})
document.getElementById('load-checkpoint')!.addEventListener('click',()=>{
  if(!game){toast('目前沒有可載入戰局；請先開始一場單人遊戲。');return}if(replayMode){toast('重播期間不能載入戰局，請先結束重播。');return}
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
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`nanhai-replay-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('重播檔已匯出')
})
document.getElementById('choose-replay')!.addEventListener('click',()=>{if(online){toast('多人戰局目前不支援載入重播');return}(document.getElementById('replay-file') as HTMLInputElement).click()})
document.getElementById('replay-file')!.addEventListener('change',async event=>{
  const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];if(!file)return
  try{const replay=loadReplay(JSON.parse(await file.text()));if(!replay){toast('重播檔損毀或版本不相容');return}network.close();online=false;playerTeam=0;game=replay;started=true;paused=false;replayMode=true;replayPlaying=true;replaySpeed=1;replayFinishNotified=false;buildMode=null;renderer.buildGhost=null;lastTime=0;accumulator=0;document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('intro')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===0);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);updateHud();toast('重播播放中')}catch{toast('重播檔無法讀取')}finally{input.value=''}
})
document.querySelectorAll<HTMLButtonElement>('.tab').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab as typeof tab;document.querySelectorAll('.tab').forEach(v=>v.classList.toggle('active',v===b));renderCommands()}))

function updateCommandContext(selected:Array<UnitState|RTSGame['buildings'][number]>){
  const tabs=Array.from(document.querySelectorAll<HTMLButtonElement>('.tab')),panel=document.getElementById('command-context')!,art=document.getElementById('selection-art')!
  const single=selected.length===1?selected[0]:null,key=!single?(selected.length?`group-${selected.length}`:'general'):'queue'in single?`building-${single.type}`:`unit-${single.type}`
  const allowed:string[]=!single?['build','train','era','research','market']:('queue'in single)?single.type==='hq'?['era','research','train']:UNIT_BUILD_TABS(single.type):single.type==='worker'?['build','train']:[]
  if(key!==commandContextKey){commandContextKey=key;if(allowed.length)tab=allowed[0] as typeof tab}
  if(!allowed.includes(tab)&&allowed.length)tab=allowed[0] as typeof tab
  tabs.forEach(button=>{button.hidden=!allowed.includes(button.dataset.tab??'');button.classList.toggle('active',button.dataset.tab===tab)})
  const context=!single?(selected.length?`已選取 ${selected.length} 個單位 · 右鍵下令`: '選取單位或建築，查看專屬操作'):('queue'in single)?single.type==='hq'?'主城｜升級時代、研發科技；滑鼠右鍵可設定生產集合點':`${BUILDING_NAMES[single.type]}｜查看訓練佇列與集合點`:(single.type==='worker'?'拓荒者｜點未完工己方建築可續建或協助施工；施工期間無法改派':'作戰部隊｜右鍵移動／攻擊；按 P 設巡邏，按 G 設防守位置')
  panel.textContent=context
  art.className='selection-art';art.style.backgroundImage='';art.style.backgroundPosition='';art.style.backgroundSize=''
  if(single&&'queue'in single){if(single.type==='windfarm'&&(game?.era[single.team]??0)===0){art.style.backgroundImage=`url('${windfarmImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='church'){art.style.backgroundImage=`url('${churchImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='quarry'){art.style.backgroundImage=`url('${quarryImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='shelter'){art.style.backgroundImage=`url('${shelterImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('building-preview')}else if(single.type==='mine'){art.style.backgroundImage=`url('${mineImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else{const [column,row]=buildingSpriteCell[single.type]??[0,0],era=game?.era[single.team]??0;art.style.backgroundImage=`url('${buildingEraSheetUrls[era]}')`;art.style.backgroundSize='144px 144px';art.style.backgroundPosition=`${-column*36}px ${-row*36}px`}art.classList.add('building-preview')}
  else if(single&&'carrying'in single&&single.type==='aa-vehicle'){art.style.backgroundImage=`url('${aaVehicleSheetUrls[game?.factions[single.team]??chosen]}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('unit-preview')}
  else if(single&&'carrying'in single){const index=unitSpriteIndex[single.type]??0,faction=game?.factions[single.team]??chosen,sheet=(game?.era[single.team]??0)>=2?modernUnitSheetUrls[faction]:unitSheetUrls[faction];art.style.backgroundImage=`url('${sheet}')`;art.style.backgroundSize='144px 144px';art.style.backgroundPosition=`${-(index%4)*36}px ${-Math.floor(index/4)*36}px`;art.classList.add('unit-preview')}
}

function UNIT_BUILD_TABS(type:BuildingType):string[]{return Object.values(UNIT).some(unit=>unit.home===type)?['train']:[]}

function actionButton(name:string,glyph:string,cost:string,locked:boolean,handler:()=>void,progress:{percent:number;label:string}|null=null,lockHint='目前尚未解鎖或條件不足'){const b=document.createElement('button');b.className='command-button'+(locked?' locked':'')+(progress?' working':'');b.disabled=locked;b.title=`${name}｜${progress?.label??cost}${locked?'｜'+lockHint:''}`;b.setAttribute('aria-label',b.title);b.innerHTML=`<span class="command-visual">${glyph}</span><strong>${name}</strong><small>${progress?.label??cost}</small><span class="card-progress" role="progressbar" aria-label="${name}進度" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.floor(progress?.percent??0)}"><i style="width:${progress?.percent??0}%"></i></span>`;b.addEventListener('click',event=>{if((event as PointerEvent).pointerType==='touch')commandGridPointerInside=false;handler();commandGridPointerReleased=true;setTimeout(()=>{if(commandGridPointerReleased){commandGridPointerReleased=false;commandGridDeferred=false;updateHud()}},0)});return b}
function replayTime(tick:number){const seconds=Math.floor(tick*.05);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}
function updateReplayControls(){if(!game||!replayMode)return;const grid=document.getElementById('command-grid')!;const button=grid.querySelector<HTMLButtonElement>('#replay-toggle');const slider=grid.querySelector<HTMLInputElement>('#replay-seek');const label=grid.querySelector<HTMLOutputElement>('#replay-time');if(button)button.textContent=game.replayComplete?'從頭播放':replayPlaying?'暫停':'繼續';if(slider){slider.min=String(game.replayStartTick);slider.max=String(game.replayEndTick);if(document.activeElement!==slider)slider.value=String(game.tick)}if(label&&document.activeElement!==slider)label.textContent=`${replayTime(game.tick)} / ${replayTime(game.replayEndTick)}${game.replayComplete?` · 狀態驗證${game.replayVerified?'通過':'失敗'}`:''}`}
function renderReplayControls(grid:HTMLElement){if(!grid.querySelector('.replay-controls')){grid.replaceChildren();const panel=document.createElement('div');panel.className='replay-controls';const button=document.createElement('button');button.id='replay-toggle';button.className='gold-button';button.addEventListener('click',()=>{if(game?.replayComplete){game.seekReplay(game.replayStartTick);replayFinishNotified=false;document.getElementById('result')!.classList.add('hidden');replayPlaying=true}else replayPlaying=!replayPlaying;lastTime=0;accumulator=0;updateReplayControls()});const speed=document.createElement('select');speed.id='replay-speed';speed.setAttribute('aria-label','重播速度');for(const value of [.5,1,2,4]){const option=document.createElement('option');option.value=String(value);option.textContent=`${value}×`;speed.append(option)}speed.value=String(replaySpeed);speed.addEventListener('change',()=>{replaySpeed=Number(speed.value)||1});const slider=document.createElement('input');slider.type='range';slider.id='replay-seek';slider.step='1';slider.setAttribute('aria-label','重播進度');const label=document.createElement('output');label.id='replay-time';slider.addEventListener('input',()=>{label.textContent=`${replayTime(Number(slider.value))} / ${replayTime(game?.replayEndTick??0)}`});slider.addEventListener('change',()=>{if(game?.seekReplay(Number(slider.value))){replayPlaying=!game.replayComplete;replayFinishNotified=false;document.getElementById('result')!.classList.add('hidden');lastTime=0;accumulator=0;updateHud()}});panel.append(button,speed,slider,label);grid.append(panel)}updateReplayControls()}
function queueTraining(type:UnitType){if(!game||battleHolding)return;const selectedBuilding=game.buildings.find(building=>building.team===playerTeam&&game!.selected.has(building.id)&&building.type===UNIT[type].home&&building.progress>=1);const producer=selectedBuilding??game.buildings.find(building=>building.team===playerTeam&&building.type===UNIT[type].home&&building.progress>=1);const producerId=producer?.id;if(online&&(network.role==='guest'||network.authoritative)){act({kind:'train',unit:type,...(producerId===undefined?{}:{producerId})});if(producer)game.selected=new Set([producer.id]);toast(UNIT_NAMES[type]+'已送至'+BUILDING_NAMES[UNIT[type].home]+'佇列');updateHud();return}if(game.train(type,playerTeam,producerId)){if(producer)game.selected=new Set([producer.id]);toast(UNIT_NAMES[type]+'已加入'+BUILDING_NAMES[UNIT[type].home]+'佇列，完成後從此處出兵');updateHud()}else toast(game.trainFailureReason(type,playerTeam,producerId))}
function refreshCommandProgress(){
  if(!game)return
  for(const card of Array.from(commandGrid.querySelectorAll<HTMLButtonElement>('.command-button'))){
    if(card.dataset.researchTech&&game.hasTech(playerTeam,card.dataset.researchTech as TechId)){card.disabled=true;card.classList.add('locked');const label='已研發';card.title=`${TECHNOLOGIES[card.dataset.researchTech as TechId].name}｜${label}`;card.setAttribute('aria-label',card.title);const small=card.querySelector('small');if(small)small.textContent=label;continue}
    let value:number|undefined
    let label=''
    if(card.dataset.trainUnit){
      const type=card.dataset.trainUnit as UnitType
      const buildings=game.buildings.filter(building=>building.team===playerTeam&&building.type===UNIT[type].home&&building.progress>=1&&(!card.dataset.producerId||building.id===Number(card.dataset.producerId)))
      const active=buildings.find(building=>building.queue[0]?.type===type)?.queue[0]
      if(active){value=(1-active.remaining/TRAIN_TIME[type])*100;label=`訓練中 ${Math.ceil(active.remaining)} 秒`}
    }else if(card.dataset.progressKind==='era'){
      const pending=game.eraQueue[playerTeam]
      if(pending){value=(1-pending.remaining/pending.total)*100;label=`升級中 ${Math.ceil(pending.remaining)} 秒`}
    }else if(card.dataset.researchTech){
      const pending=game.researchQueue[playerTeam]
      if(pending&&pending.tech===card.dataset.researchTech){value=(1-pending.remaining/pending.total)*100;label=`研發中 ${Math.ceil(pending.remaining)} 秒`}
    }
    if(value===undefined)continue
    const percent=Math.max(0,Math.min(100,value))
    card.classList.add('working')
    const bar=card.querySelector<HTMLElement>('[role="progressbar"]')
    const fill=bar?.querySelector<HTMLElement>('i')
    if(bar)bar.setAttribute('aria-valuenow',String(Math.floor(percent)))
    if(fill)fill.style.width=`${percent}%`
    const small=card.querySelector('small')
    if(small)small.textContent=label
  }
}
function renderCommands(){const grid=commandGrid;if(!game)return;if(replayMode){renderReplayControls(grid);return}const allowAfterClick=commandGridPointerReleased;commandGridPointerReleased=false;const pointerInside=!allowAfterClick&&commandGridPointerInside,keyboardFocus=!allowAfterClick&&grid.contains(document.activeElement);if(commandGridPointerDown||pointerInside||keyboardFocus){commandGridDeferred=true;refreshCommandProgress();return}grid.replaceChildren();const selected=[...game.selected].map(id=>[...game!.units,...game!.buildings].find(item=>item.id===id)).filter((item):item is UnitState|RTSGame['buildings'][number]=>Boolean(item));updateCommandContext(selected);const cancelTarget=selected.length===1&&'queue'in selected[0]&&selected[0].progress<1?selected[0]:null;if(cancelTarget){grid.append(actionButton('取消施工','×','返還未施工材料的 75%',false,()=>{const id=cancelTarget.id;if(online&&(network.authoritative||network.role==='guest'))act({kind:'cancel-construction',buildingId:id});else if(game?.cancelConstruction(id,playerTeam)){toast('已取消施工，未施工材料已返還');updateHud()}}));return}if(selected.length>0&&!selected.every(item=>'carrying'in item&&item.type==='worker')&&!selected.some(item=>'queue'in item)){grid.innerHTML='<div class="context-help">部隊已選取。右鍵可移動或攻擊；作戰部隊可用攻擊、防禦、巡邏控制。</div>';return}if(selected.length===1&&'queue'in selected[0]&&!Object.values(UNIT).some(unit=>unit.home===selected[0].type)&&selected[0].type!=='hq'&&selected[0].type!=='shelter'){grid.innerHTML='<div class="context-help">選取主城可升級時代與研發；選取生產建築可查看訓練佇列。</div>';return}
  const selectedShelter=selected.length===1&&'queue'in selected[0]&&selected[0].type==='shelter'?selected[0]:null;if(selectedShelter){const occupants=game.units.filter(unit=>unit.shelteredIn===selectedShelter.id);if(occupants.length)grid.append(actionButton('撤出避難人員','↗',`目前 ${occupants.length}/8 人`,false,()=>{if(online&&(network.role==='guest'||network.authoritative))act({kind:'shelter',buildingId:selectedShelter.id,ids:occupants.map(unit=>unit.id),enter:false});else if(game?.evacuateShelter(selectedShelter.id,playerTeam))updateHud()}));else grid.innerHTML='<div class="context-help">選取拓荒者後，右鍵點此防空洞即可進入。</div>';return}
  if(tab==='build'){const workers=selected.filter((item):item is UnitState=>'carrying'in item&&item.type==='worker'),availableBuilders=workers.filter(worker=>worker.buildingId===undefined&&worker.embarkedOn===null),builderLocked=availableBuilders.length===0,builderHint=workers.length===0?'請先選取一名我方拓荒者': '目前選取的拓荒者都在施工或搭乘中，請另選可用拓荒者';for(const type of ['house','farm','mine','quarry','church','barracks','range','outpost','tower','stable','forge','dock','airfield','windfarm','shelter'] as BuildingType[]){const s=BUILDING[type],needsRenewables=type==='windfarm'&&!game.hasTech(playerTeam,'renewables'),eraLocked=game.era[playerTeam]<s.era,locked=eraLocked||needsRenewables||builderLocked,lockHint=eraLocked?`${ERAS[s.era]}尚未解鎖`:needsRenewables?'需要先研發再生能源':builderHint;grid.append(actionButton(BUILDING_NAMES[type],icon(type),needsRenewables?'需要再生能源科技':eraLocked?`${ERAS[s.era]}解鎖`:builderLocked?builderHint:costText(s.cost),locked,()=>{buildMode=type;renderer.buildGhost=type;toast(type==='mine'?'選擇金屬礦脈附近的陸地建造礦坑，右鍵取消':type==='quarry'?'選擇石堆附近的陸地建造石礦，完工後會補充石材；右鍵取消':`選擇地點建造${BUILDING_NAMES[type]}，右鍵取消` )},null,lockHint))}}
  else if(tab==='train'){
    const selectedProducer=game.buildings.find(building=>building.team===playerTeam&&game!.selected.has(building.id)&&building.progress>=1&&Object.values(UNIT).some(unit=>unit.home===building.type))
    for(const type of ['worker','infantry','archer','cavalry','cannon','transport','gunboat','fastboat','warship','destroyer','armoredship','aircraft','interceptor','bomber','aa-vehicle'] as UnitType[]){
      const unit=UNIT[type]
      if(selectedProducer&&selectedProducer.type!==unit.home)continue
      const producers=selectedProducer?[selectedProducer]:game.buildings.filter(building=>building.team===playerTeam&&building.type===unit.home&&building.progress>=1)
      const queues=producers.flatMap(producer=>producer.queue.map((item,index)=>({item,index,producer}))).filter(entry=>entry.item.type===type)
      const active=queues.find(entry=>entry.index===0)
      const progress=active?{percent:Math.max(0,Math.min(100,(1-active.item.remaining/TRAIN_TIME[type])*100)),label:'訓練中 '+Math.ceil(active.item.remaining)+' 秒'+(selectedProducer?' · 所選建築':' · 生產建築 '+active.producer.id)}:queues.length?{percent:0,label:'佇列中 · '+queues.length+' 名'+(selectedProducer?' · 所選建築':'')}:null
      const eraLocked=game.era[playerTeam]<unit.era
      const hasProducer=producers.length>0
      const locked=eraLocked||!hasProducer
      const lockHint=eraLocked?ERAS[unit.era]+'尚未解鎖':'需要'+BUILDING_NAMES[unit.home]
      const card=actionButton(UNIT_NAMES[type],icon(type),eraLocked?ERAS[unit.era]+'解鎖':!hasProducer?'需要'+BUILDING_NAMES[unit.home]:costText(unit.cost),locked,()=>queueTraining(type),progress,lockHint)
      card.dataset.trainUnit=type
      if(selectedProducer)card.dataset.producerId=String(selectedProducer.id)
      grid.append(card)
    }
  }
  else if(tab==='era'){const next=game.era[playerTeam]+1,pending=game.eraQueue[playerTeam],progress=pending?{percent:Math.max(0,Math.min(100,(1-pending.remaining/pending.total)*100)),label:`升級中 ${Math.ceil(pending.remaining)} 秒`}:null;if(next<=3){const card=actionButton(`進入${ERAS[next]}`,icon('era'),costText(ERA_COST[next]),!!pending||!!game.researchQueue[playerTeam],()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'advance'});return}if(game?.advance(playerTeam)){toast(`開始升級：${ERAS[next]}`);updateHud()}else toast('升級失敗：確認資源或等待目前研究完成')},progress);card.dataset.progressKind='era';grid.append(card)}else grid.append(actionButton('已達最高時代',icon('era'),'新能源時代',true,()=>{}));const help=document.createElement('p');help.className='era-help';help.textContent='升時代只開放相應兵種與建築；仍須到「訓練」查看部隊，並建造卡片提示的兵營、港口、鑄造所或機場。研究也須建造對應設施；風力發電站需先研發再生能源。';grid.append(help)}
  else if(tab==='research'){for(const [tech,s] of Object.entries(TECHNOLOGIES) as Array<[TechId,typeof TECHNOLOGIES[TechId]]>){if(s.faction&&s.faction!==game.factions[playerTeam])continue;const pending=game.researchQueue[playerTeam],isActive=pending?.tech===tech,eraPending=game.eraQueue[playerTeam],ready=!pending&&!eraPending&&game.era[playerTeam]>=s.era&&game.buildings.some(b=>b.team===playerTeam&&b.type===s.building&&b.progress>=1)&&game.canAfford(playerTeam,s.cost)&&!game.hasTech(playerTeam,tech);const hint=game.hasTech(playerTeam,tech)?'已研發':isActive?`研發中 ${Math.ceil(pending.remaining)} 秒`:pending?`等待「${TECHNOLOGIES[pending.tech].name}」研發完成`:eraPending?`等待${ERAS[eraPending.target]}升級完成`:game.era[playerTeam]<s.era?`${ERAS[s.era]}解鎖`:!game.buildings.some(b=>b.team===playerTeam&&b.type===s.building&&b.progress>=1)?`需要${BUILDING_NAMES[s.building]}`:costText(s.cost),progress=isActive?{percent:Math.max(0,Math.min(100,(1-pending.remaining/pending.total)*100)),label:hint}:null;const card=actionButton(s.name,icon('research'),`${s.description} · ${hint}`,!ready,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'research',tech});return}if(game?.research(tech,playerTeam)){toast(`開始研發：${s.name}`);updateHud()}else toast('研發條件未滿足，或請先完成目前研究')},progress);card.dataset.researchTech=tech;grid.append(card)}}
  else{const offers:Array<{deal:TradeDeal;name:string;description:string;from:Resource;amount:number}>=[{deal:'food-metal',name:'糧換金屬',description:'出售多餘食物，補充金屬',from:'food',amount:180},{deal:'wood-energy',name:'木材換能源',description:'出售木材，補充能源',from:'wood',amount:180},{deal:'metal-food',name:'金屬換糧',description:'以金屬換取糧食',from:'metal',amount:70}];for(const offer of offers){const unlocked=game.hasTech(playerTeam,'trade'),affordable=game.wallets[playerTeam][offer.from]>=offer.amount;grid.append(actionButton(offer.name,icon('market'),unlocked?`${offer.description} · 支付 ${offer.amount} ${RESOURCE_NAMES[offer.from]}`:'需要先研發「區域貿易」',!unlocked||!affordable,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'trade',deal:offer.deal});return}if(game?.trade(offer.deal,playerTeam)){toast(`${offer.name}交易完成`);updateHud();renderCommands()}else toast('交易失敗：資源不足')}))}}
}
function updateHud(renderCommandCards=true){if(!game)return
  const r=document.getElementById('resource-hud')!;r.replaceChildren();for(const key of Object.keys(RESOURCE_NAMES) as Resource[]){const el=document.createElement('div');el.className='resource-chip '+key;el.title=key==='metal'?'金屬礦脈：派拓荒者右鍵採集；深層採礦科技提高金屬與能源產量。':key==='fuel'?'能源油井：派拓荒者右鍵採油，或研發再生能源建造風力發電站；市場也能補充能源。':key==='wood'?'樹木：派拓荒者砍伐，樹林會隨時間再生。':'派拓荒者右鍵採集此類資源，載滿後會送回主城或前哨。';el.innerHTML=`<span class="resource-visual">${resourceArt(key)}</span><small>${RESOURCE_NAMES[key]}</small><strong>${Math.floor(game.wallets[playerTeam][key])}</strong>`;r.append(el)}
  document.getElementById('population')!.textContent=`人口 ${game.population(playerTeam)} / ${game.populationCap(playerTeam)}`
  document.getElementById('era-label')!.textContent=ERAS[game.era[playerTeam]]
  document.getElementById('time-label')!.textContent=`${String(Math.floor(game.time/60)).padStart(2,'0')}:${String(Math.floor(game.time%60)).padStart(2,'0')}`
  const selected=[...game.units,...game.buildings].filter(v=>game!.selected.has(v.id))
  document.getElementById('clear-selection')!.classList.toggle('hidden',!touchControls||selected.length===0)
  updateCommandContext(selected)
  document.getElementById('selection-name')!.textContent=selected.length===0?'未選取':selected.length>1?`已選取 ${selected.length} 個單位`:('queue'in selected[0]?BUILDING_NAMES[selected[0].type as BuildingType]:UNIT_NAMES[selected[0].type as UnitType])
  const selectedWorker=selected.length===1&&'carrying'in selected[0]&&selected[0].type==='worker'?selected[0]:null
  const construction=selectedWorker?.buildingId===undefined?null:game.buildings.find(building=>building.id===selectedWorker.buildingId)
  const unfinishedSelection=selected.length===1&&'queue'in selected[0]&&selected[0].progress<1?selected[0]:null
  const constructionHelp=unfinishedSelection?`施工進度 ${Math.floor(unfinishedSelection.progress*100)}% · ${game.units.some(unit=>unit.buildingId===unfinishedSelection.id&&unit.hp>0)?'施工中，可派其他拓荒者協助':'停工：選取拓荒者後點此續建'} · `:''
  const selectionDetail=selected.length===1?`${constructionHelp}${construction?`正在建造${BUILDING_NAMES[construction.type]} ${Math.floor(construction.progress*100)}% · 完工後仍會保留選取 · `:''}耐久 ${Math.ceil(selected[0].hp)} / ${Math.ceil(selected[0].maxHp)}${selected[0].type==='transport'?` · 載員 ${game.units.filter(u=>u.embarkedOn===selected[0].id).length}/4`:''}${'carrying'in selected[0]&&selected[0].carrying>0?` · 運送${RESOURCE_NAMES[selected[0].carryResource!] } ${Math.floor(selected[0].carrying)}`:''}${touchControls?' · 點地面下令；按「取消選取」解除':''}`:selected.length>1?(touchControls?'點地面下令；按「取消選取」解除':'右鍵移動／攻擊 · Shift+右鍵攻擊移動 · Ctrl+數字設定編隊'):'未選取：左鍵點我方單位或拖曳框選；選取後右鍵下令'
  document.getElementById('selection-detail')!.textContent=selectionDetail+(selected.some(unit=>'attackMove'in unit&&unit.attackMove)?' · 攻擊移動中':selected.some(unit=>'patrol'in unit&&unit.patrol)?' · 巡邏中':selected.some(unit=>'guardPoint'in unit&&unit.guardPoint)?' · 守衛中':'')
  const selectedCombatUnits=selected.filter((value):value is UnitState=>'carrying'in value&&value.type!=='worker'&&value.type!=='transport')
  const behaviorControls=document.getElementById('behavior-controls')!
  behaviorControls.classList.toggle('hidden',selectedCombatUnits.length===0)
  behaviorControls.querySelectorAll<HTMLButtonElement>('[data-behavior]').forEach(button=>button.classList.toggle('active',selectedCombatUnits.length>0&&selectedCombatUnits.every(unit=>(unit.behavior??'attack')===button.dataset.behavior)))
  const selectedBuilding=selected.length===1&&'queue'in selected[0]?selected[0]:null
  if(selectedBuilding&&'queue'in selectedBuilding)document.getElementById('selection-detail')!.textContent+=selectedBuilding.rallyPoint?` · 集合點 ${Math.round(selectedBuilding.rallyPoint.x)}, ${Math.round(selectedBuilding.rallyPoint.y)} · 右鍵可更改`:' · 右鍵地圖設定集合點'
  const queued=selectedBuilding?.queue[0]
  const queuePercent=queued?Math.max(0,Math.min(100,(1-queued.remaining/TRAIN_TIME[queued.type])*100)):0
  if(selectedBuilding&&queued){const b=selectedBuilding as typeof selectedBuilding&{queue:Array<{type:UnitType;remaining:number}>};document.getElementById('selection-detail')!.textContent+=` · 訓練中：${UNIT_NAMES[b.queue[0].type]} ${Math.floor(queuePercent)}%${b.queue.length>1?`（佇列 ${b.queue.length}）`:''}`}
  document.getElementById('selection-bars')!.innerHTML=selected.length===1?`<span class="health-track"><i style="width:${Math.max(0,selected[0].hp/selected[0].maxHp*100)}%"></i></span>${queued?`<span class="train-track"><i style="width:${queuePercent}%"></i></span>`:''}`:''
  document.getElementById('battle-info')!.textContent=game.draw?'雙方主城同時失守，戰局平手。':game.didWin(playerTeam)?'勝利！敵方聯盟主城已倒下。':game.winner!==null?'戰敗。重整軍隊再戰。':`地圖 ${MAPS[game.mapId].name} · 我方 ${game.units.filter(u=>game!.isAlly(u.team,playerTeam)).length} · 敵方 ${game.units.filter(u=>!game!.isAlly(u.team,playerTeam)).length} · 敵方時代 ${game.era.filter((_,team)=>!game!.isAlly(team as Team,playerTeam)).map(era=>ERAS[era]).join('／')}`
  if(game.draw||game.winner!==null){document.getElementById('result-title')!.textContent=game.draw?'戰局平手':game.didWin(playerTeam)?'征服勝利':'戰役失利';document.getElementById('result-copy')!.textContent=game.draw?'雙方主城同時失守，沒有存活聯盟。':game.didWin(playerTeam)?'敵方聯盟主城已倒下，領土由我方掌控。':'主城已失守。調整經濟與軍隊編組，再挑戰一次。';document.getElementById('result')!.classList.remove('hidden')}
  if(tutorialActive){const current=game;const selectedWorker=[...current.selected].some(id=>current.units.some(unit=>unit.id===id&&unit.team===0&&unit.type==='worker'));const workers=current.units.filter(unit=>unit.team===0&&unit.type==='worker');const commanded=workers.some(unit=>unit.target!==null||unit.harvestId!==null||unit.carrying>0);const houseBuilt=current.buildings.some(building=>building.team===0&&building.type==='house')||workers.some(worker=>worker.buildingId!==undefined);const infantryTrained=current.units.filter(unit=>unit.team===0&&unit.type==='infantry').length>tutorialInitialInfantry||current.buildings.some(building=>building.team===0&&building.type==='barracks'&&building.queue.some(item=>item.type==='infantry'));const complete=[selectedWorker,commanded,houseBuilt,infantryTrained][tutorialIndex]??false;if(complete&&!tutorialStepDone){tutorialStepDone=true;renderTutorial()}}
  if(renderCommandCards)renderCommands();else refreshCommandProgress()
}

function eventPoint(e:MouseEvent):Point{return renderer.toWorld(e.clientX,e.clientY)}
function touchPoint(touch:Touch){return{x:touch.clientX,y:touch.clientY}}
function runBuildAt(x:number,y:number){if(!game||!buildMode)return false;const p=renderer.toWorld(x,y);if(online&&(network.role==='guest'||network.authoritative)){act({kind:'build',building:buildMode,x:p.x,y:p.y,ids:[...game.selected]});toast(`已送出${BUILDING_NAMES[buildMode]}建造命令`);buildMode=null;renderer.buildGhost=null;return true}const reason=game.buildFailureReason(buildMode,p.x,p.y,playerTeam,[...game.selected]);if(game.build(buildMode,p.x,p.y,playerTeam,[...game.selected])){toast(`${BUILDING_NAMES[buildMode]}已下令；拓荒者正前往工地`);buildMode=null;renderer.buildGhost=null}else toast(reason||'建造失敗，請檢查位置與條件');updateHud();return true}
function runTouchTap(x:number,y:number){
  if(!game||paused||replayMode||game.winner!==null||game.draw)return
  if(renderer.minimapClick(x,y))return
  if(buildMode){runBuildAt(x,y);return}
  const p=renderer.toWorld(x,y),selectedUnits=game.units.filter(unit=>game!.selected.has(unit.id)),selectedBuildings=game.buildings.filter(building=>game!.selected.has(building.id))
  const hitUnit=game.units.some(unit=>unit.team===playerTeam&&!unit.healer&&unit.embarkedOn===null&&Math.hypot((unit.x-p.x)*renderer.camera.zoom,(unit.y-p.y)*renderer.camera.zoom)<18)
  const hitSelectedUnit=game.units.some(unit=>unit.team===playerTeam&&game!.selected.has(unit.id)&&unit.embarkedOn===null&&Math.hypot((unit.x-p.x)*renderer.camera.zoom,(unit.y-p.y)*renderer.camera.zoom)<18)
  if(hitUnit&&!hitSelectedUnit){const now=performance.now();if(lastTouchTap&&now-lastTouchTap.time<360&&Math.hypot(x-lastTouchTap.x,y-lastTouchTap.y)<24){const left=renderer.camera.x,top=renderer.camera.y;const count=game.selectSameTypeVisible(p.x,p.y,playerTeam,{left,top,right:left+renderer.width/renderer.camera.zoom,bottom:top+renderer.height/renderer.camera.zoom});if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);lastTouchTap=null}else{game.select(p.x,p.y,false,playerTeam);lastTouchTap={x,y,time:now}}updateHud();return}
  if(hitSelectedUnit&&lastTouchTap&&performance.now()-lastTouchTap.time<360&&Math.hypot(x-lastTouchTap.x,y-lastTouchTap.y)<24){const left=renderer.camera.x,top=renderer.camera.y;const count=game.selectSameTypeVisible(p.x,p.y,playerTeam,{left,top,right:left+renderer.width/renderer.camera.zoom,bottom:top+renderer.height/renderer.camera.zoom});if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);lastTouchTap=null;updateHud();return}
  lastTouchTap=null
  if(selectedUnits.length){const shelter=game.buildings.find(building=>building.team===playerTeam&&building.type==='shelter'&&building.progress>=1&&Math.hypot(building.x-p.x,building.y-p.y)<BUILDING.shelter.radius+24),workers=selectedUnits.filter(unit=>unit.type==='worker'&&unit.buildingId===undefined);if(shelter&&workers.length){const action={kind:'shelter',buildingId:shelter.id,ids:workers.map(unit=>unit.id),enter:true};if(online&&(network.role==='guest'||network.authoritative))act(action);else if(game.shelterWorkers(shelter.id,action.ids,playerTeam))toast(`已命令 ${workers.length} 名拓荒者進入防空洞`);else toast('進入失敗：請確認人數、容量與人員狀態');updateHud();return}const mode=demolishCommandPending?'demolish':patrolCommandPending?'patrol':guardCommandPending?'guard':'move';patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false;feedbackAtDestination(p.x,p.y,mode);const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids:[...game.selected],mode}),true):game.command(p.x,p.y,playerTeam,undefined,mode);toast(ok?`${actionLabel({kind:'command',mode})}已下達`:'操作未完成：請確認目標、時代與單位狀態。');updateHud();return}
  if(selectedBuildings.length){const ids=selectedBuildings.map(value=>value.id);feedbackAtDestination(p.x,p.y,'rally');const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids,mode:'rally'}),true):game.command(p.x,p.y,playerTeam,ids,'rally');toast(ok?'已設定生產集合點':'無法設定集合點：請選取可生產的建築。');updateHud();return}
  game.select(p.x,p.y,false,playerTeam);updateHud()
}
canvas.addEventListener('touchstart',event=>{event.preventDefault();const touches=Array.from(event.touches);if(touches.length===1){const p=touchPoint(touches[0]);touchGesture={...p,lastX:p.x,lastY:p.y,moved:false};pinchState=null}else if(touches.length>=2){touchGesture=null;const a=touchPoint(touches[0]),b=touchPoint(touches[1]);pinchState={distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),midpoint:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}}}},{passive:false})
canvas.addEventListener('touchmove',event=>{event.preventDefault();const touches=Array.from(event.touches);if(touches.length>=2){const a=touchPoint(touches[0]),b=touchPoint(touches[1]),midpoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));if(pinchState){renderer.zoomAt(distance/pinchState.distance,midpoint.x,midpoint.y);renderer.pan(midpoint.x-pinchState.midpoint.x,midpoint.y-pinchState.midpoint.y)}pinchState={distance,midpoint};touchGesture=null;return}if(touches.length===1&&touchGesture){const p=touchPoint(touches[0]);if(Math.hypot(p.x-touchGesture.x,p.y-touchGesture.y)>16)touchGesture.moved=true;if(touchGesture.moved)renderer.pan(touchGesture.lastX-p.x,touchGesture.lastY-p.y);touchGesture.lastX=p.x;touchGesture.lastY=p.y}},{passive:false})
canvas.addEventListener('touchend',event=>{event.preventDefault();if(event.touches.length===0){if(touchGesture&&!touchGesture.moved)runTouchTap(touchGesture.x,touchGesture.y);touchGesture=null;pinchState=null}else if(event.touches.length===1){const p=touchPoint(event.touches[0]);touchGesture={...p,lastX:p.x,lastY:p.y,moved:true};pinchState=null}},{passive:false})
canvas.addEventListener('touchcancel',()=>{touchGesture=null;pinchState=null})
canvas.addEventListener('mousedown',e=>{if(e.button===1||e.button===2){panButton=e.button;panLast={x:e.clientX,y:e.clientY};panOrigin=panLast;panMoved=false;canvas.classList.add('is-panning');if(e.button===1)e.preventDefault();return}if(!game||paused||game.winner!==null||game.draw)return;if(e.button===0){if(renderer.minimapClick(e.clientX,e.clientY))return;const p=eventPoint(e);if(buildMode){if(online&&(network.role==='guest'||network.authoritative)){act({kind:'build',building:buildMode,x:p.x,y:p.y,ids:[...game.selected]});toast(`已送出${BUILDING_NAMES[buildMode]}建造命令`);buildMode=null;renderer.buildGhost=null;return}const reason=game.buildFailureReason(buildMode,p.x,p.y,playerTeam,[...game.selected]);if(game.build(buildMode,p.x,p.y,playerTeam,[...game.selected])){toast(`${BUILDING_NAMES[buildMode]}已下令；拓荒者正前往工地`);buildMode=null;renderer.buildGhost=null}else toast(reason||'建造失敗，請檢查位置與條件');updateHud();return}dragging=p;renderer.drag={a:p,b:p}}})
canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()})
window.addEventListener('mousemove',e=>{edgePointer={x:e.clientX,y:e.clientY};pointerOnWorld=e.target===canvas;if(canvas.matches(':hover'))renderer.hover=eventPoint(e);const heldButton=panButton===1?4:panButton===2?2:0;if(panLast&&heldButton&&(e.buttons&heldButton)){const dx=e.clientX-panLast.x,dy=e.clientY-panLast.y;if(Math.hypot(dx,dy)>0){if(panOrigin&&Math.hypot(e.clientX-panOrigin.x,e.clientY-panOrigin.y)>5)panMoved=true;renderer.pan(-dx,-dy);panLast={x:e.clientX,y:e.clientY}}}if(dragging)renderer.drag={a:dragging,b:eventPoint(e)}})
window.addEventListener('mouseup',e=>{if(panButton===e.button){const endedPanButton=panButton;canvas.classList.remove('is-panning');panLast=null;panButton=null;if(panMoved&&endedPanButton===2){window.clearTimeout(panResetTimer);panResetTimer=window.setTimeout(()=>{panMoved=false;panOrigin=null},800)}else{panMoved=false;panOrigin=null}return}if(!game||!dragging||e.button!==0)return;const p=eventPoint(e);if(Math.hypot(p.x-dragging.x,p.y-dragging.y)>15)game.selectRect(dragging,p,e.shiftKey,playerTeam);else game.select(p.x,p.y,e.shiftKey,playerTeam);dragging=null;renderer.drag=null;updateHud()})
window.addEventListener('blur',()=>{panLast=null;panOrigin=null;panMoved=false;panButton=null;pointerOnWorld=false;canvas.classList.remove('is-panning')})
canvas.addEventListener('dblclick',e=>{if(!game||paused||replayMode||buildMode)return;const p=eventPoint(e),left=renderer.camera.x,top=renderer.camera.y,count=game.selectSameTypeVisible(p.x,p.y,playerTeam,{left,top,right:left+renderer.width/renderer.camera.zoom,bottom:top+renderer.height/renderer.camera.zoom});if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);updateHud()})
window.addEventListener('contextmenu',e=>{
  if(panMoved){e.preventDefault();window.clearTimeout(panResetTimer);panMoved=false;panOrigin=null;return}
  if(!canvas.contains(e.target as Node))return;e.preventDefault();if(!panMoved)panOrigin=null
  if(replayMode)return
  if(buildMode){buildMode=null;renderer.buildGhost=null;toast('已取消建造');return}
  if(!game||paused)return
  const p=eventPoint(e);if(!game.selected.size){toast('請先選取己方部隊或生產建築');return}
  const selected=game.units.filter(unit=>game!.selected.has(unit.id)),buildings=game.buildings.filter(building=>game!.selected.has(building.id))
  if(buildings.length&&!selected.length){const ids=buildings.map(building=>building.id);feedbackAtDestination(p.x,p.y,'rally');const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids,mode:'rally'}),true):game.command(p.x,p.y,playerTeam,ids,'rally');toast(ok?'已設定生產集合點':'無法設定集合點：請選取可生產的建築。');updateHud();return}
  const shelter=game.buildings.find(building=>building.team===playerTeam&&building.type==='shelter'&&building.progress>=1&&Math.hypot(building.x-p.x,building.y-p.y)<BUILDING.shelter.radius+24),shelterWorkers=selected.filter(unit=>unit.type==='worker'&&unit.buildingId===undefined);if(shelter&&shelterWorkers.length){const action={kind:'shelter',buildingId:shelter.id,ids:shelterWorkers.map(unit=>unit.id),enter:true};if(online&&(network.role==='guest'||network.authoritative))act(action);else if(game.shelterWorkers(shelter.id,action.ids,playerTeam))toast(`已命令 ${shelterWorkers.length} 名拓荒者進入防空洞`);else toast('進入失敗：請確認人數、容量與人員狀態');updateHud();return}
  const mode=demolishCommandPending?'demolish':patrolCommandPending?'patrol':guardCommandPending?'guard':e.shiftKey?'attack-move':'move';patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false
  if(selected.length&&selected.every(unit=>unit.buildingId!==undefined)){toast('拓荒者正在施工，完工後才能下達其他命令');return}
  const continuation=mode==='move'&&!game.units.some(unit=>unit.team===playerTeam&&unit.type==='transport'&&unit.embarkedOn===null&&Math.hypot(unit.x-p.x,unit.y-p.y)<38)&&selected.some(unit=>unit.type==='worker'&&unit.team===playerTeam&&unit.buildingId===undefined)?game.unfinishedBuildingAt(p.x,p.y,playerTeam):undefined
  const blockedFuel=game.nodes.some(node=>node.type==='fuel'&&Math.hypot(node.x-p.x,node.y-p.y)<58)&&game.era[playerTeam]<2
  feedbackAtDestination(p.x,p.y,mode)
  const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids:[...game.selected],mode}),true):game.command(p.x,p.y,playerTeam,undefined,mode)
  toast(ok?continuation?`已指派拓荒者前往續建${BUILDING_NAMES[continuation.type]}，保留原施工進度；多人可加快施工`:`${actionLabel({kind:'command',mode})}已下達`:blockedFuel?'能源採集需先進入現代時代，目前不能採油。':'操作未完成：請選取可行動單位或點擊可採集資源。');updateHud()
})
canvas.addEventListener('wheel',e=>{e.preventDefault();renderer.zoomAt(Math.exp(-e.deltaY*.001),e.clientX,e.clientY)},{passive:false})
window.addEventListener('resize',()=>renderer.resize())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||battleHolding)return;const key=e.key.toLowerCase();keys.add(key);if(key==='escape'){if(buildMode){buildMode=null;renderer.buildGhost=null}else if(!document.getElementById('pause')!.classList.contains('hidden')){paused=false;document.getElementById('pause')!.classList.add('hidden')}else if(game){paused=true;document.getElementById('pause')!.classList.remove('hidden')}}if(key==='a'&&game){game.selectAll(playerTeam);toast(game.selected.size?`已選取 ${game.selected.size} 個作戰單位`:'目前沒有可全選的軍隊')};if(key==='p'&&game&&!e.repeat){patrolCommandPending=true;guardCommandPending=false;toast('巡邏模式：右鍵點選巡邏路線的另一端')}if(key==='g'&&game&&!e.repeat){guardCommandPending=true;patrolCommandPending=false;toast('守衛模式：右鍵指定防守位置')}if(key==='escape'){patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false}if(['1','2','3','4'].includes(key)&&game){if(e.ctrlKey){groups[key]=[...game.selected];toast(`編隊 ${key} 已設定`)}else{game.selected=new Set(groups[key]?.filter(id=>game!.units.some(u=>u.id===id))??[]);toast(game.selected.size?`已選取編隊 ${key}`:`編隊 ${key} 尚未設定`)}}updateHud()})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
function cameraMove(dt:number){let x=0,y=0;if(keys.has('w')||keys.has('arrowup'))y--;if(keys.has('s')||keys.has('arrowdown'))y++;if(keys.has('q')||keys.has('arrowleft'))x--;if(keys.has('d')||keys.has('arrowright'))x++;if(pointerOnWorld){const margin=24,edgeX=edgePointer.x<margin?-(margin-edgePointer.x)/margin:edgePointer.x>renderer.width-margin?(edgePointer.x-(renderer.width-margin))/margin:0,edgeY=edgePointer.y<margin?-(margin-edgePointer.y)/margin:edgePointer.y>renderer.height-margin?(edgePointer.y-(renderer.height-margin))/margin:0;x+=edgeX;y+=edgeY}const length=Math.hypot(x,y);if(length>0)renderer.pan(x/Math.max(1,length)*590*dt,y/Math.max(1,length)*590*dt)}
function loop(time:number){const dt=lastTime?Math.min(.2,(time-lastTime)/1000):0;lastTime=time;renderer.stepCamera(dt);cameraMove(dt);if(game&&!paused&&!battleHolding&&game.winner===null&&!game.draw&&(!online||network.role==='host'&&!network.authoritative||replayMode&&replayPlaying)){accumulator+=dt*(replayMode?replaySpeed:1);let count=0;while(accumulator>=.05&&count<20){game.update(.05);accumulator-=.05;count++}const events=game.drainEvents();for(const e of events){audio.play(e);if(online&&network.role==='host'&&!network.authoritative)relayBattleAudio(e);if(e.type==='air-raid'&&e.team===playerTeam){document.getElementById('air-raid-banner')!.classList.remove('hidden');toast(e.message??'空襲警報：敵機接近！請疏散人員。')}if(e.type==='air-raid-clear'&&e.team===playerTeam)document.getElementById('air-raid-banner')!.classList.add('hidden');if(e.type==='train'&&e.team===playerTeam&&e.producerId!==undefined&&game.selected.has(e.producerId))toast((e.unitType&&e.unitType!=='tower'?UNIT_NAMES[e.unitType]:'部隊')+'已從所選建築出兵');if(e.type==='advance'&&e.team===playerTeam)toast(`進入${ERAS[game.era[playerTeam]]}`);if(e.type==='research'&&e.team===playerTeam&&e.tech)toast(`研發完成：${TECHNOLOGIES[e.tech].name}`);if(e.type==='warning')toast(e.message??'操作未成功：請查看資源與條件');if(e.type==='recycle'&&e.team===playerTeam)toast(e.message??'戰場回收：部分材料已回收');if(e.type==='win'){document.getElementById('result-title')!.textContent=game.didWin(playerTeam)?'征服勝利':'戰役失利';document.getElementById('result-copy')!.textContent=game.didWin(playerTeam)?'敵方聯盟主城已倒下，領土由我方掌控。':'主城已失守。調整經濟與軍隊編組，再挑戰一次。';document.getElementById('result')!.classList.remove('hidden');if(online&&network.role==='host'){if(!network.authoritative)network.recordPublicMatch({map:game.mapId,players:game.playerNames.map((name,team)=>team===0||[...hostHumans.values()].includes(team as Team)?name:`AI（席位 ${team+1}）`),winnerTeam:game.draw?null:game.winner,draw:game.draw,durationSeconds:game.time,alliances:game.alliances});for(const [peerId] of hostHumans)sendPeerCheckpoint(peerId,'snapshot',true)}}}audio.update(dt,events.some(e=>e.type==='hit'||e.type==='blast'))}
  if(replayMode&&game?.replayComplete){replayPlaying=false;if(!replayFinishNotified){replayFinishNotified=true;toast(game.replayVerified?'重播結束：狀態驗證通過':'重播結束：狀態驗證失敗')}}
  if(game&&time-lastHud>220){updateHud(false);lastHud=time}renderer.render(game,time/1000,playerTeam);hideToast(time);requestAnimationFrame(loop)}
requestAnimationFrame(loop)
setInterval(()=>{if(!game||!online||network.authoritative||network.role!=='host'||!started||battleHolding)return;for(const [peerId] of hostHumans){if(matchmakingAiGame&&peerId===pendingChallengePeer)continue;sendPeerCheckpoint(peerId,'snapshot',peerResyncPending.has(peerId))}},150)

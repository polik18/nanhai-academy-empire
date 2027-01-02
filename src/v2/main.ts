import { applyCheckpointDelta, checkpointTransfer, GAME_PROTOCOL_VERSION, AIR_SORTIE_SECONDS, BUILDING, BUILDING_NAMES, COUNTERS, ERAS, ERA_COST, ERA_TIME, FACTIONS, factionSlogan, landRegionAt, MAPS, MECH_REPAIR_RATE, NUCLEAR_COUNTDOWN_SECONDS, NUCLEAR_FALLOUT_RADIUS, NUCLEAR_LETHAL_RADIUS, NUCLEAR_QUAKE_DURATION_SECONDS, NUCLEAR_SHOCK_DURATION, NUCLEAR_SHOCK_RADIUS, RESOURCE_NAMES, RTSGame, TECHNOLOGIES, TRAIN_TIME, UNIT, UNIT_NAMES, WORLD, loadReplay, wallLineSegments, type AIDifficulty, type BattleEvent, type BuildingState, type BuildingType, type Faction, type GameCheckpoint, type GameCheckpointDelta, type MapId, type Point, type Resource, type UnitType, type Team, type TechId, type UnitState, type TradeDeal } from './sim.ts'
import { canReceiveBattleEvent } from './battle-event-visibility.ts'
import { HUMAN_SEAT_TAKEOVER_GRACE_MS, RECONNECT_TIMEOUT_MS, RECONNECT_STATE_COPY, classifyRoomError, createActionDedup, createChatRateLimit, createSnapshotGuard, reconnectTimedOut, type ReconnectState } from './reconnect.ts'
import { CEASEFIRE_DURATIONS, CEASEFIRE_PROPOSAL_TIMEOUT_MS, ceasefireActiveCopy, ceasefireProposalAfterMemberLeft, ceasefireProposalCopy, createCeasefireProposal, normalizeCeasefireDuration, voteCeasefire, type CeasefireDuration, type CeasefireProposal } from './ceasefire.ts'
import { formatLobbyStage, inviteVisibilityCopy, validateRoomCode, type LobbySummaryInput } from './lobby.ts'
import { createPreJoinChatState, preJoinChatEnd, preJoinChatEndCopy, preJoinChatNoteActivity, preJoinChatOpened, PREJOIN_CHAT_MAX_MESSAGES, PREJOIN_CHAT_TIMEOUT_MS, sanitizePreJoinNickname, sanitizePreJoinText, type PreJoinChatEndReason, type PreJoinChatState } from './prejoin-chat.ts'
import { backgroundBatches, dedupeMatchFactions, missingBackgroundFactions, normalizeOpeningNickname, openingChoiceCopy, resolveInviteDisplayName, validateMidMatchInvite, validateOpeningChoice } from './opening.ts'
import { formatEraRequirements, nuclearUpgradeBlockerCopy } from './upgrade-requirements.ts'
import { researchCommandCardState } from './command-state.ts'
import { actionLabel, actionSuccessMessage } from './action-feedback.ts'
import { nuclearEraStatus } from './nuclear-era-status.ts'
import { createActionButton, renderNuclearEraHud, selectionBarMarkup } from './hud.ts'
import { cameraMovementDelta, TouchInputController } from './input.ts'
import { chooseHandoffSuccessor, nextHandoffSuccessor, handoffCandidateTimedOut, handoffGuestsMatchRoster, validateHandoffMatchRecordConsent, validateHandoffRoster, type HandoffSeat } from './host-handoff.ts'
import { assessPublicRecord, isIdentifiableName, type PublicRecordSeat } from './public-record.ts'
import { giantMechFacingColumn, NUCLEAR_BLAST_DURATION_SECONDS, Renderer } from './render.ts'
import { GameAudio } from './audio.ts'
import { ACTIVE_GAME_ART_URL_BY_FILE, AIRCRAFT_CARRIER_ART, CORE_GAME_ART_URLS, EARLY_SEA_ATLAS_CELLS, ERA_HOUSE_ART, IMMEDIATE_FACTION_UNIT_ART_URLS, NUCLEAR_GAME_ART_URLS, SEA_AIR_ATLAS_CELLS, TECHNOLOGY_ART_URLS } from './art-manifest.ts'
import { preloadImageUrls } from './art-loader.ts'
import { clearStoredRoomSeatToken, V2Multiplayer, type V2LobbyPlayer, type V2LobbyMode } from './network.ts'
import { tutorialStepComplete } from './tutorial.ts'
import QRCode from 'qrcode'
import homeHeroPortraitUrl from '../assets/nanhai-home-hero-portrait-v1.webp'
import homeHeroLandscapeUrl from '../assets/nanhai-home-hero-landscape-v1.webp'
import christmasSceneUrl from '../assets/nanhai-christmas-surprise-v1.webp'
import './style.css'

const app=document.querySelector<HTMLDivElement>('#app')!
app.innerHTML=`<div id="game-root">
  <canvas id="world" aria-label="南海爭霸戰場"></canvas><div id="b2-aim-marker" class="hidden" aria-hidden="true"><i></i></div>
  <div id="air-raid-banner" class="air-raid-banner hidden" role="alert" aria-live="assertive"><strong>空襲警報</strong><span>附近有敵機威脅，請疏散人員至防空洞</span></div><div id="nuclear-warning-banner" class="nuclear-warning-banner hidden" role="alert" aria-live="assertive"><strong>核彈來襲</strong><span id="nuclear-warning-copy">敵方 B-2 即將投彈</span><button id="nuclear-warning-focus" type="button" aria-label="移動畫面到核彈落點">定位</button></div><div id="ceasefire-banner" class="ceasefire-banner hidden" role="status" aria-live="polite"><strong>停戰中</strong><span></span></div><div id="top-hud" class="hud hidden"><div class="mark"><img src="${import.meta.env.BASE_URL}favicon.png" alt=""><b>南海爭霸</b><small>即時戰略</small></div><div id="resource-hud"></div><div class="top-actions"><span id="network-quality" class="network-quality hidden" role="status"></span><span id="population">人口 0 / 20</span><button id="battle-info-toggle" class="battle-info-toggle" type="button" aria-expanded="false" aria-controls="battle-info">戰況</button><button id="matchmaking-toggle" class="matchmaking-toggle" type="button">公開邀請</button><button id="takeover-seat-open" class="hidden" type="button" aria-haspopup="dialog" aria-controls="seat-takeover-panel">邀請接手</button><button id="sound" title="點擊啟用背景音樂與遊戲音效" aria-label="點擊啟用背景音樂與遊戲音效" data-audio-ready="false" aria-pressed="false">啟用聲音</button><button id="fullscreen" title="切換全螢幕">全螢幕</button><button id="menu-button" title="開啟戰場選單">選單</button></div></div>
  <aside id="seat-takeover-panel" class="seat-takeover-panel hidden" role="dialog" aria-modal="false" aria-labelledby="seat-takeover-heading"><div class="seat-takeover-title"><strong id="seat-takeover-heading">邀請真人接手 AI 席位</strong><button id="seat-takeover-close" type="button" aria-label="關閉接手面板">×</button></div><p id="seat-takeover-status" role="status">選擇空出的席位，建立 10 分鐘內有效的一次性連結。</p><label for="seat-takeover-team">要交給真人的 AI 席位<select id="seat-takeover-team"></select></label><label for="seat-takeover-link">接手連結<input id="seat-takeover-link" type="text" readonly></label><div><button id="seat-takeover-create" type="button">建立接手連結</button><button id="seat-takeover-copy" type="button" disabled>複製連結</button></div></aside>
  <div id="bottom-hud" class="hud hidden"><div class="selection-panel"><div class="label">目前選取</div><div id="selection-art"></div><strong id="selection-name">未選取</strong><small id="selection-detail">左鍵選取 · 右鍵下令</small><button id="clear-selection" class="clear-selection hidden" type="button" aria-label="取消選取" title="取消選取，不會下達移動命令">取消選取</button><button id="b2-takeoff" class="b2-nuclear-target hidden" type="button">起飛</button><button id="b2-nuclear-target" class="b2-nuclear-target hidden" type="button" aria-pressed="false" title="開啟後左鍵點地面指定核彈爆心；右鍵仍是飛行航點">核打擊</button><div id="behavior-controls" class="behavior-controls hidden"><button data-behavior="attack" title="主動搜尋並追擊附近敵軍">攻擊</button><button data-behavior="defense" title="守住目前位置，只在防區內接敵">防禦</button><button data-behavior="patrol" title="右鍵指定巡邏路線終點">巡邏</button><button data-demolish-mode title="拓荒者或作戰部隊可拆除己方建築；主城不能拆除">拆除</button></div><div id="selection-bars"></div></div><div class="command-panel"><div id="command-context" class="command-context">選取建築或部隊，查看可用操作</div><div class="command-tabs"><button class="tab active" data-tab="build">建造</button><button class="tab" data-tab="train">訓練</button><button class="tab" data-tab="era">時代</button><button class="tab" data-tab="research">研究</button><button class="tab" data-tab="market">市場</button></div><div id="command-grid"></div></div><div class="info-panel"><span class="label">戰況</span><strong id="era-label">拓荒時代</strong><small id="nuclear-era-hud-status" class="nuclear-era-hud-status hidden"></small><button id="nuclear-era-open" class="nuclear-era-open hidden" type="button">查看核能解鎖</button><small id="nuclear-stock-hud-status" class="nuclear-stock-hud-status hidden"></small><small id="time-label">00:00</small><div id="battle-info">建立經濟，發展軍隊，摧毀對手主城。</div><button id="battle-log-toggle" type="button" aria-live="polite" aria-expanded="false" aria-controls="battle-message-log">即時戰況</button><div id="battle-message-log" class="hidden" role="log" aria-live="polite" aria-label="最近操作與戰況訊息"></div></div></div>
  <div id="map-help" aria-label="地圖操作提示">右鍵短按下令、右鍵或中鍵拖曳平移 · 滾輪平滑縮放 · 滑鼠移到畫面邊緣可自動平移</div><button id="map-help-toggle" class="hidden" type="button" aria-label="顯示地圖操作提示" aria-controls="map-help" aria-expanded="false">?</button><div id="hint" class="hidden"></div><div id="toast" class="hidden"></div>
  <div id="intro" class="overlay intro-screen"><div class="intro-layout"><div class="intro-art"><picture><source media="(max-width: 920px) and (orientation: portrait)" srcset="${homeHeroPortraitUrl}"><img src="${homeHeroLandscapeUrl}" alt="南海爭霸主視覺：古代與現代將領、艦隊和空軍在海岸戰場交鋒" decoding="async" fetchpriority="high"></picture></div><div class="intro-panel"><h1 class="intro-title-accessible">南海爭霸</h1><span class="overline">築城拓土・逐鹿南海</span><button id="christmas-easter-trigger" class="christmas-easter-trigger hidden" type="button" aria-label="開啟聖誕驚喜" title="有一份南海聖誕補給等你發現">✦</button><p>拓荒、築城、征戰。集結陸海空三軍，奪取資源與領土，摧毀對手主城。</p><div class="faction-heading">選擇你的勢力</div><div id="faction-options"></div><label class="mode-choice">戰場地圖<select id="map-choice"><option value="strait">海峽</option><option value="lowland">大陸</option><option value="isles">群島</option></select></label><label class="nickname-choice" for="player-nickname">主堡顯示名稱<input id="player-nickname" maxlength="16" autocomplete="nickname" placeholder="輸入你的暱稱（最多 16 字）"></label><div class="opening-choice"><label class="public-invite-choice" for="open-public-invite"><input id="open-public-invite" type="checkbox">公開邀戰：建立房間後自動公開邀請</label><small id="opening-choice-summary" role="status">稱呼：未填（戰場上顯示「玩家」） · 公開邀戰：不公開，只和拿到房號的朋友玩</small><small>公開後首頁會顯示房號與你的稱呼；沒有稱呼的對局不會留下公開戰績。</small></div><label class="mode-choice">單人戰局<select id="match-size"><option value="2">1v1 對抗 AI</option><option value="4">四方混戰（你＋3 AI）</option></select></label><label class="mode-choice">AI 難度<select id="ai-difficulty"><option value="easy" selected>容易</option><option value="standard">標準</option><option value="hard">困難</option></select></label><label class="mode-choice nuclear-era-choice"><input id="nuclear-era-enabled" type="checkbox" checked>核能時代規則（預設開啟，可關閉）</label><label class="mode-choice">多人隊伍<select id="team-mode"><option value="ffa">自由混戰</option><option value="2v2">2v2 聯盟</option></select></label><div class="intro-audio"><button id="intro-sound" class="gold-button secondary-button" type="button" aria-pressed="false">試聽戰鬥音效並啟用聲音</button><small>點擊後會依序播放刀劍、弓箭與馬蹄聲；瀏覽器需先由玩家點擊才能播放。</small></div><section class="audio-settings intro-audio-settings" aria-label="本機音樂與音效設定"><small class="audio-local-note">只影響這部裝置；不會更改房間其他玩家的聲音。</small><label class="audio-toggle" for="intro-music-enabled">背景音樂<input id="intro-music-enabled" type="checkbox" aria-label="開啟背景音樂"></label><label class="audio-toggle" for="intro-sfx-enabled">戰鬥音效<input id="intro-sfx-enabled" type="checkbox" aria-label="開啟戰鬥音效"></label><label for="intro-music-volume">音樂音量 <output id="intro-music-volume-value"></output></label><input id="intro-music-volume" type="range" min="0" max="100" aria-label="背景音樂音量"><label for="intro-sfx-volume">音效音量 <output id="intro-sfx-volume-value"></output></label><input id="intro-sfx-volume" type="range" min="0" max="100" aria-label="戰鬥音效音量"></section><div class="intro-actions"><button id="play" class="gold-button">單人對抗 AI <span>→</span></button><button id="tutorial-start" class="gold-button secondary-button">實戰教學</button></div><div class="network-panel"><div class="network-heading">步驟 1 · 建立或加入真人房間</div><div id="lobby-stage" class="lobby-stage" role="status" aria-live="polite">步驟 1 · 還沒建立房間。下一步：選「建立真人房間」，或輸入朋友分享的 6 碼房號加入；也可以直接從下方公開邀請加入。</div><div id="network-status" class="network-status" role="status" aria-live="polite">請選擇「建立真人房間」或「加入真人房間」。</div><div class="network-choice"><button id="create-room" class="gold-button">建立真人房間</button><button id="join-room-open" class="gold-button secondary-button">加入真人房間</button></div><div id="join-room-panel" class="join-room-panel hidden"><label for="room-code">步驟 2 · 加入房間：輸入朋友分享的房間代碼</label><input id="room-code" maxlength="6" autocomplete="off" placeholder="六位房間代碼" aria-label="房間代碼"><div class="join-actions"><button id="join-room" class="gold-button">加入房間</button><button id="cancel-join-room" class="gold-button secondary-button">返回</button></div></div><div id="room-share" class="room-share hidden"><span>步驟 2 · 分享房號：把這組代碼傳給朋友</span><strong id="room-share-code"></strong><div id="invite-visibility" class="invite-visibility">邀請未公開：只有拿到房號的朋友能加入。</div><label for="invite-nickname">公開邀請顯示名稱（公開後才會顯示）<input id="invite-nickname" maxlength="24" placeholder="姓名或匿稱（可留空）"></label><button id="copy-room-code" class="gold-button secondary-button">複製房間代碼</button><button id="copy-room-link" class="gold-button secondary-button">複製加入連結</button><button id="share-room-link" class="gold-button secondary-button hidden">分享連結…</button><div class="room-link-preview"><a id="room-share-link" href="#join=">加入連結</a><input id="room-share-url-copy" type="text" readonly aria-label="加入連結，可手動複製"><canvas id="room-qr" width="160" height="160" aria-label="掃描 QR Code 加入此房間"></canvas></div><button id="publish-invite" class="gold-button secondary-button">公開邀請</button><button id="play-ai-while-waiting" class="gold-button">先玩 AI，邀請繼續等待</button><small>朋友按「加入真人房間」輸入此代碼即可加入。請保持房間頁面開啟。公開後，邀請碼與你填寫的稱呼會顯示在首頁 30 分鐘。</small></div><div id="public-invites" class="public-invites"><div class="public-invite-heading"><strong>或從公開邀請加入</strong><button id="refresh-invites" class="gold-button secondary-button">重新整理</button></div><div id="public-invite-list" role="list" aria-label="目前可加入的公開邀請"></div><small>每 8 秒自動更新；房間開戰、房主離開或 30 分鐘後會自動下架。</small></div><button id="ready-online" class="gold-button hidden">準備開戰</button><button id="start-online" class="gold-button hidden" disabled>開始多人戰局</button><div id="room-roster" class="room-roster hidden" role="list" aria-label="房間席位狀態"></div><div class="public-match-panel"><small>公開邀請戰局結束後，只有提供可公開辨識名稱、且加入時邀請為公開狀態的參賽者，才會保留公開戰績；匿名參賽的對局不留公開紀錄。勾選後同意顯示網路估算城市（不讀 GPS）。</small><label class="share-city-choice"><input id="share-city" type="checkbox" checked>同意在公開戰績顯示網路估算城市（不讀 GPS，可取消勾選）</label><div class="history-heading"><strong>南海風雲錄</strong><small>最近十場公開邀請戰績</small></div><div id="public-match-list" role="list" aria-label="南海風雲錄，最近十場公開戰績"></div></div><div class="network-guide"><strong>真人玩家直接連線</strong>：建立房間的一方負責模擬戰局，其他玩家輸入分享代碼加入；不需要建立遊戲帳號。</div></div><div class="intro-foot">單人支援四方 AI 混戰；多人可選 FFA、2v2、3v3 或 4v4。</div></div></div></div>
  <div id="christmas-surprise" class="overlay christmas-surprise hidden" role="dialog" aria-modal="true" aria-labelledby="christmas-title" aria-describedby="christmas-copy"><div class="christmas-card"><button id="christmas-close" class="christmas-close" type="button" aria-label="關閉聖誕驚喜">×</button><span class="christmas-kicker">南海節慶彩蛋 · 平安夜補給艇</span><h2 id="christmas-title">聖誕補給，平安抵達！</h2><p id="christmas-copy">來自北方的補給艇趁著平安夜，把禮物送到南海。願你的下一場戰役有好隊友、好戰術，也有一點好運。</p><div class="christmas-art-frame"><img class="christmas-scene" src="${christmasSceneUrl}" alt="滿載禮物的聖誕補給船，航向亮著燈的南海小島" role="img"><div class="christmas-snow" aria-hidden="true"></div><span class="christmas-arrival-chip">補給艇已抵達南海</span></div><div class="christmas-gift-list" aria-label="聖誕驚喜內容"><div><span aria-hidden="true">🎁</span><strong>節日補給</strong><small>禮物滿載，平安送達</small></div><div><span aria-hidden="true">🏝️</span><strong>南海點燈</strong><small>小島亮起團圓燈火</small></div><div><span aria-hidden="true">✨</span><strong>護航祝福</strong><small>祝你遇見可靠隊友</small></div></div><button id="christmas-open-gift" class="christmas-open-gift" type="button" aria-expanded="false">打開船上的禮物</button><div id="christmas-gift-note" class="christmas-gift-note hidden" role="status"><strong>給指揮官的一封信</strong><span>願每一次出航都能平安靠岸，每一場戰役都能遇到並肩作戰的夥伴。聖誕快樂！</span></div><div class="christmas-message">🎁 禮物裡沒有額外兵力，只有滿滿的節日祝福。 🎄</div><button id="christmas-accept" class="gold-button" type="button">收下祝福，返回大廳</button></div></div>
  <div id="tutorial-overlay" class="overlay hidden" role="dialog" aria-modal="false" aria-labelledby="tutorial-title"><div class="result-card tutorial-card"><span id="tutorial-progress">實戰教學 1 / 11</span><h2 id="tutorial-title"></h2><p id="tutorial-copy"></p><div class="tutorial-actions"><button id="tutorial-back" class="gold-button secondary-button">上一步</button><button id="tutorial-attack-move" class="gold-button secondary-button hidden" type="button" aria-pressed="false">指定攻擊移動</button><button id="tutorial-next" class="gold-button" disabled>下一步</button><button id="tutorial-easy-practice" class="gold-button hidden" type="button">開始容易 AI 練習</button><button id="tutorial-close" class="gold-button secondary-button">結束教學</button></div></div></div>
  <div id="result" class="overlay hidden"><div class="result-card"><span id="result-kicker">戰役結束</span><h2 id="result-title"></h2><p id="result-copy"></p><div class="result-actions"><button id="again" class="gold-button">再戰一局</button><button id="return-main-menu" class="gold-button secondary-button">返回主畫面</button></div></div></div>
  <div id="pause" class="overlay hidden"><div class="pause-card"><h2>戰場選單</h2><p>方向鍵或 W／S／Q／D 移動視角；按住滑鼠右鍵或中鍵拖曳可平移，短按右鍵移動／採集／攻擊，滾輪縮放，左鍵選取或框選；按住 Shift 再右鍵可攻擊移動，部隊會沿途交戰並繼續前進。運輸船靠岸後，選陸軍右鍵點船登船；選船右鍵點陸地卸載（最多四名）。A 全選軍隊，P 再右鍵設定巡邏路線的另一端，G 再右鍵指定守衛位置，Ctrl／⌘+1–4 設編隊，1–4 呼叫編隊。</p><div class="audio-settings"><label for="music-volume">背景音樂 <output id="music-volume-value"></output></label><input id="music-volume" type="range" min="0" max="100" aria-label="背景音樂音量"><label for="sfx-volume">戰鬥音效 <output id="sfx-volume-value"></output></label><input id="sfx-volume" type="range" min="0" max="100" aria-label="戰鬥音效音量"></div><button id="preview-naval-audio" class="gold-button" type="button">試聽海戰音效（開炮與命中）</button><div class="checkpoint-actions"><button id="save-checkpoint" class="gold-button">儲存戰局</button><button id="load-checkpoint" class="gold-button">載入戰局</button><button id="export-replay" class="gold-button">匯出重播</button><button id="choose-replay" class="gold-button">載入重播</button><input id="replay-file" class="hidden" type="file" accept="application/json,.json"></div><button id="reconnect" class="gold-button hidden">重新連線並還原戰局</button><button id="surrender" class="gold-button surrender-button">投降</button><button id="resume" class="gold-button">返回戰場</button><button id="leave-match" class="gold-button secondary-button">結束戰局並返回主畫面</button></div></div>
</div>
  <div id="challenge-prompt" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="challenge-title"><div class="result-card challenge-card"><span>公開邀請</span><h2 id="challenge-title">有人應邀挑戰</h2><p id="challenge-copy"></p><p>為了公平，選擇應戰後會結束目前 AI 戰局，並從全新 1 對 1 戰局開始。</p><div class="result-actions"><button id="accept-challenge" class="gold-button">結束 AI 戰局，開始真人對戰</button><button id="decline-challenge" class="gold-button secondary-button">繼續和 AI 玩，邀請保持開啟</button></div></div></div>`
const introPanel=document.querySelector<HTMLElement>('.intro-panel')!
const mapSettings=document.createElement('details');mapSettings.id='intro-map-settings';mapSettings.className='intro-map-settings'
const mapSummary=document.createElement('summary');mapSummary.textContent='選擇戰場地圖';mapSettings.append(mapSummary)
const advancedSettings=document.createElement('details');advancedSettings.id='intro-advanced-settings';advancedSettings.className='intro-advanced-settings'
const advancedSummary=document.createElement('summary');advancedSummary.textContent='多人／進階設定';advancedSettings.append(advancedSummary)
introPanel.querySelector('.intro-actions')!.after(mapSettings,advancedSettings)
for(const selector of ['#map-choice']){
  const control=introPanel.querySelector<HTMLElement>(selector)
  const section=control?.matches('select,input')?control.closest('label'):control
  if(section)mapSettings.append(section)
}
for(const selector of ['.nickname-choice','.opening-choice','#match-size','#ai-difficulty','#team-mode','.nuclear-era-choice','.intro-audio','.intro-audio-settings','.network-panel','.intro-foot']){
  const control=introPanel.querySelector<HTMLElement>(selector)
  const section=control?.matches('select,input')?control.closest('label'):control
  if(section)advancedSettings.append(section)
}
const roomShareFlow=document.getElementById('room-share')!
const roomLobbyActions=document.createElement('div');roomLobbyActions.id='room-lobby-actions';roomLobbyActions.className='room-lobby-actions'
const inviteNameLabel=document.getElementById('invite-nickname')?.closest('label')
if(inviteNameLabel)roomLobbyActions.append(inviteNameLabel)
for(const id of ['publish-invite','ready-online','start-online','room-roster']){const control=document.getElementById(id);if(control)roomLobbyActions.append(control)}
document.getElementById('invite-visibility')?.after(roomLobbyActions)
const eraTimeHud=document.createElement('div');eraTimeHud.id='era-time-hud';eraTimeHud.setAttribute('role','group');eraTimeHud.setAttribute('aria-label','目前時代與戰局時間')
const eraLabel=document.getElementById('era-label')!,eraTimeSeparator=document.createElement('span'),timeLabel=document.getElementById('time-label')!
eraTimeSeparator.setAttribute('aria-hidden','true');eraTimeSeparator.textContent='·';eraTimeHud.append(eraLabel,eraTimeSeparator,timeLabel)
document.getElementById('top-hud')!.insertBefore(eraTimeHud,document.querySelector('#top-hud .top-actions'))
const nuclearEraHelp=document.createElement('small');nuclearEraHelp.id='nuclear-era-help';nuclearEraHelp.className='nuclear-era-help';document.querySelector('.nuclear-era-choice')?.after(nuclearEraHelp);document.getElementById('nuclear-era-enabled')?.setAttribute('aria-describedby','nuclear-era-help')
const updateNuclearEraHelp=(enabled:boolean)=>{
  nuclearEraHelp.textContent=enabled
    ?`本局已開啟核能時代規則，代表可逐級升到第五時代；先完成新能源時代，再支付 ${ERA_COST[4].food} 食物、${ERA_COST[4].stone} 石材、${ERA_COST[4].metal} 金屬、${ERA_COST[4].fuel} 能源並完成升級。能源可在現代時代採集燃料，或研發「再生能源」建造風力發電站。`
    :'核能時代規則已關閉：新戰局只開放前四個時代。若已開戰，請返回主畫面重新開始，並在「多人／進階設定」開啟核能規則。'
}
updateNuclearEraHelp(true)

function isTaipeiChristmasSeason(date:Date){
  const parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric'}).formatToParts(date)
  const month=Number(parts.find(part=>part.type==='month')?.value)
  return month===12
}
const christmasSurprise=document.getElementById('christmas-surprise')!
const christmasTrigger=document.getElementById('christmas-easter-trigger') as HTMLButtonElement
const christmasParams=new URLSearchParams(location.search)
const christmasOverride=import.meta.env.DEV?christmasParams.get('test-christmas'):null
const christmasDateOverride=import.meta.env.DEV?christmasParams.get('test-christmas-date'):null
const christmasDate=christmasDateOverride&&/^\d{4}-\d{2}-\d{2}$/.test(christmasDateOverride)?new Date(`${christmasDateOverride}T12:00:00+08:00`):new Date()
const christmasActive=christmasOverride===null?isTaipeiChristmasSeason(christmasDate):christmasOverride!=='off'
document.body.classList.toggle('christmas-season',christmasActive)
christmasTrigger.classList.toggle('hidden',!christmasActive)
let christmasReturnFocus:HTMLElement|null=null
function closeChristmasSurprise(){christmasSurprise.classList.add('hidden');christmasReturnFocus?.focus();christmasReturnFocus=null}
function openChristmasSurprise(){if(!christmasActive)return;christmasReturnFocus=christmasTrigger;christmasSurprise.classList.remove('hidden');document.getElementById('christmas-accept')?.focus()}
document.querySelector('.christmas-kicker')!.textContent='南海節慶特別任務 · 聖誕補給艇'
document.getElementById('christmas-copy')!.textContent='今晚，一艘滿載禮物的補給艇穿過南海，把島上的燈火一盞盞點亮。這份驚喜，留給每一位守護群島的指揮官。'
christmasTrigger.addEventListener('click',openChristmasSurprise)
document.getElementById('christmas-close')!.addEventListener('click',closeChristmasSurprise)
document.getElementById('christmas-accept')!.addEventListener('click',closeChristmasSurprise)
const christmasOpenGift=document.getElementById('christmas-open-gift') as HTMLButtonElement,christmasGiftNote=document.getElementById('christmas-gift-note')!
christmasOpenGift.addEventListener('click',()=>{christmasGiftNote.classList.remove('hidden');christmasOpenGift.setAttribute('aria-expanded','true');christmasOpenGift.textContent='祝福已拆開'})
christmasSurprise.addEventListener('click',event=>{if(event.target===christmasSurprise)closeChristmasSurprise()})
christmasSurprise.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeChristmasSurprise();return}if(event.key==='Tab'){const first=document.getElementById('christmas-close')!,last=document.getElementById('christmas-accept')!;if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}})

const chatDock=document.createElement('aside');chatDock.id='chat-dock';chatDock.className='chat-dock hidden';chatDock.innerHTML='<button id="chat-toggle" class="gold-button secondary-button" type="button" aria-expanded="false">聊天室</button><div id="chat-notice" class="chat-notice hidden" role="status" aria-live="polite"><span id="chat-notice-copy"></span><button id="chat-notice-view" type="button">查看</button><button id="chat-notice-dismiss" type="button" aria-label="關閉聊天通知">×</button></div><div id="chat-panel" class="chat-panel hidden"><div class="chat-titlebar"><div class="chat-heading">房間文字聊天</div><button id="chat-close" type="button" aria-label="收起聊天室" title="收起聊天室">×</button></div><div id="chat-log" class="chat-log" role="log" aria-live="off"></div><form id="chat-form" class="chat-form"><select id="chat-recipient" aria-label="聊天收件對象"><option value="all">所有真人玩家</option></select><input id="chat-input" maxlength="240" autocomplete="off" aria-label="輸入聊天訊息" placeholder="輸入訊息…"><button class="gold-button" type="submit">送出</button></form></div>'
document.getElementById('game-root')!.append(chatDock)
// v1.813（A-22）：加入前洽談面板。訪客在佔席位之前先在這裡和房主聊聊，
// 接受後才真正加入；房主也在同一個面板回覆。平時放在公開邀請清單下方，
// 房主在 AI 等候戰局中收到洽談時移到戰場畫面內。
const preJoinPanel=document.createElement('aside');preJoinPanel.id='prejoin-chat-panel';preJoinPanel.className='prejoin-chat-panel hidden';preJoinPanel.setAttribute('aria-hidden','true');preJoinPanel.innerHTML='<div class="prejoin-chat-titlebar"><div class="chat-heading" id="prejoin-chat-heading">公開邀請洽談</div><button id="prejoin-chat-close" type="button" aria-label="關閉公開邀請洽談" title="結束洽談並關閉">×</button></div><div id="prejoin-chat-status" class="prejoin-chat-status" role="status"></div><div id="prejoin-chat-log" class="chat-log" role="log" aria-live="polite"></div><form id="prejoin-chat-form" class="chat-form"><input id="prejoin-chat-input" maxlength="240" autocomplete="off" aria-label="輸入洽談訊息" placeholder="先聊聊，再決定是否應戰…"><button class="gold-button" type="submit">送出</button></form><div class="prejoin-chat-actions"><button id="prejoin-chat-accept" class="gold-button" type="button">接受邀請並加入</button><button id="prejoin-chat-leave" class="gold-button secondary-button" type="button">離開洽談</button><button id="prejoin-chat-end" class="gold-button secondary-button hidden" type="button">結束洽談</button><button id="prejoin-chat-mute" class="gold-button secondary-button" type="button" aria-pressed="false">靜音對方</button><label for="prejoin-chat-report-category">檢舉原因<select id="prejoin-chat-report-category"><option value="harassment">騷擾或威脅</option><option value="spam">垃圾訊息</option><option value="other">其他不當內容</option></select></label><button id="prejoin-chat-report" class="gold-button secondary-button" type="button">檢舉此對話</button></div><small class="prejoin-chat-note">洽談不會佔用房間席位；可靜音對方或檢舉不當內容。5 分鐘沒有訊息會自動結束。接受後才真正加入房間。</small>'
document.getElementById('public-invites')!.append(preJoinPanel)
let unreadChat=0,chatNoticeTimer=0
const mutedChatSeats=new Map<string,Set<number>>(),chatBodies=new WeakMap<HTMLElement,string>()
type ChatPacket={type:'chat';messageId:string;nickname:string;team:number;text:string;toTeam?:number;recipientCount?:number}
type ChatDelivery={packet:ChatPacket;total:number;targets:Set<number>;acked:Set<number>;sourcePeerId?:string;timer:number}
type CompletedChatDelivery={sourcePeerId:string;team:number;text:string;toTeam?:number;delivered:number;total:number}
const seenChatMessages=new Set<string>(),chatDeliveries=new Map<string,ChatDelivery>(),completedChatDeliveries=new Map<string,CompletedChatDelivery>(),authorityChatAcks=new Map<string,Set<number>>()
let chatMessageSequence=0
const bottomHud=document.getElementById('bottom-hud')!
function updateChatHudClearance(){const height=bottomHud.getBoundingClientRect().height;if(height>0)chatDock.style.setProperty('--chat-bottom-clearance',`${Math.ceil(height+12)}px`)}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(updateChatHudClearance).observe(bottomHud)
window.addEventListener('resize',updateChatHudClearance)

const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const bootLoading=document.getElementById('boot-loading')
const mapHelp=document.getElementById('map-help')!
const mapHelpToggle=document.getElementById('map-help-toggle') as HTMLButtonElement
const touchControls='ontouchstart'in window||navigator.maxTouchPoints>0
if(touchControls)mapHelp.textContent='點選單位後點地面下令 · 拖曳平移 · 雙指縮放 · 雙擊同兵種全選'
let mapHelpCollapseTimer=0
function scheduleMapHelpCollapse(){window.clearTimeout(mapHelpCollapseTimer);mapHelpCollapseTimer=window.setTimeout(()=>{mapHelp.classList.add('map-help-collapsed');mapHelpToggle.classList.remove('hidden');mapHelpToggle.setAttribute('aria-expanded','false');mapHelpToggle.setAttribute('aria-label','顯示地圖操作提示')},10_000)}
mapHelpToggle.addEventListener('click',()=>{
  const expanded=mapHelpToggle.getAttribute('aria-expanded')==='true'
  mapHelp.classList.toggle('map-help-collapsed',expanded)
  mapHelpToggle.setAttribute('aria-expanded',String(!expanded))
  mapHelpToggle.setAttribute('aria-label',expanded?'顯示地圖操作提示':'收合地圖操作提示')
})
const renderer=new Renderer(canvas,true)
document.getElementById('nuclear-warning-focus')!.addEventListener('click',()=>{const threat=game?.units.filter(unit=>unit.type==='b2'&&unit.nuclearTargetTeam!==undefined&&game!.isAlly(playerTeam,unit.nuclearTargetTeam)&&(unit.nuclearStrikeOrder===true||unit.nuclearCountdown!==undefined&&unit.nuclearCountdown>0)).sort((a,b)=>(a.nuclearCountdown??Infinity)-(b.nuclearCountdown??Infinity)||a.id-b.id)[0];if(threat){const point=threat.nuclearCountdown!==undefined?threat.nuclearAim??threat:threat;renderer.center(point.x,point.y)}})
const artLoading=document.createElement('div');artLoading.id='art-loading';artLoading.className='';artLoading.setAttribute('role','status');artLoading.innerHTML='<strong>先鋒部隊集結中</strong><progress max="100" value="0"></progress><output>戰備整備中</output><small>各方將領正集結兵力，戰場即將開放。</small><button id="art-retry" type="button" hidden>重新集結</button>';document.getElementById('game-root')!.append(artLoading)
const bootProgress=bootLoading?.querySelector('progress') as HTMLProgressElement|null
const bootProgressLabel=bootLoading?.querySelector('output') as HTMLOutputElement|null
const bootStatus=bootLoading?.querySelector('small') as HTMLElement|null
const bootRetryButton=bootLoading?.querySelector<HTMLButtonElement>('#boot-retry')
let artLoaded=false,failedArtUrls:string[]=[],failedArtStage:'menu'|'priority'|'battlefield'|'deferred'|'background'|'lazy'='battlefield',artPreload:Promise<boolean>=Promise.resolve(false),immediateFactionArtLoad:Promise<boolean>|null=null
let pendingBackgroundArtStart:((factions?:readonly Faction[],nuclearEnabled?:boolean,retry?:boolean)=>void)|null=null,backgroundArtInFlight=false,backgroundWorldArtStarted=false,backgroundNuclearArtStarted=false,backgroundArtRetryTimer:number|null=null,backgroundArtRetryCount=0
const backgroundUnitArtFactions=new Set<Faction>()
let pendingBackgroundArtRequest:{factions:readonly Faction[];nuclearEnabled:boolean}|null=null
let earlySeaAirArtLoad:Promise<boolean>|null=null,earlySeaAirArtReady=false
const loadedImmediateFactionArtUrls=new Set<string>()
const lazyArtFailures=new Set<string>()
let pendingStart:{checkpoint:GameCheckpoint;message:string;gateId?:string;roundId:number}|null=null
let pendingArtGatedMatch:{count:number;aiTeams:Team[]}|null=null,waitingForArtGatedMatch=false
const artProgress=artLoading.querySelector('progress') as HTMLProgressElement
const artProgressLabel=artLoading.querySelector('output') as HTMLOutputElement
const artStatus=artLoading.querySelector('small') as HTMLElement
const artRetryButton=artLoading.querySelector('#art-retry') as HTMLButtonElement
renderer.onLazyArtFailed=url=>{
  lazyArtFailures.add(url)
  failedArtUrls=[...new Set([...failedArtUrls,url])]
  failedArtStage='lazy'
  artRetryButton.hidden=true;artLoading.classList.remove('art-background-error','art-priority-loading');artLoading.classList.add('hidden')
  scheduleBackgroundArtRetry()
}
renderer.onLazyArtLoaded=url=>{
  lazyArtFailures.delete(url);failedArtUrls=failedArtUrls.filter(failed=>failed!==url)
  if(!lazyArtFailures.size&&failedArtStage==='lazy'&&!failedArtUrls.length){artRetryButton.hidden=true;artLoading.classList.remove('art-background-error');artLoading.classList.add('hidden')}
}
function scheduleBackgroundArtRetry(){
  if(backgroundArtRetryTimer!==null||backgroundArtRetryCount>=4)return
  backgroundArtRetryCount++
  backgroundArtRetryTimer=window.setTimeout(()=>{backgroundArtRetryTimer=null;pendingBackgroundArtStart?.(game?.factions??[chosen],nuclearEraEnabled,true)},Math.min(12000,1500*backgroundArtRetryCount))
}
async function loadGameArt(urls:readonly string[],stage:'menu'|'priority'|'battlefield'|'deferred'|'background',existingImages?:ReadonlyMap<string,HTMLImageElement>,progressRange:{start:number;end:number}={start:0,end:100},requestPriority:'high'|'low'=stage==='background'||stage==='deferred'?'low':'high'){
  const progressTitle=stage==='menu'?'將領入列':'先鋒集結'
  if(stage!=='background'&&stage!=='deferred'&&bootLoading&&!bootLoading.hasAttribute('hidden')){bootProgress!.max=100;bootProgress!.value=0;bootProgressLabel!.value=`${progressTitle}中…`;bootStatus!.textContent='各方將領正集結兵力，先行部隊即將出發。'}
  if(stage!=='deferred'&&stage!=='background'){artRetryButton.hidden=true;artLoading.classList.remove('art-background-error');artStatus.textContent=stage==='menu'?'各方將領正在入列…':'先鋒部隊正在集結…';artLoading.querySelector('strong')!.textContent=stage==='menu'?'將領入列中':'先鋒部隊集結中';artProgress.max=100;artProgress.value=0;artProgressLabel.value=`${progressTitle}中…`}
  const results=await preloadImageUrls(urls,url=>{
    const image=existingImages?.get(url)??new Image()
    // Keep browser request scheduling aligned with the loading stages: menu
    // and first-frame art must not compete equally with optional background art.
    image.fetchPriority=requestPriority
    return image
  },(completed,total,url,loaded)=>{
    if(stage!=='deferred'&&stage!=='background'){const local=total?completed/total:0,percent=Math.min(99,progressRange.start+local*(progressRange.end-progressRange.start)),detail=`${progressTitle}中…`;artProgress.value=percent;artProgressLabel.value=detail;if(bootLoading&&!bootLoading.hasAttribute('hidden')){bootProgress!.value=percent;bootProgressLabel!.value=detail;bootStatus!.textContent='各方將領正集結兵力，先行部隊即將出發。'}artStatus.textContent=stage==='menu'?'各方將領正依序入列…':'先鋒隊伍正趕赴戰場，馬上就緒。'}
  },20_000,6,requestPriority)
  const stageFailures=results.filter(result=>!result.loaded).map(result=>result.url)
  failedArtUrls=[...new Set([...stageFailures,...lazyArtFailures])]
  if(stageFailures.length){
    failedArtStage=stage
    if(stage!=='deferred'&&stage!=='background')artLoaded=false
    if(stage==='deferred'||stage==='background'){
      console.warn('Optional battlefield artwork will retry in the background',stageFailures)
      artRetryButton.hidden=true;artLoading.classList.remove('art-background-error','art-priority-loading');artLoading.classList.add('hidden')
      if(stage==='background')scheduleBackgroundArtRetry()
      return false
    }
    artProgress.value=99;artProgressLabel.value='集結受阻'
    artStatus.textContent=`${stage==='priority'?'先鋒部隊':stage==='menu'?'指揮所':'戰場'}集結受阻；請確認連線後再試。`
    if(stage==='menu'||stage==='priority'){bootProgressLabel!.value=`${progressTitle}受阻`;bootStatus!.textContent=artStatus.textContent;bootRetryButton!.hidden=false}
    console.warn('Battlefield artwork failed to load',failedArtUrls)
    artRetryButton.textContent='重新集結';artRetryButton.hidden=false
    artLoading.classList.remove('hidden')
    artLoading.classList.remove('art-priority-loading')
    return false
  }
  if(stage==='battlefield')artLoaded=true
  if(stage==='menu'||stage==='priority')bootRetryButton!.hidden=true
  if(lazyArtFailures.size){
    failedArtStage='lazy';artRetryButton.hidden=true;artLoading.classList.remove('art-background-error','art-priority-loading');artLoading.classList.add('hidden');scheduleBackgroundArtRetry()
  }else if(stage!=='deferred'){if(stage!=='background'){artProgress.value=100;artProgressLabel.value=stage==='menu'?'將領已入列':'先鋒已集結'}artLoading.classList.remove('art-priority-loading','art-background-error');artLoading.classList.add('hidden')}
  return true
}
async function prepareGameArt(retry=false){
  artLoaded=false
  const openingFactions=[...new Set<Faction>([chosen,'jianguo'])]
  // Let the menu become usable as soon as its own images decode. Battlefield
  // requests start only after that, then continue loading behind the menu.
  // Install shared-image decode handlers before the opening image list starts
  // requests. Do not start those battlefield requests yet: menu art is the
  // only visible surface during this phase and should not compete with them.
  renderer.loadArt(retry,false,false)
  const heroImage=document.querySelector<HTMLImageElement>('#intro .intro-art img')
  const heroUrl=heroImage?.currentSrc||heroImage?.src
  const menuUrls=[factionPortraitSheet,...(heroUrl?[heroUrl]:[])]
  const menuImages=new Map<string,HTMLImageElement>()
  if(heroImage&&heroUrl)menuImages.set(heroUrl,heroImage)
  const portraitImages=Array.from(options.querySelectorAll<HTMLImageElement>('.portrait-sheet'))
  const portraitImage=portraitImages[0]
  if(retry)for(const image of portraitImages)if(image.complete&&image.naturalWidth===0){image.removeAttribute('src');image.src=factionPortraitSheet}
  if(portraitImage)menuImages.set(factionPortraitSheet,portraitImage)
  const openingFactionUrls=[...new Set(openingFactions.map(faction=>IMMEDIATE_FACTION_UNIT_ART_URLS[faction]?.[0]).filter((url):url is string=>Boolean(url)))]
  if(!await loadGameArt(menuUrls,'menu',menuImages))return false
  if(portraitImages.some(image=>!image.complete||image.naturalWidth===0)){
    artLoading.classList.remove('hidden')
    failedArtStage='menu';failedArtUrls=[factionPortraitSheet];artProgressLabel.value='將領入列受阻';artStatus.textContent='部分勢力將領尚未抵達；請確認連線後重新集結。';artRetryButton.textContent='重新集結';artRetryButton.hidden=false;bootProgressLabel!.value='將領入列受阻';bootStatus!.textContent=artStatus.textContent;bootRetryButton!.hidden=false;return false
  }
  // The menu is now fully drawable. Start only this match's first-frame art;
  // later eras, factions, and decorations remain in the background batches.
  const battlefieldImages=renderer.prepareOpeningFactionArtImages(openingFactions)
  artLoading.dataset.menuReady='true'
  if(bootLoading&&!bootLoading.hasAttribute('hidden')){bootProgress!.value=100;bootProgressLabel!.value='指揮所已整備；部隊正在集結。';bootLoading.setAttribute('hidden','')}
  if(!lazyArtFailures.size){artLoading.classList.remove('art-priority-loading','art-background-error');artLoading.classList.add('hidden')}
  const coreImages=renderer.prepareOpeningCoreArtImages()
  // Keep naval and air sheets out of the home-page preload. The first match
  // start promotes both into a visible priority gate, so no live battlefield
  // frame can show geometric stand-ins while those atlases are still loading.
  const firstFrameImages=new Map<string,HTMLImageElement>([
    ...battlefieldImages,
    ...coreImages,
  ])
  const openingArtLoad=loadGameArt([...firstFrameImages.keys()],'priority',firstFrameImages,{start:0,end:100})
  artPreload=openingArtLoad
  // 背景分批載入只在戰局開始後排程，按本局參戰勢力、目前時代與
  // 核能規則補齊。核能圖集延至新能源時代才低優先載入，避免首頁
  // 和早期陸戰下載尚未會用到的後期素材。
  // 全部走 'background' 載入階段，畫面不顯示背景載入進度。
  pendingBackgroundArtStart=(factions=[chosen],nuclearEnabled=nuclearEraEnabled,retry=false)=>{
    if(backgroundArtInFlight){pendingBackgroundArtRequest={factions:[...factions],nuclearEnabled};return}
    backgroundArtInFlight=true
    void (async()=>{
      try{
        const batches=backgroundBatches(nuclearEnabled)
        if(batches.includes('sea-air')&&!await ensureEarlySeaAirArtLoaded(retry))return
        if(batches.includes('units')){
          const missing=missingBackgroundFactions([...backgroundUnitArtFactions],dedupeMatchFactions(factions))
          if(missing.length){
            const backgroundUnitImages=renderer.prepareBackgroundUnitArtImages(missing)
            if(!await loadGameArt([...backgroundUnitImages.keys()],'background',backgroundUnitImages,{start:0,end:25}))return
            for(const faction of missing)backgroundUnitArtFactions.add(faction)
          }
        }
        const nuclearNeeded=nuclearEnabled&&Boolean(game?.era.some(era=>era>=3))
        const afterNuclear=nuclearNeeded?55:25
        if(batches.includes('nuclear')&&nuclearNeeded&&!backgroundNuclearArtStarted){
          if(!await ensureNuclearArtLoaded(retry,{start:25,end:afterNuclear},'low'))return
          backgroundNuclearArtStarted=true
        }
        if(batches.includes('world')&&!backgroundWorldArtStarted){
          // Only warm the eras represented in this match's current checkpoint.
          // Future era art remains lazy and is requested when the renderer first
          // draws a building from that era. There are no map-specific image files;
          // terrain and landscape atlases are shared by the procedural maps.
          const matchEras=game?[...new Set(game.era)]:[]
          const backgroundWorldImages=renderer.prepareBackgroundWorldArtImages(matchEras)
          if(!await loadGameArt([...new Set([...CORE_GAME_ART_URLS,...backgroundWorldImages.keys()])],'background',backgroundWorldImages,{start:afterNuclear,end:100}))return
          backgroundWorldArtStarted=true
        }
        backgroundArtRetryCount=0
      }finally{
        backgroundArtInFlight=false
        const queued=pendingBackgroundArtRequest
        pendingBackgroundArtRequest=null
        if(queued)pendingBackgroundArtStart?.(queued.factions,queued.nuclearEnabled)
      }
    })()
  }
  void openingArtLoad.then(ready=>{
    if(!ready)return
    for(const url of openingFactionUrls)loadedImmediateFactionArtUrls.add(url)
    artLoaded=true
    artProgress.value=100;artProgressLabel.value='先鋒已集結'
    if(!lazyArtFailures.size)artLoading.classList.add('hidden')
    // Sea/air art stays out of the menu preload and is loaded at high priority
    // before beginMatch exposes the battlefield. The normal post-start batch
    // sees the shared decoded images and continues with the remaining art.
  })
  renderer.loadDeferredArt(retry,false)
  return true
}
function ensureEarlySeaAirArtLoaded(retry=false){
  if(earlySeaAirArtReady&&!retry)return Promise.resolve(true)
  if(earlySeaAirArtLoad&&!retry)return earlySeaAirArtLoad
  artLoading.classList.remove('hidden')
  artLoading.classList.add('art-priority-loading')
  const images=renderer.prepareEarlyBackgroundUnitArtImages('high')
  const pending=loadGameArt([...images.keys()],'priority',images,{start:0,end:100},'high').then(ready=>{
    earlySeaAirArtReady=ready
    if(!ready&&earlySeaAirArtLoad===pending)earlySeaAirArtLoad=null
    return ready
  })
  earlySeaAirArtLoad=pending
  return pending
}
async function waitForOpeningArt(){
  while(!artLoaded){
    const pending=artPreload,ready=await pending
    if(!ready)return false
    if(artLoaded)return true
    if(artPreload===pending)return false
  }
  return true
}
async function ensureNuclearArtLoaded(retry=false,progressRange?:{start:number;end:number},priority:'high'|'low'='high'){
  if(!nuclearEraEnabled)return true
  if(nuclearArtPreload&&!retry)return nuclearArtPreload
  const pending=loadGameArt(NUCLEAR_GAME_ART_URLS,'background',renderer.prepareNuclearArtImages(priority),progressRange,priority).then(ready=>{
    if(ready)renderer.prepareGiantMechArtForRendering()
    else nuclearArtPreload=null
    return ready
  })
  nuclearArtPreload=pending
  return pending
}
async function ensureImmediateFactionArt(factions:readonly Faction[],includeAntiAir=false){
  const urls=[...new Set(factions.flatMap(faction=>includeAntiAir?IMMEDIATE_FACTION_UNIT_ART_URLS[faction]??[]:IMMEDIATE_FACTION_UNIT_ART_URLS[faction]?.[0]?[IMMEDIATE_FACTION_UNIT_ART_URLS[faction][0]]:[]))]
  for(;;){
    const missing=urls.filter(url=>!loadedImmediateFactionArtUrls.has(url))
    if(!missing.length)return true
    if(immediateFactionArtLoad){const ready=await immediateFactionArtLoad;if(!ready)return false;continue}
    immediateFactionArtLoad=(async()=>{
      const images=renderer.prepareOpeningArtImages(factions,includeAntiAir)
      if(!await loadGameArt(missing,'priority',images))return false
      return true
    })()
    const ready=await immediateFactionArtLoad
    if(ready)for(const url of missing)loadedImmediateFactionArtUrls.add(url)
    immediateFactionArtLoad=null
    if(!ready)return false
  }
}
artRetryButton.addEventListener('click',()=>{if(failedArtUrls.length&&failedArtStage==='background'){artRetryButton.hidden=true;pendingBackgroundArtStart?.(game?.factions??[chosen],nuclearEraEnabled,true);return}if(failedArtUrls.length&&failedArtStage==='lazy'){artRetryButton.hidden=true;renderer.retryRequestedArt(nuclearEraEnabled);return}if(failedArtUrls.length&&failedArtStage==='deferred'){artRetryButton.hidden=true;renderer.retryRequestedArt(nuclearEraEnabled);if(nuclearEraEnabled)void ensureNuclearArtLoaded(true);return}if(failedArtUrls.length){artRetryButton.hidden=true;bootRetryButton!.hidden=true;bootLoading?.removeAttribute('hidden');void prepareGameArt(true).then(ready=>{if(ready){if(pendingStart){const pending=pendingStart;void receiveStartCheckpoint(pending.checkpoint,pending.message,pending.gateId,pending.roundId)}resumePendingArtGatedMatch()}})}})
bootRetryButton?.addEventListener('click',()=>artRetryButton.click())
const audio=new GameAudio()
let audioUnlockPromise:Promise<void>|null=null
function unlockAudio(){if(!audioUnlockPromise)audioUnlockPromise=audio.unlock().then(()=>{const button=document.getElementById('sound');button?.setAttribute('data-audio-ready','true');button?.setAttribute('aria-pressed','true');button?.setAttribute('aria-label','背景音樂與遊戲音效已開啟');if(button){button.textContent='聲音開';button.title='背景音樂與遊戲音效已開啟'}audio.commandFeedback('rally');const introButton=document.getElementById('intro-sound');if(introButton){introButton.textContent='音樂與音效已啟用';introButton.setAttribute('aria-pressed','true')}document.removeEventListener('pointerdown',unlockAudioFromGesture,true);document.removeEventListener('keydown',unlockAudioFromGesture,true)}).catch(error=>{audioUnlockPromise=null;document.getElementById('sound')?.setAttribute('data-audio-ready','false');throw error});return audioUnlockPromise}
function unlockAudioFromGesture(event:Event){if(event.target instanceof Element&&event.target.closest('.audio-settings'))return;void unlockAudio().catch(error=>console.warn('Audio could not unlock after a user gesture',error))}
document.addEventListener('pointerdown',unlockAudioFromGesture,true)
document.addEventListener('keydown',unlockAudioFromGesture,true)
function feedbackAtDestination(x:number,y:number,mode:string){const markerMode=mode==='attack-move'||mode==='nuclear-strike'?'attack-move':mode==='patrol'?'patrol':mode==='rally'?'rally':'move';renderer.commandMarker(x,y,markerMode);audio.commandFeedback(markerMode)}
function movementFeedbackForSelected(unitIds?:readonly number[]){if(!game)return;const selectedIds=unitIds?new Set(unitIds):game.selected,movingUnits=game.units.filter(unit=>selectedIds.has(unit.id)&&unit.team===playerTeam&&unit.hp>0),hasAir=movingUnits.some(unit=>UNIT[unit.type].domain==='air'),hasSea=movingUnits.some(unit=>UNIT[unit.type].domain==='sea'),hasVehicle=movingUnits.some(unit=>unit.type==='cannon'||unit.type==='aa-vehicle'||unit.type==='giant-mech');if(hasAir)audio.movementFeedback('air');else if(hasSea)audio.movementFeedback('sea');else if(hasVehicle)audio.movementFeedback('vehicle')}
function updateMovementEngineAudio(){
  const domains=new Set<'vehicle'|'sea'|'air'>()
  if(game&&!paused&&!battleHolding&&game.winner===null&&!game.draw){
    const {left,top,right,bottom}=renderer.worldViewportBounds(150)
    for(const unit of game.units){
      if(unit.hp<=0||unit.embarkedOn!==null||unit.buildingId!==undefined||unit.x<left||unit.x>right||unit.y<top||unit.y>bottom||!game.isAlly(playerTeam,unit.team)&&!game.isVisible(playerTeam,unit)||!unit.target||Math.hypot(unit.target.x-unit.x,unit.target.y-unit.y)<36)continue
      const domain=UNIT[unit.type].domain
      if(domain==='air')domains.add('air')
      else if(domain==='sea')domains.add('sea')
      else if(unit.type==='cannon'||unit.type==='aa-vehicle'||unit.type==='giant-mech')domains.add('vehicle')
    }
  }
  audio.setMovingEngineDomains(domains)
}
setInterval(updateMovementEngineAudio,180)
let game:RTSGame|null=null
if(import.meta.env.DEV)(window as Window&{__gameDebug?:{tick:()=>number|null;roundId:()=>number;aiDifficulty:()=>AIDifficulty|null;aiTeams:()=>Team[];screenPointFor:(type:BuildingType,team:Team)=>Point|null;screenResourcePointFor:(type:Resource)=>Point|null;selectedWorkers:()=>Array<{id:number;harvestId:number|null}>;centerOn:(type:BuildingType,team:Team)=>boolean}}).__gameDebug={tick:()=>game?.tick??null,roundId:()=>roundId,aiDifficulty:()=>game?.aiDifficulty??null,aiTeams:()=>game?game.playerNames.map((_,team)=>team as Team).filter(team=>game!.isAiTeam(team)):[],screenPointFor:(type,team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team);return building?{x:(building.x-renderer.camera.x)*renderer.camera.zoom,y:(building.y-renderer.camera.y)*renderer.camera.zoom}:null},screenResourcePointFor:type=>{const worker=game?.units.find(value=>value.type==='worker'&&value.team===playerTeam),nodes=game?.nodes.filter(value=>value.type===type&&value.amount>0).sort((a,b)=>Math.hypot(a.x-(worker?.x??0),a.y-(worker?.y??0))-Math.hypot(b.x-(worker?.x??0),b.y-(worker?.y??0)))??[],node=nodes.find(value=>{const x=(value.x-renderer.camera.x)*renderer.camera.zoom,y=(value.y-renderer.camera.y)*renderer.camera.zoom;return x>=20&&x<=renderer.width-220&&y>=20&&y<=renderer.height-190});return node?{x:(node.x-renderer.camera.x)*renderer.camera.zoom,y:(node.y-renderer.camera.y)*renderer.camera.zoom}:null},selectedWorkers:()=>game?.units.filter(unit=>unit.type==='worker'&&game!.selected.has(unit.id)).map(unit=>({id:unit.id,harvestId:unit.harvestId}))??[],centerOn:(type,team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team);if(!building)return false;renderer.center(building.x,building.y);return true}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.screenPointForAvailableWorker=(team:number)=>{const unit=game?.units.find(value=>value.type==='worker'&&value.team===team&&value.hp>0&&value.buildingId===undefined&&value.embarkedOn===null&&value.shelteredIn===undefined);return unit?{x:(unit.x-renderer.camera.x)*renderer.camera.zoom,y:(unit.y-renderer.camera.y)*renderer.camera.zoom}:null};debug.prepareShelterUiScenario=(team:number)=>{if(!game||!Number.isInteger(team)||team<0||team>=game.factions.length)return false;const hq=game.buildings.find(value=>value.type==='hq'&&value.team===team);if(!hq)return false;game.era[team]=Math.max(game.era[team],1);game.buildings.push({...hq,id:99999,type:'shelter',x:hq.x+280,y:hq.y,progress:1,hp:720,maxHp:720,queue:[]});return true};debug.prepareSeaAirHeadingScenario=()=>{if(!game)return null;game.mapId='isles';game.era[1]=2;const debugGame=game as unknown as {spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState;command:(x:number,y:number,team:Team,ids:number[])=>boolean};const seaTypes:UnitType[]=['transport','gunboat','fastboat','warship','destroyer','armoredship'],airTypes:UnitType[]=['aircraft','interceptor','bomber'],units:Array<{team:Team;type:UnitType;id:number;x:number;y:number;goal:number}>=[];for(const [team,x,goal] of [[0,1320,1650]] as const){for(const [index,type] of seaTypes.entries()){const unit=debugGame.spawnUnit(team,type,x+index*45,980);units.push({team,type,id:unit.id,x:unit.x,y:unit.y,goal:goal+index*45})}for(const [index,type] of airTypes.entries()){const unit=debugGame.spawnUnit(team,type,x+500,980+index*60);units.push({team,type,id:unit.id,x:unit.x,y:unit.y,goal})}}const mech=debugGame.spawnUnit(0,'giant-mech',2380,1700);const b2=debugGame.spawnUnit(0,'b2',2320,1520);b2.nuclearBombLoaded=true;const commands=units.map(unit=>debugGame.command(unit.goal,unit.y,unit.team,[unit.id]));commands.push(debugGame.command(2700,1700,0,[mech.id]));renderer.center(1700,1000);return commands.every(Boolean)?{mech:mech.id,b2:b2.id,units:units.map(({team,type,id,x,y})=>({team,type,id,startX:x,startY:y}))}:null};debug.turnSeaAirScenario=(ids:number[])=>{if(!game)return false;const current=game as unknown as {units:UnitState[];command:(x:number,y:number,team:Team,ids:number[])=>boolean},units=current.units.filter(unit=>ids.includes(unit.id)&&unit.team===0&&(UNIT[unit.type].domain==='sea'||UNIT[unit.type].domain==='air'));return units.length===ids.length&&units.every(unit=>current.command(unit.x-250,500,unit.team,[unit.id]))};debug.screenPointForUnit=(type:UnitType,team:Team)=>{const unit=game?.units.find(value=>value.type===type&&value.team===team);return unit?{x:(unit.x-renderer.camera.x)*renderer.camera.zoom,y:(unit.y-renderer.camera.y)*renderer.camera.zoom}:null};debug.screenPointForBuilding=(type:BuildingType,team:Team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team);return building?{x:(building.x-renderer.camera.x)*renderer.camera.zoom,y:(building.y-renderer.camera.y)*renderer.camera.zoom}:null};debug.visualUnitPose=(id:number)=>{const unit=game?.units.find(value=>value.id===id);if(!unit)return null;const visual=renderer as unknown as {unitPositions:Map<number,Point>;unitVisualHeading:Map<number,number>},position=visual.unitPositions.get(id)??unit;return{x:(position.x-renderer.camera.x)*renderer.camera.zoom,y:(position.y-renderer.camera.y)*renderer.camera.zoom,worldX:unit.x,worldY:unit.y,heading:visual.unitVisualHeading.get(id)??unit.heading??0,sampledAt:performance.now(),target:unit.target,targetId:unit.targetId}};debug.attackVisualUnit=(id:number)=>{const unit=game?.units.find(value=>value.id===id);if(!unit)return false;unit.attackTimer=UNIT['giant-mech'].cooldown;return true};debug.damageVisualUnit=(id:number)=>{const unit=game?.units.find(value=>value.id===id);if(!unit)return false;unit.hp=Math.max(1,unit.hp-10);return true};debug.releaseB2Visual=(id:number)=>{const unit=game?.units.find(value=>value.id===id&&value.type==='b2');if(!unit)return false;unit.nuclearBombLoaded=true;unit.nuclearCountdown=9.5;unit.nuclearAim={x:unit.x+300,y:unit.y};return true};debug.killVisualUnit=(id:number)=>{const unit=game?.units.find(value=>value.id===id);if(!unit)return false;unit.hp=0;return true};debug.triggerNuclearSyncScenario=()=>{if(!game)return false;const nuclearGame=game as unknown as {era:number[];spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState};nuclearGame.era[0]=4;const bomber=nuclearGame.spawnUnit(0,'b2',WORLD.width/2,WORLD.height/2);bomber.nuclearBombLoaded=true;bomber.nuclearCountdown=.05;bomber.nuclearAim={x:WORLD.width/2,y:WORLD.height/2};return true};debug.triggerNuclearPlantSyncScenario=()=>{if(!game)return false;const scenario=game as unknown as {spawnBuilding:(team:Team,type:'nuclear-plant',x:number,y:number,complete:boolean)=>{hp:number};damage:(target:{hp:number},amount:number,type:UnitType,team:Team)=>void},plant=scenario.spawnBuilding(0,'nuclear-plant',WORLD.width/2+600,WORLD.height/2,true);scenario.damage(plant,plant.hp+1,'cannon',1);return plant.hp<=0};debug.falloutZones=()=>structuredClone(game?.falloutZones??[]);debug.nuclearShockZones=()=>structuredClone(game?.nuclearShockZones??[]);debug.preparePlayerB2ControlScenario=()=>{if(!game||!started)return null;game.setAiTeams([]);const hq=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq'),spawn=game as unknown as {spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState};if(!hq)return null;const bomber=spawn.spawnUnit(playerTeam,'b2',hq.x+180,hq.y);bomber.nuclearBombLoaded=true;bomber.airParked=true;renderer.center(bomber.x,bomber.y);const screen=(x:number,y:number)=>({x:(x-renderer.camera.x)*renderer.camera.zoom,y:(y-renderer.camera.y)*renderer.camera.zoom});updateHud();const rawStrike=screen(bomber.x+720,bomber.y+180);return{unit:screen(bomber.x,bomber.y),flight:screen(bomber.x+260,bomber.y+40),armedFlight:screen(bomber.x+420,bomber.y+120),strike:{x:Math.max(40,Math.min(renderer.width-40,rawStrike.x)),y:Math.max(140,Math.min(renderer.height-360,rawStrike.y))}}};debug.playerB2ControlState=()=>{const bomber=game?.units.find(unit=>unit.team===playerTeam&&unit.type==='b2');return bomber?{airParked:bomber.airParked??false,target:bomber.target?{...bomber.target}:null,targetId:bomber.targetId,nuclearCountdown:bomber.nuclearCountdown,nuclearAim:bomber.nuclearAim?{...bomber.nuclearAim}:null,nuclearStrikeOrder:bomber.nuclearStrikeOrder??false}:null}}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.localPlayerTeam=()=>playerTeam;debug.prepareNetworkB2ControlScenario=(team:number)=>{if(!game||!started||!Number.isInteger(team)||team<0||team>=game.factions.length)return false;const hq=game.buildings.find(building=>building.type==='hq'&&building.team===team),scenario=game as unknown as {spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState};if(!hq)return false;const bomber=scenario.spawnUnit(team as Team,'b2',hq.x+180,hq.y);bomber.nuclearBombLoaded=true;bomber.airParked=true;return bomber.id};debug.screenPointForB2Control=(team:number,dx=0,dy=0)=>{const bomber=game?.units.find(unit=>unit.team===team&&unit.type==='b2');return bomber?{x:(Math.max(24,Math.min(WORLD.width-24,bomber.x+dx))-renderer.camera.x)*renderer.camera.zoom,y:(Math.max(24,Math.min(WORLD.height-24,bomber.y+dy))-renderer.camera.y)*renderer.camera.zoom}:null};debug.screenPointForB2StrikeTarget=(team:number)=>{const bomber=game?.units.find(unit=>unit.team===team&&unit.type==='b2');return bomber?{x:(WORLD.width/2-renderer.camera.x)*renderer.camera.zoom,y:(bomber.y-renderer.camera.y)*renderer.camera.zoom}:null};debug.networkB2ControlState=(team:number)=>{const bomber=game?.units.find(unit=>unit.team===team&&unit.type==='b2');return bomber?{airParked:bomber.airParked??false,target:bomber.target?{...bomber.target}:null,targetId:bomber.targetId,nuclearCountdown:bomber.nuclearCountdown,nuclearStrikeOrder:bomber.nuclearStrikeOrder??false,nuclearAim:bomber.nuclearAim?{...bomber.nuclearAim}:null}:null};debug.resetNetworkB2ControlScenario=(team:number)=>{const bomber=game?.units.find(unit=>unit.team===team&&unit.type==='b2');if(!bomber)return false;bomber.airParked=true;bomber.target=null;bomber.targetId=null;bomber.attackMove=false;delete bomber.nuclearStrikeOrder;delete bomber.nuclearCountdown;delete bomber.nuclearTargetTeam;delete bomber.nuclearAim;return true}}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.screenPointForBuildSite=(type:BuildingType,team:Team)=>{if(!game)return null;const hq=game.buildings.find(value=>value.type==='hq'&&value.team===team);if(!hq)return null;for(let radius=150;radius<=390;radius+=30)for(let index=0;index<32;index++){const angle=index*Math.PI/16,x=hq.x+Math.cos(angle)*radius,y=hq.y+Math.sin(angle)*radius,sx=(x-renderer.camera.x)*renderer.camera.zoom,sy=(y-renderer.camera.y)*renderer.camera.zoom;if(sx<25||sx>renderer.width-25||sy<25||sy>renderer.height-25||game.buildFailureReason(type,x,y,team))continue;return{x:sx,y:sy}}return null}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.prepareNuclearEraActionScenario=(team:number)=>{if(!game||!started||!game.nuclearEraEnabled||!Number.isInteger(team)||team<0||team>=game.factions.length)return false;const seat=team as Team,hq=game.buildings.find(building=>building.team===seat&&building.type==='hq');if(!hq)return false;game.era[seat]=3;game.eraQueue[seat]=null;game.wallets[seat]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000};if(!game.buildings.some(building=>building.team===seat&&building.type==='forge'&&building.hp>0))(game as unknown as {spawnBuilding:(team:Team,type:BuildingType,x:number,y:number,complete:boolean)=>unknown}).spawnBuilding(seat,'forge',hq.x+260,hq.y-180,true);game.researchQueue[seat]={tech:'renewables',remaining:3600,total:3600};updateHud();return true};debug.nuclearEraActionState=(team:number)=>game&&Number.isInteger(team)&&team>=0&&team<game.factions.length?{enabled:game.nuclearEraEnabled,era:game.era[team],eraTarget:game.eraQueue[team]?.target??null,research:game.researchQueue[team]?.tech??null}:null}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){let lastInjectedCombatHitTargetId:number|null=null;debug.injectCombatHit=()=>{if(!game)return false;const target=game.units.find(unit=>unit.team===playerTeam&&unit.type==='worker'&&unit.hp>0),attackerTeam=game.playerNames.map((_,team)=>team as Team).find(team=>game!.isAiTeam(team)&&!game!.isAlly(playerTeam,team));if(!target||attackerTeam===undefined)return false;lastInjectedCombatHitTargetId=target.id;(game as unknown as {damage:(target:UnitState,amount:number,type:UnitType,team:Team)=>void}).damage(target,1,'infantry',attackerTeam);return true};debug.injectCombatKillAfterHit=()=>{if(!game||lastInjectedCombatHitTargetId===null)return false;const target=game.units.find(unit=>unit.id===lastInjectedCombatHitTargetId&&unit.team===playerTeam&&unit.hp>0),attackerTeam=game.playerNames.map((_,team)=>team as Team).find(team=>game!.isAiTeam(team)&&!game!.isAlly(playerTeam,team));if(!target||attackerTeam===undefined)return false;(game as unknown as {damage:(target:UnitState,amount:number,type:UnitType,team:Team)=>void}).damage(target,target.hp,'infantry',attackerTeam);return true};debug.injectNuclearAlert=()=>{if(!game)return false;game.events.push({type:'nuclear-global-alert',countdownSeconds:NUCLEAR_COUNTDOWN_SECONDS,message:'全圖核警報：B-2 核打擊倒數，落點情報未公開。'});return true}}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.injectCombatDestroy=()=>{if(!game)return false;const home=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq'),targetTeam=game.playerNames.map((_,team)=>team as Team).find(team=>game!.isAiTeam(team)&&!game!.isAlly(playerTeam,team));if(!home||targetTeam===undefined)return false;const internals=game as unknown as {spawnBuilding:(team:Team,type:BuildingType,x:number,y:number,complete:boolean)=>BuildingState;damage:(target:BuildingState,amount:number,type:UnitType,team:Team)=>void},target=internals.spawnBuilding(targetTeam,'house',home.x+260,home.y+150,true);internals.damage(target,target.hp+1,'infantry',playerTeam);return target.hp<=0}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.prepareNuclearFuelGatherScenario=()=>{if(!game||!started||!game.nuclearEraEnabled)return false;const home=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq'),region=home?landRegionAt(game.mapId,home.x,home.y):-1,node=game.nodes.find(candidate=>candidate.type==='fuel'&&landRegionAt(game!.mapId,candidate.x,candidate.y)===region);if(!node)return false;game?.setAiTeams([]);game.era[playerTeam]=3;game.eraQueue[playerTeam]=null;game.wallets[playerTeam]={food:10000,wood:10000,stone:10000,metal:10000,fuel:0};updateHud();return true};debug.prepareNuclearFuelTradeScenario=()=>{if(!game||!started||!game.nuclearEraEnabled)return false;game?.setAiTeams([]);game.era[playerTeam]=3;game.eraQueue[playerTeam]=null;game.researchQueue[playerTeam]=null;if(!game.technologies[playerTeam].includes('trade'))game.technologies[playerTeam].push('trade');game.wallets[playerTeam]={food:10000,wood:1800,stone:10000,metal:10000,fuel:0};updateHud();return true};debug.nuclearFuelTradeState=()=>game?{fuel:Math.floor(game.wallets[playerTeam].fuel),wood:Math.floor(game.wallets[playerTeam].wood)}:null;debug.nuclearFuelGatherState=()=>game?{era:game.era[playerTeam],fuel:Math.floor(game.wallets[playerTeam].fuel),assigned:game.units.filter(unit=>unit.team===playerTeam&&unit.type==='worker'&&unit.harvestId!==null&&game!.nodes.find(node=>node.id===unit.harvestId)?.type==='fuel').length}:null;debug.prepareNuclearEraUpgradeScenario=()=>{if(!game||!started||!game.nuclearEraEnabled)return false;game.era[playerTeam]=0;game.eraQueue[playerTeam]=null;game.researchQueue[playerTeam]=null;game.wallets[playerTeam]={food:10000,wood:10000,stone:10000,metal:10000,fuel:10000};game.setAiTeams([]);updateHud();return true};debug.completeNuclearEraUpgradeForTest=()=>{if(!game||!game.eraQueue[playerTeam])return false;for(let tick=0;game.eraQueue[playerTeam]&&tick<1000;tick++)game.update(.05);updateHud();return !game.eraQueue[playerTeam]};debug.nuclearEraProgressionState=()=>game?{enabled:game.nuclearEraEnabled,era:game.era[playerTeam],maxEra:game.maxEra,queuedTarget:game.eraQueue[playerTeam]?.target??null}:null}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.beginNuclearQuakeForTest=()=>{if(!game)return false;game.nuclearQuakePulses=[Math.max(0,game.time-.2)];return true};debug.setNuclearQuakeAgeForTest=(age:number)=>{if(!game||!Number.isFinite(age)||age<0||age>NUCLEAR_QUAKE_DURATION_SECONDS)return false;game.nuclearQuakePulses=[Math.max(0,game.time-age)];return true};debug.screenPointForBuilding=(type:BuildingType,team:Team)=>{const building=game?.buildings.find(value=>value.type===type&&value.team===team&&value.hp>0);return building?renderer.toScreen(building.x,building.y):null};debug.nuclearScreenCoordinateSample=()=>{if(!game)return null;const building=game.buildings.find(value=>value.type==='hq'&&value.team===playerTeam);if(!building)return null;const screen=renderer.toScreen(building.x,building.y),world=renderer.toWorld(screen.x,screen.y),unshaken={x:(building.x-renderer.camera.x)*renderer.camera.zoom,y:(building.y-renderer.camera.y)*renderer.camera.zoom};return{screen,world,map:{x:building.x,y:building.y},zoom:renderer.camera.zoom,offset:{x:screen.x-unshaken.x,y:screen.y-unshaken.y}}}}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.prepareNuclearEraCombatSelectionScenario=(team:number)=>{if(!game||!Number.isInteger(team)||team<0||team>=game.factions.length)return false;const hq=game.buildings.find(building=>building.type==='hq'&&building.team===team);if(!hq)return false;const debugGame=game as unknown as {spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState};debugGame.spawnUnit(team as Team,'infantry',hq.x+280,hq.y+40);updateHud();return true}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.prepareNuclearEraConstructionSelectionScenario=(team:number)=>{if(!game||!Number.isInteger(team)||team<0||team>=game.factions.length)return null;const hq=game.buildings.find(building=>building.type==='hq'&&building.team===team);if(!hq)return null;const building={...hq,id:99998,type:'house' as BuildingType,x:hq.x+360,y:hq.y+180,progress:.5,hp:BUILDING.house.hp*.5,maxHp:BUILDING.house.hp,queue:[]};game.buildings.push(building);updateHud();return{x:(building.x-renderer.camera.x)*renderer.camera.zoom,y:(building.y-renderer.camera.y)*renderer.camera.zoom}}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.prepareNuclearEraReloadSelectionScenario=(team:number)=>{if(!game||!Number.isInteger(team)||team<0||team>=game.factions.length)return false;const hq=game.buildings.find(building=>building.type==='hq'&&building.team===team);if(!hq)return false;const debugGame=game as unknown as {spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState};const b2=debugGame.spawnUnit(team as Team,'b2',hq.x+350,hq.y-120);b2.nuclearReloadRemaining=3600;b2.nuclearReloadTotal=3600;updateHud();return true}}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug)debug.injectBuildingHit=()=>{if(!game)return false;const home=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq'),targetTeam=game.playerNames.map((_,team)=>team as Team).find(team=>game!.isAiTeam(team)&&!game!.isAlly(playerTeam,team));if(!home||targetTeam===undefined)return false;const internals=game as unknown as {spawnBuilding:(team:Team,type:BuildingType,x:number,y:number,complete:boolean)=>BuildingState;spawnUnit:(team:Team,type:UnitType,x:number,y:number)=>UnitState},target=internals.spawnBuilding(targetTeam,'house',home.x+260,home.y+150,true),attacker=internals.spawnUnit(playerTeam,'infantry',target.x,target.y),range=UNIT.infantry.range+BUILDING.house.radius*.5,renderState=renderer as unknown as {buildingHealth:Map<number,number>};target.hp=target.maxHp*.42+.5;attacker.x=target.x-range+1;attacker.y=target.y;renderState.buildingHealth.set(target.id,target.hp);if(!game.command(target.x,target.y,playerTeam,[attacker.id]))return false;game.update(.05);return target.hp>0&&target.hp/target.maxHp<.42}}
let authorityCheckpoint:GameCheckpoint|null=null
const peerCheckpoints=new Map<string,GameCheckpoint>()
const peerProtocolVersions=new Map<string,number>()
const peerSnapshotCounts=new Map<string,number>()
const peerSnapshotHashHistory=new Map<string,Map<number,Set<string>>>()
const peerSnapshotHashReportAt=new Map<string,number>()
const peerResyncPending=new Set<string>()
const peerSnapshotSendFailureNoticeAt=new Map<string,number>()
const pendingPeerSnapshotSendFailures=new Map<string,string>()
let peerSnapshotFailureNoticeTimer:number|null=null
function queuePeerSnapshotSendFailureNotice(peerId:string,team:Team){
  const now=performance.now()
  if(now-(peerSnapshotSendFailureNoticeAt.get(peerId)??-Infinity)<=5000)return
  peerSnapshotSendFailureNoticeAt.set(peerId,now)
  pendingPeerSnapshotSendFailures.set(peerId,peerNicknames.get(peerId)??`玩家 ${team+1}`)
  if(peerSnapshotFailureNoticeTimer!==null)return
  peerSnapshotFailureNoticeTimer=window.setTimeout(()=>{
    peerSnapshotFailureNoticeTimer=null
    const names=[...pendingPeerSnapshotSendFailures.values()]
    pendingPeerSnapshotSendFailures.clear()
    if(names.length)toast(`與 ${names.join('、')} 的同步封包未送達，房間正在重試。`)
  },120)
}
function resolvePeerSnapshotSendFailureNotice(peerId:string){
  pendingPeerSnapshotSendFailures.delete(peerId)
  if(!pendingPeerSnapshotSendFailures.size&&peerSnapshotFailureNoticeTimer!==null){window.clearTimeout(peerSnapshotFailureNoticeTimer);peerSnapshotFailureNoticeTimer=null}
}
function resetPeerSnapshotSendFailureNotices(){
  if(peerSnapshotFailureNoticeTimer!==null)window.clearTimeout(peerSnapshotFailureNoticeTimer)
  peerSnapshotFailureNoticeTimer=null
  peerSnapshotSendFailureNoticeAt.clear()
  pendingPeerSnapshotSendFailures.clear()
}
let lastGuestSnapshotHashReportAt=-Infinity
let chosen:Faction='jianguo'
let matchSize=2
let aiDifficulty:'easy'|'standard'|'hard'='easy'
// 首頁核能規則勾選框是新局預設值的唯一來源，避免畫面勾選狀態與
// 模擬器規則上限分別維護後悄悄產生不一致。
let nuclearEraEnabled=(document.getElementById('nuclear-era-enabled') as HTMLInputElement).checked
let nuclearArtPreload:Promise<boolean>|null=null
let teamMode:'ffa'|'2v2'|'3v3'|'4v4'='ffa'
let roomCapacity:2|4|6|8=2
let chosenMap:MapId='strait'
const network=new V2Multiplayer()
if(import.meta.env.DEV)(window as Window&{__gameNetwork?:V2Multiplayer}).__gameNetwork=network
type HandoffDiagnostic={at:string;elapsedMs:number;stage:string;roundId?:number;tick?:number;leaderEpoch?:number;hash?:string;details?:Record<string,unknown>}
const handoffDebugEnabled=new URLSearchParams(location.search).get('handoff-debug')==='1'
const handoffDebugStartedAt=performance.now()
const handoffDiagnostics:HandoffDiagnostic[]=[]
if(handoffDebugEnabled){try{const saved=JSON.parse(sessionStorage.getItem('nanhai-handoff-diagnostics')??'[]');if(Array.isArray(saved))handoffDiagnostics.push(...saved.slice(-255))}catch{}}
function handoffTrace(stage:string,details:Omit<HandoffDiagnostic,'at'|'elapsedMs'|'stage'>={}){if(!handoffDebugEnabled)return;const entry:HandoffDiagnostic={at:new Date().toISOString(),elapsedMs:Math.round(performance.now()-handoffDebugStartedAt),stage,...details};handoffDiagnostics.push(entry);if(handoffDiagnostics.length>256)handoffDiagnostics.splice(0,handoffDiagnostics.length-256);const debugWindow=window as Window&{__handoffDiagnostics?:HandoffDiagnostic[]};debugWindow.__handoffDiagnostics=handoffDiagnostics;try{sessionStorage.setItem('nanhai-handoff-diagnostics',JSON.stringify(handoffDiagnostics))}catch{}console.info('[handoff-debug]',entry)}
if(handoffDebugEnabled){const debugWindow=window as Window&{__handoffDiagnostics?:HandoffDiagnostic[]};debugWindow.__handoffDiagnostics=handoffDiagnostics;handoffTrace('diagnostics-enabled',{details:{scope:'this browser tab; no room code, nickname, or seat token recorded'}})}
const authConfigured=Boolean(import.meta.env.VITE_AUTH_SERVER_URL)
const multiplayerConfigError=import.meta.env.PROD&&!import.meta.env.VITE_SIGNAL_URL?'多人服務設定錯誤：正式版缺少 VITE_SIGNAL_URL，請修正部署設定；不會切換到付費服務。':''
const authorityTransport=import.meta.env.VITE_AUTH_TRANSPORT==='websocket'?'WSS':'WebRTC DataChannel'
const multiplayerHelp=document.querySelector('.network-panel small')
if(multiplayerHelp)multiplayerHelp.textContent=multiplayerConfigError|| (authConfigured?`目前使用 ${authorityTransport} 連接權威伺服器；伺服器負責模擬戰局，支援斷線重連與 AI 接手。`:'建立房間召集戰友，或輸入房間代碼加入戰局。玩家彼此連線作戰；房主離線時會由最近完成完整快照的玩家嘗試接手，若沒有合格快照則結束本局。')
let actionSequence=0
const pendingActionTimers=new Map<string,number>()
const pendingActionLabels=new Map<string,string>()
function clearPendingRoundActions(){for(const timer of pendingActionTimers.values())window.clearTimeout(timer);pendingActionTimers.clear();pendingActionLabels.clear()}
let online=false,started=false,roomReady=false,playerTeam:Team=0,hostHumans=new Map<string,Team>(),originalHumanSeats=new Set<Team>(),peerFactions=new Map<string,Faction>(),peerNicknames=new Map<string,string>(),peerReady=new Map<string,boolean>(),peerConversation=new Map<string,boolean>(),lobbyPlayers:V2LobbyPlayer[]=[],localReady=false,lastSync=0
const pendingHumanTakeovers=new Map<string,{team:Team;timer:number;game:RTSGame;roundId:number}>()
const aiTakeoverSeats=new Set<Team>()
let selectedTakeoverTeam:Team|null=null,seatTakeoverRetryTimer=0
let pendingSeatTakeover:{code:string;token:string}|null=null
const peerReconnectedDuringGrace=new Set<string>()
function cancelPendingHumanTakeover(peerId:string){const pending=pendingHumanTakeovers.get(peerId);if(!pending)return;window.clearTimeout(pending.timer);pendingHumanTakeovers.delete(peerId)}
function clearPendingHumanTakeovers(){for(const peerId of pendingHumanTakeovers.keys())cancelPendingHumanTakeover(peerId);peerReconnectedDuringGrace.clear();aiTakeoverSeats.clear();updateSeatTakeoverButton()}
function syncHostAiSeats(){if(!game||!started||network.role!=='host'||network.authoritative)return;const seatCount=matchmakingAiGame?game.playerNames.length:network.capacity;game.setAiTeams(Array.from({length:seatCount},(_,team)=>team).filter(team=>team!==playerTeam&&![...hostHumans.values()].includes(team as Team)) as Team[])}
function updateSeatTakeoverButton(){const button=document.getElementById('takeover-seat-open');if(!button)return;const available=online&&started&&game?.winner===null&&!game?.draw&&network.role==='host'&&!network.authoritative&&aiTakeoverSeats.size>0;button.classList.toggle('hidden',!available);button.textContent=aiTakeoverSeats.size>1?`邀請接手 (${aiTakeoverSeats.size})`:'邀請接手';if(!available)document.getElementById('seat-takeover-panel')?.classList.add('hidden')}
function requestSeatTakeoverTicket(){if(selectedTakeoverTeam===null||!aiTakeoverSeats.has(selectedTakeoverTeam))return;const message=`正在為第 ${selectedTakeoverTeam+1} 席建立限時接手連結…`;document.getElementById('seat-takeover-status')!.textContent=message;if(!network.createSeatTakeoverTicket(selectedTakeoverTeam)){document.getElementById('seat-takeover-status')!.textContent='訊號連線尚未就緒，請稍後再試。';toast('接手連結未送出：訊號連線尚未就緒。')}}
async function copySeatTakeoverLink(){const input=document.getElementById('seat-takeover-link') as HTMLInputElement;if(!input.value)return;try{await navigator.clipboard.writeText(input.value);toast('一次性接手連結已複製，請私下傳給可信任玩家。')}catch{input.focus();input.select();toast(document.execCommand('copy')?'一次性接手連結已複製，請私下傳給可信任玩家。':'複製未成功；接手連結已選取，請手動複製。')}}
function announceSeatController(message:string){if(network.role==='host'&&!network.authoritative&&started)network.send({type:'seat-controller-notice',roundId,message:message.slice(0,180)})}
let hostLeaderEpoch=0,handoffCandidatePeerId='',lastHandoffCheckpointAt=0,lastCheckpointResyncAt=0,checkpointResyncTimer=0,pendingCheckpointResync:{code:string;roundId:number;reason:string;tick:number;hash:string}|null=null
let handoffCandidateStartedAt=0,handoffRefreshPending=false
let handoffOutstanding:{peerId:string;roundId:number;tick:number;leaderEpoch:number;hash:string;sentAt:number}|null=null
let pendingHandoff:{checkpoint:GameCheckpoint;roundId:number;leaderEpoch:number;roster:Array<{peerId:string;team:Team;faction:Faction;nickname:string}>;actionDedup:ReturnType<typeof guestActionDedup.snapshot>;matchRecordConsent:{hostTeam:Team;host:boolean;guests:Array<[Team,boolean]>}|null}|null=null
// 24 項：公開戰績的同意狀態。房主在邀請上架時同意公開；訪客只在加入當下
// 邀請已公開才算同意（加入後才公開不溯及既往），斷線重連不重設。
let hostPublicConsent=false
const peerPublicConsent=new Map<string,boolean>()
// 24 項：開戰時快照整場的同意狀態（以席位為鍵）；結算時依快照判斷，
// 不依當下人數（中途離線由 AI 接手的席位仍以開戰時的同意狀態為準）。
let matchRecordConsent:{hostTeam:Team;host:boolean;guests:Map<Team,boolean>}|null=null
const publicMatchLastSentAt=new Map<string,number>(),publicMatchConfirmedRounds=new Set<string>(),publicMatchRejectedRounds=new Set<string>()
function publicMatchRoundKey(id=roundId,code=network.code){return`${code}:${id}`}
function submitPublicMatchAttestation(result:{map:string;players:string[];winnerTeam:number|null;draw:boolean;durationSeconds:number;alliances:number[]}){const key=publicMatchRoundKey();if(publicMatchConfirmedRounds.has(key)||publicMatchRejectedRounds.has(key))return;const now=performance.now();if(now-(publicMatchLastSentAt.get(key)??-Infinity)<2500)return;if(network.recordPublicMatch(result,roundId))publicMatchLastSentAt.set(key,now)}
function submitGuestPublicMatchAttestation(){if(!game||!started||network.authoritative||network.role!=='guest'||!network.publicMatch||(game.winner===null&&!game.draw))return;const players=game.playerNames.map((name,team)=>game!.isAiTeam(team as Team)?`AI（席位 ${team+1}）`:name);submitPublicMatchAttestation({map:game.mapId,players,winnerTeam:game.draw?null:game.winner,draw:game.draw,durationSeconds:game.time,alliances:game.alliances})}
function submitHostPublicMatchAttestation(){if(!game||!started||network.authoritative||network.role!=='host'||!network.publicMatch||!matchRecordConsent||(game.winner===null&&!game.draw))return;const consent=matchRecordConsent,hostTeam=consent.hostTeam,seats:PublicRecordSeat[]=game.playerNames.map((name,index)=>{const team=index as Team;return{name,isHuman:team===hostTeam||consent.guests.has(team),consented:team===hostTeam?consent.host:(consent.guests.get(team)??false)}}),assessment=assessPublicRecord(seats);if(!assessment.recordable)return;const players=game.playerNames.map((name,index)=>{const team=index as Team;return team===hostTeam||consent.guests.has(team)?name:`AI（席位 ${team+1}）`});submitPublicMatchAttestation({map:game.mapId,players,winnerTeam:game.draw?null:game.winner,draw:game.draw,durationSeconds:game.time,alliances:game.alliances})}
let checkpointImportToken=0,replaySeekToken=0
let matchmakingAiGame=false,pendingChallengePeer:string|null=null
type RematchProposal={id:string;votes:Set<number>;electorate:Map<string,Team>;timer:number}
let roundId=0,rematchProposal:RematchProposal|null=null,pendingRematchRequest:{id:string;peerId:string;team:Team}|null=null,pendingGuestRematchId=''
// 26 項「多人一致停戰」：與再戰提議同一模式（提議／投票／逾時 30 秒），但只在
// 戰局進行中可用。權威端是 P2P 房主或權威伺服器；客戶端只提議／投票，絕不自行啟動停戰。
// pendingGuestCeasefireId：'request:<id>' 已向房主／伺服器提議待開案；
// 'proposal:<id>' 收到他方提議待投票；'accepted:<id>' 已同意等待其他人。
let ceasefireProposal:CeasefireProposal|null=null,ceasefireProposalTimer=0
let pendingCeasefireRequest:{id:string;peerId:string;team:Team;durationSeconds:CeasefireDuration}|null=null
let pendingGuestCeasefireId='',ceasefireDurationSeconds:CeasefireDuration=60,ceasefireProgressMessage=''
// 23 項：斷線狀態機。connected 為正常；transient 為短暫中斷（60 秒內可重連）；
// timed-out 為重連逾時（空席已由 AI 接手）；room-ended 為房間已結束（不可重連）。
let connectionState:ReconnectState|'connected'='connected',disconnectStartedAt=0
const snapshotGuard=createSnapshotGuard()
const guestActionDedup=createActionDedup()
function clearConnectionState(){connectionState='connected';disconnectStartedAt=0}
function setConnectionState(state:ReconnectState,message?:string){if(state==='room-ended'&&matchmakingAiGame&&network.authoritative){const copy=message??'免費公開邀請服務已停止；本機 AI 戰局會繼續，沒有切換到付費服務。';matchmakingAiGame=false;pendingChallengePeer=null;online=false;roomReady=false;localReady=false;hostPublicConsent=false;matchRecordConsent=null;hostHumans.clear();peerPublicConsent.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();peerConversation.clear();if(game&&started)game.setAiTeams(game.playerNames.map((_,team)=>team as Team).filter(team=>team!==playerTeam));connectionState='connected';disconnectStartedAt=0;document.getElementById('challenge-prompt')!.classList.add('hidden');(document.getElementById('accept-challenge') as HTMLButtonElement).disabled=false;readyButton.classList.add('hidden');startOnlineButton.classList.add('hidden');roomRoster.classList.add('hidden');document.getElementById('room-share')!.classList.add('hidden');const inviteButton=document.getElementById('publish-invite') as HTMLButtonElement;inviteButton.dataset.published='false';inviteButton.disabled=false;inviteButton.removeAttribute('aria-busy');inviteButton.textContent='公開邀請';const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement;toggle.textContent='公開邀請';toggle.setAttribute('aria-pressed','false');updateLobbyStage();status(copy);toast(copy);const badge=document.getElementById('network-quality')!;badge.textContent='公開邀請服務已停止';badge.classList.remove('hidden','quality-good','quality-warn');badge.classList.add('quality-bad');void refreshPublicInvites();return}const copy=message??RECONNECT_STATE_COPY[state];connectionState=state;if(state==='timed-out'||state==='room-ended'){clearPendingRoundActions();disconnectStartedAt=0}if(state==='room-ended')clearCheckpointResync();status(copy);toast(copy);if(state==='room-ended'){try{clearStoredRoomSeatToken(network.code)}catch{}document.getElementById('reconnect')!.classList.add('hidden');document.getElementById('battle-reconnect')!.classList.add('hidden')}if(online&&started&&(network.role==='guest'||network.authoritative))showBattleGate(copy);const badge=document.getElementById('network-quality')!;if(online){badge.textContent=state==='room-ended'?'房間已結束':'連線中斷';badge.classList.remove('hidden','quality-good','quality-warn');badge.classList.add('quality-bad')}}
let battleHolding=false,battleGateId='',battleCountdown=0,lastHostSnapshot=0,battleRecovery=false,resumeRequested=false,hostSignalLost=false
let battleReadyPeers=new Set<string>()
const battleGate=document.createElement('div');battleGate.id='battle-gate';battleGate.className='overlay hidden';battleGate.setAttribute('role','dialog');battleGate.setAttribute('aria-modal','true');battleGate.innerHTML='<div class="result-card"><h2>各軍正在整備</h2><p id="battle-gate-copy" role="status"></p><button id="battle-wait" class="gold-button">等待戰友歸隊</button><button id="battle-reconnect" class="gold-button secondary-button">重新連線</button><button id="battle-new-ai" class="gold-button secondary-button">結束本局，另開 AI 戰局</button><button id="battle-leave" class="gold-button secondary-button">結束本局，返回主畫面</button></div>';document.body.append(battleGate)
const rematchPrompt=document.createElement('div');rematchPrompt.id='rematch-prompt';rematchPrompt.className='overlay hidden';rematchPrompt.setAttribute('role','dialog');rematchPrompt.setAttribute('aria-modal','true');rematchPrompt.innerHTML='<div class="result-card"><h2>再戰提議</h2><p id="rematch-copy" role="status"></p><div class="result-actions"><button id="rematch-accept" class="gold-button">同意再戰</button><button id="rematch-decline" class="gold-button secondary-button">婉拒</button></div></div>';document.body.append(rematchPrompt)
// 26 項：停戰提議提示（與再戰提示同一樣式）與停戰進行中橫幅（與空襲橫幅同列）。
const ceasefirePrompt=document.createElement('div');ceasefirePrompt.id='ceasefire-prompt';ceasefirePrompt.className='overlay hidden';ceasefirePrompt.setAttribute('role','dialog');ceasefirePrompt.setAttribute('aria-modal','true');ceasefirePrompt.innerHTML='<div class="result-card"><h2>停戰提議</h2><p id="ceasefire-copy" role="status"></p><div class="result-actions"><button id="ceasefire-accept" class="gold-button">同意停戰</button><button id="ceasefire-decline" class="gold-button secondary-button">婉拒</button></div></div>';document.body.append(ceasefirePrompt)
function showBattleGate(message:string){window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=true;battleGate.classList.remove('hidden');document.getElementById('battle-reconnect')!.classList.toggle('hidden',network.role!=='guest');document.getElementById('battle-gate-copy')!.textContent=message}
function clearBattleGate(){battleRecovery=false;resumeRequested=false;hostSignalLost=false;document.getElementById('battle-wait')!.removeAttribute('disabled');window.clearInterval(battleCountdown);battleCountdown=0;battleHolding=false;battleGateId='';battleReadyPeers.clear();battleGate.classList.add('hidden')}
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
function releaseReadyBattle(){if(hostSignalLost||network.role!=='host'||!battleHolding||battleCountdown||battleReadyPeers.size||document.visibilityState==='hidden')return;network.send({type:'battle-go',gateId:battleGateId,roundId});countDownBattle(battleGateId)}
function hostUnavailable(message:string){battleRecovery=true;resumeRequested=false;if(connectionState==='connected'){connectionState='transient';disconnectStartedAt=Date.now()}showBattleGate(message)}
function clearCheckpointResync(){pendingCheckpointResync=null;lastCheckpointResyncAt=0;if(checkpointResyncTimer){window.clearTimeout(checkpointResyncTimer);checkpointResyncTimer=0}}
function flushCheckpointResync(){checkpointResyncTimer=0;const pending=pendingCheckpointResync;if(!pending)return;if(!game||!started||pending.code!==network.code||pending.roundId!==roundId||!network.authoritative&&network.role!=='guest'){pendingCheckpointResync=null;return}const wait=2000-(performance.now()-lastCheckpointResyncAt);if(wait>0){checkpointResyncTimer=window.setTimeout(flushCheckpointResync,wait);return}lastCheckpointResyncAt=performance.now();const report={type:'resync',roundId:pending.roundId,reason:pending.reason,tick:Number.isInteger(pending.tick)&&pending.tick>=0?pending.tick:null,hash:/^[a-f0-9]{8,128}$/i.test(pending.hash)?pending.hash.slice(0,16):null,source:network.authoritative?`authority-${network.role??'unknown'}`:network.role??'unknown'};console.warn('[snapshot-integrity]',JSON.stringify(report));network.send(report);checkpointResyncTimer=window.setTimeout(flushCheckpointResync,2500)}
function requestCheckpointResync(reason:string,tick:number,hash:string){pendingCheckpointResync={code:network.code,roundId,reason,tick,hash};if(!checkpointResyncTimer)flushCheckpointResync()}
function noteHostSnapshot(){clearCheckpointResync();lastHostSnapshot=performance.now();clearConnectionState();if(battleRecovery&&!resumeRequested&&network.role==='guest'){resumeRequested=true;network.send({type:'request-resume',roundId})}}
function reportGuestSnapshotHash(force=false){if(!started||!game||network.role!=='guest')return;const now=performance.now();if(!force&&now-lastGuestSnapshotHashReportAt<5000)return;const tick=game.tick,hash=game.stateHash();if(network.send({type:'snapshot-hash',roundId,tick,hash}))lastGuestSnapshotHashReportAt=now}
function rememberPeerSnapshotHash(peerId:string,checkpoint:GameCheckpoint){let history=peerSnapshotHashHistory.get(peerId);if(!history){history=new Map();peerSnapshotHashHistory.set(peerId,history)}let hashes=history.get(checkpoint.state.tick);if(!hashes){hashes=new Set();history.set(checkpoint.state.tick,hashes)}hashes.add(checkpoint.hash);while(hashes.size>4)hashes.delete(hashes.values().next().value!);while(history.size>256){const oldest=history.keys().next().value;if(oldest===undefined)break;history.delete(oldest)}}
function notifyHostPause(){if(!online||network.authoritative||network.role!=='host'||!started||matchmakingAiGame)return;holdBattleStart();showBattleGate('指揮官暫離，戰局已暫停；回到戰場後等待各軍就緒。');network.send({type:'host-paused',gateId:battleGateId,roundId})}
function requestBattleResume(){
  if(hostSignalLost||!online||network.authoritative||network.role!=='host'||!started||matchmakingAiGame)return
  holdBattleStart();for(const [peerId] of hostHumans)sendPeerCheckpoint(peerId,'start',true);releaseReadyBattle()
}
network.onSignalingDisconnect=()=>{if(!online||network.authoritative||network.role!=='host'||!started||!game||game.winner!==null||game.draw)return;hostSignalLost=true;showBattleGate('房主訊號連線已中斷；本機模擬已暫停，避免與接手玩家分歧。若接手未完成，請另開 AI 戰局或返回主畫面。');document.getElementById('battle-wait')!.setAttribute('disabled','');status('訊號服務中斷；本機模擬已安全暫停。')}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')notifyHostPause();else if(network.role==='guest'&&online&&battleHolding&&battleGateId)network.send({type:'battle-ready',gateId:battleGateId,roundId});else requestBattleResume()})
document.getElementById('battle-wait')!.addEventListener('click',()=>{if(network.role==='host')requestBattleResume();else{document.getElementById('battle-gate-copy')!.textContent='戰局保持暫停，正在等待房主歸隊；也可重新連線或結束本局。';if(network.connectedCount)network.send({type:'request-resume',roundId})}})
document.getElementById('battle-reconnect')!.addEventListener('click',()=>{document.getElementById('battle-gate-copy')!.textContent='正在重新聯繫房主，請稍候…';document.getElementById('reconnect')!.click()})
document.getElementById('battle-new-ai')!.addEventListener('click',()=>{returnToMainMenu();start()})
document.getElementById('battle-leave')!.addEventListener('click',returnToMainMenu)
setInterval(()=>{if(online&&!network.authoritative&&network.role==='guest'&&started&&game?.winner===null&&!game?.draw&&performance.now()-lastHostSnapshot>5000)hostUnavailable('戰局已暫停，正在等待房主恢復或已同步玩家接手。');if(connectionState==='transient'&&disconnectStartedAt&&reconnectTimedOut(disconnectStartedAt))setConnectionState('timed-out')},1000)
let joinAttemptPending=false,joinSequence=0,publicInviteConversationPending=false,publicInviteConversationActive=false
// v1.813（A-22）：加入前洽談的本機狀態。訪客／房主各一份，逾時由雙方各自計時。
let preJoinState:PreJoinChatState=createPreJoinChatState()
let preJoinMuted=false,preJoinReportSent=false
let preJoinTimeout=0
let preJoinOpenSequence=0
let preJoinOpenPending=0
let preJoinInviteCode=''
let preJoinInviteNickname=''
const dismissedPreJoinVisitors=new Set<string>()
const joinRequestStatus=document.createElement('div');joinRequestStatus.id='join-request-status';joinRequestStatus.className='join-request-status hidden';joinRequestStatus.setAttribute('role','status')
const joinRequestCopy=document.createElement('strong');const cancelJoin=document.createElement('button');cancelJoin.type='button';cancelJoin.textContent='取消應戰';cancelJoin.className='gold-button secondary-button';joinRequestStatus.append(joinRequestCopy,cancelJoin)
document.getElementById('network-status')!.before(joinRequestStatus)
function updateJoinRequest(message:string,pending=true){
  joinAttemptPending=pending
  joinRequestCopy.textContent=message
  joinRequestStatus.classList.toggle('hidden',!message)
  cancelJoin.hidden=!pending
  cancelJoin.textContent=publicInviteConversationActive?'婉拒邀請並離開':'取消應戰'
  const join=document.getElementById('join-room') as HTMLButtonElement
  ;(document.getElementById('create-room') as HTMLButtonElement).disabled=pending
  join.disabled=pending;join.textContent=pending?'挑戰已送出，等待回應':'加入房間'
  join.setAttribute('aria-busy',String(pending))
  ;(document.getElementById('room-code') as HTMLInputElement).disabled=pending
  document.querySelectorAll<HTMLButtonElement>('[data-public-join]').forEach(button=>{button.disabled=pending;button.textContent=pending?'已有挑戰等待回應':'加入應戰'})
}
cancelJoin.addEventListener('click',()=>{const declining=publicInviteConversationActive||publicInviteConversationPending;pendingStart=null;joinSequence++;publicInviteConversationPending=false;publicInviteConversationActive=false;network.close();online=false;roomReady=false;localReady=false;readyButton.classList.add('hidden');roomRoster.classList.add('hidden');chatDock.classList.add('hidden');chatDock.classList.remove('open');document.getElementById('chat-panel')!.classList.add('hidden');(document.getElementById('chat-toggle') as HTMLButtonElement).setAttribute('aria-expanded','false');updateJoinRequest(declining?'已婉拒公開邀請，可重新選擇對手。':'已取消應戰，可重新選擇對手。',false);status(declining?'已婉拒公開邀請。':'已取消應戰。');updateLobbyStage()})
const lobbyLatencies=new Map<number,number>()
let lastLobbyLatencyBroadcast=0
const roomRoster=document.getElementById('room-roster')!
let buildMode:BuildingType|null=null
let wallLineStart:Point|null=null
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
let minimapPanning=false
let cameraMoveSpeed=590
let hudScale=100
let cameraKeyPreset:'qwsd'|'ijkl'='qwsd'
let panResetTimer=0
let lastTime=0,accumulator=0,lastHud=0
let paused=false
let frameRecoveryPaused=false,consecutiveFrameFailures=0
let nuclearResultReadyAt=0,nuclearFinaleFocused=false
let replayMode=false,replayFinishNotified=false,replayPlaying=true,replaySpeed=1
let tutorialActive=false,tutorialIndex=0,tutorialStepDone=false,tutorialInitialInfantry=0,tutorialAttackMovePending=false
let toastUntil=0
let battleMessages:string[]=[],battleLogUnread=0,battleAlertLoggedUntil=0
const battleReportThrottle=new Map<string,number>()
const chatRateLimiter=createChatRateLimit()
let p2pReplayRequestId='',p2pReplayRequestTimeout=0,p2pReplayTransfer:{id:string;parts:Array<string|undefined>;received:number;length:number;timer:number}|null=null
const activeP2PReplayExports=new Set<string>()
const P2P_REPLAY_CHUNK_SIZE=32_768,P2P_REPLAY_MAX_CHARS=8_000_000
let islandWoodImportSequence=0,activeIslandWoodImport=0
let lastTouchTap:{x:number;y:number;time:number}|null=null
let patrolCommandPending=false,guardCommandPending=false,demolishCommandPending=false,nuclearStrikePending=false,globalNuclearAlertUntil=0,lastP2PGlobalAlertAt=0,p2pGlobalAlertWasActive=false
const keys=new Set<string>()
const groups:Record<string,number[]>={}
function clearControlGroups(){for(const key of Object.keys(groups))delete groups[key]}

function syncBattleLogButton(){const button=document.getElementById('battle-log-toggle');if(button)button.textContent=battleLogUnread?`即時戰況（${battleLogUnread}）`:'即時戰況'}
function recordBattleMessage(message:string){if(!game||!started)return;const log=document.getElementById('battle-message-log'),open=Boolean(log&&!log.classList.contains('hidden'));battleMessages.unshift(message);battleMessages=battleMessages.slice(0,10);if(log)log.replaceChildren(...battleMessages.map(text=>{const item=document.createElement('div');item.textContent=text;return item}));if(!open)battleLogUnread=Math.min(99,battleLogUnread+1);syncBattleLogButton()}
function clearBattleMessages(){battleMessages=[];battleLogUnread=0;battleAlertLoggedUntil=0;battleReportThrottle.clear();document.getElementById('battle-message-log')?.replaceChildren();syncBattleLogButton();document.getElementById('battle-log-toggle')?.setAttribute('aria-expanded','false');document.getElementById('battle-message-log')?.classList.add('hidden')}
function toast(message:string){recordBattleMessage(message);const el=document.getElementById('toast')!;el.textContent=message;el.classList.remove('hidden');toastUntil=performance.now()+2800}
function reportCombatEvent(event:Partial<BattleEvent>){
  if(!game||!started||(event.type!=='hit'&&event.type!=='blast')||event.x===undefined||event.y===undefined||event.team===undefined||!event.unitType)return
  type CombatTarget={entity:UnitState|BuildingState;kind:'unit'|'building';distance:number}
  const point={x:event.x,y:event.y}
  let nearest:CombatTarget|undefined
  if(event.targetId!==undefined){
    const liveBuilding=game.buildings.find(item=>item.id===event.targetId),liveUnit=game.units.find(item=>item.id===event.targetId)
    const live=event.targetKind==='building'?liveBuilding:event.targetKind==='unit'?liveUnit:liveUnit??liveBuilding
    if(live)nearest={entity:live,kind:'queue'in live?'building':'unit',distance:0}
    else if(event.targetTeam!==undefined&&event.targetType!==undefined&&event.targetKind==='building')nearest={entity:{id:event.targetId,team:event.targetTeam,type:event.targetType as BuildingType,x:event.x,y:event.y,hp:0,maxHp:0,progress:1,queue:[]},kind:'building',distance:0}
    else if(event.targetTeam!==undefined&&event.targetType!==undefined&&event.targetKind==='unit')nearest={entity:{id:event.targetId,team:event.targetTeam,type:event.targetType as UnitType,x:event.x,y:event.y,hp:0,maxHp:0} as UnitState,kind:'unit',distance:0}
  }
  if(!nearest){
    const candidates:CombatTarget[]=[
      ...game.units.filter(item=>!game!.isAlly(event.team!,item.team)&&(!event.targetDomain||UNIT[item.type].domain===event.targetDomain)).map(entity=>({entity,kind:'unit' as const,distance:Math.hypot(entity.x-point.x,entity.y-point.y)})),
      ...game.buildings.filter(item=>event.targetDomain==='land'&&!game!.isAlly(event.team!,item.team)).map(entity=>({entity,kind:'building' as const,distance:Math.hypot(entity.x-point.x,entity.y-point.y)})),
    ].sort((a,b)=>a.distance-b.distance||a.entity.id-b.entity.id)
    nearest=candidates[0]
  }
  if(!nearest||nearest.distance>90)return
  const target=nearest.entity,destroyed=target.hp<=0,now=performance.now(),key=`${event.team}:${event.unitType}:${nearest.kind}:${target.id}:${destroyed?'destroyed':'attacked'}`
  if(now-(battleReportThrottle.get(key)??-Infinity)<6500)return
  battleReportThrottle.set(key,now)
  if(battleReportThrottle.size>240)for(const [oldKey,lastAt] of battleReportThrottle)if(now-lastAt>30_000)battleReportThrottle.delete(oldKey)
  const attackerSide=event.attackerMutated?'':event.team===playerTeam?'我方':`${game.playerNames[event.team]??`隊伍 ${event.team+1}`}隊`,targetTeam=target.team,targetFriendly=event.targetMutated!==true&&game.isAlly(playerTeam,targetTeam),targetSide=event.targetMutated?'':targetTeam===playerTeam?'我方':targetFriendly?`${game.playerNames[targetTeam]??`隊伍 ${targetTeam+1}`}盟軍`:`${game.playerNames[targetTeam]??`隊伍 ${targetTeam+1}`}隊`,attackerType=event.attackerMutated?'變種怪物':event.unitType==='tower'?'防禦塔':UNIT_NAMES[event.unitType],targetType=nearest.kind==='building'?BUILDING_NAMES[(nearest.entity as BuildingState).type]:event.targetMutated?'變種怪物':UNIT_NAMES[(nearest.entity as UnitState).type]
  const message=targetFriendly&&event.team!==playerTeam?destroyed?`警報：${targetSide}${targetType}遭${attackerSide}${attackerType}摧毀`:`警報：${targetSide}${targetType}正遭${attackerSide}${attackerType}攻擊`:`${attackerSide}${attackerType}${destroyed?'摧毀':'攻擊'}${targetSide}${targetType}`
  if(targetFriendly&&event.team!==playerTeam)toast(message);else recordBattleMessage(message)
}
function reportGlobalNuclearAlert(seconds:number){if(seconds<=0||performance.now()<battleAlertLoggedUntil)return;battleAlertLoggedUntil=performance.now()+seconds*1000+1500;recordBattleMessage(`全圖核警報：B-2 打擊倒數 ${seconds} 秒，落點情報未公開`)}
function syncChatUnread(){const button=document.getElementById('chat-toggle')!;button.textContent=unreadChat?`聊天室（${unreadChat}）`:'聊天室';document.getElementById('chat-log')!.setAttribute('aria-live',document.getElementById('chat-panel')!.classList.contains('hidden')?'off':'polite')}
function markChatRead(){unreadChat=0;document.getElementById('chat-notice')!.classList.add('hidden');window.clearTimeout(chatNoticeTimer);syncChatUnread()}
function resetChatRoom(){document.getElementById('chat-log')!.replaceChildren();document.getElementById('chat-panel')!.classList.add('hidden');document.getElementById('chat-toggle')!.setAttribute('aria-expanded','false');chatDock.classList.remove('open');for(const delivery of chatDeliveries.values())window.clearTimeout(delivery.timer);chatDeliveries.clear();completedChatDeliveries.clear();authorityChatAcks.clear();seenChatMessages.clear();unreadChat=0;markChatRead()}
function chatTeamName(team:number){return lobbyPlayers.find(player=>player.team===team)?.nickname||game?.playerNames[team]||`玩家 ${team+1}`}
function refreshChatRecipients(){const select=document.getElementById('chat-recipient') as HTMLSelectElement,previous=select.value,teams=network.role==='host'&&!network.authoritative?[...hostHumans.values()]:lobbyPlayers.filter(player=>player.connected&&player.team!==playerTeam).map(player=>player.team);select.replaceChildren(new Option('所有真人玩家','all'),... [...new Set(teams)].filter(team=>Number.isInteger(team)&&team!==playerTeam).sort((a,b)=>a-b).map(team=>new Option(`私訊：${chatTeamName(team)}`,String(team))));select.value=Array.from(select.options).some(option=>option.value===previous)?previous:'all'}
function chatRoomMutes(){const key=network.code||'local';let muted=mutedChatSeats.get(key);if(!muted){muted=new Set();mutedChatSeats.set(key,muted)}return muted}
function chatSeatMuted(team:number){return chatRoomMutes().has(team)}
function updateChatMuteRows(team:number){document.querySelectorAll<HTMLElement>(`#chat-log [data-chat-sender-team="${team}"]`).forEach(row=>{const body=row.querySelector<HTMLElement>('.chat-body'),button=row.querySelector<HTMLButtonElement>('[data-chat-mute-team]');if(body)body.textContent=chatSeatMuted(team)?'訊息已靜音':chatBodies.get(body)??'';if(button){button.textContent=chatSeatMuted(team)?'解除靜音':'靜音此玩家';button.setAttribute('aria-pressed',String(chatSeatMuted(team)))}})}
function toggleChatMute(team:number){if(!Number.isInteger(team)||team===playerTeam)return;const muted=chatRoomMutes();if(muted.has(team))muted.delete(team);else muted.add(team);updateChatMuteRows(team);toast(muted.has(team)?`已靜音 ${chatTeamName(team)} 的房間訊息`:`已解除 ${chatTeamName(team)} 靜音`)}
function addChatMessage(nickname:string,text:string,incoming=false,senderTeam?:number,messageId?:string,deliveryText?:string,recipientTeam?:number){if(messageId&&seenChatMessages.has(messageId))return false;if(messageId){seenChatMessages.add(messageId);if(seenChatMessages.size>500)seenChatMessages.delete(seenChatMessages.values().next().value!)}const muted=incoming&&senderTeam!==undefined&&senderTeam!==playerTeam&&chatSeatMuted(senderTeam),log=document.getElementById('chat-log')!,row=document.createElement('p');row.className=recipientTeam===undefined?'chat-message':'chat-message private-message';if(messageId)row.dataset.messageId=messageId;if(incoming&&senderTeam!==undefined&&senderTeam!==playerTeam)row.dataset.chatSenderTeam=String(senderTeam);const name=document.createElement('strong');name.textContent=nickname.slice(0,16);const body=document.createElement('span');body.className='chat-body';chatBodies.set(body,text.slice(0,240));body.textContent=muted?'訊息已靜音':text.slice(0,240);row.append(name,body);if(incoming&&senderTeam!==undefined&&senderTeam!==playerTeam){const mute=document.createElement('button');mute.type='button';mute.className='chat-mute-toggle';mute.dataset.chatMuteTeam=String(senderTeam);mute.textContent=muted?'解除靜音':'靜音此玩家';mute.setAttribute('aria-pressed',String(muted));mute.setAttribute('aria-label',`${mute.textContent}：${nickname.slice(0,16)}`);row.append(mute)}if(recipientTeam!==undefined){const privateTag=document.createElement('small');privateTag.className='chat-private-tag';privateTag.textContent=senderTeam===playerTeam?`私訊給 ${chatTeamName(recipientTeam)}`:'私訊';row.append(privateTag)}if(deliveryText){const delivery=document.createElement('small');delivery.className='chat-delivery';delivery.textContent=deliveryText;row.append(delivery)}log.append(row);while(log.childElementCount>60){const removed=log.firstElementChild as HTMLElement|null;const removedId=removed?.dataset.messageId;if(removedId){const pending=chatDeliveries.get(removedId);if(pending)window.clearTimeout(pending.timer);chatDeliveries.delete(removedId);authorityChatAcks.delete(removedId)}removed?.remove()}log.scrollTop=log.scrollHeight;if(incoming&&senderTeam!==playerTeam&&!muted){const notice=recipientTeam===undefined?`聊天室收到 ${nickname.slice(0,16)} 的訊息`:`收到 ${nickname.slice(0,16)} 的私訊`;if(started)recordBattleMessage(notice);const panel=document.getElementById('chat-panel')!;if(!panel.classList.contains('hidden')&&document.visibilityState==='visible'){markChatRead();return true}unreadChat++;syncChatUnread();document.getElementById('chat-notice-copy')!.textContent=recipientTeam===undefined?`${nickname.slice(0,16)}：${text.slice(0,100)}`:`私訊｜${nickname.slice(0,16)}：${text.slice(0,100)}`;document.getElementById('chat-notice')!.classList.remove('hidden');window.clearTimeout(chatNoticeTimer);chatNoticeTimer=window.setTimeout(()=>document.getElementById('chat-notice')!.classList.add('hidden'),5000)}return true}
function chatStatusNode(messageId:string){return document.querySelector<HTMLElement>(`#chat-log [data-message-id="${CSS.escape(messageId)}"] .chat-delivery`)}
function setChatDeliveryStatus(messageId:string,delivered:number,total:number,complete=false){const node=chatStatusNode(messageId);if(node)node.textContent=complete?`已送達 ${delivered}/${total}`:delivered?`已送達 ${delivered}/${total} · 等待中`:'傳送中';const pending=chatDeliveries.get(messageId);if(pending){pending.total=total;if(complete){window.clearTimeout(pending.timer);pending.timer=0;return}window.clearTimeout(pending.timer);pending.timer=window.setTimeout(()=>{const status=chatStatusNode(messageId);if(!status)return;status.textContent=delivered?`已送達 ${delivered}/${total}，尚未全員確認`:'已送出，尚未確認';if(!status.parentElement?.querySelector('[data-chat-retry]')){const retry=document.createElement('button');retry.type='button';retry.dataset.chatRetry=messageId;retry.textContent='重試';retry.className='chat-retry';status.after(retry)}},5000)}}
function addChatDelivery(packet:ChatPacket,total:number,targets:number[],sourcePeerId?:string,acked:number[]=[]){while(chatDeliveries.size>=500){const oldest=chatDeliveries.entries().next().value as [string,ChatDelivery]|undefined;if(!oldest)break;window.clearTimeout(oldest[1].timer);chatDeliveries.delete(oldest[0])}const delivery:ChatDelivery={packet,total:Math.max(1,total),targets:new Set(targets),acked:new Set(acked),sourcePeerId,timer:0};chatDeliveries.set(packet.messageId,delivery);setChatDeliveryStatus(packet.messageId,delivery.acked.size,delivery.total,delivery.acked.size>=delivery.total);return delivery}
function finishHostChatDelivery(messageId:string,delivery:ChatDelivery){const delivered=delivery.acked.size,complete=delivered>=delivery.total;setChatDeliveryStatus(messageId,delivered,delivery.total,complete);if(delivery.sourcePeerId)network.send({type:'chat-status',messageId,delivered,total:delivery.total,complete},delivery.sourcePeerId);if(complete){chatDeliveries.delete(messageId);if(delivery.sourcePeerId){completedChatDeliveries.set(messageId,{sourcePeerId:delivery.sourcePeerId,team:delivery.packet.team,text:delivery.packet.text,...(delivery.packet.toTeam===undefined?{}:{toTeam:delivery.packet.toTeam}),delivered,total:delivery.total});while(completedChatDeliveries.size>500)completedChatDeliveries.delete(completedChatDeliveries.keys().next().value!)}}}
function retryChatDelivery(messageId:string){const delivery=chatDeliveries.get(messageId);if(!delivery)return;window.clearTimeout(delivery.timer);if(network.role==='host'&&!network.authoritative){for(const [peerId,team] of hostHumans)if(delivery.targets.has(team)&&!delivery.acked.has(team))network.send(delivery.packet,peerId)}else network.send(delivery.packet);setChatDeliveryStatus(messageId,delivery.acked.size,delivery.total,false)}
document.getElementById('chat-log')!.addEventListener('click',event=>{const target=event.target as HTMLElement,muteTeam=target.closest<HTMLButtonElement>('[data-chat-mute-team]')?.dataset.chatMuteTeam;if(muteTeam!==undefined){toggleChatMute(Number(muteTeam));return}const messageId=target.closest<HTMLButtonElement>('[data-chat-retry]')?.dataset.chatRetry;if(messageId)retryChatDelivery(messageId)})
function newChatMessageId(){return `${Date.now().toString(36)}-${(++chatMessageSequence).toString(36)}-${crypto.randomUUID()}`}
const replicatedAudioTypes=new Set<BattleEvent['type']>(['work','shot','hit','blast','heal','hoof','recycle','air-raid','air-raid-clear','nuclear-detected','nuclear-warning','nuclear-global-alert','nuclear-explosion'])
function showGlobalNuclearAlert(seconds=NUCLEAR_COUNTDOWN_SECONDS){globalNuclearAlertUntil=seconds>0?performance.now()+seconds*1000:0}
function canReceiveBattleAudio(event:Partial<BattleEvent>,team:Team){return canReceiveBattleEvent(event,team,point=>game?.isVisible(team,point)===true,otherTeam=>game?.isAlly(team,otherTeam)===true)}
function relayBattleAudio(event:BattleEvent){if(!replicatedAudioTypes.has(event.type))return;for(const [peerId,team] of hostHumans)if(canReceiveBattleAudio(event,team))network.send({type:'battle-audio',event,roundId},peerId)}
function playReplicatedBattleAudio(value:unknown){if(Array.isArray(value)){for(const event of value)playReplicatedBattleAudio(event);return}if(!value||typeof value!=='object')return;const event=value as Partial<BattleEvent>;if(!canReceiveBattleAudio(event,playerTeam))return;if(event.type==='nuclear-explosion')nuclearResultReadyAt=Math.max(nuclearResultReadyAt,performance.now()+NUCLEAR_BLAST_DURATION_SECONDS*1000);reportCombatEvent(event);if(event.type==='nuclear-global-alert'){const seconds=Number.isInteger(event.countdownSeconds)?Math.max(0,Math.min(NUCLEAR_COUNTDOWN_SECONDS,event.countdownSeconds!)):NUCLEAR_COUNTDOWN_SECONDS;showGlobalNuclearAlert(seconds);reportGlobalNuclearAlert(seconds)}if((event.type==='nuclear-warning'||event.type==='nuclear-detected')&&event.team!==undefined&&game?.isAlly(playerTeam,event.team))toast(event.message??(event.type==='nuclear-detected'?'偵測到 B-2 核打擊航線':'核彈來襲：攔截 B-2！'));if(event.type==='nuclear-explosion')toast(event.message??'核爆發生');if(typeof event.type==='string'&&replicatedAudioTypes.has(event.type as BattleEvent['type']))audio.play(event as BattleEvent)}
function relayP2PGlobalNuclearState(now:number){if(!game||!online||network.role!=='host'||network.authoritative)return;const countdowns=game.winner===null&&!game.draw?game.units.filter(unit=>unit.type==='b2'&&unit.nuclearCountdown!==undefined&&unit.nuclearCountdown>0).map(unit=>unit.nuclearCountdown!):[],remaining=countdowns.length?Math.ceil(Math.min(...countdowns)):0;if(remaining>0){if(!p2pGlobalAlertWasActive||now-lastP2PGlobalAlertAt>=1000){const event:BattleEvent={type:'nuclear-global-alert',countdownSeconds:remaining,message:'全圖核警報：B-2 核打擊倒數，落點情報未公開。'};relayBattleAudio(event);showGlobalNuclearAlert(remaining);lastP2PGlobalAlertAt=now}p2pGlobalAlertWasActive=true}else if(p2pGlobalAlertWasActive){relayBattleAudio({type:'nuclear-global-alert',countdownSeconds:0});showGlobalNuclearAlert(0);p2pGlobalAlertWasActive=false;lastP2PGlobalAlertAt=0}}
function rejectChatMessage(messageId:string,message:string){const pending=chatDeliveries.get(messageId);if(pending)window.clearTimeout(pending.timer);chatDeliveries.delete(messageId);const node=chatStatusNode(messageId);if(node)node.textContent=`未送達：${message}`;toast(`私訊未送達：${message}`)}
function sendChatMessage(text:string){const clean=text.trim().slice(0,240);if(!clean||!online)return false;const recipientValue=(document.getElementById('chat-recipient') as HTMLSelectElement).value,recipientTeam=recipientValue==='all'?undefined:Number(recipientValue);if(recipientTeam!==undefined&&(!Number.isInteger(recipientTeam)||recipientTeam===playerTeam)){toast('私訊收件人無效，請重新選擇。');return false}if(network.role==='host'&&!network.authoritative&&!(recipientTeam===undefined?[...hostHumans].length:[...hostHumans.values()].some(team=>team===recipientTeam))){toast(recipientTeam===undefined?'目前沒有可送達的真人玩家；訊息仍保留在輸入框':'收件人已離開房間；私訊仍保留在輸入框');return false}const rate=chatRateLimiter.consume(String(playerTeam),performance.now());if(!rate.allowed){toast(`聊天訊息送得太快，請等 ${Math.max(1,Math.ceil(rate.retryAfterMs/1000))} 秒再傳。`);return false}const messageId=newChatMessageId(),packet:ChatPacket={type:'chat',messageId,nickname:playerNickname(),team:playerTeam,text:clean,...(recipientTeam===undefined?{}:{toTeam:recipientTeam})};if(network.authoritative||network.role==='guest'){if(!network.send(packet)){toast('聊天訊息未送出：連線尚未就緒，訊息仍保留在輸入框');return false}const total=recipientTeam===undefined?Math.max(1,(game?.factions.length??2)-1||network.connectedCount):1;addChatMessage(playerNickname(),clean,false,playerTeam,messageId,'傳送中',recipientTeam);addChatDelivery(packet,total,[],undefined);return true}else if(network.role==='host'){const targets=[...hostHumans.entries()].filter(([,team])=>recipientTeam===undefined||team===recipientTeam),total=targets.length;for(const [peerId] of targets)if(!network.send(packet,peerId)){toast('聊天訊息未送出：收件人連線尚未就緒，訊息仍保留在輸入框');return false}const teams=targets.map(([,team])=>team);addChatMessage(playerNickname(),clean,false,playerTeam,messageId,'傳送中',recipientTeam);addChatDelivery(packet,total,teams);return true}else{toast('請先加入真人房間才能聊天');return false}}
document.getElementById('chat-toggle')!.addEventListener('click',()=>{const panel=document.getElementById('chat-panel')!,button=document.getElementById('chat-toggle')!,opening=panel.classList.contains('hidden');if(opening)refreshChatRecipients();panel.classList.toggle('hidden',!opening);chatDock.classList.toggle('open',opening);button.setAttribute('aria-expanded',String(opening));syncChatUnread();if(opening){markChatRead();(document.getElementById('chat-input') as HTMLInputElement).focus()}})
document.getElementById('chat-close')!.addEventListener('click',event=>{event.stopPropagation();document.getElementById('chat-panel')!.classList.add('hidden');chatDock.classList.remove('open');document.getElementById('chat-toggle')!.setAttribute('aria-expanded','false');syncChatUnread()})
document.getElementById('chat-notice-view')!.addEventListener('click',()=>{if(document.getElementById('chat-panel')!.classList.contains('hidden'))document.getElementById('chat-toggle')!.dispatchEvent(new MouseEvent('click',{bubbles:true}));else markChatRead()})
document.getElementById('chat-notice-dismiss')!.addEventListener('click',()=>document.getElementById('chat-notice')!.classList.add('hidden'))
document.getElementById('chat-form')!.addEventListener('submit',event=>{event.preventDefault();const input=document.getElementById('chat-input') as HTMLInputElement;if(sendChatMessage(input.value))input.value=''})
// v1.813（A-22）：加入前洽談面板邏輯。洽談不佔席位，接受後才真正加入。
function placePreJoinPanel(){const hostLobbyActive=!started&&online&&roomReady&&network.role==='host';if(started)document.getElementById('game-root')?.append(preJoinPanel);else if(hostLobbyActive)document.querySelector('.network-panel')?.append(preJoinPanel);else document.getElementById('public-invites')?.append(preJoinPanel);preJoinPanel.classList.toggle('in-match',started);preJoinPanel.classList.toggle('in-room-lobby',hostLobbyActive)}
function preJoinLog(){return document.getElementById('prejoin-chat-log')!}
const preJoinMessageBodies=new WeakMap<HTMLElement,string>()
function updatePreJoinMute(){const button=document.getElementById('prejoin-chat-mute') as HTMLButtonElement;button.textContent=preJoinMuted?'解除靜音':'靜音對方';button.setAttribute('aria-pressed',String(preJoinMuted));preJoinLog().querySelectorAll<HTMLElement>('[data-prejoin-peer="true"] .prejoin-message-body').forEach(body=>{body.textContent=preJoinMuted?'對方訊息已靜音':preJoinMessageBodies.get(body)??''})}
function addPreJoinMessage(nickname:string,text:string,incoming=false){const log=preJoinLog(),row=document.createElement('p');row.className='chat-message';if(incoming)row.dataset.prejoinPeer='true';const name=document.createElement('strong');name.textContent=sanitizePreJoinNickname(nickname);const body=document.createElement('span');body.className='prejoin-message-body';const clean=sanitizePreJoinText(text);if(incoming){preJoinMessageBodies.set(body,clean);body.textContent=preJoinMuted?'對方訊息已靜音':clean}else body.textContent=clean;row.append(name,body);log.append(row);while(log.childElementCount>PREJOIN_CHAT_MAX_MESSAGES)log.firstElementChild?.remove();log.scrollTop=log.scrollHeight}
function addPreJoinSystem(text:string){const log=preJoinLog(),row=document.createElement('p');row.className='chat-message prejoin-system';row.textContent=text;log.append(row);while(log.childElementCount>PREJOIN_CHAT_MAX_MESSAGES)log.firstElementChild?.remove();log.scrollTop=log.scrollHeight}
function resetPreJoinModeration(){preJoinMuted=false;preJoinReportSent=false;(document.getElementById('prejoin-chat-report') as HTMLButtonElement).disabled=false;updatePreJoinMute()}
function showPreJoinPanel(focusInput=false){placePreJoinPanel();preJoinPanel.hidden=false;preJoinPanel.inert=false;preJoinPanel.classList.remove('hidden');preJoinPanel.setAttribute('aria-hidden','false');if(focusInput)(document.getElementById('prejoin-chat-input') as HTMLInputElement).focus()}
function hidePreJoinPanel(){preJoinPanel.hidden=true;preJoinPanel.inert=true;preJoinPanel.classList.add('hidden');preJoinPanel.setAttribute('aria-hidden','true');preJoinPanel.remove();preJoinPanel.classList.remove('in-match','in-room-lobby')}
function setPreJoinInputEnabled(enabled:boolean){(document.getElementById('prejoin-chat-input') as HTMLInputElement).disabled=!enabled;(document.getElementById('prejoin-chat-accept') as HTMLButtonElement).disabled=!enabled;document.querySelector<HTMLButtonElement>('#prejoin-chat-form button[type="submit"]')!.disabled=!enabled}
function setPreJoinStatus(text:string){document.getElementById('prejoin-chat-status')!.textContent=text}
function resetPreJoinTimeout(){window.clearTimeout(preJoinTimeout);if(preJoinState.phase!=='active')return;preJoinTimeout=window.setTimeout(()=>{if(preJoinState.phase!=='active')return;if(preJoinState.role==='host'&&preJoinState.visitorId){const visitorId=preJoinState.visitorId;endPreJoinLocal('timeout');try{network.endPreJoinChat(visitorId,preJoinChatEndCopy('timeout'))}catch(error){status(`洽談已在本機結束；連線收尾失敗：${String(error)}`)}}else{endPreJoinLocal('timeout');closePreJoinTransport()}},PREJOIN_CHAT_TIMEOUT_MS)}
function endPreJoinLocal(reason:PreJoinChatEndReason,message?:string){preJoinOpenSequence++;preJoinOpenPending=0;if(preJoinState.phase==='ended'){hidePreJoinPanel();return}if(preJoinState.role==='host'&&preJoinState.visitorId)rememberDismissedPreJoinVisitor(preJoinState.code,preJoinState.visitorId);preJoinState=preJoinChatEnd(preJoinState,reason,message);window.clearTimeout(preJoinTimeout);if(preJoinPanel.isConnected){addPreJoinSystem(preJoinState.endMessage);setPreJoinInputEnabled(false);(document.getElementById('prejoin-chat-mute') as HTMLButtonElement).disabled=true;(document.getElementById('prejoin-chat-report') as HTMLButtonElement).disabled=true;(document.getElementById('prejoin-chat-leave') as HTMLButtonElement).textContent='關閉';(document.getElementById('prejoin-chat-accept') as HTMLButtonElement).classList.add('hidden')}hidePreJoinPanel()}
async function openPreJoinChat(invite:{code:string;nickname:string}){if(joinAttemptPending||!requirePublicMultiplayerConfig())return;if(preJoinState.phase==='active'){endPreJoinLocal('declined','已結束上一場洽談。');closePreJoinTransport()}const sequence=++preJoinOpenSequence;preJoinOpenPending=sequence;preJoinInviteCode=invite.code;preJoinInviteNickname=invite.nickname;try{await network.openPreJoinChat(invite.code,playerNickname(),authConfigured)}catch(error){if(sequence!==preJoinOpenSequence||preJoinOpenPending!==sequence)return;preJoinOpenPending=0;const message=String(error);status(`洽談無法開始：${message}`);toast(`洽談無法開始：${message}`);return}if(sequence!==preJoinOpenSequence||preJoinState.phase!=='active'||preJoinState.role!=='visitor')return;preJoinOpenPending=0;showPreJoinPanel(true)}
function closePreJoinTransport(){try{network.closePreJoinChat()}catch(error){status(`洽談已在本機關閉；連線收尾失敗：${String(error)}`)}}
function acceptPreJoinChat(){if(preJoinState.phase!=='active'||preJoinState.role!=='visitor')return;const code=preJoinInviteCode;endPreJoinLocal('accepted');closePreJoinTransport();publicInviteConversationPending=true;publicInviteConversationActive=true;(document.getElementById('room-code') as HTMLInputElement).value=code;document.getElementById('join-room-panel')!.classList.remove('hidden');document.getElementById('join-room')!.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
function leavePreJoinChat(){if(preJoinState.phase==='active'){endPreJoinLocal('declined');closePreJoinTransport()}else hidePreJoinPanel();status('已離開洽談，可重新選擇對手。')}
function endPreJoinChatAsHost(){if(preJoinState.phase!=='active'||preJoinState.role!=='host'||!preJoinState.visitorId){hidePreJoinPanel();return}const visitorId=preJoinState.visitorId;rememberDismissedPreJoinVisitor(preJoinState.code,visitorId);try{network.endPreJoinChat(visitorId)}finally{endPreJoinLocal('ended-by-host')}}
function preJoinVisitorKey(code:string,visitorId:string){return `${code.toUpperCase()}:${visitorId}`}
function rememberDismissedPreJoinVisitor(code:string,visitorId:string){dismissedPreJoinVisitors.add(preJoinVisitorKey(code,visitorId));if(dismissedPreJoinVisitors.size>64){const oldest=dismissedPreJoinVisitors.values().next().value;if(oldest) dismissedPreJoinVisitors.delete(oldest)}}
function closePreJoinChatPanel(){if(preJoinState.phase!=='active'){if(preJoinOpenPending){endPreJoinLocal('declined','已取消洽談連線。');closePreJoinTransport()}else hidePreJoinPanel();return}if(preJoinState.role==='host')endPreJoinChatAsHost();else leavePreJoinChat()}
document.getElementById('prejoin-chat-form')!.addEventListener('submit',event=>{event.preventDefault();const input=document.getElementById('prejoin-chat-input') as HTMLInputElement;const clean=sanitizePreJoinText(input.value);if(!clean||preJoinState.phase!=='active')return;if(preJoinState.role==='host'){if(!preJoinState.visitorId||!network.replyPreJoinChat(preJoinState.visitorId,playerNickname(),clean)){toast('洽談訊息未送出：連線尚未就緒');return}}else if(!network.sendPreJoinChat(clean)){toast('洽談訊息未送出：連線尚未就緒');return}addPreJoinMessage(playerNickname(),clean,false);preJoinState=preJoinChatNoteActivity(preJoinState,Date.now());resetPreJoinTimeout();input.value=''})
document.getElementById('prejoin-chat-accept')!.addEventListener('click',acceptPreJoinChat)
document.getElementById('prejoin-chat-leave')!.addEventListener('click',leavePreJoinChat)
document.getElementById('prejoin-chat-end')!.addEventListener('click',endPreJoinChatAsHost)
document.getElementById('prejoin-chat-close')!.addEventListener('click',event=>{event.stopPropagation();closePreJoinChatPanel()})
document.getElementById('takeover-seat-open')!.addEventListener('click',()=>{const teams=[...aiTakeoverSeats].sort((a,b)=>a-b),first=teams[0];if(first===undefined)return;const select=document.getElementById('seat-takeover-team') as HTMLSelectElement;select.replaceChildren(...teams.map(team=>new Option(`第 ${team+1} 席（目前由 AI 控制）`,String(team))));select.value=String(first);selectedTakeoverTeam=first;(document.getElementById('seat-takeover-link') as HTMLInputElement).value='';(document.getElementById('seat-takeover-copy') as HTMLButtonElement).disabled=true;document.getElementById('seat-takeover-status')!.textContent=`將邀請真人接手第 ${first+1} 席 AI；接手連結限時 10 分鐘且只能使用一次。`;document.getElementById('seat-takeover-panel')!.classList.remove('hidden')})
document.getElementById('seat-takeover-team')!.addEventListener('change',event=>{window.clearTimeout(seatTakeoverRetryTimer);seatTakeoverRetryTimer=0;(document.getElementById('seat-takeover-create') as HTMLButtonElement).disabled=false;selectedTakeoverTeam=Number((event.currentTarget as HTMLSelectElement).value) as Team;(document.getElementById('seat-takeover-link') as HTMLInputElement).value='';(document.getElementById('seat-takeover-copy') as HTMLButtonElement).disabled=true;document.getElementById('seat-takeover-status')!.textContent=`將邀請真人接手第 ${selectedTakeoverTeam+1} 席 AI；接手連結限時 10 分鐘且只能使用一次。`})
document.getElementById('seat-takeover-close')!.addEventListener('click',()=>document.getElementById('seat-takeover-panel')!.classList.add('hidden'))
document.getElementById('seat-takeover-create')!.addEventListener('click',requestSeatTakeoverTicket)
document.getElementById('seat-takeover-copy')!.addEventListener('click',()=>void copySeatTakeoverLink())
document.getElementById('seat-takeover-link')!.addEventListener('click',event=>{const input=event.currentTarget as HTMLInputElement;input.focus();input.select()})
document.getElementById('prejoin-chat-mute')!.addEventListener('click',()=>{if(preJoinState.phase!=='active')return;preJoinMuted=!preJoinMuted;updatePreJoinMute();toast(preJoinMuted?'已靜音對方的加入前洽談訊息':'已解除對方靜音')})
document.getElementById('prejoin-chat-report')!.addEventListener('click',()=>{if(preJoinState.phase!=='active'||preJoinReportSent)return;const category=(document.getElementById('prejoin-chat-report-category') as HTMLSelectElement).value;if(!network.reportPreJoinChat(preJoinState.visitorId??'',category)){toast('檢舉未送出：洽談連線尚未就緒');return}preJoinReportSent=true;(document.getElementById('prejoin-chat-report') as HTMLButtonElement).disabled=true;addPreJoinSystem('檢舉正在送出；檢舉紀錄不含聊天內容或原始 IP。');toast('檢舉正在送出')})
function hideToast(t:number){if(t>toastUntil)document.getElementById('toast')!.classList.add('hidden')}
function costText(data:Record<Resource,number>){return (Object.keys(RESOURCE_NAMES) as Resource[]).filter(k=>data[k]>0).map(k=>`${RESOURCE_NAMES[k]} ${data[k]}`).join(' · ')||'免費'}
function eraRequirementText(next:number,pending:RTSGame['eraQueue'][number]){
  // v1.814（盤點 A-23）：條件文字由 upgrade-requirements.ts 的純函數產生，
  // 只做顯示；升級成本、時代順序與阻擋判定仍在 sim.ts，不動。
  const research=game!.researchQueue[playerTeam]
  const cost=ERA_COST[next]??ERA_COST[game!.maxEra]
  return formatEraRequirements({next,nextName:ERAS[next]??ERAS[game!.maxEra],previousEraName:next>1?ERAS[next-1]:ERAS[0],maxEra:game!.maxEra,maxEraName:ERAS[game!.maxEra],nuclearEraEnabled:game!.nuclearEraEnabled,resources:(Object.keys(RESOURCE_NAMES) as Resource[]).filter(resource=>cost[resource]>0).map(resource=>({name:RESOURCE_NAMES[resource],current:game!.wallets[playerTeam][resource],required:cost[resource]})),durationSeconds:ERA_TIME[next]??ERA_TIME[game!.maxEra],researchQueue:research?{name:TECHNOLOGIES[research.tech].name,remainingSeconds:research.remaining}:null,eraQueue:pending?{targetName:ERAS[pending.target],remainingSeconds:pending.remaining,percent:(1-pending.remaining/pending.total)*100}:null,gameEnded:game!.winner!==null||game!.draw})
}
const unitSpriteIndex:Record<string,number>={worker:0,infantry:1,archer:2,cavalry:3,cannon:4,transport:5,gunboat:6,fastboat:7,warship:8,destroyer:9,armoredship:10,aircraft:11,interceptor:12,bomber:13,'aa-vehicle':4}
const buildingSpriteCell:Record<string,[number,number]>={hq:[0,0],barracks:[1,0],range:[2,0],stable:[3,0],forge:[0,1],dock:[1,1],airfield:[2,1],house:[3,1],farm:[0,2],outpost:[1,2],tower:[2,2],windfarm:[3,2]}
const unitSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-units-atlas-jianguo-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-units-atlas-guoyu-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-units-atlas-shiyou-v1.webp',import.meta.url).href}
const modernUnitSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-units-atlas-jianguo-modern-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-units-atlas-guoyu-modern-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-units-atlas-shiyou-modern-v1.webp',import.meta.url).href}
const seaAirUnitSheetUrl=new URL('../assets/nanhai-sea-air-topdown-v2.webp',import.meta.url).href
const earlySeaUnitSheetUrl=new URL('../assets/nanhai-sea-early-topdown-v2.webp',import.meta.url).href
function unitSpriteArt(type:string,faction:Faction,era:number){
  if(era<2&&type in EARLY_SEA_ATLAS_CELLS)return {url:earlySeaUnitSheetUrl,index:EARLY_SEA_ATLAS_CELLS[type as keyof typeof EARLY_SEA_ATLAS_CELLS]!}
  if(type in SEA_AIR_ATLAS_CELLS)return {url:seaAirUnitSheetUrl,index:SEA_AIR_ATLAS_CELLS[type as keyof typeof SEA_AIR_ATLAS_CELLS]!}
  const index=unitSpriteIndex[type]??0,sheet=era>=2?modernUnitSheetUrls[faction]:unitSheetUrls[faction]
  return {url:sheet,index}
}
const buildingSheetUrl=new URL('../assets/nanhai-building-atlas-v3.webp',import.meta.url).href
const churchImageUrl=new URL('../assets/nanhai-church-v1.webp',import.meta.url).href
const windfarmImageUrl=new URL('../assets/nanhai-windfarm-v1.webp',import.meta.url).href
const plantationImageUrl=ACTIVE_GAME_ART_URL_BY_FILE['nanhai-plantation-v1.webp']
const buildingEraSheetUrls=[buildingSheetUrl,new URL('../assets/nanhai-building-atlas-industrial-v1.webp',import.meta.url).href,new URL('../assets/nanhai-building-atlas-modern-v1.webp',import.meta.url).href,new URL('../assets/nanhai-building-atlas-renewable-v1.webp',import.meta.url).href,new URL('../assets/nanhai-building-atlas-nuclear-v1.webp',import.meta.url).href]
const eraHouseSheetUrls=[undefined,new URL(`../assets/${ERA_HOUSE_ART[1]}`,import.meta.url).href,new URL(`../assets/${ERA_HOUSE_ART[2]}`,import.meta.url).href,new URL(`../assets/${ERA_HOUSE_ART[3]}`,import.meta.url).href]
const aaVehicleSheetUrls:Record<Faction,string>={jianguo:new URL('../assets/nanhai-aa-jianguo-v1.webp',import.meta.url).href,guoyu:new URL('../assets/nanhai-aa-guoyu-v1.webp',import.meta.url).href,shiyou:new URL('../assets/nanhai-aa-shiyou-v1.webp',import.meta.url).href}
const resourceSheetUrl=new URL('../assets/nanhai-resource-atlas-v1.webp',import.meta.url).href
const mineImageUrl=new URL('../assets/nanhai-mine-v1.webp',import.meta.url).href
const quarryImageUrl=new URL('../assets/nanhai-quarry-v1.webp',import.meta.url).href
const shelterImageUrl=new URL('../assets/nanhai-shelter-v1.webp',import.meta.url).href
const mechYardImageUrl=new URL('../assets/nanhai-mech-yard-v1.webp',import.meta.url).href
const nuclearPlantImageUrl=new URL('../assets/nanhai-nuclear-plant-v1.webp',import.meta.url).href
const giantMechImageUrl=new URL('../assets/nanhai-giant-mech-animations-v5.webp',import.meta.url).href
const b2ImageUrl=new URL('../assets/nanhai-b2-animations-v1.webp',import.meta.url).href
const carrierImageUrl=new URL(`../assets/${AIRCRAFT_CARRIER_ART}`,import.meta.url).href
function icon(type:string){
  if(type==='plantation')return `<span class="command-art building-art" role="img" aria-label="植樹場插畫" style="background-image:url('${plantationImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='nuclear-plant')return `<span class="command-art building-art" role="img" aria-label="核電廠插畫" style="background-image:url('${nuclearPlantImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='mech-yard')return `<span class="command-art building-art" role="img" aria-label="機甲工坊插畫" style="background-image:url('${mechYardImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='giant-mech')return `<span class="command-art unit-art" role="img" aria-label="巨神兵插畫" style="background-image:url('${giantMechImageUrl}');background-size:400% 400%;background-position:0% 0%"></span>`
  if(type==='carrier')return `<span class="command-art unit-art" role="img" aria-label="航空母艦插畫" style="background-image:url('${carrierImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='b2')return `<span class="command-art unit-art" role="img" aria-label="B-2 核轟炸機插畫" style="background-image:url('${b2ImageUrl}');background-size:400% 400%;background-position:0% 0%"></span>`
  if(type==='shelter')return `<span class="command-art building-art" role="img" aria-label="防空洞插畫" style="background-image:url('${shelterImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='mine'||type==='quarry'){const artUrl=type==='quarry'?quarryImageUrl:mineImageUrl;return `<span class="command-art building-art" role="img" aria-label="${type==='mine'?'礦坑':'石礦'}插畫" style="background-image:url('${artUrl}');background-size:contain;background-position:center"></span>`}
  if(type==='church')return `<span class="command-art building-art" role="img" aria-label="教堂插畫" style="background-image:url('${churchImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='windfarm'&&(game?.era[playerTeam]??0)===0)return `<span class="command-art building-art" role="img" aria-label="風力發電站插畫" style="background-image:url('${windfarmImageUrl}');background-size:contain;background-position:center"></span>`
  if(type==='aa-vehicle'){const faction=game?.factions[playerTeam]??chosen;return `<span class="command-art unit-art" style="background-image:url('${aaVehicleSheetUrls[faction]}');background-size:contain;background-position:center"></span>`}
  if(type in unitSpriteIndex||type in SEA_AIR_ATLAS_CELLS){const faction=game?.factions[playerTeam]??chosen,art=unitSpriteArt(type,faction,game?.era[playerTeam]??0),x=-(art.index%4)*35,y=-Math.floor(art.index/4)*35;return `<span class="command-art unit-art" style="background-image:url('${art.url}');background-position:${x}px ${y}px"></span>`}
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
// 25 項：開局稱呼與是否公開邀戰在同一流程完成。稱呼是公開邀請
// 顯示名稱的唯一來源，房號分享區的舊邀請暱稱欄只作鏡像顯示；
// 選擇會記在本機，下次開局沿用。公開邀戰勾選時若稱呼不可辨識，
// 摘要行直接說明缺什麼，不在畫面顯示工程術語或載入進度。
const openPublicInviteCheckbox=document.getElementById('open-public-invite') as HTMLInputElement
const openingChoiceSummary=document.getElementById('opening-choice-summary')!
let wantsPublicInvite=false
try{wantsPublicInvite=localStorage.getItem('nanhai-open-public-invite')==='1'}catch{}
openPublicInviteCheckbox.checked=wantsPublicInvite
function refreshOpeningChoice(){
  const validated=validateOpeningChoice({nickname:nicknameInput.value,wantsPublicInvite:openPublicInviteCheckbox.checked})
  const nuclearRuleEnabled=(document.getElementById('nuclear-era-enabled') as HTMLInputElement|null)?.checked===true
  wantsPublicInvite=openPublicInviteCheckbox.checked
  advancedSummary.textContent=`多人／進階設定 · 核能時代：${nuclearRuleEnabled?'開啟':'關閉'}`
  try{localStorage.setItem('nanhai-open-public-invite',wantsPublicInvite?'1':'0')}catch{}
  const inviteNicknameInput=document.getElementById('invite-nickname') as HTMLInputElement|null
  if(inviteNicknameInput)inviteNicknameInput.value=normalizeOpeningNickname(nicknameInput.value)
  openingChoiceSummary.textContent=`${validated.ok?openingChoiceCopy(validated.choice):validated.message} · 核能時代：${nuclearRuleEnabled?'開啟':'關閉'}`
}
nicknameInput.addEventListener('input',()=>{nicknameInput.value=nicknameInput.value.slice(0,16);localStorage.setItem('nanhai-player-nickname',nicknameInput.value.trim());refreshOpeningChoice()})
openPublicInviteCheckbox.addEventListener('change',()=>{refreshOpeningChoice()})
refreshOpeningChoice()
const sharedLinkParams=new URLSearchParams(location.hash.replace(/^#/,''))
const sharedRoomCode=sharedLinkParams.get('join')
const sharedTakeoverValue=sharedLinkParams.get('takeover')||''
const sharedTakeoverParts=sharedTakeoverValue.split('.')
if(sharedTakeoverParts.length===2&&validateRoomCode(sharedTakeoverParts[0]).ok&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sharedTakeoverParts[1])){
  pendingSeatTakeover={code:sharedTakeoverParts[0].toUpperCase(),token:sharedTakeoverParts[1]}
  advancedSettings.open=true
  ;(document.getElementById('join-room') as HTMLButtonElement).textContent='接手空席並加入'
  ;(document.getElementById('room-code') as HTMLInputElement).value=pendingSeatTakeover.code
  document.getElementById('join-room-panel')!.classList.remove('hidden')
  status(`已填入房間 ${pendingSeatTakeover.code} 的真人接手機會；確認後按「加入房間」。`)
}else if(sharedRoomCode){advancedSettings.open=true;const validated=validateRoomCode(sharedRoomCode);if(validated.ok){(document.getElementById('room-code') as HTMLInputElement).value=validated.code;document.getElementById('join-room-panel')!.classList.remove('hidden');status(`已填入房間 ${validated.code}；確認後按「加入房間」連線。`)}else{document.getElementById('join-room-panel')!.classList.remove('hidden');status(validated.message)}}
const factionPortraitSheet=new URL('../assets/nanhai-faction-portraits-v3.webp',import.meta.url).href
for(const [id,f] of Object.entries(FACTIONS) as Array<[Faction,typeof FACTIONS[Faction]]>){const b=document.createElement('button');b.className=`faction-choice ${id}`;b.dataset.faction=id;b.innerHTML=`<span class="faction-portrait" style="--faction:${f.color}"><img class="portrait-sheet ${id}" src="${factionPortraitSheet}" alt="${f.name}角色插畫" fetchpriority="high"></span><span><strong>${f.name}</strong><small>${factionSlogan(id)}</small></span><span class="choice-check">✓</span>`;options.append(b)}
options.querySelector<HTMLButtonElement>('[data-faction=jianguo]')!.classList.add('active')
artPreload=prepareGameArt()
function selectFaction(id:Faction){chosen=id;options.querySelectorAll<HTMLButtonElement>('button').forEach(v=>v.classList.toggle('active',v.dataset.faction===id));if(!started)void artPreload.then(async ready=>{if(ready&&await waitForOpeningArt()&&!started&&chosen===id)await ensureImmediateFactionArt([id])});if(online&&!started){localReady=false;if(network.authoritative||network.role==='guest')network.send({type:'hello',protocolVersion:GAME_PROTOCOL_VERSION,faction:chosen,nickname:network.seatNickname||playerNickname()});else if(network.role==='host')broadcastPeerLobby();renderLobbyControls()}}
Array.from(options.querySelectorAll<HTMLButtonElement>('button')).forEach(button=>button.addEventListener('click',()=>selectFaction(button.dataset.faction as Faction)))
document.getElementById('match-size')!.addEventListener('change',e=>{matchSize=Number((e.target as HTMLSelectElement).value)})
document.getElementById('ai-difficulty')!.addEventListener('change',e=>{aiDifficulty=(e.target as HTMLSelectElement).value as typeof aiDifficulty})
const nuclearEraToggle=document.getElementById('nuclear-era-enabled') as HTMLInputElement
nuclearEraToggle.addEventListener('change',()=>{if(online&&network.role==='guest'){nuclearEraToggle.checked=nuclearEraEnabled;updateNuclearEraHelp(nuclearEraEnabled);refreshOpeningChoice();return}nuclearEraEnabled=nuclearEraToggle.checked;updateNuclearEraHelp(nuclearEraEnabled);refreshOpeningChoice();if(online&&!started){localReady=false;if(network.authoritative)network.send({type:'room-rules',nuclearEraEnabled});else if(network.role==='host'){peerReady.forEach((_,peer)=>peerReady.set(peer,false));broadcastPeerLobby()}}renderLobbyControls()})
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
document.getElementById('map-choice')!.addEventListener('change',e=>{const select=e.target as HTMLSelectElement;chosenMap=select.value as MapId;mapSummary.textContent=`地圖：${select.selectedOptions[0]?.textContent??'海峽'}`})

async function receiveStartCheckpoint(checkpoint:GameCheckpoint,message:string,gateId?:string,nextRoundId=roundId){if(checkpoint?.version!==GAME_PROTOCOL_VERSION){pendingStart=null;network.close();const reason='房間遊戲版本不相容；請房主與所有玩家重新整理後再建立或加入房間。';status(reason);toast(reason);return}const count=checkpoint?.state?.factions?.length;if(!Number.isInteger(count)||nextRoundId<roundId)return;const pending={checkpoint,message,gateId,roundId:nextRoundId};pendingStart=pending;if(!artLoaded)artLoading.classList.remove('hidden');if(!await waitForOpeningArt())return;if(pendingStart!==pending)return;if(!artLoaded||!network.role||network.role==='host'&&!network.authoritative)return;const checkpointFactions=checkpoint.state.factions as Faction[],checkpointHasAntiAir=checkpoint.state.units.some(unit=>unit.type==="aa-vehicle");if(!await ensureImmediateFactionArt(checkpointFactions,checkpointHasAntiAir)||!await ensureEarlySeaAirArtLoaded()||pendingStart!==pending)return;if(nextRoundId>roundId)clearPendingRoundActions();clearRematch();roundId=nextRoundId;snapshotGuard.reset();updateJoinRequest('',false);online=true;playerTeam=network.team as Team;beginMatch(count!,[]);const restored=Boolean(game?.restoreCheckpoint(checkpoint));if(restored){clearCheckpointResync();pendingStart=null;authorityCheckpoint=checkpoint;lastHostSnapshot=performance.now();lastGuestSnapshotHashReportAt=-Infinity;if(gateId){battleGateId=gateId;if(document.visibilityState!=='hidden')network.send({type:'battle-ready',gateId,roundId})}else clearBattleGate();updateHud();reportGuestSnapshotHash(true);submitGuestPublicMatchAttestation();status(gateId?'戰場已備妥，等待全軍就緒後開戰。':message)}}
function resumePendingArtGatedMatch(){if(waitingForArtGatedMatch||!pendingArtGatedMatch)return;const requested=pendingArtGatedMatch;waitingForArtGatedMatch=true;void (async()=>{try{if(!await waitForOpeningArt())return;const pending=pendingArtGatedMatch;if(!pending)return;const matchFactions=[...new Set<Faction>([chosen,'jianguo'])];if(!await ensureImmediateFactionArt(matchFactions)||!await ensureEarlySeaAirArtLoaded())return;if(pendingArtGatedMatch!==pending)return;pendingArtGatedMatch=null;beginMatch(pending.count,pending.aiTeams)}finally{waitingForArtGatedMatch=false;if(pendingArtGatedMatch&&pendingArtGatedMatch!==requested)resumePendingArtGatedMatch()}})()}
function beginMatch(count:number,aiTeams:Team[]){hostSignalLost=false;document.getElementById('battle-wait')!.removeAttribute('disabled');resetPeerSnapshotSendFailureNotices();publicInviteConversationPending=false;publicInviteConversationActive=false;clearCeasefireProposal();
  // v1.813（A-22）：真正開戰時結束房主端的加入前洽談（AI 等候戰局不算開戰，洽談繼續）。
  if(!matchmakingAiGame&&preJoinState.phase==='active'&&preJoinState.role==='host'&&preJoinState.visitorId){network.endPreJoinChat(preJoinState.visitorId,'房主已開始戰局，洽談已結束。');endPreJoinLocal('room-started','房主已開始戰局，洽談已結束。');hidePreJoinPanel()}
  if(!preJoinPanel.classList.contains('hidden'))placePreJoinPanel()
  document.querySelector<HTMLElement>('#chat-panel .chat-heading')!.textContent='房間文字聊天';nuclearResultReadyAt=0;nuclearFinaleFocused=false;activeIslandWoodImport=0;checkpointImportToken++;replaySeekToken++;nuclearStrikePending=false;globalNuclearAlertUntil=0;lastP2PGlobalAlertAt=0;p2pGlobalAlertWasActive=false;clearBattleMessages();if(!artLoaded||!earlySeaAirArtReady){pendingArtGatedMatch={count,aiTeams:[...aiTeams]};artLoading.classList.remove('hidden');resumePendingArtGatedMatch();return}pendingArtGatedMatch=null;const activeFactions=[...new Set<Faction>([chosen,'jianguo',...peerFactions.values()])];if(activeFactions.some(faction=>!loadedImmediateFactionArtUrls.has(IMMEDIATE_FACTION_UNIT_ART_URLS[faction][0]))){artLoading.classList.remove('hidden');void ensureImmediateFactionArt(activeFactions).then(ready=>{if(ready)beginMatch(count,aiTeams)});return}clearControlGroups();if(online&&!network.authoritative&&!matchmakingAiGame)holdBattleStart();else clearBattleGate();replayMode=false;replayPlaying=false;replayFinishNotified=false;authorityCheckpoint=null;const alliances=Array.from({length:count},(_,team)=>online&&teamMode==='2v2'&&count===4?(team===0||team===3?0:1):online&&teamMode==='3v3'&&count===6?(team<3?0:1):online&&teamMode==='4v4'&&count===8?(team<4?0:1):team);// 24 項：開戰時快照整場公開戰績的同意狀態（以席位為鍵）；只在 P2P 房主局有用，
// 權威局由 Worker 依伺服器實際結算結果記錄；這裡只建立 P2P 逐席同意快照。
if(online&&!network.authoritative&&network.role==='host')matchRecordConsent={hostTeam:playerTeam,host:hostPublicConsent,guests:new Map([...hostHumans].map(([peerId,seat])=>[seat,peerPublicConsent.get(peerId)??false] as [Team,boolean]))}
game=new RTSGame(chosen,'jianguo',aiTeams.length>0,count,aiTeams,alliances,chosenMap,(!online||matchmakingAiGame)&&aiTeams.length?aiDifficulty:'standard',nuclearEraEnabled);game.setPlayerName(playerTeam,playerNickname());canvas.dataset.playerName=game.playerNames[playerTeam];canvas.setAttribute('aria-label',`${game.playerNames[playerTeam]}的南海爭霸戰場`);for(const [peerId,seat] of hostHumans){game.setPlayerName(seat,peerNicknames.get(peerId)??`玩家 ${seat+1}`);const faction=peerFactions.get(peerId);if(faction)game.setFaction(seat,faction)}pendingBackgroundArtStart?.(game.factions,nuclearEraEnabled);if(online&&!network.authoritative&&network.role==='host')game.enableReplayRecording();started=true;frameRecoveryPaused=false;consecutiveFrameFailures=0;scheduleMapHelpCollapse();multiplayerReplayButton.classList.toggle('hidden',!(online&&(network.authoritative||network.role==='host'||network.role==='guest')));document.getElementById('game-root')!.append(chatDock);chatDock.classList.remove('in-lobby');chatDock.classList.add('in-match');paused=false;buildMode=null;wallLineStart=null;renderer.buildGhost=null;renderer.buildLineAnchor=null;readyButton.classList.add('hidden');startOnlineButton.classList.add('hidden');const home=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq');renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);document.getElementById('intro')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const matchmakingToggle=document.getElementById('matchmaking-toggle')!;matchmakingToggle.classList.toggle('hidden',online&&!matchmakingAiGame||tutorialActive||replayMode);updateMatchmakingButton();updateChatHudClearance();document.querySelector('.checkpoint-actions')!.classList.toggle('hidden',online);unlockAudio().catch(()=>toast('背景音樂無法播放，請檢查音訊檔或瀏覽器設定'));toast(tutorialActive?'練習戰場已開始；完成右側步驟即可熟悉基本操作。':`戰場：${MAPS[game.mapId].name}。工人採集後須運回主城或前哨；摧毀對手主城取得勝利！`);updateHud()}
function start(){clearPendingHumanTakeovers();pendingStart=null;clearCheckpointResync();clearRematch();roundId=0;snapshotGuard.reset();clearConnectionState();originalHumanSeats.clear();hostPublicConsent=false;peerPublicConsent.clear();matchRecordConsent=null;network.close();matchmakingAiGame=false;pendingChallengePeer=null;(document.getElementById('share-city') as HTMLInputElement).disabled=false;hostHumans.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();peerConversation.clear();lobbyPlayers=[];roomReady=false;online=false;started=false;playerTeam=0;document.getElementById('start-online')!.classList.add('hidden');document.getElementById('ready-online')!.classList.add('hidden');beginMatch(matchSize,Array.from({length:matchSize-1},(_,i)=>i+1) as Team[])}
function returnToMainMenu(){
  clearPendingHumanTakeovers()
  resetPeerSnapshotSendFailureNotices()
  checkpointImportToken++;replaySeekToken++
  pendingStart=null
  pendingArtGatedMatch=null
  if(online&&network.role==='host'&&started&&!network.authoritative)network.send({type:'host-left',roundId})
  clearCheckpointResync();clearRematch();roundId=0;snapshotGuard.reset();clearConnectionState();originalHumanSeats.clear();hostPublicConsent=false;peerPublicConsent.clear();matchRecordConsent=null
  clearControlGroups();clearBattleGate()
  joinSequence++;publicInviteConversationPending=false;publicInviteConversationActive=false;updateJoinRequest('',false)
  network.close();matchmakingAiGame=false;pendingChallengePeer=null;(document.getElementById('share-city') as HTMLInputElement).disabled=false;chatDock.classList.add('hidden');chatDock.classList.remove('open','in-match');resetChatRoom();for(const timer of pendingActionTimers.values())clearTimeout(timer);pendingActionTimers.clear();pendingActionLabels.clear();game=null;frameRecoveryPaused=false;consecutiveFrameFailures=0;authorityCheckpoint=null;peerCheckpoints.clear();peerSnapshotCounts.clear();peerSnapshotHashHistory.clear();peerSnapshotHashReportAt.clear();peerResyncPending.clear();hostHumans.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();peerConversation.clear();lobbyPlayers=[];lobbyLatencies.clear();roomReady=false;localReady=false;online=false;started=false;paused=false;replayMode=false;replayPlaying=true;replayFinishNotified=false;tutorialActive=false;buildMode=null;wallLineStart=null;patrolCommandPending=false;guardCommandPending=false;lastTouchTap=null;touchInput.reset();dragging=null;renderer.buildGhost=null;renderer.buildLineAnchor=null
  closeTutorial();document.getElementById('pause')!.classList.add('hidden');document.getElementById('result')!.classList.add('hidden');document.getElementById('air-raid-banner')!.classList.add('hidden');document.getElementById('ceasefire-banner')!.classList.add('hidden');clearCeasefireProposal();document.getElementById('intro')!.classList.remove('hidden');document.getElementById('top-hud')!.classList.add('hidden');document.getElementById('bottom-hud')!.classList.add('hidden')
  for(const id of ['room-share','ready-online','start-online','reconnect','room-roster'])document.getElementById(id)!.classList.add('hidden');document.getElementById('public-invites')?.classList.remove('hidden');lobbyFlowWasActive=false
  document.getElementById('download-multiplayer-replay')?.classList.add('hidden');finishP2PReplayTransfer()
  document.getElementById('join-room-panel')!.classList.add('hidden');(document.getElementById('room-code') as HTMLInputElement).value='';document.getElementById('room-share-code')!.textContent='';document.querySelector('.checkpoint-actions')!.classList.remove('hidden')
  status('已返回主畫面；可開始單人戰局，或建立／加入真人房間。')
  updateLobbyStage()
}
function status(message:string){const el=document.getElementById('network-status');if(el){const notice=network.turnConnectionNotice;el.textContent=notice&&!message.includes(notice)?`${message} · ${notice}`:message}}
function requirePublicMultiplayerConfig(){if(!multiplayerConfigError)return true;status(multiplayerConfigError);toast(multiplayerConfigError);return false}
document.addEventListener('click',event=>{const target=event.target instanceof Element?event.target.closest('#create-room,#join-room,#matchmaking-toggle'):null;if(!target||requirePublicMultiplayerConfig())return;event.preventDefault();event.stopImmediatePropagation()},true)
if(multiplayerConfigError){status(multiplayerConfigError);toast(multiplayerConfigError)}
function connectionErrorCopy(error:unknown){const detail=error instanceof Error?error.message:String(error);console.warn('[multiplayer-connection]',error);if(/訊號服務連線逾時|洽談連線逾時/.test(detail))return'訊號服務回應逾時，請檢查網路後重試。';if(/沒有提供有效的房間席位憑證|回傳了無效席位/.test(detail))return'房間席位資訊不完整，請重新加入；若仍失敗，請請房主重新建立房間。';if(/TURN.*(?:503|未設定|not configured)|TURN relay is disabled by the zero-paid-services policy/i.test(detail))return'本遊戲依零付費政策不提供 TURN 中繼，只能免費直連；受限 NAT 或封鎖 UDP 時可能無法加入，請改用其他網路重試。';return detail.replace(/^Error:\s*/,'')}
// 22 項：建房／加入流程的階段列與邀請可見性，文案由 src/v2/lobby.ts 集中產生。
// 23 項的斷線文案不在這裡，斷線時仍走 setConnectionState()／RECONNECT_STATE_COPY。
function updateLobbyStage(){const stage=document.getElementById('lobby-stage');if(!stage)return;const published=(document.getElementById('publish-invite') as HTMLButtonElement|null)?.dataset.published==='true';const connected=lobbyPlayers.filter(player=>player.connected);const ready=connected.filter(player=>player.ready);const input:LobbySummaryInput={started,online,roomReady,joining:joinAttemptPending,role:network.role,code:network.code,seat:online?playerTeam:null,capacity:network.capacity,connected:connected.length,ready:ready.length,published,inConversation:publicInviteConversationActive,notReadyNames:connected.filter(player=>!player.ready).map(player=>player.nickname??`玩家 ${player.team+1}`)};stage.textContent=formatLobbyStage(input);const visibility=document.getElementById('invite-visibility');if(visibility)visibility.textContent=network.role==='guest'?'已加入房間；確認席位後按「準備開戰」。':inviteVisibilityCopy(published)}
function updateMatchmakingButton(){const button=document.getElementById('matchmaking-toggle') as HTMLButtonElement|null;if(!button)return;const published=(document.getElementById('publish-invite') as HTMLButtonElement|null)?.dataset.published==='true';button.textContent=published?'取消公開邀請':'公開邀請';button.setAttribute('aria-pressed',String(published))}
function showChallengePrompt(peerId:string){if(!matchmakingAiGame||!started||!game)return;if(pendingChallengePeer&&pendingChallengePeer!==peerId){network.kickPeer(peerId);return}if(pendingChallengePeer===peerId&&!document.getElementById('challenge-prompt')!.classList.contains('hidden')){network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);return}pendingChallengePeer=peerId;const name=peerNicknames.get(peerId)||`玩家 ${hostHumans.get(peerId)!+1}`;document.getElementById('challenge-copy')!.textContent=`${name} 已加入公開邀請房間。你可以結束目前 AI 戰局，重新開始一場公平的真人對戰；或繼續與 AI 玩，並保留這個公開邀請。`;document.getElementById('challenge-prompt')!.classList.remove('hidden');network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);toast(`${name} 已應邀；請選擇是否結束 AI 戰局應戰。`)}
function declineChallenge(){const peerId=pendingChallengePeer;if(!peerId)return;pendingChallengePeer=null;(document.getElementById('accept-challenge') as HTMLButtonElement).disabled=false;document.getElementById('challenge-prompt')!.classList.add('hidden');if(network.authoritative)network.send({type:'matchmaking-decline'});else network.kickPeer(peerId);status('已婉拒這位玩家並繼續 AI 戰局；公開邀請仍有效。');toast('繼續與 AI 對戰；公開邀請仍有效。')}
function acceptChallenge(){const peerId=pendingChallengePeer;if(!peerId||!hostHumans.has(peerId)){toast('應邀玩家已離開，請重新整理邀請清單再試一次。');document.getElementById('challenge-prompt')!.classList.add('hidden');pendingChallengePeer=null;return}const nickname=peerNicknames.get(peerId)??`玩家 ${hostHumans.get(peerId)!+1}`;if(network.authoritative){const acceptButton=document.getElementById('accept-challenge') as HTMLButtonElement;if(acceptButton.disabled)return;const sent=network.send({type:'matchmaking-accept'});if(!sent){toast('接受指令沒有送達；AI 戰局繼續，請確認免費多人連線仍正常。');return}acceptButton.disabled=true;roomCapacity=2;teamMode='ffa';status(`已接受 ${nickname} 的挑戰；正在由權威房建立全新公平戰局。`);toast(`已接受應戰：${nickname}，正在整備公平 1 對 1！`);return}const faction=peerFactions.get(peerId)??'jianguo';pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden');network.lockRoom();(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published='false';matchmakingAiGame=false;roomCapacity=2;teamMode='ffa';online=true;roundId=0;originalHumanSeats=new Set([0,...hostHumans.values()]);beginMatch(2,[]);const team=hostHumans.get(peerId)!;game!.setFaction(team,faction);game!.setPlayerName(team,nickname);const sent=sendPeerCheckpoint(peerId,'start',true);status(sent?`已接受 ${nickname} 的挑戰；公平新戰局已建立，等待各軍就緒。`:'真人戰局已建立，但初始同步失敗，請檢查連線。');toast(sent?`已接受應戰：${nickname}，全軍就緒後開始公平 1 對 1！`:'初始戰局同步失敗，請稍後重新連線。');updateMatchmakingButton()}
async function startAiWhileWaiting(){if(!roomReady||network.role!=='host'||(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published!=='true'){toast('請先建立房間並公開邀請，再開始 AI 戰局。');return}if(hostHumans.size){toast('已有玩家加入房間；請先開始真人戰局或請對方離開。');return}if(!await ensureEarlySeaAirArtLoaded())return;if(!roomReady||network.role!=='host'||(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published!=='true'||hostHumans.size||started)return;matchmakingAiGame=true;online=true;localReady=false;beginMatch(matchSize,Array.from({length:matchSize-1},(_,index)=>index+1) as Team[]);const button=document.getElementById('matchmaking-toggle') as HTMLButtonElement;button.classList.remove('hidden');updateMatchmakingButton();toast('AI 戰局已開始；公開邀請仍在等待，玩家加入時會通知你。')}
function stopMatchmaking(){resetPeerSnapshotSendFailureNotices();if(pendingChallengePeer)network.kickPeer(pendingChallengePeer);pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden');if((document.getElementById('publish-invite') as HTMLButtonElement).dataset.published==='true')network.unpublishInvite();network.close();hostPublicConsent=false;peerPublicConsent.clear();matchRecordConsent=null;hostHumans.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();peerConversation.clear();roomReady=false;online=false;matchmakingAiGame=false;if(game&&started)game.setAiTeams(Array.from({length:game.playerNames.length-1},(_,index)=>index+1) as Team[]);const publishButton=document.getElementById('publish-invite') as HTMLButtonElement;publishButton.dataset.published='false';publishButton.textContent='公開邀請';const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement;toggle.textContent='公開邀請';toggle.setAttribute('aria-pressed','false');void refreshPublicInvites();toast('已取消公開邀請；AI 戰局繼續進行。')}
function requestMidMatchNickname(initialValue:string):Promise<string|null>{
  if(document.querySelector('.mid-match-nickname-overlay'))return Promise.resolve(null)
  return new Promise(resolve=>{
    const overlay=document.createElement('div');overlay.className='overlay mid-match-nickname-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','mid-match-nickname-title')
    const form=document.createElement('form');form.className='result-card challenge-card';form.style.margin='0'
    const kicker=document.createElement('span');kicker.textContent='公開邀請'
    const title=document.createElement('h2');title.id='mid-match-nickname-title';title.textContent='設定邀請稱呼'
    const copy=document.createElement('p');copy.setAttribute('role','status');copy.textContent='其他玩家會在公開邀請清單看到這個名稱。輸入稱呼後會立即繼續公開目前戰局。'
    const label=document.createElement('label');label.className='nickname-choice';label.htmlFor='mid-match-nickname-input';label.append('邀請顯示名稱')
    const input=document.createElement('input');input.id='mid-match-nickname-input';input.type='text';input.maxLength=16;input.setAttribute('autocomplete','nickname');input.placeholder='最多 16 字';input.value=normalizeOpeningNickname(initialValue);label.append(input)
    const actions=document.createElement('div');actions.className='result-actions'
    const submit=document.createElement('button');submit.className='gold-button';submit.type='submit';submit.textContent='繼續公開邀請'
    const cancel=document.createElement('button');cancel.className='gold-button secondary-button';cancel.type='button';cancel.textContent='返回戰局'
    actions.append(submit,cancel);form.append(kicker,title,copy,label,actions);overlay.append(form);document.getElementById('game-root')!.append(overlay)
    let settled=false
    const finish=(value:string|null)=>{if(settled)return;settled=true;overlay.remove();resolve(value)}
    form.addEventListener('submit',event=>{event.preventDefault();const name=normalizeOpeningNickname(input.value);if(!isIdentifiableName(name)){copy.textContent='請輸入可辨識的稱呼，不能留空，也不能使用「玩家」等預設名稱。';input.focus();return}finish(name)})
    cancel.addEventListener('click',()=>finish(null))
    overlay.addEventListener('click',event=>{if(event.target===overlay)finish(null)})
    form.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();finish(null)}})
    input.focus();input.select()
  })
}
async function toggleMatchmaking(){if(matchmakingAiGame||network.role==='host'&&roomReady){stopMatchmaking();return}if(!started||!game||online||replayMode||tutorialActive){toast('請先開始單人 AI 戰局，再建立公開邀請。');return}
  // 戰局中補公開邀請稱呼：用遊戲內視窗留在當前對局，填完後直接
  // 續辦邀請；取消不改房間或 AI 戰局狀態。
  const legacyInviteNickname=(document.getElementById('invite-nickname') as HTMLInputElement).value
  let validated=validateMidMatchInvite({nickname:nicknameInput.value,legacyInviteNickname})
  if(!validated.ok){
    const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement
    if(toggle.disabled)return
    toggle.disabled=true
    const entered=await requestMidMatchNickname(nicknameInput.value.trim()||legacyInviteNickname.trim())
    toggle.disabled=false
    toggle.focus()
    if(entered===null){status('已取消公開邀請；目前 AI 戰局繼續。');return}
    nicknameInput.value=normalizeOpeningNickname(entered)
    localStorage.setItem('nanhai-player-nickname',nicknameInput.value)
    refreshOpeningChoice()
    validated=validateMidMatchInvite({nickname:nicknameInput.value,legacyInviteNickname})
    if(!validated.ok){status(validated.message);toast(validated.message);return}
  }
  const toggle=document.getElementById('matchmaking-toggle') as HTMLButtonElement;toggle.disabled=true;toggle.textContent='正在建立邀請…';try{hostLeaderEpoch=0;pendingHandoff=null;handoffCandidatePeerId='';lastHandoffCheckpointAt=0;if(authConfigured)await network.createAuthoritative(2,chosenMap,'ffa',chosen,nuclearEraEnabled,validated.displayName);else await network.create(2,(document.getElementById('share-city') as HTMLInputElement).checked);if(!network.publishInvite(validated.displayName)){matchmakingAiGame=false;online=false;roomReady=false;network.close();const message='公開邀請沒有送出，房間連線已關閉；請確認免費連線仍可用後再試。';status(message);toast(message);toggle.textContent='公開邀請';toggle.setAttribute('aria-pressed','false');return}roomCapacity=2;roomReady=true;online=true;matchmakingAiGame=true;toggle.classList.remove('hidden');status(`公開邀請正在上架；房間代碼 ${network.code}。有人加入時會詢問你是否開始真人對戰。`);toast(`正在公開邀請，房間代碼 ${network.code}`)}catch(error){matchmakingAiGame=false;online=false;roomReady=false;network.close();toggle.textContent='公開邀請';toggle.setAttribute('aria-pressed','false');const copy=connectionErrorCopy(error);status(copy);toast(`公開邀請建立失敗：${copy}`)}finally{toggle.disabled=false}}
let inviteRefreshPending=false
let inviteRefreshRequested=false
let lastInviteListSignature:string|null=null
async function refreshPublicInvites(){const list=document.getElementById('public-invite-list');if(!list)return;if(inviteRefreshPending){inviteRefreshRequested=true;return}inviteRefreshPending=true;if(!list.childElementCount){const loading=document.createElement('div');loading.className='public-invite-empty';loading.textContent='正在集結可應戰的軍團…';list.append(loading)}try{const invites=await network.publicInvites(),signature=JSON.stringify(invites),hasInvites=invites.length>0;document.getElementById('public-invites')?.classList.toggle('has-invites',hasInvites);document.getElementById('matchmaking-toggle')?.classList.toggle('has-invites',hasInvites);if(signature===lastInviteListSignature)return;lastInviteListSignature=signature;list.replaceChildren();if(!invites.length){const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='目前沒有公開中的邀請';list.append(empty);return}for(const invite of invites){const card=document.createElement('div');card.className='public-invite-card';card.setAttribute('role','listitem');const title=document.createElement('strong');title.textContent=`${invite.nickname} · ${invite.players}/${invite.capacity} 人`;const detail=document.createElement('small');const minutes=Math.max(1,Math.ceil((invite.expiresAt-Date.now())/60000));detail.textContent=`房間碼 ${invite.code} · 尚餘 ${invite.available} 席 · 邀請約 ${minutes} 分鐘後失效；可先聊天再決定應戰`;const join=document.createElement('button');join.className='gold-button';join.dataset.publicJoin=invite.code;join.disabled=joinAttemptPending;join.textContent=joinAttemptPending?'已有挑戰等待回應':'進房聊聊';join.addEventListener('click',()=>{if(joinAttemptPending)return;void openPreJoinChat(invite)});card.append(title,detail,join);list.append(card)}}catch(error){document.getElementById('public-invites')?.classList.remove('has-invites');document.getElementById('matchmaking-toggle')?.classList.remove('has-invites');if(!list.querySelector('.public-invite-card')){list.replaceChildren();const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='公開邀請清單暫時無法載入；可稍後重新整理。';list.append(empty)}console.warn('Public invite listing unavailable',error)}finally{inviteRefreshPending=false;if(inviteRefreshRequested){inviteRefreshRequested=false;void refreshPublicInvites()}}}
async function refreshPublicHistory(){const list=document.getElementById('public-match-list');if(!list)return;list.replaceChildren();const empty=document.createElement('div');empty.className='public-invite-empty';empty.textContent='正在翻閱南海風雲錄…';list.append(empty);try{const matches=await network.publicMatches();list.replaceChildren();if(!matches.length){empty.textContent='目前還沒有公開邀請戰績';list.append(empty);return}for(const match of matches){const card=document.createElement('div');card.className='public-invite-card public-match-card';card.setAttribute('role','listitem');const time=new Date(match.playedAt).toLocaleString('zh-TW',{dateStyle:'short',timeStyle:'short'});const title=document.createElement('strong');title.textContent=`${time} · ${match.map}`;const players=document.createElement('small');players.textContent=match.players.map(player=>`${player.name}${player.city?`（${player.city.country} · ${player.city.city}）`:'（所在地未公開）'}`).join('、');const result=document.createElement('small');result.className='public-match-result';result.textContent=match.draw?'戰平':`${match.winner??'勝方'} 擊敗 ${match.defeated?.join('、')||'對手'}`;card.append(title,players,result);list.append(card)}}catch(error){list.replaceChildren();empty.textContent='南海風雲錄暫時無法載入；可稍後重新整理。';list.append(empty);console.warn('Public match history unavailable',error)}}
function sendPeerCheckpoint(peerId:string,type:'start'|'snapshot'='snapshot',forceFull=false){
  if(!game)return false
  if(peerProtocolVersions.get(peerId)!==GAME_PROTOCOL_VERSION)return false
  const team=hostHumans.get(peerId)
  if(team===undefined)return false
  const checkpoint=game.checkpointFor(team),previous=peerCheckpoints.get(peerId),count=peerSnapshotCounts.get(peerId)??0,scheduledFull=forceFull||peerResyncPending.has(peerId)||!previous||count%40===39,transfer=checkpointTransfer(previous,checkpoint,scheduledFull)
  if(!transfer)return true
  const full=transfer.kind==='full',sent=full?network.send({type,state:checkpoint,roundId,...(type==='start'&&battleHolding?{gateId:battleGateId}:{})},peerId):network.send({type:'snapshot-delta',delta:transfer.delta,roundId},peerId)
  if(!sent){
    if(type==='snapshot'&&started&&!battleHolding)queuePeerSnapshotSendFailureNotice(peerId,team)
    return false
  }
  resolvePeerSnapshotSendFailureNotice(peerId)
  peerCheckpoints.set(peerId,checkpoint);rememberPeerSnapshotHash(peerId,checkpoint);peerSnapshotCounts.set(peerId,full?0:count+1);if(full)peerResyncPending.delete(peerId)
  return true
}
if(import.meta.env.DEV){const debug=(window as Window&{__gameDebug?:Record<string,unknown>}).__gameDebug;if(debug){debug.teamUnitCount=(team:number)=>game?.units.filter(unit=>unit.team===team).length??0;debug.sendLargeCheckpointFixture=(peerId:string,count:number)=>{if(!game||!started||!Number.isInteger(count)||count<1||count>4000)return null;const team=hostHumans.get(peerId);if(team===undefined)return null;const internals=game as unknown as {id:number;units:UnitState[]},template=internals.units.find(unit=>unit.team===team&&unit.type==='worker'&&unit.hp>0);if(!template)return null;for(let index=0;index<count;index++){const unit=structuredClone(template);unit.id=internals.id++;unit.x=WORLD.width-40;unit.y=WORLD.height-40;unit.hp=0;unit.target=null;unit.targetId=null;unit.harvestId=null;unit.carrying=0;unit.carryResource=null;unit.embarkedOn=null;unit.boardTargetId=null;delete unit.buildingId;delete unit.shelteredIn;internals.units.push(unit)}const checkpoint=game.checkpointFor(team),checkpointChars=JSON.stringify(checkpoint).length,sent=sendPeerCheckpoint(peerId,'snapshot',true);return{sent,checkpointChars,count:internals.units.filter(unit=>unit.team===team).length}}}}
function sendHandoffCheckpoint(now:number,reason:'periodic'|'guest-action'='periodic'){
  if(!game||!started||battleHolding||online===false||network.authoritative||network.role!=='host')return
  const seats=[...hostHumans].map(([peerId,team]):HandoffSeat=>({team,peerId,connected:true,human:true})),current=seats.find(seat=>seat.peerId===handoffCandidatePeerId)
  let candidate=current??chooseHandoffSuccessor(seats,playerTeam)
  if(handoffCandidatePeerId&&handoffCandidateTimedOut(handoffCandidateStartedAt,now)&&(!handoffOutstanding||handoffCandidateTimedOut(handoffOutstanding.sentAt,now))){candidate=nextHandoffSuccessor(seats,playerTeam,handoffCandidatePeerId);handoffTrace('candidate-timeout-rotated',{roundId:handoffOutstanding?.roundId??roundId,tick:handoffOutstanding?.tick??game.tick,leaderEpoch:handoffOutstanding?.leaderEpoch??hostLeaderEpoch,hash:handoffOutstanding?.hash,details:{from:handoffCandidatePeerId,to:candidate?.peerId??null,ageMs:now-handoffCandidateStartedAt,checkpointSent:Boolean(handoffOutstanding)}});handoffOutstanding=null;handoffCandidateStartedAt=now}
  if(current&&current.peerId!==candidate?.peerId)handoffOutstanding=null
  if(candidate?.peerId!==handoffCandidatePeerId){handoffCandidatePeerId=candidate?.peerId??'';handoffCandidateStartedAt=candidate?now:0;handoffOutstanding=null}
  if(handoffOutstanding&&handoffOutstanding.peerId===handoffCandidatePeerId){if(now-handoffOutstanding.sentAt<2500){if(reason==='guest-action')handoffRefreshPending=true;return}handoffOutstanding=null}
  if(!candidate){handoffTrace('checkpoint-skipped-no-successor',{roundId,tick:game.tick,leaderEpoch:hostLeaderEpoch,details:{connectedGuests:hostHumans.size}});return}
  const checkpoint=game.checkpoint(),actionDedup=guestActionDedup.snapshot()
  const roster=[...hostHumans].map(([peerId,team])=>({peerId,team,faction:peerFactions.get(peerId)??'jianguo' as Faction,nickname:peerNicknames.get(peerId)??`玩家 ${team+1}`}))
  const announced=network.announceHandoffPosition(roundId,checkpoint.state.tick,hostLeaderEpoch,candidate.peerId,checkpoint.hash)
  const sent=network.send({type:'host-handoff-checkpoint',checkpoint,roundId,leaderEpoch:hostLeaderEpoch,hostTeam:playerTeam,roster,actionDedup,matchRecordConsent:matchRecordConsent?{hostTeam:matchRecordConsent.hostTeam,host:matchRecordConsent.host,guests:[...matchRecordConsent.guests]}:null},candidate.peerId)
  handoffTrace('checkpoint-sent',{roundId,tick:checkpoint.state.tick,leaderEpoch:hostLeaderEpoch,hash:checkpoint.hash,details:{positionAnnounced:announced,checkpointSent:sent,guestCount:roster.length,reason,dedupEntries:actionDedup.entries.length}})
  lastHandoffCheckpointAt=now
  if(sent&&announced){handoffRefreshPending=false;handoffOutstanding={peerId:candidate.peerId,roundId,tick:checkpoint.state.tick,leaderEpoch:hostLeaderEpoch,hash:checkpoint.hash,sentAt:now}}
}
function setRematchCopy(message:string,actions=false){document.getElementById('rematch-copy')!.textContent=message;document.getElementById('rematch-accept')!.classList.toggle('hidden',!actions);document.getElementById('rematch-decline')!.classList.toggle('hidden',!actions);rematchPrompt.classList.toggle('hidden',!actions)}
function clearRematch(){if(rematchProposal)window.clearTimeout(rematchProposal.timer);rematchProposal=null;pendingRematchRequest=null;pendingGuestRematchId='';rematchPrompt.classList.add('hidden')}
function rematchAvailable(){return Boolean(online&&started&&game&&!network.authoritative&&!matchmakingAiGame&&(game.winner!==null||game.draw))}
function startNextRound(){if(!game||network.role!=='host')return;const count=game.factions.length,map=game.mapId,required=new Set<Team>([playerTeam,...hostHumans.values()]);if(originalHumanSeats.size&&[...originalHumanSeats].some(team=>!required.has(team))){clearRematch();status('原真人席位有人離線；本房暫停再戰，請原玩家先重新加入或離開房間。');toast('原真人席位尚未全員歸隊，沒有改由 AI 代打。');return}const aiTeams=Array.from({length:count},(_,i)=>i as Team).filter(team=>!required.has(team));clearPendingRoundActions();clearRematch();clearCeasefireProposal();roundId++;handoffOutstanding=null;handoffCandidatePeerId='';snapshotGuard.reset();chosenMap=map;peerCheckpoints.clear();peerSnapshotCounts.clear();peerSnapshotHashHistory.clear();peerSnapshotHashReportAt.clear();peerResyncPending.clear();peerReady.clear();pendingStart=null;authorityCheckpoint=null;paused=false;matchmakingAiGame=false;const preservedRecordConsent=matchRecordConsent;beginMatch(count,aiTeams);if(preservedRecordConsent)matchRecordConsent=preservedRecordConsent;game!.setFaction(playerTeam,chosen);game!.setPlayerName(playerTeam,playerNickname());originalHumanSeats=new Set(required);for(const [peerId,team] of hostHumans){game!.setFaction(team,peerFactions.get(peerId)??'jianguo');game!.setPlayerName(team,peerNicknames.get(peerId)??`玩家 ${team+1}`);sendPeerCheckpoint(peerId,'start',true)}releaseReadyBattle();status('原班人馬已同意再戰，正在整備全新戰局。')}
function updateRematchProgress(){if(network.role!=='host'||!rematchProposal)return;const message=`等待再戰確認 ${rematchProposal.votes.size}/${rematchProposal.electorate.size}`;document.getElementById('result-copy')!.textContent=message;for(const peerId of hostHumans.keys())network.send({type:'rematch-progress',proposalId:rematchProposal.id,roundId,votes:rematchProposal.votes.size,total:rematchProposal.electorate.size},peerId)}
function openHostRematchProposal(acceptedPeer?:string){if(!rematchAvailable()||network.role!=='host'||rematchProposal)return;const required=new Set([0,...hostHumans.values()]);if(originalHumanSeats.size&&[...originalHumanSeats].some(team=>!required.has(team))){clearRematch();document.getElementById('result-copy')!.textContent='原真人席位有人離線；請原玩家先重新加入，或選擇返回主畫面。空席不會自動改由 AI 參加再戰。';return}const electorate=new Map<string,Team>([['host',playerTeam],...hostHumans]);const votes=new Set<number>([playerTeam]);if(acceptedPeer){const team=hostHumans.get(acceptedPeer);if(team!==undefined)votes.add(team)}pendingRematchRequest=null;rematchPrompt.classList.add('hidden');const id=`${roundId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;const proposal:RematchProposal={id,votes,electorate,timer:0};rematchProposal=proposal;proposal.timer=window.setTimeout(()=>cancelHostRematch('再戰邀請逾時；仍可留在結算畫面重新邀請。'),30_000);for(const peerId of hostHumans.keys())network.send({type:'rematch-proposal',proposalId:id,roundId,acceptedTeams:[...votes],total:electorate.size},peerId);updateRematchProgress();if(votes.size===electorate.size)startNextRound()}
function cancelHostRematch(message:string){if(!rematchProposal)return;const id=rematchProposal.id;for(const peerId of rematchProposal.electorate.keys())if(peerId!=='host')network.send({type:'rematch-cancel',proposalId:id,roundId,message},peerId);clearRematch();document.getElementById('result-copy')!.textContent=message;status(message)}
function requestRematch(){if(!rematchAvailable()){if(online&&network.authoritative)toast('此房型目前不支援原房再戰；請返回主畫面後重新建立房間。');return}if(network.role==='host'){if(rematchProposal){cancelHostRematch('已撤回再戰提議。');return}openHostRematchProposal();return}if(network.role==='guest'){if(pendingGuestRematchId)return;const requestId=`${roundId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;if(!network.send({type:'rematch-request',requestId,roundId})){toast('再戰提議沒有送出，請確認房間連線。');return}pendingGuestRematchId=requestId;document.getElementById('result-copy')!.textContent='再戰提議已送給房主，等待回覆；你仍留在原房間。'}}
function acceptRematchPrompt(){if(network.role==='host'&&pendingRematchRequest){const peerId=pendingRematchRequest.peerId;openHostRematchProposal(peerId);return}if(network.role==='guest'&&pendingGuestRematchId.startsWith('proposal:')){const proposalId=pendingGuestRematchId.slice('proposal:'.length);if(!network.send({type:'rematch-vote',proposalId,roundId,yes:true})){toast('同意訊息沒有送出，請確認房間連線。');return}pendingGuestRematchId=`accepted:${proposalId}`;rematchPrompt.classList.add('hidden');document.getElementById('result-copy')!.textContent='已同意再戰，等待其他戰友確認。'}}
function declineRematchPrompt(){if(network.role==='host'&&pendingRematchRequest){const request=pendingRematchRequest;if(!network.send({type:'rematch-cancel',requestId:request.id,roundId,message:'房主婉拒再戰；戰局與房間仍保留。'},request.peerId)){toast('婉拒通知沒有送出；請確認房間連線後重試。');return}clearRematch();document.getElementById('result-copy')!.textContent='已婉拒再戰；仍可在結算畫面重新提議。';return}if(network.role==='guest'&&pendingGuestRematchId.startsWith('proposal:')){if(!network.send({type:'rematch-vote',proposalId:pendingGuestRematchId.slice('proposal:'.length),roundId,yes:false})){toast('婉拒訊息沒有送出；請確認房間連線後重試。');return}pendingGuestRematchId='';rematchPrompt.classList.add('hidden');document.getElementById('result-copy')!.textContent='已婉拒再戰；你仍留在原房間。'}}
// ---- 26 項「多人一致停戰」：提議／投票／撤回／啟動（P2P 房主為權威端）----
function ceasefireAvailable(){return Boolean(online&&started&&game&&!replayMode&&!battleHolding&&game.winner===null&&!game.draw)}
function ceasefireElectorate():Team[]{return [playerTeam,...hostHumans.values()].sort((a,b)=>a-b) as Team[]}
function ceasefireProposalId(){return `${roundId}-${Date.now()}-${Math.random().toString(36).slice(2)}`}
function setCeasefireCopy(message:string,actions=false){document.getElementById('ceasefire-copy')!.textContent=message;document.getElementById('ceasefire-accept')!.classList.toggle('hidden',!actions);document.getElementById('ceasefire-decline')!.classList.toggle('hidden',!actions);ceasefirePrompt.classList.toggle('hidden',!actions)}
function clearCeasefireProposal(){if(ceasefireProposalTimer)window.clearTimeout(ceasefireProposalTimer);ceasefireProposalTimer=0;ceasefireProposal=null;pendingCeasefireRequest=null;pendingGuestCeasefireId='';ceasefireProgressMessage='';ceasefirePrompt.classList.add('hidden');updateCeasefireControls()}
let lastCeasefireBannerSeconds=-1
function updateCeasefireBanner(){const banner=document.getElementById('ceasefire-banner');if(!banner)return;if(!game||!game.isCeasefireActive()){if(lastCeasefireBannerSeconds!==-1){banner.classList.add('hidden');lastCeasefireBannerSeconds=-1}return}const state=game.ceasefireState()!,remaining=game.ceasefireRemainingSeconds();if(remaining!==lastCeasefireBannerSeconds){lastCeasefireBannerSeconds=remaining;banner.querySelector('span')!.textContent=ceasefireActiveCopy(state.durationSeconds,remaining)}banner.classList.remove('hidden')}
function updateCeasefireControls(){const controls=document.getElementById('ceasefire-controls');if(!controls)return;if(game&&(game.winner!==null||game.draw)&&ceasefireProposal){clearCeasefireProposal();return}const available=ceasefireAvailable();controls.classList.toggle('hidden',!online);const button=document.getElementById('ceasefire-propose') as HTMLButtonElement|null;const statusEl=document.getElementById('ceasefire-status');if(!button||!statusEl)return;button.disabled=!available&&!ceasefireProposal&&!pendingGuestCeasefireId;const withdrawing=Boolean(ceasefireProposal&&ceasefireProposal.proposer===playerTeam||pendingGuestCeasefireId);button.textContent=withdrawing?'撤回停戰提議':'提議停戰';const active=game?.isCeasefireActive();statusEl.textContent=active?ceasefireActiveCopy(game!.ceasefireState()!.durationSeconds,game!.ceasefireRemainingSeconds()):ceasefireProposal?ceasefireProposalCopy(ceasefireProposal):ceasefireProgressMessage||(available?'停戰須全員同意才生效；期間不能造成傷害或摧毀建築，但可以移動、採集、生產與聊天。':'停戰只在多人戰局進行中可用。')}
function broadcastCeasefireProposal(){if(!ceasefireProposal)return;for(const peerId of hostHumans.keys())network.send({type:'ceasefire-proposal',proposalId:ceasefireProposal.id,roundId,proposer:ceasefireProposal.proposer,durationSeconds:ceasefireProposal.durationSeconds,votes:[...ceasefireProposal.votes],total:ceasefireProposal.electorate.length,electorate:[...ceasefireProposal.electorate]},peerId)}
function updateCeasefireProgress(){if(network.role!=='host'||!ceasefireProposal)return;ceasefireProgressMessage=ceasefireProposalCopy(ceasefireProposal);for(const peerId of hostHumans.keys())network.send({type:'ceasefire-progress',proposalId:ceasefireProposal.id,roundId,votes:ceasefireProposal.votes.length,total:ceasefireProposal.electorate.length},peerId);updateCeasefireControls()}
function cancelHostCeasefire(message:string){if(!ceasefireProposal)return;const id=ceasefireProposal.id;for(const peerId of hostHumans.keys())network.send({type:'ceasefire-cancel',proposalId:id,roundId,message},peerId);clearCeasefireProposal();status(message);toast(message)}
function activateHostCeasefire(){if(!ceasefireProposal||!game)return;const proposal=ceasefireProposal;if(!game.startCeasefire(proposal.proposer,proposal.durationSeconds)){clearCeasefireProposal();return}const state=game.ceasefireState()!;for(const peerId of hostHumans.keys())network.send({type:'ceasefire-started',proposalId:proposal.id,roundId,proposer:proposal.proposer,durationSeconds:proposal.durationSeconds,startTick:state.startTick,endTick:state.endTick},peerId);clearCeasefireProposal();toast(ceasefireActiveCopy(proposal.durationSeconds,proposal.durationSeconds));updateCeasefireBanner()}
// 房主開案：房主即同意（房主是提議者，或已在提示中接受客端提議）。2 人局房主一點頭即全員一致，直接啟動。
function openHostCeasefireProposal(proposer:Team,durationSeconds:CeasefireDuration,electorate:Team[]):boolean{if(!ceasefireAvailable()||ceasefireProposal||game?.isCeasefireActive())return false;const made=createCeasefireProposal({id:ceasefireProposalId(),roundId,proposer,durationSeconds,electorate});if(!made.ok){toast(made.message);return false}ceasefireProposal=made.proposal;ceasefireProposalTimer=window.setTimeout(()=>cancelHostCeasefire('停戰提議逾時；戰局繼續。'),CEASEFIRE_PROPOSAL_TIMEOUT_MS);const result=voteCeasefire(ceasefireProposal,playerTeam,true);broadcastCeasefireProposal();if(result.status==='unanimous'){activateHostCeasefire();return true}updateCeasefireProgress();return true}
function withdrawCeasefire(){if(network.role==='host'&&ceasefireProposal){cancelHostCeasefire('已撤回停戰提議；戰局繼續。');return}if(!pendingGuestCeasefireId)return;const proposalId=pendingGuestCeasefireId.split(':').slice(1).join(':');if(network.authoritative){if(network.send({type:'ceasefire-withdraw',proposalId,roundId})){pendingGuestCeasefireId='';toast('已撤回停戰提議；戰局繼續。')}else toast('撤回訊息沒有送出，請確認連線。')}else if(network.send({type:'ceasefire-withdraw',proposalId,roundId})){pendingGuestCeasefireId='';ceasefirePrompt.classList.add('hidden');toast('已撤回停戰提議；戰局繼續。')}else toast('撤回訊息沒有送出，請確認房間連線。')}
function proposeCeasefire(){if(!ceasefireAvailable()){toast('停戰提議只在多人戰局進行中可用。');return}if(ceasefireProposal&&ceasefireProposal.proposer===playerTeam){withdrawCeasefire();return}if(pendingGuestCeasefireId){withdrawCeasefire();return}if(network.role==='host'&&pendingCeasefireRequest){toast('有其他玩家的停戰提議待你回覆，請先在提示中決定。');return}if(game?.isCeasefireActive()){toast('停戰進行中。');return}const durationSeconds=ceasefireDurationSeconds;if(network.authoritative){const id=ceasefireProposalId();if(!network.send({type:'ceasefire-propose',proposalId:id,roundId,durationSeconds})){toast('停戰提議沒有送出，請確認連線。');return}pendingGuestCeasefireId=`request:${id}`;toast('停戰提議已送出，等待其他玩家確認。');updateCeasefireControls();return}if(network.role==='host'){openHostCeasefireProposal(playerTeam,durationSeconds,ceasefireElectorate());return}const id=ceasefireProposalId();if(!network.send({type:'ceasefire-propose',proposalId:id,roundId,durationSeconds})){toast('停戰提議沒有送出，請確認房間連線。');return}pendingGuestCeasefireId=`request:${id}`;toast('停戰提議已送給房主，等待回覆。');updateCeasefireControls()}
function acceptCeasefirePrompt(){if(network.role==='host'&&pendingCeasefireRequest){const request=pendingCeasefireRequest;pendingCeasefireRequest=null;ceasefirePrompt.classList.add('hidden');openHostCeasefireProposal(request.team,request.durationSeconds,ceasefireElectorate());return}if(pendingGuestCeasefireId.startsWith('proposal:')){const proposalId=pendingGuestCeasefireId.slice('proposal:'.length);if(!network.send({type:'ceasefire-vote',proposalId,roundId,yes:true})){toast('同意訊息沒有送出，請確認房間連線。');return}pendingGuestCeasefireId=`accepted:${proposalId}`;ceasefirePrompt.classList.add('hidden');ceasefireProgressMessage='已同意停戰，等待其他玩家確認。';updateCeasefireControls()}}
function declineCeasefirePrompt(){if(network.role==='host'&&pendingCeasefireRequest){const request=pendingCeasefireRequest;if(!network.send({type:'ceasefire-cancel',proposalId:request.id,roundId,message:'房主婉拒停戰；戰局繼續。'},request.peerId)){toast('婉拒通知沒有送出；請確認房間連線後重試。');return}pendingCeasefireRequest=null;ceasefirePrompt.classList.add('hidden');toast('已婉拒停戰；戰局繼續。');return}if(pendingGuestCeasefireId.startsWith('proposal:')){const proposalId=pendingGuestCeasefireId.slice('proposal:'.length);if(!network.send({type:'ceasefire-vote',proposalId,roundId,yes:false})){toast('婉拒訊息沒有送出，請確認房間連線。');return}pendingGuestCeasefireId='';ceasefirePrompt.classList.add('hidden');toast('已婉拒停戰；戰局繼續。')}}
// 客端／權威客戶端共用的停戰封包處理（P2P 客端走 else-if 鏈，權威客戶端走專屬分支）。
function handleCeasefirePacket(p:Record<string,unknown>):boolean{
  if(p.type==='ceasefire-proposal'&&p.roundId===roundId&&typeof p.proposalId==='string'&&ceasefireAvailable()){
    const durationSeconds=normalizeCeasefireDuration(p.durationSeconds),proposer=Number(p.proposer) as Team
    const votes=Array.isArray(p.votes)?p.votes.filter((team):team is number=>Number.isInteger(team)):[];const total=Number(p.total)||2
    if(proposer===playerTeam){pendingGuestCeasefireId=`accepted:${p.proposalId}`;ceasefirePrompt.classList.add('hidden');ceasefireProgressMessage=`你提議停戰 ${durationSeconds} 秒，等待確認 ${votes.length}/${total}。`;updateCeasefireControls()}
    else{pendingGuestCeasefireId=`proposal:${p.proposalId}`;setCeasefireCopy(`${game?.playerNames[proposer]??`玩家 ${proposer+1}`} 提議停戰 ${durationSeconds} 秒（${votes.length}/${total} 已同意）。全員同意後才生效；期間不能造成傷害或摧毀建築，但可以移動、採集、生產與聊天。`,true)}
    return true
  }
  if(p.type==='ceasefire-progress'&&p.roundId===roundId&&typeof p.proposalId==='string'){
    ceasefireProgressMessage=`等待停戰確認 ${Number(p.votes)||0}/${Number(p.total)||2}`;updateCeasefireControls();return true
  }
  if(p.type==='ceasefire-cancel'&&p.roundId===roundId&&typeof p.proposalId==='string'&&(pendingGuestCeasefireId===`proposal:${p.proposalId}`||pendingGuestCeasefireId===`accepted:${p.proposalId}`||pendingGuestCeasefireId===`request:${p.proposalId}`)){
    const message=String(p.message||'停戰提議已取消；戰局繼續。');clearCeasefireProposal();toast(message);return true
  }
  if(p.type==='ceasefire-started'&&p.roundId===roundId&&typeof p.proposalId==='string'){
    clearCeasefireProposal();const durationSeconds=normalizeCeasefireDuration(p.durationSeconds);toast(ceasefireActiveCopy(durationSeconds,durationSeconds));updateCeasefireBanner();return true
  }
  return false
}
const readyButton=document.getElementById('ready-online') as HTMLButtonElement
const startOnlineButton=document.getElementById('start-online') as HTMLButtonElement
const publicInvitePanel=document.getElementById('public-invites')
const siteViewCount=document.querySelector('.site-view-count')
if(publicInvitePanel&&siteViewCount)siteViewCount.after(publicInvitePanel)
function peerLobby():V2LobbyPlayer[]{return Array.from({length:network.capacity},(_,team)=>{const peer=[...hostHumans].find(([,seat])=>seat===team)?.[0];return{team,connected:team===0||peer!==undefined,ready:team===0?localReady:peerReady.get(peer??'')??false,faction:team===0?chosen:peerFactions.get(peer??'')??'jianguo',nickname:team===0?playerNickname():peerNicknames.get(peer??'')??`玩家 ${team+1}`,latency:lobbyLatencies.get(team)??null,inConversation:peer===undefined?false:peerConversation.get(peer)??false}})}
function renderRoomRoster(){
  roomRoster.replaceChildren()
  const seats=Array.from({length:network.capacity},(_,team)=>lobbyPlayers.find(player=>player.team===team)??{team,connected:false,ready:false,faction:'jianguo',latency:null})
  for(const player of seats){
    const seat=document.createElement('div');seat.className=`lobby-seat${player.connected?' connected':''}${player.ready?' ready':''}`;seat.dataset.seat=String(player.team+1);seat.setAttribute('role','listitem')
    const mode=teamMode as V2LobbyMode
    const side=mode==='2v2'?(player.team===0||player.team===3?1:2):mode==='3v3'?(player.team<3?1:2):mode==='4v4'?(player.team<4?1:2):player.team+1
    const teamName=mode==='ffa'?`第 ${side} 隊`:`${side===1?'甲':'乙'}隊`
    const factionName=FACTIONS[player.faction as Faction]?.name??'未選勢力'
    const readiness=!player.connected?'空席 · AI 接手':player.inConversation?'洽談中 · 尚未接受應戰':player.ready?'已準備':'等待準備'
    const measuredLatency=lobbyLatencies.get(player.team)??player.latency
    const latency=player.connected&&typeof measuredLatency==='number'&&Number.isFinite(measuredLatency)?`${Math.round(measuredLatency)} ms`:'測量中'
    for(const value of [`${player.nickname??(player.team===0?'房主':'玩家 '+(player.team+1))} · ${teamName}`,factionName,readiness,latency]){const cell=document.createElement('span');cell.textContent=value;seat.append(cell)}
    if(network.role==='host'&&!network.authoritative&&!started&&player.connected&&player.team!==0){const kick=document.createElement('button');kick.type='button';kick.className='lobby-kick';kick.textContent='踢出';kick.setAttribute('aria-label',`踢出${player.nickname??`玩家 ${player.team+1}`}`);kick.addEventListener('click',()=>{if(network.kickPeer(`p${player.team}`))toast(`已將${player.nickname??`玩家 ${player.team+1}`}移出房間；此房間內無法再次加入`) });seat.append(kick)}
    roomRoster.append(seat)
  }
}
let lobbyFlowWasActive=false
function renderLobbyControls(){
  updateLobbyStage()
  const lobbyActive=online&&!started&&roomReady
  const enteredLobby=lobbyActive&&!lobbyFlowWasActive
  lobbyFlowWasActive=lobbyActive
  const canShow=lobbyActive&&(network.role==='host'||network.connectedCount>0)
  const canPrepareWhileConnecting=lobbyActive&&!network.authoritative&&network.role==='guest'
  roomShareFlow.classList.toggle('hidden',!lobbyActive)
  const roomShareLabel=roomShareFlow.querySelector('span');if(roomShareLabel)roomShareLabel.textContent=network.role==='host'?'步驟 2 · 分享房號並整備房間':'步驟 2 · 已加入房間，確認席位後準備開戰'
  document.getElementById('room-share-code')!.textContent=network.code||''
  for(const id of ['copy-room-code','copy-room-link','share-room-link','room-link-preview','publish-invite','play-ai-while-waiting']){const control=document.getElementById(id);control?.classList.toggle('hidden',network.role!=='host')}
  const inviteNameLabel=document.getElementById('invite-nickname')?.closest('label');inviteNameLabel?.classList.toggle('hidden',network.role!=='host')
  document.getElementById('public-invites')?.classList.toggle('hidden',lobbyActive)
  if(lobbyActive&&network.role==='guest')document.getElementById('join-room-panel')?.classList.add('hidden')
  readyButton.classList.toggle('hidden',!canShow&&!canPrepareWhileConnecting)
  startOnlineButton.classList.toggle('hidden',!online||started||network.role!=='host'||!roomReady)
  roomRoster.classList.toggle('hidden',!canShow)
  nuclearEraToggle.disabled=online&&network.role==='guest'
  chatDock.classList.toggle('hidden',!online||!roomReady)
  chatDock.classList.toggle('in-match',started)
  chatDock.classList.toggle('in-lobby',lobbyActive&&!started)
  document.querySelector<HTMLElement>('#chat-panel .chat-heading')!.textContent=publicInviteConversationActive?'公開邀請洽談 · 先聊聊，再決定是否應戰':'房間文字聊天'
  if(lobbyActive)document.querySelector('.network-panel')?.append(chatDock)
  else if(started)document.getElementById('game-root')?.append(chatDock)
  if(enteredLobby)requestAnimationFrame(()=>roomShareFlow.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'}))
  if(!preJoinPanel.classList.contains('hidden'))placePreJoinPanel()
  if(!online||started)return
  readyButton.textContent=publicInviteConversationActive?(localReady?'已接受邀請 · 取消準備':'接受邀請並準備'):localReady?'取消準備':'準備開戰'
  if(!canShow){status(publicInviteConversationActive?'邀請洽談中：你尚未接受應戰；可先聊天，完成後按「接受邀請並準備」。':`已加入房間 ${network.code}，正在建立直連；可先按「準備開戰」`);return}
  const active=lobbyPlayers.filter(player=>player.connected)
  const ready=active.filter(player=>player.ready).length
  const host=network.role==='host'&&(network.authoritative?network.team===0:true)
  startOnlineButton.disabled=!host||active.length===0||ready!==active.length
  startOnlineButton.textContent=`開始多人戰局（已準備 ${ready}/${active.length}）`
  const connected=lobbyPlayers.filter(player=>player.connected).length
  renderRoomRoster()
  const notReadyNames=lobbyPlayers.filter(player=>player.connected&&!player.ready).map(player=>player.nickname??`玩家 ${player.team+1}`)
  const lobbyStatus=`房間代碼：${network.code} · 核能時代規則${nuclearEraEnabled?'開啟':'關閉'} · 真人 ${connected}/${network.capacity} · ${ready}/${connected} 人已準備${connected<network.capacity?' · 空席由 AI 接手':''}${publicInviteConversationActive&&!localReady?' · 邀請洽談中，尚未接受應戰':''}`
  status(ready<connected?`${lobbyStatus} · 尚未準備：${notReadyNames.join('、')}`:lobbyStatus)
}
function broadcastPeerLobby(target?:string){
  if(network.authoritative||network.role!=='host'||started)return
  lobbyPlayers=peerLobby();renderLobbyControls()
  for(const peerId of hostHumans.keys())if(!target||target===peerId)network.send({type:'lobby',capacity:network.capacity,mode:teamMode,nuclearEraEnabled,players:lobbyPlayers},peerId)
}
function setLocalReady(){
  localReady=!localReady
  if(network.authoritative||network.role==='guest')network.send({type:'ready',ready:localReady})
  // v1.813（A-22）：接受邀請（按下準備）＝結束洽談狀態，取消準備＝回到洽談中。
  if(publicInviteConversationActive&&network.role==='guest')network.send({type:'conversation',active:!localReady})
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
  const activeFactions=[...new Set<Faction>([chosen,'jianguo',...peerFactions.values()])]
  if(!await ensureImmediateFactionArt(activeFactions)||!await ensureEarlySeaAirArtLoaded())return
  if(started||!lobbyPlayers.some(player=>player.connected)||lobbyPlayers.some(player=>player.connected&&!player.ready))return
  if(network.authoritative){network.send({type:'start',map:chosenMap,mode:teamMode,nuclearEraEnabled});status('已送出開戰指令，正在初始化權威戰局');return}
  network.lockRoom()
  const aiTeams=Array.from({length:roomCapacity-1},(_,i)=>i+1).filter(team=>![...hostHumans.values()].includes(team as Team)) as Team[]
  roundId=0;originalHumanSeats=new Set([0,...hostHumans.values()])
  beginMatch(roomCapacity,aiTeams)
  hostHumans.forEach((team,peerId)=>{game!.setFaction(team,peerFactions.get(peerId)??chosen);sendPeerCheckpoint(peerId,'start',true)})
  releaseReadyBattle()
  status('各軍正在整備，全員就緒後才會開戰。')
}
startOnlineButton.addEventListener('click',launchOnline)
network.onLobby=(players,mode,nuclearRule)=>{lobbyPlayers=players;if(network.authoritative&&network.role==='host')for(const player of players){const peerId=`p${player.team}`;if(player.team!==network.team&&hostHumans.has(peerId)){if(typeof player.nickname==='string')peerNicknames.set(peerId,player.nickname.trim().slice(0,16));if(player.faction in FACTIONS)peerFactions.set(peerId,player.faction as Faction)}}if(!document.getElementById('chat-panel')!.classList.contains('hidden'))refreshChatRecipients();if(mode)teamMode=mode;if(typeof nuclearRule==='boolean'){nuclearEraEnabled=nuclearRule;nuclearEraToggle.checked=nuclearRule;updateNuclearEraHelp(nuclearRule);refreshOpeningChoice()}if(network.authoritative){const own=players.find(player=>player.team===network.team);if(own)localReady=own.ready}renderLobbyControls()}
const tutorialSteps=[
  ['選取拓荒者',touchControls?'目標：選取一名拓荒者。點擊基地附近的拓荒者；本局敵軍不會主動攻擊。':'目標：選取一名拓荒者。在基地附近左鍵點擊拓荒者；本局敵軍不會主動攻擊。','目標完成：你已選取拓荒者。'],
  ['下達採集指令',touchControls?'目標：讓拓荒者採集食物或木材。保持選取並點擊附近資源，資源會運回主城。':'目標：讓拓荒者採集食物或木材。保持選取並右鍵點擊附近資源，資源會運回主城。','目標完成：拓荒者已接到採集命令。'],
  ['建造民居','目標：完成 1 間民居，提升人口上限後再訓練小隊。打開「建造」分頁，選擇民居，再點擊主城附近空地；工地會逐步成形，請等它完工。','目標完成：民居已完工，人口上限提高；現在可以訓練小隊。'],
  ['訓練第一支小隊','目標：先訓練 3 名步兵；等三名都出兵後，再派出第一支小隊。不要讓單兵先深入。','目標完成：3 名步兵已出兵；現在可集結小隊下達第一個攻擊命令。'],
  ['下達攻擊移動',touchControls?'目標：雙擊一名步兵全選畫面內步兵，按「指定攻擊移動」，再點擊畫面置中的敵方主城（練習目標）。正式對戰建議至少集結 3 名步兵再派出；攻擊移動會沿路接戰。':'目標：雙擊一名步兵全選畫面內步兵，按「指定攻擊移動」，再右鍵點擊畫面置中的敵方主城（練習目標）。正式對戰建議至少集結 3 名步兵再派出；攻擊移動會沿路接戰。','目標完成：至少 3 名步兵已接到攻擊移動命令。'],
  ['摧毀練習目標','目標：摧毀附近的練習主城，看到勝利畫面。正式對戰的勝利條件也是摧毀敵方聯盟主城。','目標完成：練習主城已摧毀！正式戰局中，先建立經濟與軍隊，再摧毀敵方聯盟主城。'],
  ['人口上限','看頂部「人口」數字。每棟完工民居提高 8 人上限；訓練佇列也會預留人口。快到上限時先補民居，避免部隊無法加入訓練。','已了解：民居要完工才增加上限，預留人口也會占用空間。'],
  ['升級時代','選取主城，打開「時代」分頁，查看下一時代的資源需求並開始升級。升級需要時間；新時代會解鎖後續建築、科技與兵種。','已了解：先備妥資源，再從主城「時代」分頁升級。'],
  ['兵種相剋',`相剋示範：步兵打騎兵為 ${COUNTERS.infantry.cavalry!.toFixed(2)} 倍傷害；弓箭手打步兵為 ${COUNTERS.archer.infantry!.toFixed(2)} 倍；騎兵打弓箭手為 ${COUNTERS.cavalry.archer!.toFixed(2)} 倍。火炮打建築為 ${COUNTERS.cannon.hq!.toFixed(2)} 倍。偵察敵軍後，按兵種搭配出兵。`,'已了解：依敵軍種類選兵，不要只堆同一種部隊。'],
  ['海運登島','運輸船最多載 4 名陸軍。選取陸軍後右鍵友方運輸船登船；再把船開到安全海岸附近下令卸載，登島後再派陸軍攻擊。','已了解：先登船、把船帶到海岸、卸載後再下達陸軍命令。'],
  ['防空與避難','敵機來襲時看空襲警報。防空砲車與截擊機能有效對付空軍；拓荒者可進入完工防空洞避難。看見核警報時，優先派截擊機攔截 B-2。正式對戰目標：摧毀敵方聯盟主城；接著可開始一場容易 AI 練習。','已了解：防空部隊負責攔截，拓荒者可進防空洞避難。']
]
function tutorialLessonReady(){return tutorialStepDone||tutorialIndex>=6&&tutorialIndex<=10}
function renderTutorial(){const step=tutorialSteps[tutorialIndex],ready=tutorialLessonReady(),referenceLesson=tutorialIndex>=6&&tutorialIndex<=10,overlay=document.getElementById('tutorial-overlay')!;overlay.classList.toggle('tutorial-reference',referenceLesson);document.getElementById('tutorial-progress')!.textContent=`實戰教學 ${tutorialIndex+1} / ${tutorialSteps.length}${ready&&!referenceLesson?' · 已完成':''}`;document.getElementById('tutorial-title')!.textContent=step[0];document.getElementById('tutorial-copy')!.textContent=referenceLesson?step[1]:ready?step[2]:step[1];(document.getElementById('tutorial-back') as HTMLButtonElement).disabled=tutorialIndex===0;(document.getElementById('tutorial-next') as HTMLButtonElement).disabled=!ready;document.getElementById('tutorial-next')!.textContent=tutorialIndex===tutorialSteps.length-1?'完成教學':'下一步';document.getElementById('tutorial-easy-practice')!.classList.toggle('hidden',tutorialIndex!==tutorialSteps.length-1);const attackMove=document.getElementById('tutorial-attack-move') as HTMLButtonElement;attackMove.classList.toggle('hidden',tutorialIndex!==4||ready);attackMove.disabled=ready;attackMove.setAttribute('aria-pressed',String(tutorialAttackMovePending));attackMove.textContent=tutorialAttackMovePending?(touchControls?'點擊練習主城下令':'右鍵點練習主城下令'):'指定攻擊移動'}
function focusTutorialStep(index:number){if(!game)return;if(index===1){const worker=game.units.find(unit=>unit.team===0&&unit.type==='worker'&&game!.selected.has(unit.id)),node=game.nodes.filter(value=>value.type==='food'||value.type==='wood').sort((a,b)=>Math.hypot(a.x-(worker?.x??0),a.y-(worker?.y??0))-Math.hypot(b.x-(worker?.x??0),b.y-(worker?.y??0)))[0];if(node)renderer.center(node.x,node.y)}else if(index===2){const hq=game.buildings.find(building=>building.team===0&&building.type==='hq');if(hq)renderer.center(hq.x,hq.y)}else if(index===4){const target=game.buildings.find(building=>building.team===1&&building.type==='hq');if(target)renderer.center(target.x,target.y)}}
function closeTutorial(){tutorialActive=false;tutorialAttackMovePending=false;const overlay=document.getElementById('tutorial-overlay')!;overlay.classList.add('hidden');overlay.classList.remove('tutorial-practice');revealBattleResultIfReady()}
document.getElementById('tutorial-start')!.addEventListener('click',async()=>{if(!artLoaded)artLoading.classList.remove('hidden');if(!await artPreload||!await ensureEarlySeaAirArtLoaded())return;network.close();online=false;started=false;playerTeam=0;tutorialActive=true;tutorialIndex=0;tutorialStepDone=false;tutorialAttackMovePending=false;beginMatch(2,[]);if(game){const home=game.buildings.find(building=>building.team===0&&building.type==="hq"),target=game.buildings.find(building=>building.team===1&&building.type==="hq");if(home&&target){target.x=home.x+(home.x<WORLD.width/2?640:-640);target.y=home.y;target.hp=1}}tutorialInitialInfantry=game?.units.filter(unit=>unit.team===0&&unit.type==='infantry').length??0;const overlay=document.getElementById('tutorial-overlay')!;overlay.classList.add('tutorial-practice');renderTutorial();overlay.classList.remove('hidden')})
document.getElementById('tutorial-back')!.addEventListener('click',()=>{if(tutorialIndex>0){tutorialIndex--;tutorialStepDone=false;tutorialAttackMovePending=false;renderTutorial()}})
document.getElementById('tutorial-attack-move')!.addEventListener('click',()=>{if(tutorialIndex!==4||tutorialStepDone)return;tutorialAttackMovePending=!tutorialAttackMovePending;renderTutorial()})
document.getElementById('tutorial-next')!.addEventListener('click',()=>{if(!tutorialLessonReady())return;if(tutorialIndex<tutorialSteps.length-1){tutorialIndex++;tutorialStepDone=false;tutorialAttackMovePending=false;focusTutorialStep(tutorialIndex);renderTutorial()}else closeTutorial()})
document.getElementById('tutorial-easy-practice')!.addEventListener('click',()=>{(document.getElementById('match-size') as HTMLSelectElement).value='2';(document.getElementById('ai-difficulty') as HTMLSelectElement).value='easy';matchSize=2;aiDifficulty='easy';closeTutorial();start()})
document.getElementById('tutorial-close')!.addEventListener('click',closeTutorial)
type PlayerActionResult=(ok:boolean,message:string)=>void
const pendingActionCallbacks=new Map<string,PlayerActionResult>()
function finishAction(requestId:string,ok:boolean,message:string){const timer=pendingActionTimers.get(requestId);if(timer)clearTimeout(timer);pendingActionTimers.delete(requestId);pendingActionLabels.delete(requestId);const callback=pendingActionCallbacks.get(requestId);pendingActionCallbacks.delete(requestId);const copy=message|| (ok?'命令已執行':'操作未成功，請檢查資源與條件');toast(copy);callback?.(ok,copy)}
function sendPlayerAction(action:Record<string,unknown>,onResult?:PlayerActionResult){const requestId=`${Date.now()}-${++actionSequence}`,label=actionLabel(action),sent=network.send({type:'action',action,requestId,roundId});if(!sent){const message='命令沒有送出：目前未連線，請檢查房間狀態';toast(message);onResult?.(false,message);return}pendingActionLabels.set(requestId,label);if(onResult)pendingActionCallbacks.set(requestId,onResult);const timer=window.setTimeout(()=>finishAction(requestId,false,`${label}沒有收到房主回覆，請確認房主仍在遊戲中。`),5000);pendingActionTimers.set(requestId,timer);toast(`${label}已送出，等待房主確認`)}
function act(action:Record<string,unknown>,onResult?:PlayerActionResult){if(!game||battleHolding){onResult?.(false,battleHolding?'等待全軍就緒期間無法操作':'目前沒有可操作的戰局');return}if(pendingCheckpointResync&&(network.authoritative||network.role==='guest')){const message='多人戰局正在同步完整快照，請稍候再下令。';toast(message);onResult?.(false,message);return}// 26 項：停戰期間拆除命令直接擋下並說明（傷害本身也由模擬層擋下）。
if(action.kind==='command'&&action.mode==='demolish'&&game.isCeasefireActive()){const message='停戰期間不能拆除建築。';toast(message);onResult?.(false,message);return}if(online&&!matchmakingAiGame&&(network.authoritative||network.role==='guest'))sendPlayerAction(action,onResult);else if(online&&!matchmakingAiGame&&network.role==='host')onResult?.(false,'房主戰局目前無法送出遠端命令');else if(action.kind==='command')game.command(Number(action.x),Number(action.y),playerTeam,action.ids as number[],action.mode==='attack-move'?'attack-move':action.mode==='patrol'?'patrol':action.mode==='guard'?'guard':action.mode==='rally'?'rally':action.mode==='behavior-attack'?'behavior-attack':action.mode==='behavior-defense'?'behavior-defense':action.mode==='demolish'?'demolish':action.mode==='takeoff'?'takeoff':action.mode==='nuclear-strike'?'nuclear-strike':'move');else if(action.kind==='train')game.train(action.unit as UnitType,playerTeam,Number.isInteger(action.producerId)?Number(action.producerId):undefined);else if(action.kind==='cancel-training')game.cancelTraining(Number(action.producerId),Number(action.queueIndex),playerTeam);else if(action.kind==='advance')game.advance(playerTeam);else if(action.kind==='research')game.research(action.tech as TechId,playerTeam);else if(action.kind==='cancel-research')game.cancelResearch(playerTeam);else if(action.kind==='manufacture-nuclear-bomb')game.manufactureNuclearBomb(playerTeam);else if(action.kind==='cancel-nuclear-bomb')game.cancelNuclearBomb(playerTeam);else if(action.kind==='cancel-b2-reload')game.cancelB2Reload(Number(action.unitId),playerTeam);else if(action.kind==='trade')game.trade(action.deal as TradeDeal,playerTeam);else if(action.kind==='build')game.build(action.building as BuildingType,Number(action.x),Number(action.y),playerTeam,action.ids as number[]);else if(action.kind==='cancel-construction')game.cancelConstruction(Number(action.buildingId),playerTeam);else if(action.kind==='shelter'&&Number.isInteger(action.buildingId)){if(action.enter)game.shelterWorkers(Number(action.buildingId),action.ids as number[],playerTeam);else game.evacuateShelter(Number(action.buildingId),playerTeam)}}
document.querySelector<HTMLButtonElement>('[data-demolish-mode]')!.addEventListener('click',()=>{if(!game)return;if(game.isCeasefireActive()){toast('停戰期間不能拆除建築。');return}const units=game.units.filter(unit=>game!.selected.has(unit.id)&&unit.team===playerTeam&&unit.type!=='transport');if(!units.length){toast('請先選取拓荒者或作戰部隊，再選擇拆除目標');return}demolishCommandPending=true;patrolCommandPending=false;guardCommandPending=false;toast('拆除模式已開啟：右鍵點選一座己方建築；主城不能拆除')})
document.querySelectorAll<HTMLButtonElement>('[data-behavior]').forEach(button=>button.addEventListener('click',()=>{if(!game)return;const units=game.units.filter(unit=>game!.selected.has(unit.id)&&unit.team===playerTeam&&unit.type!=='worker'&&unit.type!=='transport');if(!units.length){toast('請先選取作戰部隊');return}const behavior=button.dataset.behavior;if(behavior==='patrol'){patrolCommandPending=true;guardCommandPending=false;toast('巡邏模式：右鍵指定路線終點');return}const point=units.reduce((sum,unit)=>({x:sum.x+unit.x/units.length,y:sum.y+unit.y/units.length}),{x:0,y:0}),wasDemolishing=units.some(unit=>unit.demolishTarget);const mode=behavior==='defense'?'behavior-defense':'behavior-attack';act({kind:'command',x:point.x,y:point.y,ids:units.map(unit=>unit.id),mode});toast(wasDemolishing?`已取消拆除；已切換${behavior==='defense'?'防禦':'攻擊'}模式`:`已切換${behavior==='defense'?'防禦':'攻擊'}模式`);updateHud()}))
network.onStatus=message=>{status(message);if(roomReady&&online&&network.role==='guest'&&(message.includes('戰局已開始')||message.includes('房主已將你移出'))){publicInviteConversationPending=false;publicInviteConversationActive=false;joinSequence++;updateJoinRequest(message,false);online=false;roomReady=false;localReady=false;readyButton.classList.add('hidden');roomRoster.classList.add('hidden');chatDock.classList.add('hidden');toast(message);network.close()}}
network.onHandoffAck=ack=>{
  handoffTrace(ack.type==='handoff-position-accepted'?'position-accepted':'ready-accepted',{roundId:ack.roundId,tick:ack.tick,leaderEpoch:ack.leaderEpoch,hash:ack.hash,details:ack.successorPeerId?{successorPeerId:ack.successorPeerId}:ack.peerId?{peerId:ack.peerId}:{}})
  if(ack.type==='handoff-ready-accepted'&&network.role==='host'&&handoffOutstanding&&ack.peerId===handoffOutstanding.peerId&&ack.roundId===handoffOutstanding.roundId&&ack.leaderEpoch===handoffOutstanding.leaderEpoch&&ack.hash===handoffOutstanding.hash&&Math.abs(ack.tick-handoffOutstanding.tick)<=40){handoffOutstanding=null;handoffCandidateStartedAt=Date.now();if(handoffRefreshPending){handoffRefreshPending=false;sendHandoffCheckpoint(Date.now(),'guest-action')}}
}
network.onTransportPacketFailure=(peerId,failures)=>{const reason=failures.map(failure=>failure.reason).join(','),invalidPacket=failures.some(failure=>failure.reason==='invalid-packet'),issue=invalidPacket?'收到的多人同步封包格式無效':'收到的多人同步分片不完整';if(game&&started&&(network.authoritative||network.role==='guest')){status(`${issue}；正在向${network.authoritative?'權威伺服器':'房主'}要求完整快照。`);requestCheckpointResync(`transport-fragment-${reason}`,game.tick,game.stateHash());return}status(`多人同步傳輸失敗（${peerId}：${reason}）；${invalidPacket?'封包格式無效':'分片未完整交付'}。`)}
network.onPeerJoinNotice=message=>{if(network.role==='host'&&roomReady&&!started)status(message)}
// v1.813（A-22）：加入前洽談的事件處理。訪客在佔席位之前先聊，房主在同一面板回覆。
network.onPreJoinChat=event=>{
  if(event.kind==='opened'){
    if(preJoinOpenPending===0||event.code.toUpperCase()!==preJoinInviteCode.toUpperCase())return
    preJoinState=preJoinChatOpened(createPreJoinChatState(),{role:'visitor',code:event.code,visitorId:event.visitorId,peerNickname:preJoinInviteNickname,now:Date.now()})
    resetPreJoinModeration()
    preJoinLog().replaceChildren()
    document.getElementById('prejoin-chat-heading')!.textContent=`公開邀請洽談 · ${sanitizePreJoinNickname(preJoinInviteNickname)}`
    setPreJoinStatus(`正在與 ${sanitizePreJoinNickname(preJoinInviteNickname)} 洽談；聊完可按「接受邀請並加入」，或離開洽談。`)
    document.getElementById('prejoin-chat-accept')!.classList.remove('hidden')
    document.getElementById('prejoin-chat-leave')!.classList.remove('hidden')
    document.getElementById('prejoin-chat-leave')!.textContent='離開洽談'
    document.getElementById('prejoin-chat-end')!.classList.add('hidden')
    setPreJoinInputEnabled(true)
    showPreJoinPanel(true)
    addPreJoinSystem('已連上洽談；對方還沒看到你的席位，接受後才會加入房間。')
    resetPreJoinTimeout()
    return
  }
  if(event.kind==='message'){
    if(preJoinState.phase!=='active'||event.visitorId!==preJoinState.visitorId)return
    addPreJoinMessage(event.nickname,event.text,true)
    preJoinState=preJoinChatNoteActivity(preJoinState,Date.now())
    resetPreJoinTimeout()
    return
  }
  if(event.kind==='rate-limited'){
    if(preJoinState.phase==='active')addPreJoinSystem(`${event.message}（約 ${Math.max(1,Math.ceil(event.retryAfterMs/1000))} 秒後可再傳）`)
    return
  }
  if(event.kind==='report-received'){
    if(preJoinState.phase==='active'&&preJoinState.visitorId===event.visitorId)addPreJoinSystem(event.message)
    return
  }
  if(event.kind==='visitor-started'){
    // Closing a host chat can race the Worker’s delayed visitor-started signal.
    // Ignore that stale event so it cannot reopen the panel the host just closed.
    // Also bind the event to the currently hosted room; an old Worker frame
    // arriving after the host changes rooms must not open chat in the new room.
    if(!event.code||event.code.toUpperCase()!==network.code.toUpperCase())return
    if(dismissedPreJoinVisitors.has(preJoinVisitorKey(event.code,event.visitorId)))return
    if(!online||!roomReady)return
    if(started&&!matchmakingAiGame){network.endPreJoinChat(event.visitorId,'房主已開始戰局，洽談已結束。');return}
    preJoinState=preJoinChatOpened(createPreJoinChatState(),{role:'host',code:network.code,visitorId:event.visitorId,peerNickname:event.nickname,now:Date.now()})
    resetPreJoinModeration()
    preJoinLog().replaceChildren()
    document.getElementById('prejoin-chat-heading')!.textContent=`公開邀請洽談 · ${sanitizePreJoinNickname(event.nickname)}`
    setPreJoinStatus(`${sanitizePreJoinNickname(event.nickname)} 想先聊聊公開邀請；對方尚未加入房間、未佔席位。`)
    document.getElementById('prejoin-chat-accept')!.classList.add('hidden')
    document.getElementById('prejoin-chat-leave')!.classList.add('hidden')
    document.getElementById('prejoin-chat-end')!.classList.remove('hidden')
    setPreJoinInputEnabled(true)
    showPreJoinPanel()
    addPreJoinSystem(`${sanitizePreJoinNickname(event.nickname)} 進來洽談了；對方接受邀請後才會加入房間。`)
    toast(`${sanitizePreJoinNickname(event.nickname)} 想先聊聊公開邀請。`)
    resetPreJoinTimeout()
    return
  }
  if(event.kind==='visitor-left'){
    // The visitor may close before visitor-started reaches this host. Tombstone
    // every departure so a delayed start event cannot reopen the chat panel.
    if(event.code.toUpperCase()!==network.code.toUpperCase())return
    rememberDismissedPreJoinVisitor(event.code,event.visitorId)
    if(preJoinState.phase==='active'&&preJoinState.role==='host'&&preJoinState.code.toUpperCase()===event.code.toUpperCase()&&preJoinState.visitorId===event.visitorId)endPreJoinLocal('visitor-left')
    return
  }
  if(event.kind==='ended'){
    if(preJoinState.phase!=='active')return
    endPreJoinLocal(event.reason==='room-ended'?'room-ended':event.reason==='error'?'error':'ended-by-host',event.message)
  }
}
network.onSeatTakeoverTicket=result=>{const statusNode=document.getElementById('seat-takeover-status')!;const createButton=document.getElementById('seat-takeover-create') as HTMLButtonElement;window.clearTimeout(seatTakeoverRetryTimer);seatTakeoverRetryTimer=0;createButton.disabled=false;if(!result.ok||!result.ticket||!Number.isInteger(result.team)){statusNode.textContent=result.message;if(result.retryAfterMs&&result.retryAfterMs>0&&result.team===selectedTakeoverTeam){const retryAfterMs=Math.min(60_000,Math.ceil(result.retryAfterMs)+100);createButton.disabled=true;seatTakeoverRetryTimer=window.setTimeout(()=>{seatTakeoverRetryTimer=0;createButton.disabled=false;if(selectedTakeoverTeam===result.team&&aiTakeoverSeats.has(result.team as Team))statusNode.textContent='原玩家重連保護已結束，可以重新建立接手連結。'},retryAfterMs)}toast(result.message);return}selectedTakeoverTeam=result.team as Team;const url=new URL(location.href);url.search='';url.hash=new URLSearchParams({takeover:`${network.code}.${result.ticket}`}).toString();const input=document.getElementById('seat-takeover-link') as HTMLInputElement;input.value=url.toString();(document.getElementById('seat-takeover-copy') as HTMLButtonElement).disabled=false;const minutes=Math.max(1,Math.ceil(((result.expiresAt??Date.now()+600_000)-Date.now())/60_000));statusNode.textContent=`第 ${selectedTakeoverTeam+1} 席接手連結已建立，${minutes} 分鐘內限一人使用；使用後原席位憑證會失效。請私下傳給可信任玩家。`}
network.onSeatDisconnectStatus=result=>{if(result.ok)return;const message=`離線狀態未套用：${result.message}`;status(message);toast(message)}
network.onInviteStatus=result=>{if(result.ok===false&&network.authoritative&&matchmakingAiGame&&pendingChallengePeer)(document.getElementById('accept-challenge') as HTMLButtonElement).disabled=false;const button=document.getElementById('publish-invite') as HTMLButtonElement;if(result.published!==undefined)button.dataset.published=String(result.published);if(result.published!==undefined)hostPublicConsent=result.published===true;button.textContent=button.dataset.published==='true'?'取消公開邀請':'公開邀請';button.disabled=false;button.removeAttribute('aria-busy');updateMatchmakingButton();updateLobbyStage();status(result.message);toast(result.message);void refreshPublicInvites()}
network.onMatchStatus=result=>{status(result.message);if(Number.isInteger(result.roundId)){const key=publicMatchRoundKey(Number(result.roundId),result.code||network.code);publicMatchLastSentAt.delete(key);(result.ok?publicMatchConfirmedRounds:publicMatchRejectedRounds).add(key)}if(result.ok)void refreshPublicHistory()}
network.onLatency=(peerId,milliseconds)=>{const badge=document.getElementById('network-quality')!;if(!online)return;badge.textContent=`${peerId==='權威伺服器'?'伺服器':peerId} ${Math.round(milliseconds)} ms`;badge.classList.remove('hidden','quality-good','quality-warn','quality-bad');badge.classList.add(milliseconds<120?'quality-good':milliseconds<250?'quality-warn':'quality-bad');if(network.authoritative){lobbyLatencies.set(network.team,Math.round(milliseconds));if(roomReady&&!started)renderLobbyControls()}else if(network.role==='host'){const team=hostHumans.get(peerId);if(team!==undefined){lobbyLatencies.set(team,Math.round(milliseconds));const now=Date.now();if(roomReady&&!started&&now-lastLobbyLatencyBroadcast>=4000){lastLobbyLatencyBroadcast=now;broadcastPeerLobby()}}}else if(network.role==='guest'){lobbyLatencies.set(network.team,Math.round(milliseconds));if(roomReady&&!started)renderLobbyControls()}}
network.onHostPromoted=handoff=>{
  const pending=pendingHandoff
  const roundMatches=Boolean(pending&&pending.roundId===handoff.roundId),epochMatches=Boolean(pending&&pending.leaderEpoch===handoff.leaderEpoch-1),tickMatches=Boolean(pending&&pending.checkpoint.state.tick===handoff.tick),rosterMatches=Boolean(pending&&handoffGuestsMatchRoster(pending.roster,handoff.peerId,handoff.guests))
  handoffTrace('promotion-received',{roundId:handoff.roundId,tick:handoff.tick,leaderEpoch:handoff.leaderEpoch,hash:handoff.evidence?.readyHash,details:{pendingCheckpoint:Boolean(pending),roundMatches,epochMatches,tickMatches,rosterMatches,readyGuests:handoff.guests.length,pendingTick:pending?.checkpoint.state.tick,pendingHash:pending?.checkpoint.hash,evidence:handoff.evidence}})
  if(!pending||!roundMatches||!epochMatches||!tickMatches||!rosterMatches){handoffTrace('promotion-rejected',{roundId:handoff.roundId,tick:handoff.tick,leaderEpoch:handoff.leaderEpoch,details:{roundMatches,epochMatches,tickMatches,rosterMatches}});status('接手快照與訊號席位不一致；戰局已保留暫停，不能安全續局。');showBattleGate('接手快照驗證失敗；房間將結束，請重新建立連線。');return false}
  const checkpoint=pending.checkpoint,state=checkpoint.state,nextGame=new RTSGame(state.factions[0],state.factions[1]??'jianguo',state.aiEnabled,state.factions.length,state.aiTeams,state.alliances,state.mapId,state.aiDifficulty??'standard',state.nuclearEraEnabled===true)
  const restored=nextGame.restoreCheckpoint(checkpoint),restoredHash=restored?nextGame.checkpoint().hash:'' ,hashMatches=restored&&restoredHash===checkpoint.hash,dedupRestored=hashMatches&&guestActionDedup.restore(pending.actionDedup)
  handoffTrace('promotion-restore-check',{roundId:handoff.roundId,tick:handoff.tick,leaderEpoch:handoff.leaderEpoch,hash:checkpoint.hash,details:{restored,hashMatches,dedupRestored,restoredHash}})
  if(!restored||!hashMatches||!dedupRestored){status('完整戰局快照還原失敗；已停止模擬以避免分歧。');showBattleGate('房主接手驗證失敗；房間將結束並停止模擬。');return false}
  game=nextGame;playerTeam=handoff.team as Team;roomCapacity=network.capacity as 2|4|6|8;game.selected.clear();roundId=handoff.roundId;hostLeaderEpoch=handoff.leaderEpoch;matchRecordConsent=handoff.publicMatchEnded?null:pending.matchRecordConsent?{hostTeam:pending.matchRecordConsent.hostTeam,host:pending.matchRecordConsent.host,guests:new Map(pending.matchRecordConsent.guests)}:null;pendingHandoff=null
  const connected=new Set(handoff.guests)
  hostHumans.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();originalHumanSeats.clear();originalHumanSeats.add(playerTeam)
  peerProtocolVersions.clear();for(const seat of pending.roster)if(connected.has(seat.peerId)){hostHumans.set(seat.peerId,seat.team);peerFactions.set(seat.peerId,seat.faction);peerNicknames.set(seat.peerId,seat.nickname);peerProtocolVersions.set(seat.peerId,GAME_PROTOCOL_VERSION);originalHumanSeats.add(seat.team)}
  const represented=new Set<Team>([playerTeam,...hostHumans.values()]);game.setAiTeams(game.playerNames.map((_,team)=>team as Team).filter(team=>!represented.has(team)))
  peerCheckpoints.clear();peerSnapshotCounts.clear();peerSnapshotHashHistory.clear();peerSnapshotHashReportAt.clear();peerResyncPending.clear();peerReady.clear();snapshotGuard.reset();clearBattleGate();clearConnectionState();battleRecovery=false;lastHostSnapshot=performance.now();updateHud();handoffTrace('promotion-complete',{roundId:handoff.roundId,tick:handoff.tick,leaderEpoch:handoff.leaderEpoch,hash:checkpoint.hash,details:{remainingHumanGuests:hostHumans.size}});status(`已接手第 ${playerTeam+1} 席成為房主；完整快照 tick ${handoff.tick} 已還原。`);toast('原房主離線，戰局已由已同步玩家接手。');return true
}
network.onPeerJoined=(peerId,team,takeover=false,takeoverNickname='玩家')=>{const seat=team as Team;const returned=pendingHumanTakeovers.has(peerId);cancelPendingHumanTakeover(peerId);hostHumans.set(peerId,seat);if(aiTakeoverSeats.delete(seat))updateSeatTakeoverButton();if(takeover){const takeoverNotice=`${takeoverNickname} 已接手第 ${seat+1} 席；原席位憑證已輪替。`;status(takeoverNotice);toast(takeoverNotice);announceSeatController(takeoverNotice)}peerReady.set(peerId,false);// 24 項：訪客的公開戰績同意以「加入當下邀請是否已公開」為準，
// 只記第一次加入，斷線重連不重設（重連時邀請早已下架）。
if(takeover){peerPublicConsent.delete(peerId);peerPublicConsent.set(peerId,false)}else if(!peerPublicConsent.has(peerId))peerPublicConsent.set(peerId,hostPublicConsent);if(returned&&started&&game){peerReconnectedDuringGrace.add(peerId);syncHostAiSeats();status(`玩家 ${peerId} 已在接手等待期間重連；AI 控制已撤回，正在同步戰局。`);toast(`玩家 ${peerId} 已重連，席位仍由真人控制。`)}if(matchmakingAiGame&&started&&game){pendingChallengePeer=peerId;if(network.authoritative)showChallengePrompt(peerId);else network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId)}else if(started&&game)syncHostAiSeats();else broadcastPeerLobby()}
network.onPeerLeft=(peerId,sessionId)=>{battleReadyPeers.delete(peerId);peerProtocolVersions.delete(peerId);peerSnapshotSendFailureNoticeAt.delete(peerId);resolvePeerSnapshotSendFailureNotice(peerId);if(rematchProposal?.electorate.has(peerId))cancelHostRematch('原真人席位離線；再戰提議已取消，房間仍保留。');if(ceasefireProposal&&ceasefireProposalAfterMemberLeft(ceasefireProposal,hostHumans.get(peerId)??-1))cancelHostCeasefire('有玩家離線，停戰提議已取消；已生效的停戰不受影響。');if(pendingCeasefireRequest?.peerId===peerId){pendingCeasefireRequest=null;ceasefirePrompt.classList.add('hidden');toast('提議停戰的玩家已離線；戰局繼續。')}releaseReadyBattle();if(pendingChallengePeer===peerId){pendingChallengePeer=null;document.getElementById('challenge-prompt')!.classList.add('hidden')}const team=hostHumans.get(peerId);if(started&&team!==undefined)network.markSeatDisconnected(peerId,team,sessionId);hostHumans.delete(peerId);if(handoffOutstanding?.peerId===peerId){handoffOutstanding=null;handoffCandidatePeerId=''}peerCheckpoints.delete(peerId);peerSnapshotCounts.delete(peerId);peerSnapshotHashHistory.delete(peerId);peerSnapshotHashReportAt.delete(peerId);peerResyncPending.delete(peerId);peerReady.delete(peerId);peerConversation.delete(peerId);peerFactions.delete(peerId);if(game&&started&&team!==undefined){cancelPendingHumanTakeover(peerId);const capturedGame=game,capturedRound=roundId;const timer=window.setTimeout(()=>{const pending=pendingHumanTakeovers.get(peerId);if(!pending||pending.game!==capturedGame||pending.roundId!==capturedRound||game!==capturedGame||roundId!==capturedRound||!started)return;pendingHumanTakeovers.delete(peerId);if(capturedGame.winner!==null||capturedGame.draw)return;syncHostAiSeats();aiTakeoverSeats.add(pending.team);updateSeatTakeoverButton();const message=`玩家 ${peerId} 未在 ${Math.round(HUMAN_SEAT_TAKEOVER_GRACE_MS/1000)} 秒內重連；空席現由 AI 接手。`;status(message);toast(message);announceSeatController(message)},HUMAN_SEAT_TAKEOVER_GRACE_MS);pendingHumanTakeovers.set(peerId,{team,timer,game:capturedGame,roundId:capturedRound});const message=`玩家 ${peerId} 離線；保留 ${Math.round(HUMAN_SEAT_TAKEOVER_GRACE_MS/1000)} 秒供真人重連，逾時才由 AI 接手。`;status(message);toast(message);announceSeatController(message)}else{broadcastPeerLobby();status(`玩家 ${peerId} 已離開房間`)}}
network.onReady=peerId=>{clearConnectionState();if(network.authoritative){renderLobbyControls();return}if(network.role==='host'){if(matchmakingAiGame&&started&&game){pendingChallengePeer=peerId;network.send({type:'matchmaking-wait',nickname:playerNickname()},peerId);return}if(started&&game){if(peerProtocolVersions.get(peerId)!==GAME_PROTOCOL_VERSION){status(`玩家 ${peerId} 已連線，正在確認遊戲版本相容性。`);return}const team=hostHumans.get(peerId);if(team!==undefined)game.setFaction(team,peerFactions.get(peerId)??'jianguo');const sent=sendPeerCheckpoint(peerId,'start',true);const returned=peerReconnectedDuringGrace.delete(peerId),message=sent?(returned?`玩家 ${peerId} 已重連，AI 接手已取消，正在同步戰局`:`玩家 ${peerId} 已重連，正在同步戰局`):`玩家 ${peerId} 已重連，但戰局快照傳送失敗`;status(message);if(returned)announceSeatController(message);return}broadcastPeerLobby(peerId)}else{document.getElementById('reconnect')!.classList.add('hidden');network.send({type:'hello',protocolVersion:GAME_PROTOCOL_VERSION,faction:chosen,nickname:network.seatNickname||playerNickname()});if(publicInviteConversationActive)network.send({type:'conversation',active:true});if(localReady)network.send({type:'ready',ready:true});renderLobbyControls()}}
network.onDisconnect=()=>{finishP2PReplayTransfer();publicMatchLastSentAt.clear();if(online&&started&&(network.role==='guest'||network.authoritative)&&connectionState==='connected'){connectionState='transient';disconnectStartedAt=Date.now()}if(online&&started&&network.role==='guest'&&!network.authoritative&&game?.winner===null&&!game?.draw)hostUnavailable('與房主的聯繫中斷，戰局已暫停，正在等待房主恢復或已同步玩家接手。');if(joinAttemptPending&&!started){publicInviteConversationPending=false;publicInviteConversationActive=false;joinSequence++;updateJoinRequest('挑戰連線中斷，請重新加入或選擇其他對手。',false);online=false;roomReady=false;network.close()}if(online){status('連線中斷');const badge=document.getElementById('network-quality')!;badge.textContent='連線中斷';badge.classList.remove('hidden','quality-good','quality-warn');badge.classList.add('quality-bad');if(network.role==='guest'||network.authoritative){document.getElementById('reconnect')!.classList.remove('hidden');toast('連線已中斷；可從戰場選單重新加入房間')}}}
network.onConnectionState=state=>{if(state.kind==='duplicate'){toast(state.message);status(state.message);return}if(!online)return;setConnectionState(state.kind,state.message)}
function hostReceiveChat(peerId:string,team:number,p:Record<string,unknown>){
  const text=String(p.text??'').trim().slice(0,240);if(!text)return
  const messageId=typeof p.messageId==='string'&&p.messageId.length<=128?p.messageId:'',nickname=String(p.nickname||peerNicknames.get(peerId)||`玩家 ${team+1}`).slice(0,16),recipientTeam=Number.isInteger(p.toTeam)?Number(p.toTeam):undefined,connectedTeams=new Set([playerTeam,...hostHumans.values()])
  if(recipientTeam!==undefined&&(recipientTeam===team||!connectedTeams.has(recipientTeam as Team))){if(messageId)network.send({type:'chat-error',messageId,message:'收件人已離開房間，請重新選擇。'},peerId);return}
  const targetPeers=[...hostHumans].filter(([targetPeer,targetTeam])=>targetPeer!==peerId&&(recipientTeam===undefined||targetTeam===recipientTeam)),existing=messageId?chatDeliveries.get(messageId):undefined
  if(existing){if(existing.sourcePeerId!==peerId||existing.packet.team!==team||existing.packet.text!==text||existing.packet.toTeam!==recipientTeam){network.send({type:'chat-error',messageId,message:'訊息識別碼已被使用，請重新送出。'},peerId);return}for(const [targetPeer,targetTeam] of hostHumans)if(targetPeer!==peerId&&existing.targets.has(targetTeam)&&!existing.acked.has(targetTeam))network.send(existing.packet,targetPeer);finishHostChatDelivery(messageId,existing);return}
  const completed=messageId?completedChatDeliveries.get(messageId):undefined
  if(completed){if(completed.sourcePeerId===peerId&&completed.team===team&&completed.text===text&&completed.toTeam===recipientTeam)network.send({type:'chat-status',messageId,delivered:completed.delivered,total:completed.total,complete:true},peerId);else network.send({type:'chat-error',messageId,message:'訊息識別碼已被使用，請重新送出。'},peerId);return}
  const rate=chatRateLimiter.consume(peerId,performance.now())
  if(!rate.allowed){if(messageId)network.send({type:'chat-error',messageId,message:`聊天訊息送得太快，請等 ${Math.max(1,Math.ceil(rate.retryAfterMs/1000))} 秒再傳。`},peerId);return}
  const hostIsRecipient=recipientTeam===undefined||recipientTeam===playerTeam
  if(!messageId){if(hostIsRecipient)addChatMessage(nickname,text,true,team,undefined,undefined,recipientTeam);if(recipientTeam===playerTeam)return;for(const [targetPeer] of targetPeers)network.send({type:'chat',nickname,team,text,...(recipientTeam===undefined?{}:{toTeam:recipientTeam})},targetPeer);return}
  const targets=recipientTeam===undefined?[playerTeam,...targetPeers.map(([,targetTeam])=>targetTeam)]:[recipientTeam],initialAcks=hostIsRecipient?[playerTeam]:[],packet:ChatPacket={type:'chat',messageId,nickname,team,text,...(recipientTeam===undefined?{}:{toTeam:recipientTeam})};if(hostIsRecipient)addChatMessage(nickname,text,true,team,messageId,`已送達 ${initialAcks.length}/${targets.length}`,recipientTeam);const delivery=addChatDelivery(packet,targets.length,targets,peerId,initialAcks);for(const [targetPeer] of targetPeers)network.send(packet,targetPeer);finishHostChatDelivery(messageId,delivery)
}
function hostReceiveChatAck(peerId:string,p:Record<string,unknown>){if(typeof p.messageId!=='string')return;const delivery=chatDeliveries.get(p.messageId),team=hostHumans.get(peerId);if(!delivery||team===undefined||!delivery.targets.has(team))return;delivery.acked.add(team);finishHostChatDelivery(p.messageId,delivery)}
function receiveChat(p:Record<string,unknown>){const text=typeof p.text==='string'?p.text.slice(0,240):'',team=Number.isInteger(p.team)?Number(p.team):undefined,recipientTeam=Number.isInteger(p.toTeam)?Number(p.toTeam):undefined;if(!text)return;if(recipientTeam!==undefined&&recipientTeam!==playerTeam&&team!==playerTeam)return;const messageId=typeof p.messageId==='string'&&p.messageId.length<=128?p.messageId:undefined;const nickname=String(p.nickname||`玩家 ${(team??0)+1}`).slice(0,16);if(!messageId){addChatMessage(nickname,text,true,team,undefined,undefined,recipientTeam);return}if(team===playerTeam){addChatMessage(nickname,text,false,team,messageId,undefined,recipientTeam);if(network.authoritative&&Number.isInteger(p.recipientCount)){const delivery=chatDeliveries.get(messageId);if(delivery){delivery.total=Math.max(1,Number(p.recipientCount));const acked=authorityChatAcks.get(messageId)?.size??0;setChatDeliveryStatus(messageId,acked,delivery.total,acked>=delivery.total)}}return}addChatMessage(nickname,text,true,team,messageId,undefined,recipientTeam);if(network.authoritative){const total=Number.isInteger(p.recipientCount)?Math.max(1,Number(p.recipientCount)):Math.max(1,(game?.factions.length??2)-1||1),teams=authorityChatAcks.get(messageId)??new Set<number>();authorityChatAcks.set(messageId,teams);setChatDeliveryStatus(messageId,teams.size,total,teams.size>=total)}network.send({type:'chat-ack',messageId})}
function receiveAuthorityChatAck(p:Record<string,unknown>){if(typeof p.messageId!=='string'||!Number.isInteger(p.team))return;const delivery=chatDeliveries.get(p.messageId);if(!delivery)return;const acked=authorityChatAcks.get(p.messageId)??new Set<number>();acked.add(Number(p.team));authorityChatAcks.set(p.messageId,acked);const total=Number.isInteger(p.recipientCount)?Math.max(1,Number(p.recipientCount)):delivery.total;setChatDeliveryStatus(p.messageId,acked.size,total,acked.size>=total)}
function finishP2PReplayTransfer(message?:string){if(p2pReplayTransfer)window.clearTimeout(p2pReplayTransfer.timer);if(p2pReplayRequestTimeout)window.clearTimeout(p2pReplayRequestTimeout);p2pReplayTransfer=null;p2pReplayRequestTimeout=0;p2pReplayRequestId='';const button=document.getElementById('download-multiplayer-replay');if(button)button.textContent='下載多人戰局重播';if(message)toast(message)}
function downloadMultiplayerReplay(replay:unknown){if(!replay||typeof replay!=='object'){toast('多人重播資料無法讀取');return}const serialized=JSON.stringify(replay);if(!serialized){toast('多人重播資料無法轉成檔案');return}const url=URL.createObjectURL(new Blob([serialized],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`nanhai-multiplayer-replay-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('多人戰局重播檔已下載；結束多人戰局後可從戰場選單載入播放')}
function startP2PReplayTransfer(p:Record<string,unknown>){
  if(network.role!=='guest'||typeof p.requestId!=='string'||p.requestId!==p2pReplayRequestId)return false
  const chunkCount=Number(p.chunkCount),totalChars=Number(p.totalChars)
  if(!Number.isInteger(p.chunkCount)||!Number.isInteger(p.totalChars)||totalChars<=0||totalChars>P2P_REPLAY_MAX_CHARS||chunkCount!==Math.ceil(totalChars/P2P_REPLAY_CHUNK_SIZE)){
    finishP2PReplayTransfer('房主傳來的重播長度資訊無效，請重新下載。');return true
  }
  if(p2pReplayTransfer)window.clearTimeout(p2pReplayTransfer.timer)
  if(p2pReplayRequestTimeout)window.clearTimeout(p2pReplayRequestTimeout)
  p2pReplayRequestTimeout=0
  const transfer={id:p.requestId,parts:Array<string|undefined>(chunkCount),received:0,length:totalChars,timer:0}
  transfer.timer=window.setTimeout(()=>finishP2PReplayTransfer('多人重播傳輸逾時，請再試一次。'),60_000)
  p2pReplayTransfer=transfer
  const button=document.getElementById('download-multiplayer-replay');if(button)button.textContent='接收重播 0%'
  return true
}
function receiveP2PReplayChunk(p:Record<string,unknown>){
  if(network.role!=='guest'||!p2pReplayTransfer||p.requestId!==p2pReplayTransfer.id)return false
  const transfer=p2pReplayTransfer,index=Number.isInteger(p.index)?Number(p.index):-1,data=p.data
  const expectedLength=index===transfer.parts.length-1?transfer.length-index*P2P_REPLAY_CHUNK_SIZE:P2P_REPLAY_CHUNK_SIZE
  if(!Number.isInteger(p.index)||index<0||index>=transfer.parts.length||typeof data!=='string'||data.length!==expectedLength){
    finishP2PReplayTransfer('多人重播分段資料無效，請重新下載。');return true
  }
  if(transfer.parts[index]!==undefined&&transfer.parts[index]!==data){finishP2PReplayTransfer('多人重播分段資料重複且內容不一致，請重新下載。');return true}
  if(transfer.parts[index]===undefined){
    transfer.parts[index]=data;transfer.received++
    const button=document.getElementById('download-multiplayer-replay');if(button)button.textContent=`接收重播 ${Math.floor(transfer.received/transfer.parts.length*100)}%`
  }
  if(transfer.received===transfer.parts.length){
    const serialized=transfer.parts.join('')
    if(serialized.length!==transfer.length){finishP2PReplayTransfer('多人重播資料長度不符，無法下載。');return true}
    finishP2PReplayTransfer()
    try{downloadMultiplayerReplay(JSON.parse(serialized))}catch{toast('多人重播資料格式錯誤，無法下載。')}
  }
  return true
}
function sendP2PReplay(peerId:string,requestId:string){
  if(!game||!started)return
  requestId=requestId.slice(0,96)
  if(activeP2PReplayExports.has(peerId)){network.send({type:'replay-transfer-error',requestId,message:'房主正在傳送另一份重播，請稍後再試。'},peerId);return}
  const replay=game.replayData()
  if(!replay){network.send({type:'replay-transfer-error',requestId,message:game.replayRecordingOverflowed?'重播指令超過儲存上限，這場多人戰局無法下載':'目前無法匯出這場多人重播'},peerId);return}
  const serialized=JSON.stringify(replay)
  if(serialized.length>P2P_REPLAY_MAX_CHARS){network.send({type:'replay-transfer-error',requestId,message:'重播檔超過 P2P 傳輸上限，請由房主直接下載。'},peerId);return}
  const chunks=Array.from({length:Math.ceil(serialized.length/P2P_REPLAY_CHUNK_SIZE)},(_,index)=>serialized.slice(index*P2P_REPLAY_CHUNK_SIZE,(index+1)*P2P_REPLAY_CHUNK_SIZE))
  if(!network.send({type:'replay-transfer-start',requestId,chunkCount:chunks.length,totalChars:serialized.length},peerId))return
  activeP2PReplayExports.add(peerId)
  let index=0;const startedAt=performance.now()
  const sendNext=()=>{
    if(!hostHumans.has(peerId)||index>=chunks.length){activeP2PReplayExports.delete(peerId);return}
    if(network.send({type:'replay-transfer-chunk',requestId,index,data:chunks[index]},peerId)){index++;window.setTimeout(sendNext,25)}
    else if(performance.now()-startedAt<45_000)window.setTimeout(sendNext,100)
    else{activeP2PReplayExports.delete(peerId);network.send({type:'replay-transfer-error',requestId,message:'多人重播傳輸逾時，請稍後再試。'},peerId)}
  }
  sendNext()
}
network.onPacket=(packet,peerId)=>{
  if(!packet||typeof packet!=='object')return
  const p=packet as Record<string,unknown>
  if(p.type==='seat-controller-notice'&&network.role==='guest'&&p.roundId===roundId&&typeof p.message==='string'){status(p.message.slice(0,180));toast(p.message.slice(0,180));return}
  if(p.type==='protocol-rejected'&&network.role==='guest'){pendingStart=null;const reason=typeof p.message==='string'?p.message:'房間遊戲版本不相容；請重新整理後再加入。';network.close();status(reason);toast(reason);return}
  if(p.type==='host-handoff-checkpoint'&&network.role==='guest'&&p.checkpoint&&typeof p.checkpoint==='object'&&Number.isSafeInteger(p.roundId)&&Number(p.roundId)>=0&&Number.isSafeInteger(p.leaderEpoch)&&Number(p.leaderEpoch)>=0&&Number.isInteger(p.hostTeam)){
    const checkpoint=p.checkpoint as GameCheckpoint
    handoffTrace('checkpoint-received',{roundId:Number(p.roundId),tick:Number(checkpoint.state?.tick),leaderEpoch:Number(p.leaderEpoch),hash:typeof checkpoint.hash==='string'?checkpoint.hash:undefined,details:{checkpointVersion:checkpoint.version}})
    const roster=validateHandoffRoster(p.roster,checkpoint.state?.factions?.length??0,Object.keys(FACTIONS) as Faction[])
    if(checkpoint.version!==GAME_PROTOCOL_VERSION||!checkpoint.state||!Number.isSafeInteger(checkpoint.state.tick)||checkpoint.state.tick<0||!Number.isInteger(p.hostTeam)||Number(p.hostTeam)<0||Number(p.hostTeam)>=checkpoint.state.factions.length||!roster||!roster.some(seat=>seat.peerId===`p${network.team}`&&seat.team===network.team)){handoffTrace('checkpoint-rejected-shape',{roundId:Number(p.roundId),tick:Number(checkpoint.state?.tick),leaderEpoch:Number(p.leaderEpoch),hash:typeof checkpoint.hash==='string'?checkpoint.hash:undefined,details:{checkpointVersion:checkpoint.version,hasState:Boolean(checkpoint.state),rosterValid:Boolean(roster)}});return}
    const successor=chooseHandoffSuccessor(roster.map(seat=>({team:seat.team,peerId:seat.peerId,connected:true,human:true})),Number(p.hostTeam))
    if(!successor||successor.team!==network.team){handoffTrace('checkpoint-rejected-not-successor',{roundId:Number(p.roundId),tick:checkpoint.state.tick,leaderEpoch:Number(p.leaderEpoch),hash:checkpoint.hash,details:{eligibleSuccessorFound:Boolean(successor),localSeatIsSuccessor:false}});return}
    const candidate=new RTSGame(checkpoint.state.factions[0],checkpoint.state.factions[1]??'jianguo',checkpoint.state.aiEnabled,checkpoint.state.factions.length,checkpoint.state.aiTeams,checkpoint.state.alliances,checkpoint.state.mapId,checkpoint.state.aiDifficulty??'standard',checkpoint.state.nuclearEraEnabled===true)
    const restored=candidate.restoreCheckpoint(checkpoint),restoredHash=restored?candidate.checkpoint().hash:''
    if(!restored||restoredHash!==checkpoint.hash){handoffTrace('checkpoint-rejected-restore',{roundId:Number(p.roundId),tick:checkpoint.state.tick,leaderEpoch:Number(p.leaderEpoch),hash:checkpoint.hash,details:{restored,restoredHash}});return}
    const actionDedup=p.actionDedup,rawConsent=p.matchRecordConsent,validatedActionDedup=createActionDedup()
    // Validate against an isolated table; malformed consent metadata below must
    // not replace the live guest dedup state before the handoff is accepted.
    if(!actionDedup||typeof actionDedup!=='object'||!validatedActionDedup.restore(actionDedup)){handoffTrace('checkpoint-rejected-dedup',{roundId:Number(p.roundId),tick:checkpoint.state.tick,leaderEpoch:Number(p.leaderEpoch),hash:checkpoint.hash});return}
    const consentResult=validateHandoffMatchRecordConsent(rawConsent,checkpoint.state.factions.length)
    if(!consentResult.ok){handoffTrace('checkpoint-rejected-consent',{roundId:Number(p.roundId),tick:checkpoint.state.tick,leaderEpoch:Number(p.leaderEpoch),hash:checkpoint.hash});return}
    const consent=consentResult.consent as {hostTeam:Team;host:boolean;guests:Array<[Team,boolean]>}|null
    pendingHandoff={checkpoint,roundId:Number(p.roundId),leaderEpoch:Number(p.leaderEpoch),roster:roster.map(seat=>({...seat,team:seat.team as Team})),actionDedup:validatedActionDedup.snapshot(),matchRecordConsent:consent}
    const readySent=network.confirmHandoffReady(Number(p.roundId),checkpoint.state.tick,Number(p.leaderEpoch),checkpoint.hash)
    handoffTrace('ready-sent',{roundId:Number(p.roundId),tick:checkpoint.state.tick,leaderEpoch:Number(p.leaderEpoch),hash:checkpoint.hash,details:{readySent}})
    return
  }
  if(p.type==='replay-data'){
    if(!p.replay||typeof p.replay!=='object'){toast(String(p.message??'目前無法匯出這場多人重播'));return}
    downloadMultiplayerReplay(p.replay)
    return
  }
  if(p.type==='replay-transfer-start'&&startP2PReplayTransfer(p))return
  if(p.type==='replay-transfer-chunk'&&receiveP2PReplayChunk(p))return
  if(p.type==='replay-transfer-error'&&network.role==='guest'&&p.requestId===p2pReplayRequestId){finishP2PReplayTransfer(String(p.message??'目前無法匯出這場多人重播'));return}
  if(p.type==='start'&&network.authoritative)document.getElementById('download-multiplayer-replay')?.classList.remove('hidden')
  if(network.authoritative){
    if(p.type==='battle-audio'){if((p.roundId??0)===roundId)playReplicatedBattleAudio(p.events);return}
    if((p.roundId??0)===roundId&&Array.isArray(p.audioEvents))playReplicatedBattleAudio(p.audioEvents)
    // 26 項：權威伺服器是停戰的權威端，客戶端只收提議／進度／取消／生效通知。
    if(handleCeasefirePacket(p))return
    if(p.type==='chat'&&typeof p.text==='string'){receiveChat(p);return}
    if(p.type==='chat-error'&&typeof p.messageId==='string'&&typeof p.message==='string'){rejectChatMessage(p.messageId,p.message);return}
    if(p.type==='chat-ack'){receiveAuthorityChatAck(p);return}
    if(p.type==='action-accepted'&&(p.roundId??roundId)===roundId){const requestId=String(p.requestId??'');finishAction(requestId,true,String(p.message??`${pendingActionLabels.get(requestId)??'遊戲'}命令已接受`));return}
    if(p.type==='error'&&p.requestId&&(p.roundId??roundId)===roundId){finishAction(String(p.requestId),false,String(p.message??'操作未成功，請檢查資源與條件'));return}
    if(p.type==='start'&&p.state){if(matchmakingAiGame){matchmakingAiGame=false;pendingChallengePeer=null;(document.getElementById('accept-challenge') as HTMLButtonElement).disabled=false;document.getElementById('challenge-prompt')!.classList.add('hidden');(document.getElementById('publish-invite') as HTMLButtonElement).dataset.published='false';updateMatchmakingButton()}void receiveStartCheckpoint(p.state as GameCheckpoint,`權威戰局進行中 · 席位 ${network.team+1}`,undefined,Number.isInteger(p.roundId)?Number(p.roundId):roundId)}
    else if(p.type==='snapshot'&&p.state&&game&&(p.roundId??roundId)===roundId){const cp=p.state as GameCheckpoint,tick=Number.isInteger(cp?.state?.tick)?Number(cp?.state?.tick):-1;if(tick<0){requestCheckpointResync('full-checkpoint-invalid-tick',game.tick,game.stateHash());return}const selected=[...game.selected],acceptable=snapshotGuard.canAccept(roundId,tick);if(acceptable&&game.restoreCheckpoint(cp)){snapshotGuard.commit(roundId,tick);noteHostSnapshot();authorityCheckpoint=cp;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud();reportGuestSnapshotHash()}else if(acceptable)requestCheckpointResync('full-checkpoint-rejected',tick,cp.hash)}
    else if(p.type==='snapshot-delta'&&p.delta&&game&&(p.roundId??roundId)===roundId){const delta=p.delta as GameCheckpointDelta,next=authorityCheckpoint&&applyCheckpointDelta(authorityCheckpoint,delta),tick=Number(delta.fields?.tick??game.tick);if(!next){requestCheckpointResync('delta-reconstruction-rejected',tick,delta.hash);return}const nextTick=Number.isInteger(next?.state?.tick)?Number(next?.state?.tick):-1;if(nextTick<0){requestCheckpointResync('delta-invalid-tick',game.tick,game.stateHash());return}const selected=[...game.selected],acceptable=snapshotGuard.canAccept(roundId,nextTick);if(acceptable&&game.restoreCheckpoint(next)){snapshotGuard.commit(roundId,nextTick);noteHostSnapshot();authorityCheckpoint=next;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud();reportGuestSnapshotHash()}else if(acceptable)requestCheckpointResync('delta-checkpoint-rejected',nextTick,next.hash)}
    return
  }
  if(network.role==='host'){
    const team=hostHumans.get(peerId);if(team===undefined)return
    if(p.type==='export-replay'&&p.roundId===roundId&&typeof p.requestId==='string'&&started&&game){sendP2PReplay(peerId,p.requestId);return}
    if(p.type==='rematch-request'&&p.roundId===roundId&&typeof p.requestId==='string'&&rematchAvailable()){if(rematchProposal)return;if(pendingRematchRequest?.id===p.requestId)return;pendingRematchRequest={id:p.requestId,peerId,team};setRematchCopy(`${peerNicknames.get(peerId)??`玩家 ${team+1}`} 提議與原班人馬再戰。接受後仍須所有真人席位同意。`,true);return}
    if(p.type==='rematch-vote'&&p.roundId===roundId&&rematchProposal&&p.proposalId===rematchProposal.id){if(p.yes!==true){cancelHostRematch(`${peerNicknames.get(peerId)??`玩家 ${team+1}`} 婉拒再戰；全員仍留在原房間。`);return}rematchProposal.votes.add(team);updateRematchProgress();if(rematchProposal&&rematchProposal.votes.size===rematchProposal.electorate.size)startNextRound();return}
    // 26 項：P2P 房主是停戰的權威端。客端提議先由房主在提示中決定；房主開案後客端再投票。
    if(p.type==='ceasefire-propose'&&p.roundId===roundId&&typeof p.proposalId==='string'&&ceasefireAvailable()){
      const durationSeconds=normalizeCeasefireDuration(p.durationSeconds)
      if(game?.isCeasefireActive()){network.send({type:'ceasefire-cancel',proposalId:p.proposalId,roundId,message:'停戰進行中，無法再提議停戰。'},peerId);return}
      if(ceasefireProposal){
        if(ceasefireProposal.proposer===team){
          // 提議者更改秒數：舊案作廢，重新向房主呈案（舊案已通知全員）。
          cancelHostCeasefire(`${peerNicknames.get(peerId)??`玩家 ${team+1}`} 把停戰秒數改為 ${durationSeconds} 秒，舊提議已撤回。`)
          pendingCeasefireRequest={id:String(p.proposalId),peerId,team,durationSeconds};setCeasefireCopy(`${peerNicknames.get(peerId)??`玩家 ${team+1}`} 把停戰秒數改為 ${durationSeconds} 秒。接受後仍須所有真人席位同意，全員同意才生效。`,true);return
        }
        network.send({type:'ceasefire-cancel',proposalId:p.proposalId,roundId,message:'已有停戰提議進行中，請稍後再提。'},peerId);return
      }
      if(pendingCeasefireRequest){network.send({type:'ceasefire-cancel',proposalId:p.proposalId,roundId,message:'房主正在處理另一則停戰提議，請稍後再提。'},peerId);return}
      pendingCeasefireRequest={id:String(p.proposalId),peerId,team,durationSeconds};setCeasefireCopy(`${peerNicknames.get(peerId)??`玩家 ${team+1}`} 提議停戰 ${durationSeconds} 秒。接受後仍須所有真人席位同意，全員同意才生效。`,true);return
    }
    if(p.type==='ceasefire-vote'&&p.roundId===roundId&&ceasefireProposal&&p.proposalId===ceasefireProposal.id){const result=voteCeasefire(ceasefireProposal,team,p.yes===true);if(result.status==='declined'){cancelHostCeasefire(result.message);return}if(result.status==='unanimous'){activateHostCeasefire();return}updateCeasefireProgress();return}
    if(p.type==='ceasefire-withdraw'&&p.roundId===roundId&&typeof p.proposalId==='string'){
      if(pendingCeasefireRequest?.id===p.proposalId&&pendingCeasefireRequest.peerId===peerId){pendingCeasefireRequest=null;ceasefirePrompt.classList.add('hidden');toast('對方已撤回停戰提議；戰局繼續。');return}
      if(ceasefireProposal&&ceasefireProposal.id===p.proposalId&&ceasefireProposal.proposer===team){cancelHostCeasefire('提議者撤回停戰提議；戰局繼續。');return}
      return
    }
    if(p.type==='request-resume'&&p.roundId===roundId&&started&&game){if(!battleHolding)requestBattleResume();else sendPeerCheckpoint(peerId,'start',true);return}
    if(p.type==='battle-ready'&&p.roundId===roundId&&battleHolding&&p.gateId===battleGateId){battleReadyPeers.delete(peerId);releaseReadyBattle();return}
    if(p.type==='chat'&&typeof p.text==='string'){hostReceiveChat(peerId,team,p);return}
    if(p.type==='chat-error'&&typeof p.messageId==='string'&&typeof p.message==='string'){rejectChatMessage(p.messageId,p.message);return}
    // v1.813（A-22）：訪客入房後的洽談狀態（尚未接受應戰），房主名單據此標示。
    if(p.type==='conversation'&&typeof p.active==='boolean'){peerConversation.set(peerId,p.active===true);broadcastPeerLobby();return}
    if(p.type==='chat-ack'){hostReceiveChatAck(peerId,p);return}
    if(p.type==='snapshot-hash'&&started&&game&&p.roundId===roundId&&Number.isInteger(p.tick)&&Number(p.tick)>=0&&typeof p.hash==='string'&&/^[a-f0-9]{8,128}$/i.test(p.hash)){const remoteHash=p.hash,now=performance.now(),lastReport=peerSnapshotHashReportAt.get(peerId)??-Infinity;if(now-lastReport<4000)return;peerSnapshotHashReportAt.set(peerId,now);const tick=Number(p.tick),expected=peerSnapshotHashHistory.get(peerId)?.get(tick),expectedHashes=expected?[...expected]:[],matched=expectedHashes.some(hash=>hash.toLowerCase()===remoteHash.toLowerCase());if(!matched){const report={source:'p2p-host',seat:team,tick,reason:expected?'peer-hash-mismatch':'hash-window-miss',expected:expectedHashes.map(hash=>hash.slice(0,16)),actual:remoteHash.slice(0,16)};console.warn('[snapshot-integrity]',JSON.stringify(report));status(`席位 ${team+1} 快照雜湊${expected?'不一致':'超出比對範圍'}（tick ${tick}）；已補送完整快照。`);peerResyncPending.add(peerId);sendPeerCheckpoint(peerId,'snapshot',true)}return}
    if(p.type==='hello'){
      if(p.protocolVersion!==GAME_PROTOCOL_VERSION){const reason='房間遊戲版本不相容；請重新整理後再加入。';peerProtocolVersions.delete(peerId);network.rejectPeer(peerId,reason);status(`已拒絕 ${peerId}：遊戲版本不相容。`);return}
      peerProtocolVersions.set(peerId,GAME_PROTOCOL_VERSION)
      if(typeof p.faction!=='string'||!(p.faction in FACTIONS))return
      peerFactions.set(peerId,p.faction as Faction);if(typeof p.nickname==='string')peerNicknames.set(peerId,p.nickname.trim().slice(0,16)||`玩家 ${team+1}`);if(matchmakingAiGame&&started&&game){showChallengePrompt(peerId);return}game?.setFaction(team,p.faction as Faction);if(started&&game){game.setPlayerName(team,peerNicknames.get(peerId)??`玩家 ${team+1}`);if(network.role==='host'&&!network.authoritative&&game.tick===0)game.enableReplayRecording();sendPeerCheckpoint(peerId,'start',true);return}peerReady.set(peerId,false);broadcastPeerLobby();return
    }
    if(p.type==='resync'&&started&&game){if(peerProtocolVersions.get(peerId)!==GAME_PROTOCOL_VERSION)return;const tick=Number.isInteger(p.tick)?Number(p.tick):null,hash=typeof p.hash==='string'?p.hash.slice(0,16):'未知',reason=typeof p.reason==='string'?p.reason.slice(0,48):'client-resync';status(`席位 ${team+1} 回報快照分歧：${reason}、tick ${tick??'未知'}、hash ${hash}；已補送完整快照。`);peerResyncPending.add(peerId);sendPeerCheckpoint(peerId,'snapshot',true);return}
    if(p.type==='ready'&&!started&&typeof p.ready==='boolean'){peerReady.set(peerId,p.ready);broadcastPeerLobby();return}
    if(p.type==='action'&&(p.roundId??0)===roundId&&started&&game&&!battleHolding&&p.action&&typeof p.action==='object'){
      const cachedAction=guestActionDedup.check(peerId,typeof p.requestId==='string'?p.requestId:'',roundId);if(cachedAction){network.send({type:'action-result',requestId:typeof p.requestId==='string'?p.requestId:'',roundId,ok:cachedAction.ok,message:cachedAction.message},peerId);return}
      const a=p.action as Record<string,unknown>
      let ok=false
      let reason='操作未成功：請檢查資源、人口、時代、建築與建造範圍。'
      if(a.kind==='command'&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)&&a.ids.length<=200){const ids=a.ids.filter(Number.isInteger) as number[];const mode=a.mode==='attack-move'?'attack-move':a.mode==='patrol'?'patrol':a.mode==='guard'?'guard':a.mode==='rally'?'rally':a.mode==='behavior-attack'?'behavior-attack':a.mode==='behavior-defense'?'behavior-defense':a.mode==='demolish'?'demolish':a.mode==='takeoff'?'takeoff':a.mode==='nuclear-strike'?'nuclear-strike':'move';if(mode==='demolish'&&game.isCeasefireActive()){ok=false;reason='停戰期間不能拆除建築。'}else if(mode==='rally'){const eventStart=game.events.length;ok=game.command(Number(a.x),Number(a.y),team,ids,'rally');reason=game.events.slice(eventStart).find(event=>event.type==='warning'&&event.team===team)?.message??'集合點設定失敗：請選取己方生產建築。'}else if(game.units.some(unit=>ids.includes(unit.id)&&unit.team===team&&!unit.buildingId)){const eventStart=game.events.length;ok=game.command(Number(a.x),Number(a.y),team,ids,mode);reason=game.events.slice(eventStart).find(event=>event.type==='warning'&&event.team===team)?.message??'行為模式或命令未能套用。'}else if(game.units.some(unit=>ids.includes(unit.id)&&unit.team===team&&unit.buildingId))reason='拓荒者正在施工，建築完成後才能下達其他命令。';else reason='沒有可下令的己方部隊：請先選取單位。'}
      else if(a.kind==='train'&&typeof a.unit==='string'&&a.unit in UNIT){const producerId=Number.isInteger(a.producerId)?Number(a.producerId):undefined;reason=game.trainFailureReason(a.unit as UnitType,team,producerId);ok=game.train(a.unit as UnitType,team,producerId)}
      else if(a.kind==='cancel-training'&&Number.isInteger(a.producerId)&&Number.isInteger(a.queueIndex)){ok=game.cancelTraining(Number(a.producerId),Number(a.queueIndex),team);reason='找不到這個己方訓練項目。'}
      else if(a.kind==='shelter'&&Number.isInteger(a.buildingId)&&Array.isArray(a.ids)&&a.ids.length<=8&&typeof a.enter==='boolean'){ok=a.enter?game.shelterWorkers(Number(a.buildingId),a.ids.filter(Number.isInteger) as number[],team):game.evacuateShelter(Number(a.buildingId),team);reason='防空洞操作失敗：請確認是己方防空洞、容量未滿且選取了工人。'}
      else if(a.kind==='advance'){reason=game.advanceFailureReason(team);ok=game.advance(team)}
      else if(a.kind==='research'&&typeof a.tech==='string'&&a.tech in TECHNOLOGIES){reason=game.researchFailureReason(a.tech as TechId,team);ok=game.research(a.tech as TechId,team)}
      else if(a.kind==='cancel-research'){ok=game.cancelResearch(team);reason='目前沒有進行中的研究。'}
      else if(a.kind==='trade'&&['food-metal','wood-energy','metal-food','metal-wood','food-wood'].includes(String(a.deal))){reason=game.tradeFailureReason(a.deal as TradeDeal,team);ok=game.trade(a.deal as TradeDeal,team)}
      else if(a.kind==='manufacture-nuclear-bomb'){reason=game.nuclearBombFailureReason(team);ok=game.manufactureNuclearBomb(team)}
      else if(a.kind==='cancel-nuclear-bomb'){ok=game.cancelNuclearBomb(team);reason='目前沒有進行中的核彈製造。'}
      else if(a.kind==='cancel-b2-reload'&&Number.isInteger(a.unitId)){ok=game.cancelB2Reload(Number(a.unitId),team);reason='這架 B-2 目前沒有進行中的補彈。'}
          else if(a.kind==='surrender'){ok=game.surrender(team);reason='目前無法投降。'}
      else if(a.kind==='build'&&typeof a.building==='string'&&a.building in BUILDING&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)){reason=game.buildFailureReason(a.building as BuildingType,Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[]);ok=game.build(a.building as BuildingType,Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[])}
      else if(a.kind==='cancel-construction'&&Number.isInteger(a.buildingId)){ok=game.cancelConstruction(Number(a.buildingId),team);reason='只能取消尚未完工的己方建築。'}
      // 26 項：投降者不再是「仍在局內」的選民，進行中的停戰提議作廢（已生效的停戰不受影響）。
      if(ok&&a.kind==='surrender'&&ceasefireProposal&&ceasefireProposalAfterMemberLeft(ceasefireProposal,team))cancelHostCeasefire('有玩家投降，停戰提議已取消；已生效的停戰不受影響。')
      const commandWarning=ok&&a.kind==='command'&&Number.isFinite(a.x)&&Number.isFinite(a.y)&&Array.isArray(a.ids)?game.commandAirAttackWarning(Number(a.x),Number(a.y),team,a.ids.filter(Number.isInteger) as number[]):undefined
      const actionResult={ok,message:commandWarning??(ok?actionSuccessMessage(a):reason)};guestActionDedup.remember(peerId,typeof p.requestId==='string'?p.requestId:'',roundId,actionResult);network.send({type:'action-result',requestId:typeof p.requestId==='string'?p.requestId:'',roundId,ok:actionResult.ok,message:actionResult.message},peerId);sendHandoffCheckpoint(Date.now(),'guest-action')
      sendPeerCheckpoint(peerId,'snapshot',true)
    }
  }else if(p.type==='rematch-proposal'&&p.roundId===roundId&&typeof p.proposalId==='string'&&rematchAvailable()){const accepted=Array.isArray(p.acceptedTeams)&&p.acceptedTeams.includes(playerTeam),acceptedCount=Array.isArray(p.acceptedTeams)?p.acceptedTeams.length:1;pendingGuestRematchId=accepted?'accepted:'+p.proposalId:'proposal:'+p.proposalId;if(accepted){rematchPrompt.classList.add('hidden');document.getElementById('result-copy')!.textContent=`等待再戰確認 ${acceptedCount}/${Number(p.total)||2}`}else setRematchCopy('房主提議與原班人馬再戰；同意後會在原房間整備全新戰局。',true)}
  else if(p.type==='rematch-progress'&&p.roundId===roundId&&pendingGuestRematchId.startsWith('proposal:')&&pendingGuestRematchId.slice('proposal:'.length)===p.proposalId){const copy=`等待再戰確認 ${Number(p.votes)||0}/${Number(p.total)||2}`;document.getElementById('result-copy')!.textContent=copy;document.getElementById('rematch-copy')!.textContent=copy}
  else if(p.type==='rematch-cancel'&&p.roundId===roundId&&((typeof p.requestId==='string'&&p.requestId===pendingGuestRematchId)||(typeof p.proposalId==='string'&&(pendingGuestRematchId===`proposal:${p.proposalId}`||pendingGuestRematchId===`accepted:${p.proposalId}`)))){const message=String(p.message||'再戰提議已取消；你仍留在原房間。');clearRematch();document.getElementById('result-copy')!.textContent=message}
  // 26 項：P2P 客端收到房主的停戰提議／進度／取消／生效通知。
  else if(handleCeasefirePacket(p)){}
  else if(p.type==='battle-go'&&(p.roundId??0)===roundId&&typeof p.gateId==='string'){countDownBattle(p.gateId)}
  else if(p.type==='host-paused'&&(p.roundId??0)===roundId&&typeof p.gateId==='string'){window.clearInterval(battleCountdown);battleGateId=p.gateId;showBattleGate('房主暫離，戰局已暫停；等待房主返回後一起恢復。')}
  else if(p.type==='host-left'&&(p.roundId??0)===roundId){handoffTrace('host-left-without-promotion',{roundId,tick:game?.tick,leaderEpoch:hostLeaderEpoch,details:{hasPendingCheckpoint:Boolean(pendingHandoff)}});setConnectionState('room-ended','房主已離開，本局已中止。可返回主畫面，或另開 AI 戰局；不會把中斷算作你的戰敗。')}
  else if(p.type==='matchmaking-wait'&&network.role==='guest'){updateJoinRequest('挑戰已送出，房主正在決定是否結束 AI 戰局；請等待回應。');status('挑戰已送出，房主正在決定是否應戰。')}
  else if(p.type==='battle-audio'&&network.role==='guest'&&(p.roundId??0)===roundId)playReplicatedBattleAudio(p.events??p.event)
  else if(p.type==='lobby'&&!started&&Array.isArray(p.players)){lobbyPlayers=p.players as V2LobbyPlayer[];if(p.mode==='2v2'||p.mode==='3v3'||p.mode==='4v4'||p.mode==='ffa')teamMode=p.mode;if(typeof p.nuclearEraEnabled==='boolean'){nuclearEraEnabled=p.nuclearEraEnabled;nuclearEraToggle.checked=nuclearEraEnabled;updateNuclearEraHelp(nuclearEraEnabled);refreshOpeningChoice()}const own=lobbyPlayers.find(player=>player.team===network.team);if(own)localReady=own.ready;renderLobbyControls()}
  else if(p.type==='chat'&&typeof p.text==='string')receiveChat(p)
  else if(p.type==='chat-error'&&typeof p.messageId==='string'&&typeof p.message==='string')rejectChatMessage(p.messageId,p.message)
  else if(p.type==='chat-status'&&typeof p.messageId==='string'&&Number.isInteger(p.delivered)&&Number.isInteger(p.total))setChatDeliveryStatus(p.messageId,Number(p.delivered),Number(p.total),p.complete===true)
  else if(p.type==='chat-ack')receiveAuthorityChatAck(p)
  else if(p.type==='start'&&p.state){void receiveStartCheckpoint(p.state as GameCheckpoint,`多人戰局進行中 · 席位 ${network.team+1}`,typeof p.gateId==='string'?p.gateId:undefined,Number.isInteger(p.roundId)?Number(p.roundId):0)}
  else if(p.type==='action-result'&&(p.roundId??0)===roundId){finishAction(String(p.requestId??''),p.ok===true,String(p.message??''))}
  else if(p.type==='snapshot'&&(p.roundId??0)===roundId&&p.state&&game){const cp=p.state as GameCheckpoint,tick=Number.isInteger(cp?.state?.tick)?Number(cp?.state?.tick):-1;if(tick<0){requestCheckpointResync('full-checkpoint-invalid-tick',game.tick,game.stateHash());return}const selected=[...game.selected],acceptable=snapshotGuard.canAccept(roundId,tick);if(acceptable&&game.restoreCheckpoint(cp)){snapshotGuard.commit(roundId,tick);noteHostSnapshot();authorityCheckpoint=cp;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud();reportGuestSnapshotHash();submitGuestPublicMatchAttestation()}else if(acceptable)requestCheckpointResync('full-checkpoint-rejected',tick,cp.hash)}
  else if(p.type==='snapshot-delta'&&(p.roundId??0)===roundId&&p.delta&&game){const delta=p.delta as GameCheckpointDelta,next=authorityCheckpoint&&applyCheckpointDelta(authorityCheckpoint,delta),tick=Number(delta.fields?.tick??game.tick);if(!next){requestCheckpointResync('delta-reconstruction-rejected',tick,delta.hash);return}const nextTick=Number.isInteger(next?.state?.tick)?Number(next?.state?.tick):-1;if(nextTick<0){requestCheckpointResync('delta-invalid-tick',game.tick,game.stateHash());return}const selected=[...game.selected],acceptable=snapshotGuard.canAccept(roundId,nextTick);if(acceptable&&game.restoreCheckpoint(next)){snapshotGuard.commit(roundId,nextTick);noteHostSnapshot();authorityCheckpoint=next;game.selected=new Set(selected.filter(id=>game!.units.some(u=>u.id===id)||game!.buildings.some(b=>b.id===id)));updateHud();reportGuestSnapshotHash();submitGuestPublicMatchAttestation()}else if(acceptable)requestCheckpointResync('delta-checkpoint-rejected',nextTick,next.hash)}
}
document.getElementById('play')!.addEventListener('click',start)
document.getElementById('play-ai-while-waiting')!.addEventListener('click',()=>void startAiWhileWaiting())
document.getElementById('matchmaking-toggle')!.addEventListener('click',()=>void toggleMatchmaking())
document.getElementById('accept-challenge')!.addEventListener('click',acceptChallenge)
document.getElementById('decline-challenge')!.addEventListener('click',declineChallenge)
document.getElementById('join-room-open')!.addEventListener('click',()=>{document.getElementById('join-room-panel')!.classList.remove('hidden');document.getElementById('room-code')!.focus();status('請輸入朋友分享的六位房間代碼。')})
document.getElementById('cancel-join-room')!.addEventListener('click',()=>{document.getElementById('join-room-panel')!.classList.add('hidden');status('請選擇「建立真人房間」或「加入真人房間」。')})
document.getElementById('publish-invite')!.addEventListener('click',()=>{const button=document.getElementById('publish-invite') as HTMLButtonElement;if(button.disabled)return;const wasPublished=button.dataset.published==='true';button.disabled=true;button.textContent=wasPublished?'正在取消公開…':'正在公開邀請…';button.setAttribute('aria-busy','true');if(!wasPublished){const displayName=resolveInviteDisplayName(nicknameInput.value,(document.getElementById('invite-nickname') as HTMLInputElement).value);if(!isIdentifiableName(displayName)){button.disabled=false;button.removeAttribute('aria-busy');button.textContent='公開邀請';const message='公開邀戰需要一個能認出你的稱呼：請先填寫稱呼，不能留空，也不能用「玩家」這類預設稱呼。';status(message);toast(message);refreshOpeningChoice();return}const sent=network.publishInvite(displayName);if(!sent){button.disabled=false;button.removeAttribute('aria-busy');button.textContent='公開邀請';toast('邀請設定沒有送出：請確認房間仍開啟且網路連線正常');return}window.setTimeout(()=>{if(!button.disabled)return;button.disabled=false;button.removeAttribute('aria-busy');button.textContent=button.dataset.published==='true'?'取消公開邀請':'公開邀請';toast('尚未收到邀請服務回覆；請重新整理邀請清單後再試一次')},5000);return}const sent=network.unpublishInvite();if(!sent){button.disabled=false;button.removeAttribute('aria-busy');button.textContent='取消公開邀請';toast('邀請設定沒有送出：請確認房間仍開啟且網路連線正常');return}window.setTimeout(()=>{if(!button.disabled)return;button.disabled=false;button.removeAttribute('aria-busy');button.textContent=button.dataset.published==='true'?'取消公開邀請':'公開邀請';toast('尚未收到邀請服務回覆；請重新整理邀請清單後再試一次')},5000)})
document.getElementById('refresh-invites')!.addEventListener('click',()=>{void refreshPublicInvites();void refreshPublicHistory()})
document.getElementById('copy-room-code')!.addEventListener('click',async()=>{const code=document.getElementById('room-share-code')!.textContent??'';try{await navigator.clipboard.writeText(code);toast('房間代碼已複製，傳給朋友即可加入。')}catch{const input=document.createElement('textarea');input.value=code;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const copied=document.execCommand('copy');input.remove();toast(copied?'房間代碼已複製，傳給朋友即可加入。':`房間代碼：${code}，可直接選取複製。`)}})
function currentRoomShareUrl(){const url=new URL(location.href);url.search='';url.hash=`join=${encodeURIComponent(document.getElementById('room-share-code')!.textContent??'')}`;return url.toString()}
async function copyRoomShareText(text:string,success:string){try{await navigator.clipboard.writeText(text);toast(success);return}catch{const input=document.createElement('textarea');input.value=text;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();const copied=document.execCommand('copy');input.remove();if(copied){toast(success);return}const manual=document.getElementById('room-share-url-copy') as HTMLInputElement|null;if(manual){manual.focus();manual.select();toast('複製未成功；已選取下方加入連結，請手動複製。')}else toast('複製未成功；請手動複製完整加入連結。')}}
document.getElementById('copy-room-link')!.addEventListener('click',()=>void copyRoomShareText(currentRoomShareUrl(),'加入連結已複製，傳給朋友即可直接填入房號。'))
document.getElementById('room-share-url-copy')!.addEventListener('click',event=>{const input=event.currentTarget as HTMLInputElement;input.focus();input.select()})
const roomShareButton=document.getElementById('share-room-link') as HTMLButtonElement
if(typeof navigator.share==='function')roomShareButton.classList.remove('hidden')
roomShareButton.addEventListener('click',async()=>{try{await navigator.share({title:'加入南海爭霸房間',text:`加入房間 ${document.getElementById('room-share-code')!.textContent??''}`,url:currentRoomShareUrl()})}catch(error){if(error instanceof DOMException&&error.name==='AbortError')return;toast('系統分享沒有開啟；可改用「複製加入連結」。')}})
document.getElementById('create-room')!.addEventListener('click',async()=>{try{status('正在連接訊號服務並建立房間…');resetChatRoom();clearRematch();roundId=0;hostLeaderEpoch=0;pendingHandoff=null;handoffCandidatePeerId='';lastHandoffCheckpointAt=0;originalHumanSeats.clear();online=true;roomReady=false;localReady=false;playerTeam=0;hostHumans.clear();peerProtocolVersions.clear();peerFactions.clear();peerNicknames.clear();peerReady.clear();peerConversation.clear();document.getElementById('join-room-panel')!.classList.add('hidden');if(authConfigured)await network.createAuthoritative(roomCapacity,chosenMap,teamMode,chosen,nuclearEraEnabled,playerNickname());else await network.create(roomCapacity,(document.getElementById('share-city') as HTMLInputElement).checked,teamMode);if(!network.authoritative&&network.turnConnectionNotice)toast(network.turnConnectionNotice);(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;roomReady=true;document.getElementById('room-share-code')!.textContent=network.code;document.getElementById('room-share')!.classList.remove('hidden');const roomUrl=currentRoomShareUrl(),roomLink=document.getElementById('room-share-link') as HTMLAnchorElement;roomLink.href=roomUrl;roomLink.textContent=roomUrl;(document.getElementById('room-share-url-copy') as HTMLInputElement).value=roomUrl;try{await QRCode.toCanvas(document.getElementById('room-qr') as HTMLCanvasElement,roomUrl,{width:160,margin:1,color:{dark:'#102029',light:'#fff5dc'}})}catch(error){console.warn('房間 QR Code 產生失敗',error);toast('QR Code 暫時無法產生，仍可複製加入連結。')}if(!network.authoritative)lobbyPlayers=peerLobby();renderLobbyControls();if(wantsPublicInvite){const validated=validateOpeningChoice({nickname:nicknameInput.value,wantsPublicInvite:true});if(validated.ok)document.getElementById('publish-invite')!.click();else{status(validated.message);toast(validated.message)}}}catch(error){online=false;roomReady=false;(document.getElementById('share-city') as HTMLInputElement).disabled=false;const copy=connectionErrorCopy(error);status(copy);toast(copy)}})
document.getElementById('join-room')!.addEventListener('click',async()=>{if(joinAttemptPending)return;pendingStart=null;clearRematch();roundId=0;originalHumanSeats.clear();const validatedCode=validateRoomCode((document.getElementById('room-code') as HTMLInputElement).value);if(!validatedCode.ok){updateJoinRequest(validatedCode.message,false);status(validatedCode.message);toast(validatedCode.message);return}const code=validatedCode.code;const attempt=++joinSequence;status('正在連接訊號服務並加入房間…');updateJoinRequest('正在傳送挑戰，請稍候…');try{resetChatRoom();online=true;roomReady=false;localReady=false;const takeoverToken=pendingSeatTakeover?.code===code?pendingSeatTakeover.token:'';if(takeoverToken&&authConfigured)throw new Error('一次性真人接手連結目前只適用於公開 P2P 房間。');if(pendingSeatTakeover&&pendingSeatTakeover.code!==code)pendingSeatTakeover=null;if(authConfigured)await network.joinAuthoritative(code,chosen,playerNickname());else await network.join(code,(document.getElementById('share-city') as HTMLInputElement).checked,playerNickname(),takeoverToken);if(attempt!==joinSequence)return;if(takeoverToken){pendingSeatTakeover=null;history.replaceState(null,'',location.pathname+location.search)}if(!network.authoritative&&network.turnConnectionNotice)toast(network.turnConnectionNotice);(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;roomReady=true;updateJoinRequest('挑戰已送出，正在等待房主回應。');playerTeam=network.team as Team;renderLobbyControls();if(preJoinState.phase==='active'&&preJoinState.role==='visitor'){endPreJoinLocal('accepted','已加入房間。');closePreJoinTransport()}
// v1.813（A-22）：入房後仍在洽談（尚未接受應戰）要讓房主在名單上看得出來。
if(publicInviteConversationActive)network.send({type:'conversation',active:true});
if(publicInviteConversationPending){publicInviteConversationPending=false;document.getElementById('chat-panel')!.classList.remove('hidden');chatDock.classList.add('open');document.getElementById('chat-toggle')!.setAttribute('aria-expanded','true');syncChatUnread();(document.getElementById('chat-input') as HTMLInputElement).focus();updateJoinRequest('已進入邀請房間；可以先和房主聊聊，再決定是否應戰。')}status(publicInviteConversationActive?`邀請洽談中 · 席位 ${playerTeam+1} · 尚未接受應戰；聊完可按「接受邀請並準備」或婉拒離開。`:network.authoritative?`已加入房間 ${network.code}，席位 ${playerTeam+1}；等待房主開戰`:`已加入房間 ${network.code}，席位 ${playerTeam+1}；正在建立直連，可先按「準備開戰」`)}catch(error){if(attempt!==joinSequence)return;publicInviteConversationPending=false;publicInviteConversationActive=false;updateJoinRequest('挑戰未送達，請確認房間代碼後再試一次。',false);online=false;roomReady=false;(document.getElementById('share-city') as HTMLInputElement).disabled=false;const message=connectionErrorCopy(error);status(message);toast(message)}})
document.getElementById('reconnect')!.addEventListener('click',async()=>{const code=network.code;if(!code){status('找不到房間代碼，請回到主畫面重新加入');return}if(connectionState==='room-ended'){status('房間已結束，無法重新連線');return}const attempt=++joinSequence;const previousTeam=playerTeam;const button=document.getElementById('reconnect') as HTMLButtonElement;button.disabled=true;status('正在重新連線並取得最新戰局…');clearPendingRoundActions();try{if(network.authoritative)await network.joinAuthoritative(code,chosen,playerNickname());else await network.join(code,(document.getElementById('share-city') as HTMLInputElement).checked,playerNickname());if(attempt!==joinSequence)return;(document.getElementById('share-city') as HTMLInputElement).disabled=!network.authoritative;playerTeam=network.team as Team;online=true;clearConnectionState();if(started&&network.team!==previousTeam)toast('注意：重連後的席位與斷線前不同，請確認戰場狀態。');status(`已重新連線至房間 ${network.code}，正在還原席位 ${playerTeam+1}`)}catch(error){if(attempt!==joinSequence)return;if(classifyRoomError(String(error))==='room-ended')setConnectionState('room-ended',String(error));else{const copy=connectionErrorCopy(error);status('重新連線失敗：'+copy);toast(copy);button.classList.remove('hidden')}}finally{if(attempt===joinSequence)button.disabled=false}})
document.getElementById('again')!.addEventListener('click',()=>{if(!online){start();return}requestRematch()})
document.getElementById('rematch-accept')!.addEventListener('click',acceptRematchPrompt)
document.getElementById('rematch-decline')!.addEventListener('click',declineRematchPrompt)
document.getElementById('ceasefire-accept')!.addEventListener('click',acceptCeasefirePrompt)
document.getElementById('ceasefire-decline')!.addEventListener('click',declineCeasefirePrompt)
void refreshPublicInvites();void refreshPublicHistory();window.setInterval(()=>{if(document.visibilityState==='visible')void refreshPublicInvites()},8_000);window.setInterval(()=>{if(document.visibilityState==='visible')void refreshPublicHistory()},30_000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){void refreshPublicInvites();void refreshPublicHistory()}})
document.getElementById('return-main-menu')!.addEventListener('click',returnToMainMenu)
document.getElementById('intro-sound')!.addEventListener('click',async()=>{try{enableAllAudio();await unlockAudio();const previewed=await audio.previewBattleSounds();if(previewed){const button=document.getElementById('intro-sound')!;button.textContent='音樂與音效已開啟（已試聽）';button.setAttribute('aria-pressed','true')}toast(previewed?'已試聽刀劍、弓箭與馬蹄聲；背景音樂和戰鬥音效已開啟':'音效無法啟動，請檢查瀏覽器設定')}catch{toast('聲音啟動失敗，請確認瀏覽器允許播放聲音')}})
document.getElementById('sound')!.addEventListener('click',async()=>{const button=document.getElementById('sound')!;if(button.getAttribute('data-audio-ready')!=='true'){try{await unlockAudio();toast('背景音樂與遊戲音效已啟用')}catch{toast('聲音啟動失敗，請確認瀏覽器允許播放聲音')}return}const muted=audio.toggleMute();button.textContent=muted?'聲音關':'聲音開';button.title=muted?'開啟背景音樂與遊戲音效':'關閉背景音樂與遊戲音效';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(!muted));toast(muted?'背景音樂與遊戲音效已關閉':'背景音樂與遊戲音效已開啟')})
document.getElementById('preview-naval-audio')!.addEventListener('click',async()=>{const button=document.getElementById('preview-naval-audio') as HTMLButtonElement;button.disabled=true;button.textContent='正在備妥海戰音效…';try{const played=await audio.previewNavalBattle();toast(played?'正在播放海戰音效：開炮後接續命中':'海戰音效尚未備妥，請檢查連線後再試一次')}catch{toast('海戰音效預覽失敗，請重新載入遊戲')}finally{button.disabled=false;button.textContent='試聽海戰音效（開炮與命中）'}})
document.getElementById('battle-info-toggle')!.addEventListener('click',()=>{const button=document.getElementById('battle-info-toggle')!,panel=document.querySelector('.info-panel')!,open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));panel.classList.toggle('mobile-info-open',open)})
document.getElementById('battle-log-toggle')!.addEventListener('click',()=>{const button=document.getElementById('battle-log-toggle')!,log=document.getElementById('battle-message-log')!,open=button.getAttribute('aria-expanded')!=='true';button.setAttribute('aria-expanded',String(open));log.classList.toggle('hidden',!open);if(open){battleLogUnread=0;syncBattleLogButton()}})
document.getElementById('clear-selection')!.addEventListener('click',()=>{if(!game||!game.selected.size)return;game.selected.clear();lastTouchTap=null;patrolCommandPending=false;guardCommandPending=false;updateHud();toast('已取消選取；不會下達移動命令')})
document.getElementById('b2-takeoff')!.addEventListener('click',()=>{if(!game)return;const unit=game.units.find(value=>value.team===playerTeam&&value.type==='b2'&&value.airParked&&game!.selected.has(value.id));if(!unit)return;if(online&&(network.role==='guest'||network.authoritative)){act({kind:'command',x:unit.x,y:unit.y,ids:[unit.id],mode:'takeoff'});updateHud();return}const ok=game.command(unit.x,unit.y,playerTeam,[unit.id],'takeoff');toast(ok?'B-2 已起飛；請再按「核打擊」指定地點':'B-2 起飛命令未能下達');updateHud()})
document.getElementById('b2-nuclear-target')!.addEventListener('click',()=>{if(!game)return;nuclearStrikePending=!nuclearStrikePending;document.getElementById('b2-nuclear-target')!.setAttribute('aria-pressed',String(nuclearStrikePending));updateHud();toast(nuclearStrikePending?touchControls?'核打擊模式已開啟：點地面指定爆心':'核打擊模式已開啟：左鍵指定爆心；右鍵仍是飛行航點；按按鈕或 Esc 取消':'已取消核打擊模式')})
const musicSliders=[document.getElementById('music-volume'),document.getElementById('intro-music-volume')].filter((value):value is HTMLInputElement=>value instanceof HTMLInputElement)
const sfxSliders=[document.getElementById('sfx-volume'),document.getElementById('intro-sfx-volume')].filter((value):value is HTMLInputElement=>value instanceof HTMLInputElement)
const musicLevels=[document.getElementById('music-volume-value'),document.getElementById('intro-music-volume-value')].filter((value):value is HTMLOutputElement=>value instanceof HTMLOutputElement)
const sfxLevels=[document.getElementById('sfx-volume-value'),document.getElementById('intro-sfx-volume-value')].filter((value):value is HTMLOutputElement=>value instanceof HTMLOutputElement)
const cameraSettings=document.createElement('section');cameraSettings.className='audio-settings camera-speed-settings';cameraSettings.setAttribute('aria-label','相機移動速度設定')
const cameraLabel=document.createElement('label'),cameraValue=document.createElement('output'),cameraSlider=document.createElement('input')
cameraLabel.htmlFor='camera-speed';cameraLabel.append('鍵盤／邊緣平移速度 ',cameraValue);cameraSlider.id='camera-speed';cameraSlider.type='range';cameraSlider.min='200';cameraSlider.max='1200';cameraSlider.step='10';cameraSlider.setAttribute('aria-label','鍵盤與畫面邊緣相機平移速度');cameraSettings.append(cameraLabel,cameraSlider)
const cameraKeysLabel=document.createElement('label'),cameraKeys=document.createElement('select');cameraKeys.id='camera-key-preset';cameraKeysLabel.htmlFor=cameraKeys.id;cameraKeysLabel.textContent='相機移動按鍵 ';cameraKeys.setAttribute('aria-label','相機移動按鍵配置');cameraKeys.add(new Option('QWSD（預設）','qwsd'));cameraKeys.add(new Option('IJKL','ijkl'));cameraSettings.append(cameraKeysLabel,cameraKeys)
const hudScaleLabel=document.createElement('label'),hudScaleValue=document.createElement('output'),hudScaleSlider=document.createElement('input');hudScaleLabel.htmlFor='hud-scale';hudScaleLabel.append('戰場介面大小 ',hudScaleValue);hudScaleSlider.id='hud-scale';hudScaleSlider.type='range';hudScaleSlider.min='85';hudScaleSlider.max='125';hudScaleSlider.step='5';hudScaleSlider.setAttribute('aria-label','戰場介面大小，85% 至 125%');cameraSettings.append(hudScaleLabel,hudScaleSlider)
document.getElementById('preview-naval-audio')!.before(cameraSettings)
try{const savedCameraSpeed=Number(localStorage.getItem('nanhai-camera-speed-v1')),savedCameraKeys=localStorage.getItem('nanhai-camera-keys-v1'),savedHudScale=Number(localStorage.getItem('nanhai-hud-scale-v1'));if(Number.isFinite(savedCameraSpeed)&&savedCameraSpeed>=200&&savedCameraSpeed<=1200)cameraMoveSpeed=savedCameraSpeed;if(savedCameraKeys==='ijkl')cameraKeyPreset=savedCameraKeys;if(Number.isFinite(savedHudScale)&&savedHudScale>=85&&savedHudScale<=125)hudScale=savedHudScale}catch{}
cameraSlider.value=String(cameraMoveSpeed);cameraValue.textContent=`${cameraMoveSpeed} 單位／秒`
cameraKeys.value=cameraKeyPreset
hudScaleSlider.value=String(hudScale);hudScaleValue.textContent=`${hudScale}%`;document.documentElement.style.setProperty('--hud-scale',String(hudScale/100))
cameraSlider.addEventListener('input',()=>{cameraMoveSpeed=Number(cameraSlider.value);cameraValue.textContent=`${cameraMoveSpeed} 單位／秒`;try{localStorage.setItem('nanhai-camera-speed-v1',String(cameraMoveSpeed))}catch{}})
cameraKeys.addEventListener('change',()=>{cameraKeyPreset=cameraKeys.value==='ijkl'?'ijkl':'qwsd';try{localStorage.setItem('nanhai-camera-keys-v1',cameraKeyPreset)}catch{}})
hudScaleSlider.addEventListener('input',()=>{hudScale=Number(hudScaleSlider.value);hudScaleValue.textContent=`${hudScale}%`;document.documentElement.style.setProperty('--hud-scale',String(hudScale/100));try{localStorage.setItem('nanhai-hud-scale-v1',String(hudScale))}catch{}})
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
document.getElementById('surrender')!.addEventListener('click',()=>{if(!game||replayMode)return;if(online&&(network.role==='guest'||network.authoritative))act({kind:'surrender'});else game.surrender(playerTeam);if(ceasefireProposal&&ceasefireProposal.electorate.includes(playerTeam))cancelHostCeasefire('你已投降，停戰提議隨之取消。');paused=false;document.getElementById('pause')!.classList.add('hidden');toast(online&&teamMode!=='ffa'?'已提交聯盟投降':'已提交投降')})
const CHECKPOINT_KEY='nanhai-v2-checkpoint-v21'
const LEGACY_CHECKPOINT_KEYS=['nanhai-v2-checkpoint-v20','nanhai-v2-checkpoint-v19','nanhai-v2-checkpoint-v18','nanhai-v2-checkpoint-v17','nanhai-v2-checkpoint-v16','nanhai-v2-checkpoint-v15','nanhai-v2-checkpoint-v14','nanhai-v2-checkpoint-v13','nanhai-v2-checkpoint-v12','nanhai-v2-checkpoint-v11','nanhai-v2-checkpoint-v10','nanhai-v2-checkpoint-v9'] as const
const checkpointActions=document.querySelector('.checkpoint-actions')!
const exportSaveButton=document.createElement('button');exportSaveButton.id='download-checkpoint';exportSaveButton.className='gold-button';exportSaveButton.textContent='下載存檔';checkpointActions.insertBefore(exportSaveButton,document.getElementById('export-replay'))
const importSaveButton=document.createElement('button');importSaveButton.id='upload-checkpoint';importSaveButton.className='gold-button';importSaveButton.textContent='上傳存檔';checkpointActions.insertBefore(importSaveButton,document.getElementById('export-replay'))
const multiplayerReplayButton=document.createElement('button');multiplayerReplayButton.id='download-multiplayer-replay';multiplayerReplayButton.className='gold-button hidden';multiplayerReplayButton.textContent='下載多人戰局重播';document.querySelector('.pause-card')!.insertBefore(multiplayerReplayButton,document.getElementById('reconnect'))
// 26 項：戰場選單的停戰控制（只在多人戰局顯示；單人戰局隱藏）。秒數選項與 ceasefire.ts 的可選秒數一致。
const ceasefireControls=document.createElement('div');ceasefireControls.id='ceasefire-controls';ceasefireControls.className='ceasefire-controls hidden';const ceasefireLabel=document.createElement('label');ceasefireLabel.setAttribute('for','ceasefire-duration');ceasefireLabel.textContent='停戰秒數';const ceasefireDuration=document.createElement('select');ceasefireDuration.id='ceasefire-duration';ceasefireDuration.setAttribute('aria-label','停戰秒數');for(const seconds of CEASEFIRE_DURATIONS){const option=document.createElement('option');option.value=String(seconds);option.textContent=`${seconds} 秒`;ceasefireDuration.append(option)}ceasefireDuration.value=String(ceasefireDurationSeconds);ceasefireDuration.addEventListener('change',()=>{ceasefireDurationSeconds=normalizeCeasefireDuration(Number(ceasefireDuration.value))});const ceasefireButton=document.createElement('button');ceasefireButton.id='ceasefire-propose';ceasefireButton.className='gold-button';ceasefireButton.type='button';ceasefireButton.textContent='提議停戰';ceasefireButton.addEventListener('click',()=>{proposeCeasefire()});const ceasefireStatus=document.createElement('p');ceasefireStatus.id='ceasefire-status';ceasefireStatus.className='ceasefire-status';ceasefireStatus.setAttribute('role','status');ceasefireControls.append(ceasefireLabel,ceasefireDuration,ceasefireButton,ceasefireStatus);document.querySelector('.pause-card')!.insertBefore(ceasefireControls,document.getElementById('surrender'))
multiplayerReplayButton.addEventListener('click',()=>{
  if(!online||!started||!game){toast('目前沒有可下載的多人戰局重播');return}
  if(network.authoritative){network.send({type:'export-replay',requestId:`replay-${Date.now()}`});toast('正在整理多人戰局重播…');return}
  if(network.role==='guest'){if(p2pReplayRequestId||p2pReplayTransfer){toast('多人重播正在整理或接收，請等待目前這次完成。');return}const requestId=`replay-${Date.now()}`;p2pReplayRequestId=requestId;if(!network.send({type:'export-replay',requestId,roundId})){finishP2PReplayTransfer('無法向房主要求重播檔；請確認連線狀態。');return}multiplayerReplayButton.textContent='等待房主整理重播…';p2pReplayRequestTimeout=window.setTimeout(()=>finishP2PReplayTransfer('房主尚未回傳多人重播，請確認連線後再試。'),60_000);toast('正在由房主整理多人重播…');return}
  if(network.role!=='host'){toast('請由房主下載多人戰局重播');return}
  const replay=game.replayData();if(!replay){toast(game.replayRecordingOverflowed?'重播指令超過儲存上限，這場多人戰局無法下載':'目前無法匯出這場多人重播');return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(replay)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`nanhai-multiplayer-replay-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('多人戰局重播檔已下載；結束戰局後可從戰場選單載入播放')
})
const checkpointFile=document.createElement('input');checkpointFile.id='checkpoint-file';checkpointFile.type='file';checkpointFile.accept='application/json,.json';checkpointFile.className='hidden';checkpointActions.append(checkpointFile)
exportSaveButton.addEventListener('click',()=>{if(!game||online||replayMode){toast(!game?'目前沒有可下載的戰局。':online?'多人戰局目前不支援下載存檔。':'重播期間不能下載戰局存檔。');return}const data=game.checkpoint(),url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`nanhai-save-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('戰局存檔已下載')})
importSaveButton.addEventListener('click',()=>{if(online){toast('多人戰局不能載入單人存檔');return}checkpointFile.click()})
checkpointFile.addEventListener('change',async()=>{const file=checkpointFile.files?.[0];if(!file)return;const token=++checkpointImportToken,previousGame=game;try{if(online)throw new Error('多人戰局不能載入單人存檔');if(file.size>8*1024*1024)throw new Error('存檔超過 8 MiB 上限');const text=await file.text();if(token!==checkpointImportToken||game!==previousGame||online)return;const candidate=new RTSGame('jianguo');if(!candidate.restoreCheckpoint(JSON.parse(text)))throw new Error('存檔損毀或版本不相容');clearControlGroups();game=candidate;playerTeam=0;started=true;frameRecoveryPaused=false;consecutiveFrameFailures=0;scheduleMapHelpCollapse();paused=false;replayMode=false;lastTime=0;accumulator=0;document.getElementById('pause')!.classList.add('hidden');document.getElementById('intro')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===playerTeam);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);updateHud();toast('已從上傳檔案還原戰局')}catch(error){if(token===checkpointImportToken)toast(error instanceof Error?`載入存檔失敗：${error.message}`:'載入存檔失敗：檔案無法讀取')}finally{if(token===checkpointImportToken)checkpointFile.value=''}})
document.getElementById('save-checkpoint')!.addEventListener('click',()=>{
  if(!game){toast('目前沒有可儲存的戰局；請先開始一場單人遊戲。');return}
  try{localStorage.setItem(CHECKPOINT_KEY,JSON.stringify(game.checkpoint()));toast('戰局已儲存在此裝置')}
  catch{toast('儲存失敗：瀏覽器無法使用本機儲存空間')}
})
document.getElementById('load-checkpoint')!.addEventListener('click',()=>{
  if(!game){toast('目前沒有可載入戰局；請先開始一場單人遊戲。');return}if(replayMode){toast('重播期間不能載入戰局，請先結束重播。');return}
  try{
    const savedEntries=[{key:CHECKPOINT_KEY,value:localStorage.getItem(CHECKPOINT_KEY)},...LEGACY_CHECKPOINT_KEYS.map(key=>({key,value:localStorage.getItem(key)}))]
    let loadedKey:string|undefined
    for(const entry of savedEntries){if(!entry.value)continue;try{if(game.restoreCheckpoint(JSON.parse(entry.value))){loadedKey=entry.key;break}}catch{}}
    if(!loadedKey){toast(savedEntries.some(entry=>entry.value)?'戰局資料損毀或版本不相容':'找不到已儲存的戰局');return}
    if(loadedKey!==CHECKPOINT_KEY)try{localStorage.setItem(CHECKPOINT_KEY,JSON.stringify(game.checkpoint()))}catch(error){console.warn('Legacy checkpoint loaded but could not be migrated to the v21 storage key',error)}
    clearControlGroups();lastTime=0;accumulator=0;renderer.center(1100,700);updateHud();toast('已載入儲存的戰局')
  }catch{toast('載入失敗：儲存資料無法讀取')}
})
document.getElementById('export-replay')!.addEventListener('click',()=>{
  if(!game||online||replayMode){toast('重播匯出目前僅支援單人戰局');return}
  const data=game.replayData();if(!data){toast('目前無法匯出這場重播');return}
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=`nanhai-replay-${new Date().toISOString().replace(/[:.]/g,'-')}.json`;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);toast('重播檔已匯出')
})
document.getElementById('choose-replay')!.addEventListener('click',()=>{if(online){toast('請先結束多人戰局，再從戰場選單載入重播檔');return}(document.getElementById('replay-file') as HTMLInputElement).click()})
document.getElementById('replay-file')!.addEventListener('change',async event=>{
  const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];if(!file)return
  replaySeekToken++
  try{const replay=loadReplay(JSON.parse(await file.text()));if(!replay){toast('重播檔損毀或版本不相容');return}network.close();online=false;clearControlGroups();playerTeam=0;game=replay;started=true;frameRecoveryPaused=false;consecutiveFrameFailures=0;scheduleMapHelpCollapse();paused=false;replayMode=true;replayPlaying=true;replaySpeed=1;replayFinishNotified=false;buildMode=null;wallLineStart=null;renderer.buildGhost=null;renderer.buildLineAnchor=null;lastTime=0;accumulator=0;document.getElementById('result')!.classList.add('hidden');document.getElementById('pause')!.classList.add('hidden');document.getElementById('intro')!.classList.add('hidden');document.getElementById('top-hud')!.classList.remove('hidden');document.getElementById('bottom-hud')!.classList.remove('hidden');const home=game.buildings.find(building=>building.type==='hq'&&building.team===0);renderer.center(home?.x??WORLD.width/2,home?.y??WORLD.height/2);updateHud();toast('重播播放中')}catch{toast('重播檔無法讀取')}finally{input.value=''}
})
document.querySelectorAll<HTMLButtonElement>('.tab').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab as typeof tab;document.querySelectorAll('.tab').forEach(v=>v.classList.toggle('active',v===b));renderCommands()}))
document.getElementById('nuclear-era-open')!.addEventListener('click',()=>{
  if(!game)return
  game.selected.clear()
  commandContextKey='general'
  tab='era'
  updateHud()
})

function updateCommandContext(selected:Array<UnitState|RTSGame['buildings'][number]>){
  const tabs=Array.from(document.querySelectorAll<HTMLButtonElement>('.tab')),panel=document.getElementById('command-context')!,art=document.getElementById('selection-art')!
  const single=selected.length===1?selected[0]:null,key=!single?(selected.length?`group-${selected.length}`:'general'):'queue'in single?`building-${single.type}`:`unit-${single.type}`
  const allowed:string[]=!single?['build','train','era','research','market']:('queue'in single)?single.type==='hq'?['era','research','train']:UNIT_BUILD_TABS(single.type):single.type==='worker'?['build','train']:[]
  const contextualDefault=allowed[0]
  // Era, research and market are team-wide commands. Keep them reachable while
  // a unit or non-HQ building is selected, including on mobile where the
  // right-side nuclear-era shortcut is hidden.
  const globalTabs=['era','research','market']
  for(const globalTab of globalTabs)if(!allowed.includes(globalTab))allowed.push(globalTab)
  if(key!==commandContextKey){commandContextKey=key;if(contextualDefault)tab=contextualDefault as typeof tab;else if(!globalTabs.includes(tab))tab='era'}
  if(!allowed.includes(tab)&&allowed.length)tab=allowed[0] as typeof tab
  tabs.forEach(button=>{button.hidden=!allowed.includes(button.dataset.tab??'');button.classList.toggle('active',button.dataset.tab===tab)})
  const context=!single?(selected.length?`已選取 ${selected.length} 個單位 · 右鍵下令`: '選取單位或建築，查看專屬操作'):('queue'in single)?single.type==='hq'?'主城｜升級時代、研發科技；滑鼠右鍵可設定生產集合點':`${BUILDING_NAMES[single.type]}｜查看訓練佇列與集合點`:(single.type==='worker'?'拓荒者｜點未完工己方建築可續建或協助施工；施工期間無法改派':single.type==='giant-mech'?'巨神兵｜右鍵移動／攻擊；受傷後右鍵己方機甲工坊可返廠修復':'作戰部隊｜右鍵移動／攻擊；按 P 設巡邏，按 G 設防守位置')
  panel.textContent=context
  art.className='selection-art';art.replaceChildren();art.style.backgroundImage='';art.style.backgroundPosition='';art.style.backgroundSize=''
  delete art.dataset.selectionId
  art.removeAttribute('aria-label')
  if(single){art.dataset.selectionId=String(single.id);art.setAttribute('aria-label',`所選${'queue'in single?BUILDING_NAMES[single.type]:UNIT_NAMES[single.type]}特寫`)}
  if(single&&'queue'in single&&(single.type==='mech-yard'||single.type==='nuclear-plant')){art.style.backgroundImage=`url('${single.type==='mech-yard'?mechYardImageUrl:nuclearPlantImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('building-preview')}
  else if(single&&'queue'in single&&(single.type==='wall'||single.type==='gate'))drawFortificationSelection(art,single.type,single.team)
  else if(single&&'queue'in single){const era=game?.era[single.team]??0;if(single.type==='plantation'){art.style.backgroundImage=`url('${plantationImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='house'&&era>0&&era<4){art.style.backgroundImage=`url('${eraHouseSheetUrls[era]}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='windfarm'&&era===0){art.style.backgroundImage=`url('${windfarmImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='church'){art.style.backgroundImage=`url('${churchImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='quarry'){art.style.backgroundImage=`url('${quarryImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else if(single.type==='shelter'){art.style.backgroundImage=`url('${shelterImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('building-preview')}else if(single.type==='mine'){art.style.backgroundImage=`url('${mineImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center'}else{const [column,row]=buildingSpriteCell[single.type]??[0,0];art.style.backgroundImage=`url('${buildingEraSheetUrls[era]}')`;art.style.backgroundSize='400% 300%';art.style.backgroundPosition=`${column/3*100}% ${row/2*100}%`}art.classList.add('building-preview')}
  else if(single&&'carrying'in single&&single.type==='b2'){art.style.backgroundImage=`url('${b2ImageUrl}')`;art.style.backgroundSize='400% 400%';art.style.backgroundPosition='0% 0%';art.classList.add('unit-preview')}
  else if(single&&'carrying'in single&&single.type==='giant-mech'){const column=giantMechFacingColumn(single.heading??0);art.style.backgroundImage=`url('${giantMechImageUrl}')`;art.style.backgroundSize='400% 400%';art.style.backgroundPosition=`${column/3*100}% 0%`;art.classList.add('unit-preview')}
  else if(single&&'carrying'in single&&single.type==='carrier'){art.style.backgroundImage=`url('${carrierImageUrl}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('unit-preview')}
  else if(single&&'carrying'in single&&single.type==='aa-vehicle'){art.style.backgroundImage=`url('${aaVehicleSheetUrls[game?.factions[single.team]??chosen]}')`;art.style.backgroundSize='contain';art.style.backgroundPosition='center';art.classList.add('unit-preview')}
  else if(single&&'carrying'in single){const sprite=unitSpriteArt(single.type,game?.factions[single.team]??chosen,game?.era[single.team]??0);art.style.backgroundImage=`url('${sprite.url}')`;art.style.backgroundSize='400% 400%';art.style.backgroundPosition=`${sprite.index%4/3*100}% ${Math.floor(sprite.index/4)/3*100}%`;art.classList.add('unit-preview')}
}

function UNIT_BUILD_TABS(type:BuildingType):string[]{return Object.entries(UNIT).some(([unitType,unit])=>unit.home===type&&unitType!=='priest')?['train']:[]}

function drawFortificationSelection(art:HTMLElement,type:'wall'|'gate',team:Team){
  const canvas=document.createElement('canvas');canvas.width=448;canvas.height=336;canvas.setAttribute('aria-hidden','true')
  const c=canvas.getContext('2d');if(!c)return
  c.scale(2,2);c.translate(0,0)
  const accent=FACTIONS[game?.factions[team]??chosen].color
  c.fillStyle='#0008';c.beginPath();c.ellipse(112,270,84,18,0,0,Math.PI*2);c.fill()
  if(type==='wall'){
    c.fillStyle='#4c4a43';c.strokeStyle='#1f292b';c.lineWidth=3;c.fillRect(20,112,184,132);c.strokeRect(20,112,184,132)
    for(let i=0;i<5;i++){
      const x=23+i*36.5;c.fillStyle=i%2?'#777267':'#908777';c.fillRect(x,116,34,60)
      c.fillStyle=i%2?'#928a7b':'#777267';c.fillRect(x,181,34,59)
      c.strokeStyle='#4d4a43';c.lineWidth=2;c.strokeRect(x,116,34,60);c.strokeRect(x,181,34,59)
      if(i%2===0){c.fillStyle='#a49a87';c.fillRect(x+3,101,28,15);c.strokeRect(x+3,101,28,15)}
    }
    c.fillStyle=accent;c.globalAlpha=.92;c.fillRect(23,190,178,7);c.globalAlpha=1
  }else{
    for(const x of [42,152]){c.fillStyle='#777267';c.strokeStyle='#242c2d';c.lineWidth=4;c.fillRect(x,72,54,176);c.strokeRect(x,72,54,176);c.fillStyle='#a69c86';c.fillRect(x-5,64,64,17);c.strokeRect(x-5,64,64,17);for(let row=0;row<4;row++){c.fillStyle='#554f45';c.fillRect(x+4,103+row*32,46,4)}}
    c.fillStyle='#51392b';c.strokeStyle='#bd9b63';c.lineWidth=4;c.fillRect(78,111,90,132);c.strokeRect(78,111,90,132)
    c.fillStyle='#35291f';c.fillRect(84,118,78,119);c.strokeStyle='#d5b477';c.lineWidth=2;c.beginPath();c.moveTo(123,118);c.lineTo(123,237);c.stroke()
    c.fillStyle='#e6ce91';c.beginPath();c.arc(116,177,3,0,Math.PI*2);c.arc(130,177,3,0,Math.PI*2);c.fill()
    c.fillStyle=accent;c.fillRect(44,248,160,7)
  }
  art.replaceChildren(canvas);art.classList.add('fortification-preview')
}

function actionButton(name:string,glyph:string,cost:string,locked:boolean,handler:()=>void,progress:{percent:number;label:string}|null=null,lockHint='目前尚未解鎖或條件不足'){return createActionButton(name,glyph,cost,locked,handler,progress,lockHint,()=>{commandGridPointerInside=false},()=>{commandGridPointerReleased=true;setTimeout(()=>{if(commandGridPointerReleased){commandGridPointerReleased=false;commandGridDeferred=false;updateHud()}},0)})}
function nuclearFuelHarvestButton(nextEra:number){
  if(!game?.nuclearEraEnabled||game.era[playerTeam]<2||game.era[playerTeam]>=4||game.wallets[playerTeam].fuel>=ERA_COST[nextEra].fuel)return null
  const home=game.buildings.find(building=>building.team===playerTeam&&building.type==='hq')
  const region=home?landRegionAt(game.mapId,home.x,home.y):-1
  const node=game.nodes.filter(candidate=>candidate.type==='fuel'&&(candidate.amount>0||game!.naturalNodeRegrowthRate(candidate)>0)&&landRegionAt(game!.mapId,candidate.x,candidate.y)===region).sort((a,b)=>Math.hypot(a.x-(home?.x??0),a.y-(home?.y??0))-Math.hypot(b.x-(home?.x??0),b.y-(home?.y??0))||a.id-b.id)[0]
  const workers=game.units.filter(unit=>unit.team===playerTeam&&unit.type==='worker'&&unit.hp>0&&!unit.healer&&unit.buildingId===undefined&&unit.embarkedOn===null&&unit.shelteredIn===undefined).sort((a,b)=>Math.hypot(a.x-(node?.x??0),a.y-(node?.y??0))-Math.hypot(b.x-(node?.x??0),b.y-(node?.y??0))||a.id-b.id).slice(0,2)
  const ids=workers.map(worker=>worker.id)
  return actionButton('派工採集能源','⛏',node?`派最近的 ${ids.length} 名拓荒者前往燃料礦；能源可供時代升級使用`:'本島沒有可採集的燃料礦',!node||!ids.length,()=>{
    if(!game||!node||!ids.length)return
    const action={kind:'command' as const,x:node.x,y:node.y,ids}
    if(online&&(network.role==='guest'||network.authoritative)){act(action);return}
    if(game.command(node.x,node.y,playerTeam,ids)){toast('已派拓荒者採集能源');updateHud()}
  },null,node&&ids.length?`點擊後會派 ${ids.length} 名拓荒者前往燃料礦。`:'需要本島有燃料礦與可派遣拓荒者。')
}
function nuclearFuelTradeButton(nextEra:number){
  if(!game?.nuclearEraEnabled||game.era[playerTeam]<2||game.era[playerTeam]>=4||game.wallets[playerTeam].fuel>=ERA_COST[nextEra].fuel||!game.hasTech(playerTeam,'trade'))return null
  const deficit=ERA_COST[nextEra].fuel-game.wallets[playerTeam].fuel,trades=Math.min(Math.ceil(deficit/45),Math.floor(game.wallets[playerTeam].wood/180))
  return actionButton('木材兌換能源','⇄',trades?`一次兌換 ${trades} 次，取得 ${trades*45} 能源`:'至少需要 180 木材兌換 45 能源',!trades,()=>{
    if(!game||!trades)return
    if(online&&(network.role==='guest'||network.authoritative)){for(let index=0;index<trades;index++)act({kind:'trade',deal:'wood-energy'});return}
    let completed=0
    while(completed<trades&&game.trade('wood-energy',playerTeam))completed++
    if(completed){toast(`已兌換 ${completed*45} 能源`);updateHud()}
  },null,trades?`以 ${trades*180} 木材換取 ${trades*45} 能源，直接補足時代升級缺額。`:'需要先研發區域貿易，並準備至少 180 木材。')
}
function replayTime(tick:number){const seconds=Math.floor(tick*.05);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}
function updateReplayControls(){if(!game||!replayMode)return;const grid=document.getElementById('command-grid')!;const button=grid.querySelector<HTMLButtonElement>('#replay-toggle');const slider=grid.querySelector<HTMLInputElement>('#replay-seek');const label=grid.querySelector<HTMLOutputElement>('#replay-time');if(button)button.textContent=game.replayComplete?'從頭播放':replayPlaying?'暫停':'繼續';if(slider){slider.min=String(game.replayStartTick);slider.max=String(game.replayEndTick);if(document.activeElement!==slider)slider.value=String(game.tick)}if(label&&document.activeElement!==slider)label.textContent=`${replayTime(game.tick)} / ${replayTime(game.replayEndTick)}${game.replayComplete?` · 狀態驗證${game.replayVerified?'通過':'失敗'}`:''}`}
function renderReplayControls(grid:HTMLElement){if(!grid.querySelector('.replay-controls')){grid.replaceChildren();const panel=document.createElement('div');panel.className='replay-controls';const button=document.createElement('button');button.id='replay-toggle';button.className='gold-button';button.addEventListener('click',()=>{replaySeekToken++;if(game?.replayComplete){game.seekReplay(game.replayStartTick);replayFinishNotified=false;document.getElementById('result')!.classList.add('hidden');replayPlaying=true}else replayPlaying=!replayPlaying;lastTime=0;accumulator=0;updateReplayControls()});const speed=document.createElement('select');speed.id='replay-speed';speed.setAttribute('aria-label','重播速度');for(const value of [.5,1,2,4]){const option=document.createElement('option');option.value=String(value);option.textContent=`${value}×`;speed.append(option)}speed.value=String(replaySpeed);speed.addEventListener('change',()=>{replaySpeed=Number(speed.value)||1});const slider=document.createElement('input');slider.type='range';slider.id='replay-seek';slider.step='1';slider.setAttribute('aria-label','重播進度');const label=document.createElement('output');label.id='replay-time';slider.addEventListener('input',()=>{replaySeekToken++;label.textContent=`${replayTime(Number(slider.value))} / ${replayTime(game?.replayEndTick??0)}`});slider.addEventListener('change',async()=>{const current=game;if(!current)return;const token=++replaySeekToken;const wasPlaying=replayPlaying;replayPlaying=false;lastTime=0;accumulator=0;const ok=await current.seekReplayAsync(Number(slider.value),()=>token!==replaySeekToken||game!==current);if(token!==replaySeekToken)return;if(ok){replayPlaying=wasPlaying&&!current.replayComplete;replayFinishNotified=false;document.getElementById('result')!.classList.add('hidden');updateHud()}else replayPlaying=wasPlaying;lastTime=0;accumulator=0;updateReplayControls()});panel.append(button,speed,slider,label);grid.append(panel)}updateReplayControls()}
function queueTraining(type:UnitType){if(!game||battleHolding)return;const selectedBuilding=game.buildings.find(building=>building.team===playerTeam&&game!.selected.has(building.id)&&building.type===UNIT[type].home&&building.progress>=1);const producer=selectedBuilding??game.buildings.find(building=>building.team===playerTeam&&building.type===UNIT[type].home&&building.progress>=1);const producerId=producer?.id;if(online&&(network.role==='guest'||network.authoritative)){act({kind:'train',unit:type,...(producerId===undefined?{}:{producerId})});if(producer)game.selected=new Set([producer.id]);toast(UNIT_NAMES[type]+'已送至'+BUILDING_NAMES[UNIT[type].home]+'佇列');updateHud();return}if(game.train(type,playerTeam,producerId)){if(producer)game.selected=new Set([producer.id]);toast(UNIT_NAMES[type]+'已加入'+BUILDING_NAMES[UNIT[type].home]+'佇列，完成後從此處出兵');updateHud()}else toast(game.trainFailureReason(type,playerTeam,producerId))}
function researchCardState(tech:TechId){
  const spec=TECHNOLOGIES[tech],pending=game!.researchQueue[playerTeam],hasTech=game!.hasTech(playerTeam,tech)
  const site=game!.buildings.find(building=>building.team===playerTeam&&building.type===spec.building&&building.hp>0)
  const state=researchCommandCardState({tech,requiredEraName:ERAS[spec.era],currentEraName:ERAS[game!.era[playerTeam]],eraMet:game!.era[playerTeam]>=spec.era,hasTech,pending:pending?{tech:pending.tech,name:TECHNOLOGIES[pending.tech].name,remaining:pending.remaining,total:pending.total}:null,facilityName:BUILDING_NAMES[spec.building],facility:!site?'missing':site.progress>=1?'ready':'building',resources:(Object.keys(RESOURCE_NAMES) as Resource[]).filter(resource=>spec.cost[resource]>0).map(resource=>({name:RESOURCE_NAMES[resource],current:game!.wallets[playerTeam][resource],required:spec.cost[resource]})),gameEnded:game!.winner!==null||game!.draw,costLabel:costText(spec.cost)})
  return {spec,pending,...state}
}
function refreshCommandProgress(){
  if(!game)return
  const completeCard=(card:HTMLButtonElement,label:string)=>{card.disabled=true;card.classList.add('locked');card.title=`${card.querySelector('strong')?.textContent??'操作'}｜${label}`;card.setAttribute('aria-label',card.title);const small=card.querySelector('small');if(small)small.textContent=label;const bar=card.querySelector<HTMLElement>('[role="progressbar"]');const fill=bar?.querySelector<HTMLElement>('i');if(bar)bar.setAttribute('aria-valuenow','100');if(fill)fill.style.width='100%'}
  for(const card of Array.from(commandGrid.querySelectorAll<HTMLButtonElement>('.command-button'))){
    let value:number|undefined,label=''
    if(card.dataset.cancelTrainingProducerId){const building=game.buildings.find(item=>item.id===Number(card.dataset.cancelTrainingProducerId)&&item.team===playerTeam),index=Number(card.dataset.cancelTrainingQueueIndex),queued=building?.queue[index];if(!queued){completeCard(card,'訓練已完成或中斷');continue}if(index===0){value=(1-queued.remaining/TRAIN_TIME[queued.type])*100;label=`訓練中 ${Math.ceil(queued.remaining)} 秒`}else label=`佇列中第 ${index+1} 項`}
    else if(card.dataset.cancelNuclearBomb==='true'){const queue=game.nuclearBombQueue[playerTeam];if(!queue){completeCard(card,'核彈製造已完成或中斷');continue}value=(1-queue.remaining/queue.total)*100;label=`核彈製造中 ${Math.ceil(queue.remaining)} 秒 · 取消返還未完成材料 75%`}
    else if(card.dataset.cancelResearch==='true'){const queue=game.researchQueue[playerTeam];if(!queue){completeCard(card,'研究已完成或取消');continue}const site=game.buildings.some(building=>building.team===playerTeam&&building.type===TECHNOLOGIES[queue.tech].building&&building.hp>0&&building.progress>=1);value=(1-queue.remaining/queue.total)*100;label=site?`研發中 ${Math.ceil(queue.remaining)} 秒`:'研究暫停（缺少研究設施）'}
    else if(card.dataset.cancelB2ReloadId){const unit=game.units.find(item=>item.id===Number(card.dataset.cancelB2ReloadId)&&item.team===playerTeam&&item.type==='b2');if(!unit||unit.nuclearReloadRemaining===undefined){completeCard(card,'B-2 補彈已完成或中斷');continue}value=(1-unit.nuclearReloadRemaining/unit.nuclearReloadTotal!)*100;label=`B-2 補彈中 ${Math.ceil(unit.nuclearReloadRemaining)} 秒`}
    else if(card.dataset.researchTech){const state=researchCardState(card.dataset.researchTech as TechId),label=state.progress?.label??state.hint;card.disabled=!state.ready;card.classList.toggle('locked',!state.ready);card.classList.toggle('working',state.progress!==null);const small=card.querySelector('small');if(small)small.textContent=label;card.title=`${state.spec.name}｜${state.spec.description} · ${label}`;card.setAttribute('aria-label',card.title);const percent=state.progress?.percent??(state.hasTech?100:0),bar=card.querySelector<HTMLElement>('[role="progressbar"]'),fill=bar?.querySelector<HTMLElement>('i');if(bar)bar.setAttribute('aria-valuenow',String(Math.floor(percent)));if(fill)fill.style.width=`${percent}%`;continue}
    if(card.dataset.trainUnit){
      const type=card.dataset.trainUnit as UnitType
      const buildings=game.buildings.filter(building=>building.team===playerTeam&&building.type===UNIT[type].home&&building.progress>=1&&(!card.dataset.producerId||building.id===Number(card.dataset.producerId)))
      const active=buildings.find(building=>building.queue[0]?.type===type)?.queue[0]
      if(active){value=(1-active.remaining/TRAIN_TIME[type])*100;label=`訓練中 ${Math.ceil(active.remaining)} 秒`}
    }else if(card.dataset.progressKind==='era'){
      const pending=game.eraQueue[playerTeam]
      if(pending){value=(1-pending.remaining/pending.total)*100;label=`升級中 ${Math.ceil(pending.remaining)} 秒`}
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
    card.title=`${card.querySelector('strong')?.textContent??'操作'}｜${label}`;card.setAttribute('aria-label',card.title)
  }
}
function islandWoodImportPlan(shortage:number,metalAvailable:number,foodAvailable:number):{deal:TradeDeal;purchases:number;payment:number;receive:number;resource:Resource}|null{
  if(!game||shortage<=0)return null
  const researched=game.hasTech(playerTeam,'trade')
  const options:Array<{deal:TradeDeal;resource:Resource;cost:number;receive:number;available:number}>=[
    {deal:'metal-wood',resource:'metal',cost:researched?160:240,receive:researched?100:120,available:metalAvailable},
    {deal:'food-wood',resource:'food',cost:researched?300:500,receive:100,available:foodAvailable}
  ]
  for(const option of options){
    if(game.tradeFailureReason(option.deal,playerTeam))continue
    const purchases=Math.ceil(shortage/option.receive),payment=purchases*option.cost
    if(payment<=option.available)return{deal:option.deal,purchases,payment,receive:option.receive,resource:option.resource}
  }
  return null
}
function importIslandWoodFor(purchases:number,subject:string,onReady:()=>void,deal:TradeDeal='metal-wood'){
  if(!game||purchases<1)return
  if(battleHolding){toast('等待全軍就緒期間無法補木');return}
  const onlineCommand=online&&(network.role==='guest'||network.authoritative)
  const woodPerTrade=deal==='food-wood'?100:game.hasTech(playerTeam,'trade')?100:120
  if(onlineCommand){
    if(activeIslandWoodImport){toast('目前有一串群島補木交易正在確認，完成後才能開始下一串。');return}
    const sourceGame=game,sourceRound=roundId,transactionId=++islandWoodImportSequence
    let completed=0
    activeIslandWoodImport=transactionId
    const release=()=>{if(activeIslandWoodImport===transactionId)activeIslandWoodImport=0}
    const requestNext=()=>{
      if(game!==sourceGame||roundId!==sourceRound||!online){release();return}
      if(completed===purchases){release();toast(`已為${subject}補充 ${completed*woodPerTrade} 木材`);onReady();return}
      act({kind:'trade',deal},(ok,message)=>{
        if(game!==sourceGame||roundId!==sourceRound||!online){release();return}
        if(!ok){release();toast(`木材採購完成 ${completed}/${purchases} 筆；${message}`);updateHud();renderCommands();return}
        completed++;requestNext()
      })
    }
    requestNext()
    return
  }
  let completed=0
  for(;completed<purchases;completed++)if(!game.trade(deal,playerTeam))break
  if(completed===purchases){toast(`已為${subject}補充 ${completed*woodPerTrade} 木材`);onReady()}
  else toast(`木材採購完成 ${completed}/${purchases} 筆；${game.tradeFailureReason(deal,playerTeam)||'資源狀態已改變'}`)
  updateHud();renderCommands()
}
function renderCommands(){const grid=commandGrid;if(!game)return;if(replayMode){renderReplayControls(grid);return}const allowAfterClick=commandGridPointerReleased;commandGridPointerReleased=false;const pointerInside=!allowAfterClick&&commandGridPointerInside,keyboardFocus=!allowAfterClick&&grid.contains(document.activeElement);const eraCard=grid.querySelector<HTMLButtonElement>('.command-button[data-progress-kind="era"]');const displayedEraTarget=Number(eraCard?.dataset.eraTarget);const nextEraTarget=game.era[playerTeam]+1;const eraSemanticsChanged=eraCard!==null&&displayedEraTarget!==nextEraTarget;if(commandGridPointerDown||(!eraSemanticsChanged&&(pointerInside||keyboardFocus))){commandGridDeferred=true;refreshCommandProgress();return}if(eraSemanticsChanged)commandGridDeferred=false;grid.replaceChildren();const selected=[...game.selected].map(id=>[...game!.units,...game!.buildings].find(item=>item.id===id)).filter((item):item is UnitState|RTSGame['buildings'][number]=>Boolean(item));updateCommandContext(selected);const teamWideTab=tab==='era'||tab==='research'||tab==='market';const cancelTarget=!teamWideTab&&selected.length===1&&'queue'in selected[0]&&selected[0].progress<1?selected[0]:null;if(cancelTarget){grid.append(actionButton('取消施工','×','返還未施工材料的 75%',false,()=>{const id=cancelTarget.id;if(online&&(network.authoritative||network.role==='guest'))act({kind:'cancel-construction',buildingId:id});else if(game?.cancelConstruction(id,playerTeam)){toast('已取消施工，未施工材料已返還');updateHud()}}));return}const reloadingB2=!teamWideTab&&selected.length===1&&'carrying'in selected[0]&&selected[0].type==='b2'&&selected[0].nuclearReloadRemaining!==undefined?selected[0]:null;if(reloadingB2){const progress={percent:Math.max(0,Math.min(100,(1-reloadingB2.nuclearReloadRemaining!/reloadingB2.nuclearReloadTotal!)*100)),label:`B-2 補彈中 ${Math.ceil(reloadingB2.nuclearReloadRemaining!)} 秒 · 取消後返還預留核彈`};const card=actionButton('取消補彈','×','取消補彈並返還預留核彈',false,()=>{if(online&&(network.role==='guest'||network.authoritative))act({kind:'cancel-b2-reload',unitId:reloadingB2.id});else if(game?.cancelB2Reload(reloadingB2.id,playerTeam)){toast('B-2 補彈已取消，核彈已返還庫存');updateHud()}},progress);card.dataset.cancelB2ReloadId=String(reloadingB2.id);grid.append(card);return}if(!teamWideTab&&selected.length>0&&!selected.every(item=>'carrying'in item&&item.type==='worker')&&!selected.some(item=>'queue'in item)){grid.innerHTML='<div class="context-help">部隊已選取。右鍵可移動或攻擊；作戰部隊可用攻擊、防禦、巡邏控制。</div>';return}if(!teamWideTab&&selected.length===1&&'queue'in selected[0]&&!Object.entries(UNIT).some(([unitType,unit])=>unit.home===selected[0].type&&unitType!=='priest')&&selected[0].type!=='hq'&&selected[0].type!=='shelter'){grid.innerHTML='<div class="context-help">選取主城可升級時代與研發；選取生產建築可查看訓練佇列。</div>';return}
  const selectedShelter=selected.length===1&&'queue'in selected[0]&&selected[0].type==='shelter'?selected[0]:null;if(!teamWideTab&&selectedShelter){const occupants=game.units.filter(unit=>unit.shelteredIn===selectedShelter.id);if(occupants.length)grid.append(actionButton('撤出避難人員','↗',`目前 ${occupants.length}/8 人`,false,()=>{if(online&&(network.role==='guest'||network.authoritative))act({kind:'shelter',buildingId:selectedShelter.id,ids:occupants.map(unit=>unit.id),enter:false});else if(game?.evacuateShelter(selectedShelter.id,playerTeam)){toast(`已撤出 ${occupants.length} 名人員`);updateHud()}else toast('撤出失敗：請確認避難所與人員狀態')}));else grid.innerHTML='<div class="context-help">選取拓荒者後，右鍵點此防空洞即可進入。</div>';return}
  if(tab==='build'){
    const workers=selected.filter((item):item is UnitState=>'carrying'in item&&item.type==='worker')
    const availableBuilders=workers.filter(worker=>worker.buildingId===undefined&&worker.embarkedOn===null)
    const builderLocked=availableBuilders.length===0
    const builderHint=workers.length===0?'請先選取一名我方拓荒者':'目前選取的拓荒者都在施工或搭乘中，請另選可用拓荒者'
    for(const type of ['house','farm','plantation','mine','quarry','church','barracks','range','outpost','tower','wall','gate','stable','forge','dock','airfield','windfarm','shelter','nuclear-plant','mech-yard'] as BuildingType[]){
      const spec=BUILDING[type]
      const needsRenewables=type==='windfarm'&&!game.hasTech(playerTeam,'renewables')
      const needsNuclearEngineering=type==='nuclear-plant'&&!game.hasTech(playerTeam,'nuclear-engineering')
      const needsMechEngineering=type==='mech-yard'&&!game.hasTech(playerTeam,'giant-mech-engineering')
      const techLocked=needsRenewables||needsNuclearEngineering||needsMechEngineering
      const eraLocked=game.era[playerTeam]<spec.era
      const locked=eraLocked||techLocked||builderLocked
      const techHint=needsNuclearEngineering?'需要先研發核工程':needsMechEngineering?'需要先研發巨神兵工程':'需要先研發再生能源'
      const lockHint=eraLocked?`${ERAS[spec.era]}尚未解鎖`:techLocked?techHint:builderHint
      const missing=(Object.keys(RESOURCE_NAMES) as Resource[]).filter(resource=>game!.wallets[playerTeam][resource]<spec.cost[resource])
      const missingHint=missing.length?`資源不足：${missing.map(resource=>`${RESOURCE_NAMES[resource]}需 ${spec.cost[resource]}（目前 ${Math.floor(game!.wallets[playerTeam][resource])}）`).join('、')}${game!.mapId==='isles'&&spec.cost.wood>game!.wallets[playerTeam].wood?`。群島應急匯率：${game!.hasTech(playerTeam,'trade')?'160 金屬或 300 食物換 100 木材':'240 金屬換 120 木材，或 500 食物換 100 木材'}`:''}`:costText(spec.cost)
      const hint=techLocked?techHint:eraLocked?`${ERAS[spec.era]}解鎖`:builderLocked?builderHint:type==='plantation'?'植樹場提供可再生木材；完工後派拓荒者採集':type==='wall'?'可連續配置石牆；巨神兵與飛機可越過':type==='gate'?'友軍可穿越，敵軍必須摧毀或繞行':missingHint
      const woodOnlyShortage=game.mapId==='isles'&&missing.length===1&&missing[0]==='wood'&&spec.cost.wood>game.wallets[playerTeam].wood
      const importPlan=woodOnlyShortage&&!locked?islandWoodImportPlan(spec.cost.wood-game.wallets[playerTeam].wood,game.wallets[playerTeam].metal-spec.cost.metal,game.wallets[playerTeam].food-spec.cost.food):null
      const canEmergencyImportWood=!!importPlan
      const cardName=canEmergencyImportWood?`先補木：${BUILDING_NAMES[type]}`:BUILDING_NAMES[type]
      const cardHint=canEmergencyImportWood?`自動以${RESOURCE_NAMES[importPlan!.resource]}交易 ${importPlan!.purchases} 次（支付 ${importPlan!.payment} ${RESOURCE_NAMES[importPlan!.resource]}，取得 ${importPlan!.purchases*importPlan!.receive} 木材），保留建築付款資源；完成後直接進入選址。`:woodOnlyShortage?`木材需 ${spec.cost.wood}（目前 ${Math.floor(game.wallets[playerTeam].wood)}）；可用金屬或食物應急換木，並須保留建築本身所需資源。`:hint
      grid.append(actionButton(cardName,icon(type),cardHint,locked&&!canEmergencyImportWood,()=>{
        if(importPlan){importIslandWoodFor(importPlan.purchases,BUILDING_NAMES[type],()=>{buildMode=type;wallLineStart=null;renderer.buildGhost=type;toast(`木材備妥：選擇地點建造${BUILDING_NAMES[type]}，右鍵取消`)},importPlan.deal);return}
        buildMode=type;wallLineStart=null;renderer.buildGhost=type
        toast(type==='mine'?'選擇金屬礦脈附近的陸地建造礦坑，右鍵取消':type==='quarry'?'選擇石堆附近的陸地建造石礦，完工後會補充石材；右鍵取消':type==='plantation'?'選擇陸地建造植樹場，完工後會形成可再生木材林，派拓荒者採集；右鍵取消':type==='wall'?'先點牆線起點，再點終點；沿線配置牆段，拓荒者會逐段施工，右鍵取消':type==='gate'?'先點城門線起點，再點終點；沿線配置門段，拓荒者會逐段施工，右鍵取消':`選擇地點建造${BUILDING_NAMES[type]}，右鍵取消`)
      },null,lockHint))
    }
  }
  else if(tab==='train'){
    const selectedProducer=game.buildings.find(building=>building.team===playerTeam&&game!.selected.has(building.id)&&building.progress>=1&&Object.entries(UNIT).some(([unitType,unit])=>unit.home===building.type&&unitType!=='priest'))
    if(selectedProducer)selectedProducer.queue.forEach((queued,index)=>{const progress=index===0?{percent:Math.max(0,Math.min(100,(1-queued.remaining/TRAIN_TIME[queued.type])*100)),label:`訓練中 ${Math.ceil(queued.remaining)} 秒`}:null;const card=actionButton(`取消${UNIT_NAMES[queued.type]}訓練`,'×',queued.type==='b2'?'取消後返還未完成材料 75% 及預留核彈':'取消後返還未完成材料的 75%',false,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'cancel-training',producerId:selectedProducer.id,queueIndex:index});return}if(game?.cancelTraining(selectedProducer.id,index,playerTeam)){toast(queued.type==='b2'?'B-2 訓練已取消，材料與核彈已返還':'訓練已取消，未完成材料返還 75%');updateHud()}else toast('訓練取消失敗：佇列狀態已改變')},progress);card.dataset.cancelTrainingProducerId=String(selectedProducer.id);card.dataset.cancelTrainingQueueIndex=String(index);grid.append(card)})
    if(game.hasTech(playerTeam,'strategic-nuclear-weapons')){
      const queue=game.nuclearBombQueue[playerTeam],progress=queue?{percent:Math.max(0,Math.min(100,(1-queue.remaining/queue.total)*100)),label:`核彈製造中 ${Math.ceil(queue.remaining)} 秒 · 取消返還未完成材料 75%`}:null
      const bombReason=game.nuclearBombFailureReason(playerTeam)
      const bombCost=`庫存 ${game.nuclearWarheads[playerTeam]}/9 · 320 金屬、360 能源 · 製造 32 秒`
      if(queue){const card=actionButton('取消核彈製造','×','取消後返還未完成材料的 75%',false,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'cancel-nuclear-bomb',team:playerTeam});return}if(game?.cancelNuclearBomb(playerTeam)){toast('核彈製造已取消，未完成材料返還 75%');updateHud()}else toast('目前沒有進行中的核彈製造')},progress);card.dataset.cancelNuclearBomb='true';grid.append(card)}
      else grid.append(actionButton('製造核彈',icon('b2'),bombReason||bombCost,!!bombReason,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'manufacture-nuclear-bomb',team:playerTeam});return}if(game?.manufactureNuclearBomb(playerTeam)){toast('開始製造核彈');updateHud()}else toast(game?.nuclearBombFailureReason(playerTeam)||'無法製造核彈')},progress,bombReason||undefined))
    }
    for(const type of ['worker','infantry','archer','cavalry','cannon','transport','gunboat','fastboat','warship','destroyer','armoredship','carrier','aircraft','interceptor','bomber','b2','aa-vehicle','giant-mech'] as UnitType[]){
      const unit=UNIT[type]
      if(selectedProducer&&selectedProducer.type!==unit.home)continue
      const producers=selectedProducer?[selectedProducer]:game.buildings.filter(building=>building.team===playerTeam&&building.type===unit.home&&building.progress>=1)
      const queues=producers.flatMap(producer=>producer.queue.map((item,index)=>({item,index,producer}))).filter(entry=>entry.item.type===type)
      const active=queues.find(entry=>entry.index===0)
      const progress=active?{percent:Math.max(0,Math.min(100,(1-active.item.remaining/TRAIN_TIME[type])*100)),label:'訓練中 '+Math.ceil(active.item.remaining)+' 秒'+(selectedProducer?' · 所選建築':' · 生產建築 '+active.producer.id)}:queues.length?{percent:0,label:'佇列中 · '+queues.length+' 名'+(selectedProducer?' · 所選建築':'')}:null
      const eraLocked=game.era[playerTeam]<unit.era
      const hasProducer=producers.length>0
      const needsMechEngineering=type==='giant-mech'&&!game.hasTech(playerTeam,'giant-mech-engineering')
      const needsNuclearWeapons=type==='b2'&&!game.hasTech(playerTeam,'strategic-nuclear-weapons')
      const noWarhead=type==='b2'&&game.nuclearWarheads[playerTeam]<1
      const locked=eraLocked||needsMechEngineering||needsNuclearWeapons||noWarhead||!hasProducer
      const lockHint=eraLocked?ERAS[unit.era]+'尚未解鎖':needsMechEngineering?'需要先完成巨神兵工程研究':needsNuclearWeapons?'需要先完成戰略核武研究':noWarhead?'需要先製造核彈':'需要'+BUILDING_NAMES[unit.home]
      const airCombatHint=game.canAttackAir(type)?undefined:'不能攻擊空軍；可用防空砲車、艦艇或空軍反制，防禦塔會自動對空'
      const trainingHint=needsMechEngineering?'需要巨神兵工程科技':needsNuclearWeapons?'需要戰略核武科技':noWarhead?'需要一枚核彈；訓練後即裝載':eraLocked?ERAS[unit.era]+'解鎖':!hasProducer?'需要'+BUILDING_NAMES[unit.home]:type==='giant-mech'?`近戰攻擊單位與建築，可在淺水涉行。${costText(unit.cost)}`:type==='carrier'?`核能時代海軍終極武器：攜帶七架艦載機，敵方目標進入作戰範圍自動出動，可右鍵指定集火目標。${costText(unit.cost)}`:costText(unit.cost)
      const failure=game.trainFailureReason(type,playerTeam,selectedProducer?.id)
      const resourceHint=failure.startsWith('資源不足：')?`${failure}${game.mapId==='isles'&&unit.domain==='sea'&&failure.includes('木材需')?' 可用金屬或食物應急換木。':''}`:trainingHint
      const trainingCardHint=[resourceHint,airCombatHint].filter(Boolean).join(' · ')
      const isWoodOnlyShortage=failure.startsWith('資源不足：')&&game!.mapId==='isles'&&unit.domain==='sea'&&unit.cost.wood>game!.wallets[playerTeam].wood&&(Object.keys(unit.cost) as Resource[]).every(resource=>resource==='wood'||game!.wallets[playerTeam][resource]>=unit.cost[resource])
      const importPlan=isWoodOnlyShortage&&!locked?islandWoodImportPlan(unit.cost.wood-game.wallets[playerTeam].wood,game.wallets[playerTeam].metal-unit.cost.metal,game.wallets[playerTeam].food-unit.cost.food):null
      const canEmergencyImportWood=!!importPlan
      const cardName=canEmergencyImportWood?`先補木：${UNIT_NAMES[type]}`:UNIT_NAMES[type]
      const reserveHint=isWoodOnlyShortage&&!canEmergencyImportWood?`木材需 ${unit.cost.wood}（目前 ${Math.floor(game.wallets[playerTeam].wood)}）；可用金屬或食物應急換木，並須保留船隻本身所需資源。`:trainingCardHint
      const cardHint=canEmergencyImportWood?`自動以${RESOURCE_NAMES[importPlan!.resource]}交易 ${importPlan!.purchases} 次（支付 ${importPlan!.payment} ${RESOURCE_NAMES[importPlan!.resource]}，取得 ${importPlan!.purchases*importPlan!.receive} 木材），保留船隻付款資源；完成後直接加入訓練佇列。`:reserveHint
      const card=actionButton(cardName,icon(type),cardHint,locked&&!canEmergencyImportWood,()=>{
        if(importPlan){importIslandWoodFor(importPlan.purchases,UNIT_NAMES[type],()=>queueTraining(type),importPlan.deal);return}
        queueTraining(type)
      },canEmergencyImportWood?null:progress,lockHint)
      if(!canEmergencyImportWood)card.dataset.trainUnit=type
      if(selectedProducer)card.dataset.producerId=String(selectedProducer.id)
      grid.append(card)
    }
  }
  else if(tab==='era'){const next=game.era[playerTeam]+1,pending=game.eraQueue[playerTeam],progress=pending?{percent:Math.max(0,Math.min(100,(1-pending.remaining/pending.total)*100)),label:`升級中 ${Math.ceil(pending.remaining)} 秒`}:null;if(next<=game.maxEra){const reason=game.advanceFailureReason(playerTeam),card=actionButton(`進入${ERAS[next]}`,icon('era'),reason||costText(ERA_COST[next]),!!reason,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'advance'});return}if(game?.advance(playerTeam)){toast(`開始升級：${ERAS[next]}`);updateHud()}else toast(game!.advanceFailureReason(playerTeam)||'升級未能開始')},progress,reason||'');card.dataset.progressKind='era';card.dataset.eraTarget=String(next);grid.append(card)}else grid.append(actionButton('已達最高時代',icon('era'),ERAS[game.maxEra],true,()=>{}));const requirement=document.createElement('p');requirement.className='era-help era-requirements';requirement.textContent=eraRequirementText(next,pending);grid.append(requirement);const fuelGather=nuclearFuelHarvestButton(next),fuelTrade=nuclearFuelTradeButton(next);if(fuelGather)grid.append(fuelGather);if(fuelTrade)grid.append(fuelTrade);const nuclearStatus=document.createElement('p');nuclearStatus.className='era-help nuclear-era-status';const nuclearTitle=document.createElement('strong');nuclearTitle.textContent='核能時代：';const nuclearCopy=document.createElement('span');const nuclearBlocker=game.era[playerTeam]===3?game.advanceFailureReason(playerTeam):'',status=nuclearEraStatus({enabled:game.nuclearEraEnabled,era:game.era[playerTeam],pendingTarget:pending?.target??null,pendingRemaining:pending?.remaining??null,blocker:nuclearBlocker,eras:ERAS,nextEraRequirement:`${costText(ERA_COST[4])}；能源可採集燃料或由風力發電站生產`});nuclearCopy.textContent=status.state==='blocked'?nuclearUpgradeBlockerCopy(nuclearBlocker):status.details;nuclearStatus.dataset.nuclearState=status.state;nuclearStatus.append(nuclearTitle,nuclearCopy);grid.append(nuclearStatus);const help=document.createElement('p');help.className='era-help';help.textContent=`目前軍備：${['拓荒武裝：步兵、弓箭兵','青銅軍備：騎兵與鍛刃工藝','火砲時代：野戰炮與海軍重砲','航空時代：轟炸機與截擊機','核能軍備：巨神兵與 B-2 核打擊'][game.era[playerTeam]]}。升級時代會逐步解鎖新武器與兵種；研究可再提升相應部隊戰力。`;grid.append(help)}
  else if(tab==='research'){const activeResearch=game.researchQueue[playerTeam];if(activeResearch){const percent=Math.max(0,Math.min(100,(1-activeResearch.remaining/activeResearch.total)*100)),paused=!game.buildings.some(building=>building.team===playerTeam&&building.type===TECHNOLOGIES[activeResearch.tech].building&&building.hp>0&&building.progress>=1),progress={percent,label:`${paused?'研究暫停（缺少研究設施）':'研發中 '+Math.ceil(activeResearch.remaining)+' 秒'} · 取消返還未完成材料 75%`};const card=actionButton('取消研究','×','取消後返還未完成材料的 75%',false,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'cancel-research'});return}if(game?.cancelResearch(playerTeam)){toast('研究已取消，未完成材料返還 75%');updateHud()}else toast('目前沒有進行中的研究')},progress);card.dataset.cancelResearch='true';grid.append(card)}for(const [tech,s] of Object.entries(TECHNOLOGIES) as Array<[TechId,typeof TECHNOLOGIES[TechId]]>){if(s.faction&&s.faction!==game.factions[playerTeam])continue;const state=researchCardState(tech),{hasTech,blocker,hint,ready,progress}=state;const card=actionButton(s.name,icon('research'),`${s.description} · ${hint}`,!ready,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'research',tech});return}if(game?.research(tech,playerTeam)){toast(`開始研發：${s.name}`);updateHud()}else toast(game!.researchFailureReason(tech,playerTeam)||'研發未能開始')},progress,hasTech?`「${s.name}」已研發完成。`:blocker);card.dataset.researchTech=tech;const artUrl=game.nuclearEraEnabled?TECHNOLOGY_ART_URLS[tech as keyof typeof TECHNOLOGY_ART_URLS]:undefined;if(artUrl){card.classList.add('technology-art-card');const visual=card.querySelector('.command-visual');if(visual){const image=document.createElement('img');image.src=artUrl;image.alt='';image.decoding='async';visual.replaceChildren(image)}}grid.append(card)}}
  else{const offers:Array<{deal:TradeDeal;name:string;description:string;from:Resource;amount:number;to:Resource;receive:number}>=[{deal:'food-metal',name:'糧換金屬',description:'出售多餘食物，補充金屬',from:'food',amount:180,to:'metal',receive:60},{deal:'wood-energy',name:'木材換能源',description:'出售木材，補充能源',from:'wood',amount:180,to:'fuel',receive:45},{deal:'metal-food',name:'金屬換糧',description:'以金屬換取糧食',from:'metal',amount:70,to:'food',receive:170},{deal:'metal-wood',name:game.mapId==='isles'&&!game.hasTech(playerTeam,'trade')?'群島應急木材採購':'金屬換木材',description:game.mapId==='isles'&&!game.hasTech(playerTeam,'trade')?'未研發區域貿易也可使用的高成本供應': '木材短缺時補充木材，可用於船隻與建築',from:'metal',amount:game.hasTech(playerTeam,'trade')?160:240,to:'wood',receive:game.hasTech(playerTeam,'trade')?100:120},{deal:'food-wood',name:game.hasTech(playerTeam,'trade')?'糧食換木材':'群島食物應急換木材',description:game.hasTech(playerTeam,'trade')?'以食物補充木材，保留金屬供船艦使用':'高成本應急供應，可用食物換木材',from:'food',amount:game.hasTech(playerTeam,'trade')?300:500,to:'wood',receive:100}];for(const offer of offers){const reason=game.tradeFailureReason(offer.deal,playerTeam);const description=`${offer.description} · 支付 ${offer.amount} ${RESOURCE_NAMES[offer.from]}，取得 ${offer.receive} ${RESOURCE_NAMES[offer.to]}`;grid.append(actionButton(offer.name,icon('market'),reason||description,!!reason,()=>{if(online&&(network.role==='guest'||network.authoritative)){act({kind:'trade',deal:offer.deal});return}if(game?.trade(offer.deal,playerTeam)){toast(`${offer.name}交易完成`);updateHud();renderCommands()}else toast(game?.tradeFailureReason(offer.deal,playerTeam)||'交易未能完成')},null,reason||undefined))}}
}
function updateHud(renderCommandCards=true){if(!game)return
  updateSeatTakeoverButton()
  // Nuclear art is needed only once a live match reaches New Energy. Keep it
  // out of the homepage and lobby preload, then warm it before Nuclear Era.
  if(game.nuclearEraEnabled&&game.era.some(era=>era>=3)&&!backgroundNuclearArtStarted&&!backgroundArtInFlight)pendingBackgroundArtStart?.(game.factions,game.nuclearEraEnabled)
  const resourceHints:Record<Resource,string>={food:'食物：派拓荒者右鍵採集，載滿後會送回主城或前哨。',wood:'木材：派拓荒者砍樹；樹林會隨時間再生。研發區域貿易後可用金屬或食物換木材；群島即使尚未研發，也可用金屬或高成本食物應急換木。',stone:'石材：派拓荒者右鍵採集，載滿後會送回主城或前哨。',metal:'金屬：派拓荒者右鍵採集礦脈；深層採礦科技提高金屬與能源產量。',fuel:'能源：派拓荒者右鍵採油；自然燃料節點耗盡後會緩慢回補。也可研發再生能源建造風力發電站，或透過市場補充能源。'}
  const r=document.getElementById('resource-hud')!;r.replaceChildren();for(const key of Object.keys(RESOURCE_NAMES) as Resource[]){const el=document.createElement('div'),amount=Math.floor(game.wallets[playerTeam][key]),regrowth=game.naturalResourceRegrowthRate(key);el.className=`resource-chip ${key}${regrowth?' natural-regrowth':''}`;el.title=`${resourceHints[key]}${regrowth?` 自然節點枯竭後每秒回補 ${regrowth} 單位。`:''}`;el.setAttribute('role','group');el.setAttribute('aria-label',`${RESOURCE_NAMES[key]} ${amount}${regrowth?`，自然資源節點每秒回補 ${regrowth}`:''}`);el.innerHTML=`<span class="resource-visual">${resourceArt(key)}</span><small>${RESOURCE_NAMES[key]}</small><strong>${amount}</strong>`;r.append(el)}
  document.getElementById('population')!.textContent=`人口 ${game.population(playerTeam)} / ${game.populationCap(playerTeam)}`
  document.getElementById('era-label')!.textContent=ERAS[game.era[playerTeam]]
  const nuclearHudStatus=document.getElementById('nuclear-era-hud-status')!
  const nuclearUpgradeBlocker=game.era[playerTeam]===3?game.advanceFailureReason(playerTeam):''
  const nuclearStatus=nuclearEraStatus({enabled:game.nuclearEraEnabled,era:game.era[playerTeam],pendingTarget:game.eraQueue[playerTeam]?.target??null,pendingRemaining:game.eraQueue[playerTeam]?.remaining??null,blocker:nuclearUpgradeBlocker,eras:ERAS,nextEraRequirement:`${costText(ERA_COST[4])}；能源可採集燃料或由風力發電站生產`})
  const nuclearDetails=nuclearStatus.state==='blocked'?nuclearUpgradeBlockerCopy(nuclearUpgradeBlocker):nuclearStatus.details
  renderNuclearEraHud(nuclearHudStatus,document.getElementById('nuclear-era-open') as HTMLButtonElement,nuclearStatus,nuclearDetails)
  const nuclearStockStatus=document.getElementById('nuclear-stock-hud-status')!
  const showNuclearStock=game.nuclearEraEnabled&&game.era[playerTeam]>=4
  nuclearStockStatus.classList.toggle('hidden',!showNuclearStock)
  if(showNuclearStock){
    const nuclearBombQueue=game.nuclearBombQueue[playerTeam],loadedB2Count=game.units.filter(unit=>unit.team===playerTeam&&unit.type==='b2'&&unit.nuclearBombLoaded===true).length+game.buildings.filter(building=>building.team===playerTeam).reduce((count,building)=>count+building.queue.filter(item=>item.type==='b2'&&item.nuclearBombLoaded===true).length,0)
    const hasStrategicNuclearWeapons=game.hasTech(playerTeam,'strategic-nuclear-weapons'),stockSummary=hasStrategicNuclearWeapons?`核彈庫存 ${game.nuclearWarheads[playerTeam]}/9 · 已配置核彈 ${loadedB2Count}`:'核武尚未研發 · 需完成「戰略核武」研究'
    const manufacturingSummary=nuclearBombQueue?` · 製造中 ${Math.ceil(nuclearBombQueue.remaining)} 秒`:''
    nuclearStockStatus.textContent=stockSummary+manufacturingSummary
    nuclearStockStatus.title=hasStrategicNuclearWeapons?'核彈庫存可供 B-2 生產使用；已配置數量包括已裝載及訓練佇列中的 B-2。'+(nuclearBombQueue?` 核彈製造預計 ${Math.ceil(nuclearBombQueue.remaining)} 秒完成。`:''):stockSummary
    nuclearStockStatus.setAttribute('aria-label',nuclearStockStatus.title)
  }
  document.getElementById('time-label')!.textContent=`${String(Math.floor(game.time/60)).padStart(2,'0')}:${String(Math.floor(game.time%60)).padStart(2,'0')}`
  const selected=[...game.units,...game.buildings].filter(v=>game!.selected.has(v.id))
  document.getElementById('clear-selection')!.classList.toggle('hidden',!touchControls||selected.length===0)
  updateCommandContext(selected)
  document.getElementById('selection-name')!.textContent=selected.length===0?'未選取':selected.length>1?`已選取 ${selected.length} 個單位`:('queue'in selected[0]?BUILDING_NAMES[selected[0].type as BuildingType]:UNIT_NAMES[selected[0].type as UnitType])
  const selectedWorker=selected.length===1&&'carrying'in selected[0]&&selected[0].type==='worker'?selected[0]:null
  const selectedWorkerResource=selectedWorker?.harvestId===null?undefined:game.nodes.find(node=>node.id===selectedWorker?.harvestId)
  const selectedWorkerRegion=selectedWorkerResource?landRegionAt(game.mapId,selectedWorkerResource.x,selectedWorkerResource.y):selectedWorker?landRegionAt(game.mapId,selectedWorker.x,selectedWorker.y):-1
  const workerWithoutIslandDepot=selectedWorker&&game.mapId==='isles'&&(selectedWorker.carrying>0||selectedWorker.harvestId!==null)&&!game.buildings.some(building=>building.team===selectedWorker.team&&building.progress>=1&&(building.type==='hq'||building.type==='outpost')&&landRegionAt(game!.mapId,building.x,building.y)===selectedWorkerRegion)
  const selectedB2=selected.length===1&&'carrying'in selected[0]&&selected[0].type==='b2'?selected[0]:null
  if(nuclearStrikePending&&(!selectedB2||selectedB2.hp<=0||selectedB2.airParked===true||selectedB2.nuclearBombLoaded!==true||selectedB2.nuclearCountdown!==undefined))nuclearStrikePending=false
  const selectedFlightUnit=selected.length===1&&'carrying'in selected[0]&&['aircraft','interceptor','bomber','b2','carrier-plane'].includes(selected[0].type)?selected[0]:null
  const flightStatus=selectedFlightUnit?(selectedFlightUnit.type==='carrier-plane'&&selectedFlightUnit.carrierState==='returning'?'返艦整補中':selectedFlightUnit.airServiceRemaining!==undefined?`機場整補 ${Math.ceil(selectedFlightUnit.airServiceRemaining)} 秒`:selectedFlightUnit.airReturning?game.buildings.some(building=>building.team===selectedFlightUnit.team&&building.type==='airfield'&&building.hp>0&&building.progress>=1)?'返航中':'等待可用機場':`續航 ${Math.ceil(selectedFlightUnit.airFlightRemaining??AIR_SORTIE_SECONDS[selectedFlightUnit.type]??0)} 秒`):''
  const selectedCarrier=selected.length===1&&'carrying'in selected[0]&&selected[0].type==='carrier'?selected[0]:null
  const carrierWingStatus=selectedCarrier?`艦載機 待命 ${selectedCarrier.carrierWingReady??0}／出擊 ${game.units.filter(unit=>unit.type==='carrier-plane'&&unit.carrierId===selectedCarrier.id).length}／整補 ${selectedCarrier.carrierWingServicing?.length??0}`:''
  const selectedRepairMech=selected.length===1&&'carrying'in selected[0]&&selected[0].type==='giant-mech'&&selected[0].repairBuildingId!==undefined?selected[0]:null
  const repairYard=selectedRepairMech?game.buildings.find(building=>building.id===selectedRepairMech.repairBuildingId&&building.hp>0&&building.progress>=1):undefined
  const repairStatus=selectedRepairMech?repairYard?`${Math.hypot(selectedRepairMech.x-repairYard.x,selectedRepairMech.y-repairYard.y)<=BUILDING['mech-yard'].radius+70?'工坊維修中':'正返回工坊'} · 約 ${Math.ceil((selectedRepairMech.maxHp-selectedRepairMech.hp)/MECH_REPAIR_RATE)} 秒`:'等待可用機甲工坊':''
  const selectedDemolitionUnit=selected.length===1&&'carrying'in selected[0]&&selected[0].demolishTarget?selected[0]:null
  const demolitionTargetId=selectedDemolitionUnit?.targetId??selectedDemolitionUnit?.airReturnTargetId
  const demolitionTarget=demolitionTargetId?game.buildings.find(building=>building.id===demolitionTargetId):undefined
  const demolitionProgress=demolitionTarget?Math.max(0,Math.min(100,(demolitionTarget.demolishWork??Math.max(0,(demolitionTarget.demolishStartHp??demolitionTarget.maxHp)-demolitionTarget.hp))/(demolitionTarget.demolishStartHp??demolitionTarget.maxHp)*100)):null
  const demolitionStatus=selectedDemolitionUnit?demolitionTarget?` · ${selectedDemolitionUnit.airReturning?'返航整補後拆除':Math.hypot(selectedDemolitionUnit.x-demolitionTarget.x,selectedDemolitionUnit.y-demolitionTarget.y)<=BUILDING[demolitionTarget.type].radius+UNIT[selectedDemolitionUnit.type].range?'正在拆除':'前往拆除'}${BUILDING_NAMES[demolitionTarget.type]} · 拆除進度 ${Math.floor(demolitionProgress??0)}% · 剩餘耐久 ${Math.ceil(demolitionTarget.hp)}`:' · 拆除目標已摧毀或失效':''
  if(!selectedB2?.nuclearBombLoaded||selectedB2.nuclearCountdown!==undefined)nuclearStrikePending=false
  canvas.classList.toggle('nuclear-aiming',nuclearStrikePending)
  document.getElementById('b2-aim-marker')!.classList.toggle('hidden',!nuclearStrikePending)
  const nuclearTargetButton=document.getElementById('b2-nuclear-target') as HTMLButtonElement
  const takeoffButton=document.getElementById('b2-takeoff') as HTMLButtonElement
  takeoffButton.classList.toggle('hidden',!selectedB2||selectedB2.airParked!==true)
  takeoffButton.disabled=!selectedB2||selectedB2.airParked!==true
  nuclearTargetButton.classList.toggle('hidden',!selectedB2?.nuclearBombLoaded||selectedB2.nuclearCountdown!==undefined)
  nuclearTargetButton.disabled=!selectedB2||selectedB2.airParked===true||!selectedB2.nuclearBombLoaded||selectedB2.nuclearCountdown!==undefined
  nuclearTargetButton.textContent=nuclearStrikePending?'取消核打擊':'核打擊'
  nuclearTargetButton.title=nuclearStrikePending?'左鍵點地面指定核彈爆心；右鍵仍是飛行航點；按鈕或 Esc 可取消':'開啟後左鍵點地面指定核彈爆心；右鍵仍是飛行航點'
  nuclearTargetButton.setAttribute('aria-pressed',String(nuclearStrikePending))
  const b2TargetEntity=selectedB2?.targetId?game.units.find(unit=>unit.id===selectedB2.targetId)??game.buildings.find(building=>building.id===selectedB2.targetId):undefined
  const b2AimPoint=selectedB2?.nuclearAim??b2TargetEntity??selectedB2?.target
  const b2TargetName=b2TargetEntity?('queue'in b2TargetEntity?BUILDING_NAMES[b2TargetEntity.type]:UNIT_NAMES[b2TargetEntity.type]):selectedB2?.targetId?'目標已消失':b2AimPoint?`座標 ${Math.round(b2AimPoint.x)}, ${Math.round(b2AimPoint.y)}`:'未指定'
  const b2TargetDistance=selectedB2&&b2AimPoint?Math.round(Math.hypot(selectedB2.x-b2AimPoint.x,selectedB2.y-b2AimPoint.y)):null
  const b2CountdownPercent=selectedB2?.nuclearCountdown===undefined?null:Math.max(0,Math.min(100,(NUCLEAR_COUNTDOWN_SECONDS-selectedB2.nuclearCountdown)/NUCLEAR_COUNTDOWN_SECONDS*100))
  const b2MissionHint=selectedB2?(selectedB2.airParked?'停在機場旁；先按「起飛」，再指定核打擊地點':selectedB2.nuclearCountdown!==undefined?`投彈倒數 ${Math.ceil(selectedB2.nuclearCountdown)} 秒`:nuclearStrikePending?`${touchControls?'核打擊模式：點地面':'核打擊模式：左鍵點地面'}選爆心（不必選建築）${touchControls?'':'；右鍵仍是飛行航點'}· Esc取消`:selectedB2.nuclearBombLoaded?touchControls?'點地面飛行；按「核打擊」後點地面指定爆心':'右鍵指定飛行航點；按「核打擊」後左鍵指定爆心':game.nuclearWarheads[playerTeam]>0?'正返航補彈':game.nuclearBombQueue[playerTeam]?'核彈製造中，完成後自動補彈':'沒有核彈庫存，請先製造核彈'):''
  const construction=selectedWorker?.buildingId===undefined?null:game.buildings.find(building=>building.id===selectedWorker.buildingId)
  const unfinishedSelection=selected.length===1&&'queue'in selected[0]&&selected[0].progress<1?selected[0]:null
  const constructionHelp=unfinishedSelection?`${game.units.some(unit=>unit.buildingId===unfinishedSelection.id&&unit.hp>0)?'施工中，可派其他拓荒者協助':'停工：選取拓荒者後點此續建'} · `:''
  const selectedAirCombatHint=selected.length===1&&'carrying'in selected[0]&&(['worker','infantry','cavalry'] as UnitType[]).includes(selected[0].type)?' · 不能攻擊空軍':''
  const selectionDetail=selected.length===1?`${constructionHelp}${construction?`正在建造${BUILDING_NAMES[construction.type]} · 完工後仍會保留選取 · `:''}耐久 ${Math.ceil(selected[0].hp)} / ${Math.ceil(selected[0].maxHp)}${selectedAirCombatHint}${selected[0].type==='transport'?` · 載員 ${game.units.filter(u=>u.embarkedOn===selected[0].id).length}/4`:''}${selectedFlightUnit?` · ${flightStatus}`:''}${selectedCarrier?` · ${carrierWingStatus}`:''}${selectedRepairMech?` · ${repairStatus}`:''}${demolitionStatus}${selectedB2?` · ${selectedB2.nuclearBombLoaded?'已裝載核彈':'未裝載核彈'} · ${b2MissionHint} · 目標 ${b2TargetName}${b2TargetDistance===null?'':` · 距離 ${b2TargetDistance}`} · 核轟炸射程 ${UNIT.b2.range}`:''}${'carrying'in selected[0]&&selected[0].carrying>0?` · 運送${RESOURCE_NAMES[selected[0].carryResource!] } ${Math.floor(selected[0].carrying)}`:''}${workerWithoutIslandDepot?' · 此島尚無完工主城／前哨，拓荒者不能在此存放資源':''}${touchControls?' · 點地面下令；按「取消選取」解除':''}`:selected.length>1?(touchControls?'點地面下令；按「取消選取」解除':'右鍵移動／攻擊 · Shift+右鍵攻擊移動 · Ctrl／⌘+數字設定編隊'):'未選取：左鍵點我方單位或拖曳框選；選取後右鍵下令'
  document.getElementById('selection-detail')!.textContent=selectionDetail+(selected.some(unit=>'attackMove'in unit&&unit.attackMove)?' · 攻擊移動中':selected.some(unit=>'patrol'in unit&&unit.patrol)?' · 巡邏中':selected.some(unit=>'guardPoint'in unit&&unit.guardPoint)?' · 守衛中':'')
  const selectedCombatUnits=selected.filter((value):value is UnitState=>'carrying'in value&&value.type!=='worker'&&value.type!=='transport')
  const selectedDemolishUnits=selected.filter((value):value is UnitState=>'carrying'in value&&value.type!=='transport')
  const behaviorControls=document.getElementById('behavior-controls')!
  behaviorControls.classList.toggle('hidden',selectedCombatUnits.length===0&&selectedDemolishUnits.length===0)
  behaviorControls.querySelectorAll<HTMLButtonElement>('[data-behavior]').forEach(button=>{button.hidden=selectedCombatUnits.length===0;button.classList.toggle('active',selectedCombatUnits.length>0&&selectedCombatUnits.every(unit=>(unit.behavior??'attack')===button.dataset.behavior))})
  behaviorControls.querySelector<HTMLButtonElement>('[data-demolish-mode]')!.hidden=selectedDemolishUnits.length===0
  const selectedBuilding=selected.length===1&&'queue'in selected[0]?selected[0]:null
  if(selectedBuilding&&'queue'in selectedBuilding)document.getElementById('selection-detail')!.textContent+=selectedBuilding.rallyPoint?` · 集合點 ${Math.round(selectedBuilding.rallyPoint.x)}, ${Math.round(selectedBuilding.rallyPoint.y)} · 右鍵可更改`:' · 右鍵地圖設定集合點'
  const queued=selectedBuilding?.queue[0]
  const queuePercent=queued?Math.max(0,Math.min(100,(1-queued.remaining/TRAIN_TIME[queued.type])*100)):0
  if(selectedBuilding&&queued){const b=selectedBuilding as typeof selectedBuilding&{queue:Array<{type:UnitType;remaining:number}>};document.getElementById('selection-detail')!.textContent+=` · 訓練中：${UNIT_NAMES[b.queue[0].type]} ${Math.floor(queuePercent)}%${b.queue.length>1?`（佇列 ${b.queue.length}）`:''}`}
  const demolitionWorkPercent=demolitionProgress
  const selectedHp=selected.reduce((sum,entity)=>sum+Math.max(0,entity.hp),0),selectedMaxHp=selected.reduce((sum,entity)=>sum+Math.max(0,entity.maxHp),0)
  const selectionBars=selected.length?selectionBarMarkup({healthPercent:selectedMaxHp?selectedHp/selectedMaxHp*100:0,trainingPercent:selected.length===1&&queued?queuePercent:null,demolitionPercent:selected.length===1&&demolitionTarget?demolitionWorkPercent:null,b2CountdownPercent:selected.length===1?b2CountdownPercent:null}):''
  document.getElementById('selection-bars')!.innerHTML=selectionBars
  document.getElementById('battle-info')!.textContent=game.draw?'雙方主城同時失守，戰局平手。':game.didWin(playerTeam)?'勝利！敵方聯盟主城已倒下。':game.winner!==null?'戰敗。重整軍隊再戰。':`地圖 ${MAPS[game.mapId].name} · 我方 ${game.units.filter(u=>game!.isAlly(u.team,playerTeam)).length} · 敵方 ${game.units.filter(u=>!game!.isAlly(u.team,playerTeam)).length} · 敵方時代 ${game.era.filter((_,team)=>!game!.isAlly(team as Team,playerTeam)).map(era=>ERAS[era]).join('／')}`
  revealBattleResultIfReady()
  if(tutorialActive){const complete=tutorialStepComplete(game,tutorialIndex,tutorialInitialInfantry,0);if(complete&&!tutorialStepDone){tutorialStepDone=true;renderTutorial()}}
  if(renderCommandCards)renderCommands();else refreshCommandProgress()
}

function eventPoint(e:MouseEvent):Point{return renderer.toWorld(e.clientX,e.clientY)}
function runBuildAt(x:number,y:number){
  if(!game||!buildMode)return false
  const type=buildMode,p=renderer.toWorld(x,y),workerIds=[...game.selected]
  if(type==='wall'||type==='gate'){
    if(!wallLineStart){wallLineStart=p;renderer.buildLineAnchor=p;toast(`牆線起點已標定，請點選${BUILDING_NAMES[type]}終點；右鍵可取消`);return true}
    const start=wallLineStart;wallLineStart=null;renderer.buildLineAnchor=null
    const length=Math.hypot(p.x-start.x,p.y-start.y),{steps,segments}=wallLineSegments(type,length)
    let placed=0,joined=0,failedReason=''
    for(let index=0;index<segments;index++){
      const ratio=steps===0?0:index/steps,sx=start.x+(p.x-start.x)*ratio,sy=start.y+(p.y-start.y)*ratio
      // v1.765（A-13）：段位落在既有己方牆／門上即視為已銜接——轉角／分叉的接點本就有一段牆，
      // 跳過不扣費、整條線續建到底；舊行為在此 break，從既有牆段起筆拉轉角／分叉會整條 0 段。
      // 敵方牆段或非牆建築仍照舊擋下（多人權威端本就逐段獨立處理，線上行為一致）。
      if(game.fortificationJoined(type,sx,sy,playerTeam)){joined++;continue}
      if(online&&(network.role==='guest'||network.authoritative)){act({kind:'build',building:type,x:sx,y:sy,ids:workerIds});placed++;continue}
      const reason=game.buildFailureReason(type,sx,sy,playerTeam,workerIds)
      if(reason||!game.build(type,sx,sy,playerTeam,workerIds)){failedReason=reason||'資源或工地狀態已改變';break}
      placed++
    }
    buildMode=null;renderer.buildGhost=null;renderer.buildLineAnchor=null
    toast(placed?`已下令沿線建造 ${placed} 段${BUILDING_NAMES[type]}${failedReason?`；其餘未能配置：${failedReason}`:''}`:failedReason||(joined?`沿線已有${BUILDING_NAMES[type]}，無需新增牆段`:'沒有可建造的牆段'))
    updateHud();return true
  }
  if(online&&(network.role==='guest'||network.authoritative)){act({kind:'build',building:type,x:p.x,y:p.y,ids:workerIds});toast(`已送出${BUILDING_NAMES[type]}建造命令`);buildMode=null;renderer.buildGhost=null;renderer.buildLineAnchor=null;return true}
  const reason=game.buildFailureReason(type,p.x,p.y,playerTeam,workerIds)
  if(game.build(type,p.x,p.y,playerTeam,workerIds)){toast(`${BUILDING_NAMES[type]}已下令；拓荒者正前往工地`);buildMode=null;renderer.buildGhost=null;renderer.buildLineAnchor=null}else toast(reason||'建造失敗，請檢查位置與條件')
  updateHud();return true
}
function issueNuclearGroundStrike(point:Point){if(!game)return false;const bomber=game.units.find(unit=>game!.selected.has(unit.id)&&unit.team===playerTeam&&unit.type==='b2'&&unit.nuclearBombLoaded&&unit.nuclearCountdown===undefined);if(!bomber)return false;const ids=[bomber.id],action={kind:'command',x:point.x,y:point.y,ids,mode:'nuclear-strike'};if(online&&(network.role==='guest'||network.authoritative)){act(action,accepted=>{if(accepted){feedbackAtDestination(point.x,point.y,'nuclear-strike');movementFeedbackForSelected(ids)}});nuclearStrikePending=false;updateHud();return true}const ok=game.command(point.x,point.y,playerTeam,ids,'nuclear-strike');if(ok){feedbackAtDestination(point.x,point.y,'nuclear-strike');movementFeedbackForSelected(ids)}nuclearStrikePending=false;toast(ok?'B-2 核打擊航線已下達；進入射程後開始警報倒數':'核打擊未能下達：請選擇可抵達的落點');updateHud();return true}
function issueNuclearStrikeFromScreen(x:number,y:number){if(renderer.minimapContains(x,y)){toast('請在主戰場指定核打擊落點；瞄準時小地圖不接受落點');return}issueNuclearGroundStrike(renderer.toWorld(x,y))}
function runTouchTap(x:number,y:number){
  if(renderer.nuclearObserverContains(x,y))return
  if(!game||paused||replayMode||game.winner!==null||game.draw)return
  if(nuclearStrikePending){issueNuclearStrikeFromScreen(x,y);return}
  if(renderer.minimapClick(x,y))return
  if(buildMode){runBuildAt(x,y);return}
  const p=renderer.toWorld(x,y),selectedUnits=game.units.filter(unit=>game!.selected.has(unit.id)),selectedBuildings=game.buildings.filter(building=>game!.selected.has(building.id))
  const hitUnit=game.selectableUnitAt(p.x,p.y,playerTeam)
  const hitSelectedUnit=Boolean(hitUnit&&game.selected.has(hitUnit.id))
  if(hitUnit&&!hitSelectedUnit){const now=performance.now();if(lastTouchTap&&now-lastTouchTap.time<360&&Math.hypot(x-lastTouchTap.x,y-lastTouchTap.y)<24){const count=game.selectSameTypeVisible(p.x,p.y,playerTeam,renderer.worldViewportBounds());if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);lastTouchTap=null}else{game.select(p.x,p.y,false,playerTeam);lastTouchTap={x,y,time:now}}updateHud();return}
  if(hitSelectedUnit&&lastTouchTap&&performance.now()-lastTouchTap.time<360&&Math.hypot(x-lastTouchTap.x,y-lastTouchTap.y)<24){const count=game.selectSameTypeVisible(p.x,p.y,playerTeam,renderer.worldViewportBounds());if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);lastTouchTap=null;updateHud();return}
  lastTouchTap=null
  if(selectedUnits.length){const shelter=game.buildings.find(building=>building.team===playerTeam&&building.type==='shelter'&&building.progress>=1&&Math.hypot(building.x-p.x,building.y-p.y)<BUILDING.shelter.radius+24),workers=selectedUnits.filter(unit=>unit.type==='worker'&&unit.buildingId===undefined);if(shelter&&workers.length){const action={kind:'shelter',buildingId:shelter.id,ids:workers.map(unit=>unit.id),enter:true};if(online&&(network.role==='guest'||network.authoritative))act(action);else if(game.shelterWorkers(shelter.id,action.ids,playerTeam))toast(`已命令 ${workers.length} 名拓荒者進入防空洞`);else toast('進入失敗：請確認人數、容量與人員狀態');updateHud();return}const mode=demolishCommandPending?'demolish':patrolCommandPending?'patrol':guardCommandPending?'guard':tutorialAttackMovePending?'attack-move':'move';patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false;tutorialAttackMovePending=false;if(mode==='demolish'&&game.isCeasefireActive()){toast('停戰期間不能拆除建築。');updateHud();return}const wasDemolishing=selectedUnits.some(unit=>unit.demolishTarget);feedbackAtDestination(p.x,p.y,mode);const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids:[...game.selected],mode}),true):game.command(p.x,p.y,playerTeam,undefined,mode);if(ok)movementFeedbackForSelected();toast(ok?wasDemolishing&&mode!=='demolish'?`已取消拆除；${actionLabel({kind:'command',mode})}已下達`:`${actionLabel({kind:'command',mode})}已下達`:'操作未完成：請確認目標、時代與單位狀態。');updateHud();return}
  if(selectedBuildings.length){const ids=selectedBuildings.map(value=>value.id);feedbackAtDestination(p.x,p.y,'rally');const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids,mode:'rally'}),true):game.command(p.x,p.y,playerTeam,ids,'rally');toast(ok?'已設定生產集合點':'無法設定集合點：請選取可生產的建築。');updateHud();return}
  game.select(p.x,p.y,false,playerTeam);updateHud()
}
const touchInput=new TouchInputController(canvas,{
  isNuclearObserver:(x,y)=>renderer.nuclearObserverContains(x,y),
  isMinimap:(x,y)=>Boolean(game&&!paused&&!replayMode&&game.winner===null&&!game.draw&&renderer.minimapContains(x,y)),
  nuclearStrikePending:()=>nuclearStrikePending,
  moveAimMarker:(x,y)=>{const marker=document.getElementById('b2-aim-marker')!;marker.style.left=`${x}px`;marker.style.top=`${y}px`},
  panMinimap:(x,y)=>renderer.minimapPanTo(x,y),
  zoomAt:(ratio,x,y)=>renderer.zoomAt(ratio,x,y),
  pan:(x,y)=>renderer.pan(x,y),
  onTap:(x,y)=>runTouchTap(x,y),
})
canvas.addEventListener('mousedown',e=>{if(renderer.nuclearObserverContains(e.clientX,e.clientY)){e.preventDefault();return}if(e.button===1||e.button===2){panButton=e.button;panLast={x:e.clientX,y:e.clientY};panOrigin=panLast;panMoved=false;canvas.classList.add('is-panning');if(e.button===1)e.preventDefault();return}if(!game||paused||game.winner!==null||game.draw)return;if(e.button===0){if(nuclearStrikePending){issueNuclearStrikeFromScreen(e.clientX,e.clientY);return}if(renderer.minimapContains(e.clientX,e.clientY)){minimapPanning=true;renderer.minimapPanTo(e.clientX,e.clientY);return}const p=eventPoint(e);if(buildMode){runBuildAt(e.clientX,e.clientY);return}dragging=p;renderer.drag={a:p,b:p}}})
canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()})
window.addEventListener('mousemove',e=>{edgePointer={x:e.clientX,y:e.clientY};pointerOnWorld=e.target===canvas;if(nuclearStrikePending&&canvas.contains(e.target as Node)){const marker=document.getElementById('b2-aim-marker')!;marker.style.left=`${e.clientX}px`;marker.style.top=`${e.clientY}px`}if(minimapPanning){renderer.minimapPanTo(e.clientX,e.clientY);return}if(canvas.matches(':hover'))renderer.hover=eventPoint(e);const heldButton=panButton===1?4:panButton===2?2:0;if(panLast&&heldButton&&(e.buttons&heldButton)){const dx=e.clientX-panLast.x,dy=e.clientY-panLast.y;if(Math.hypot(dx,dy)>0){if(panOrigin&&Math.hypot(e.clientX-panOrigin.x,e.clientY-panOrigin.y)>5)panMoved=true;renderer.pan(-dx,-dy);panLast={x:e.clientX,y:e.clientY}}}if(dragging)renderer.drag={a:dragging,b:eventPoint(e)}})
window.addEventListener('mouseup',e=>{if(minimapPanning&&e.button===0){minimapPanning=false;return}if(panButton===e.button){const endedPanButton=panButton;canvas.classList.remove('is-panning');panLast=null;panButton=null;if(panMoved&&endedPanButton===2){window.clearTimeout(panResetTimer);panResetTimer=window.setTimeout(()=>{panMoved=false;panOrigin=null},800)}else{panMoved=false;panOrigin=null}return}if(!game||!dragging||e.button!==0)return;if(renderer.nuclearObserverContains(e.clientX,e.clientY)){dragging=null;renderer.drag=null;return}const p=eventPoint(e);if(Math.hypot(p.x-dragging.x,p.y-dragging.y)>15)game.selectRect(dragging,p,e.shiftKey,playerTeam);else game.select(p.x,p.y,e.shiftKey,playerTeam);dragging=null;renderer.drag=null;updateHud()})
window.addEventListener('blur',()=>{panLast=null;panOrigin=null;panMoved=false;panButton=null;minimapPanning=false;pointerOnWorld=false;keys.clear();canvas.classList.remove('is-panning')})
canvas.addEventListener('dblclick',e=>{if(renderer.nuclearObserverContains(e.clientX,e.clientY))return;if(!game||paused||replayMode||buildMode)return;const p=eventPoint(e),count=game.selectSameTypeVisible(p.x,p.y,playerTeam,renderer.worldViewportBounds());if(count)toast(`已全選畫面內可見的同兵種：${count} 個`);updateHud()})
window.addEventListener('contextmenu',e=>{
  if(panMoved){e.preventDefault();window.clearTimeout(panResetTimer);panMoved=false;panOrigin=null;return}
  if(!canvas.contains(e.target as Node))return;e.preventDefault();if(renderer.nuclearObserverContains(e.clientX,e.clientY))return;if(!panMoved)panOrigin=null
  if(replayMode)return
  if(buildMode){buildMode=null;wallLineStart=null;renderer.buildGhost=null;renderer.buildLineAnchor=null;toast('已取消建造');return}
  if(!game||paused)return
  const p=eventPoint(e);if(!game.selected.size){toast('請先選取己方部隊或生產建築');return}
  const selected=game.units.filter(unit=>game!.selected.has(unit.id)),buildings=game.buildings.filter(building=>game!.selected.has(building.id))
  if(buildings.length&&!selected.length){const ids=buildings.map(building=>building.id);feedbackAtDestination(p.x,p.y,'rally');const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids,mode:'rally'}),true):game.command(p.x,p.y,playerTeam,ids,'rally');toast(ok?'已設定生產集合點':'無法設定集合點：請選取可生產的建築。');updateHud();return}
  const shelter=game.buildings.find(building=>building.team===playerTeam&&building.type==='shelter'&&building.progress>=1&&Math.hypot(building.x-p.x,building.y-p.y)<BUILDING.shelter.radius+24),shelterWorkers=selected.filter(unit=>unit.type==='worker'&&unit.buildingId===undefined);if(shelter&&shelterWorkers.length){const action={kind:'shelter',buildingId:shelter.id,ids:shelterWorkers.map(unit=>unit.id),enter:true};if(online&&(network.role==='guest'||network.authoritative))act(action);else if(game.shelterWorkers(shelter.id,action.ids,playerTeam))toast(`已命令 ${shelterWorkers.length} 名拓荒者進入防空洞`);else toast('進入失敗：請確認人數、容量與人員狀態');updateHud();return}
  const mode=demolishCommandPending?'demolish':patrolCommandPending?'patrol':guardCommandPending?'guard':e.shiftKey||tutorialAttackMovePending?'attack-move':'move';patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false;tutorialAttackMovePending=false
  if(mode==='demolish'&&game.isCeasefireActive()){toast('停戰期間不能拆除建築。');updateHud();return}
  if(selected.length&&selected.every(unit=>unit.buildingId!==undefined)){toast('拓荒者正在施工，完工後才能下達其他命令');return}
  const wasDemolishing=selected.some(unit=>unit.demolishTarget)
  const continuation=mode==='move'&&!game.units.some(unit=>unit.team===playerTeam&&unit.type==='transport'&&unit.embarkedOn===null&&Math.hypot(unit.x-p.x,unit.y-p.y)<38)&&selected.some(unit=>unit.type==='worker'&&unit.team===playerTeam&&unit.buildingId===undefined)?game.unfinishedBuildingAt(p.x,p.y,playerTeam):undefined
  const blockedFuel=game.nodes.some(node=>node.type==='fuel'&&Math.hypot(node.x-p.x,node.y-p.y)<58)&&game.era[playerTeam]<2
  feedbackAtDestination(p.x,p.y,mode)
  const ok=online&&(network.role==='guest'||network.authoritative)?(act({kind:'command',x:p.x,y:p.y,ids:[...game.selected],mode}),true):game.command(p.x,p.y,playerTeam,undefined,mode)
  if(ok)movementFeedbackForSelected()
  toast(ok?wasDemolishing&&mode!=='demolish'?`已取消拆除；${actionLabel({kind:'command',mode})}已下達`:continuation?`已指派拓荒者前往續建${BUILDING_NAMES[continuation.type]}，保留原施工進度；多人可加快施工`:`${actionLabel({kind:'command',mode})}已下達`:blockedFuel?'能源採集需先進入現代時代，目前不能採油。':'操作未完成：請選取可行動單位或點擊可採集資源。');updateHud()
})
canvas.addEventListener('wheel',e=>{e.preventDefault();if(renderer.nuclearObserverContains(e.clientX,e.clientY))return;renderer.zoomAt(Math.exp(-e.deltaY*.001),e.clientX,e.clientY)},{passive:false})
window.addEventListener('resize',()=>renderer.resize())
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLElement&&e.target.isContentEditable||battleHolding)return;const key=e.key.toLowerCase();keys.add(key);if(key==='escape'&&!e.repeat){if(buildMode){buildMode=null;wallLineStart=null;renderer.buildGhost=null;renderer.buildLineAnchor=null;toast('已取消建造')}else if(nuclearStrikePending){nuclearStrikePending=false;toast('已取消核打擊模式')}else if(patrolCommandPending||guardCommandPending||demolishCommandPending){patrolCommandPending=false;guardCommandPending=false;demolishCommandPending=false;toast('已取消目前命令模式')}else if(!document.getElementById('pause')!.classList.contains('hidden')){paused=false;document.getElementById('pause')!.classList.add('hidden')}else if(game){paused=true;document.getElementById('pause')!.classList.remove('hidden')}}if(key==='a'&&game){game.selectAll(playerTeam);toast(game.selected.size?`已選取 ${game.selected.size} 個作戰單位`:'目前沒有可全選的軍隊')};if(key==='p'&&game&&!e.repeat){patrolCommandPending=true;guardCommandPending=false;toast('巡邏模式：右鍵點選巡邏路線的另一端')}if(key==='g'&&game&&!e.repeat){guardCommandPending=true;patrolCommandPending=false;toast('守衛模式：右鍵指定防守位置')}if(['1','2','3','4'].includes(key)&&game&&!replayMode){if(e.ctrlKey||e.metaKey){e.preventDefault();const unitIds=[...game.selected].filter(id=>game!.units.some(unit=>unit.id===id));if(unitIds.length){groups[key]=unitIds;toast(`編隊 ${key} 已設定`)}else toast('請先選取部隊再設定編隊；原有編隊保留。')}else{game.selected=new Set(groups[key]?.filter(id=>game!.units.some(u=>u.id===id))??[]);toast(game.selected.size?`已選取編隊 ${key}`:`編隊 ${key} 尚未設定`)}}updateHud()})
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()))
function cameraMove(dt:number){if(paused)return;const delta=cameraMovementDelta({keys,preset:cameraKeyPreset,pointerOnWorld,pointer:edgePointer,width:renderer.width,height:renderer.height,edgeMargin:24},cameraMoveSpeed,dt);if(delta.x||delta.y)renderer.pan(delta.x,delta.y)}
function refreshNuclearWarningBanner(){const banner=document.getElementById("nuclear-warning-banner")!,title=banner.querySelector("strong")!,copy=document.getElementById("nuclear-warning-copy")!,focus=document.getElementById("nuclear-warning-focus")!,threat=game?.units.filter(unit=>unit.type==="b2"&&unit.nuclearTargetTeam!==undefined&&game!.isAlly(playerTeam,unit.nuclearTargetTeam)&&(unit.nuclearStrikeOrder===true||unit.nuclearCountdown!==undefined&&unit.nuclearCountdown>0)).sort((a,b)=>(a.nuclearCountdown??Infinity)-(b.nuclearCountdown??Infinity)||a.id-b.id)[0];if(threat){const hasCountdown=threat.nuclearCountdown!==undefined,aim=threat.nuclearAim??threat,text=hasCountdown?`${Math.ceil(threat.nuclearCountdown!)} 秒後爆炸 · 爆心 ${Math.round(aim.x)}, ${Math.round(aim.y)} · 致命半徑 ${NUCLEAR_LETHAL_RADIUS} · 永久焦土 ${NUCLEAR_FALLOUT_RADIUS} · 短期衝擊 ${NUCLEAR_SHOCK_RADIUS} / ${NUCLEAR_SHOCK_DURATION} 秒 · 攔截 B-2（世界單位）`:`已偵測 B-2 核打擊航線 · 投彈倒數尚未開始 · 攔截機目標 ${Math.round(threat.x)}, ${Math.round(threat.y)}`;title.textContent=hasCountdown?"核彈來襲":"核攻擊航線";focus.setAttribute("aria-label",hasCountdown?"移動畫面到核彈落點":"移動畫面到 B-2 攔截位置");if(copy.textContent!==text)copy.textContent=text;focus.classList.remove("hidden");banner.classList.remove("hidden");return}title.textContent="核彈來襲";focus.setAttribute("aria-label","移動畫面到核彈落點");if(performance.now()<globalNuclearAlertUntil){const seconds=Math.max(1,Math.ceil((globalNuclearAlertUntil-performance.now())/1000)),text=`全圖核警報：B-2 核打擊倒數 ${seconds} 秒，落點情報未公開。`;if(copy.textContent!==text)copy.textContent=text;focus.classList.add("hidden");banner.classList.remove("hidden");return}banner.classList.add("hidden");focus.classList.remove("hidden")}
function revealBattleResultIfReady(){
  if(!game||(game.winner===null&&!game.draw))return
  if(tutorialActive)return
  const now=performance.now()/1000,nuclearEffects=game.effects.filter(effect=>effect.type==='blast'&&effect.size>=450)
  if(nuclearEffects.length&&!nuclearFinaleFocused){renderer.focusNuclearBlast(nuclearEffects[0].x,nuclearEffects[0].y,nuclearEffects[0].size);nuclearFinaleFocused=true}
  if(nuclearEffects.some(effect=>renderer.nuclearBlastStatus(effect.x,effect.y,now)!=='complete')||performance.now()<nuclearResultReadyAt)return
  const result=document.getElementById('result')!
  if(!result.classList.contains('hidden'))return
  const didWin=game.didWin(playerTeam)
  document.getElementById('result-title')!.textContent=game.draw?'戰役平手':didWin?'征服勝利':'戰役失利'
  document.getElementById('result-copy')!.textContent=game.draw?'雙方主城同時倒下，本場戰役平手。':didWin?'敵方聯盟主城已倒下，領土由我方掌控。':'主城已失守。調整資源與軍隊編組，再挑戰一次。'
  result.classList.remove('hidden')
}
function loopBody(time:number){const dt=lastTime?Math.min(.2,(time-lastTime)/1000):0;lastTime=time;submitHostPublicMatchAttestation();submitGuestPublicMatchAttestation();renderer.stepCamera(dt);cameraMove(dt);const mayAdvance=replayMode?replayPlaying:!online||network.role==='host'&&!network.authoritative||network.authoritative&&matchmakingAiGame;if(game&&!paused&&!frameRecoveryPaused&&!battleHolding&&game.winner===null&&!game.draw&&mayAdvance){accumulator+=dt*(replayMode?replaySpeed:1);let count=0;while(accumulator>=.05&&count<20){game.update(.05);accumulator-=.05;count++}const events=game.drainEvents();for(const e of events){if(canReceiveBattleAudio(e,playerTeam)){if(e.type==='hit'||e.type==='blast')reportCombatEvent(e);audio.play(e)}if(e.type==='nuclear-global-alert'){showGlobalNuclearAlert(e.countdownSeconds??NUCLEAR_COUNTDOWN_SECONDS);reportGlobalNuclearAlert(e.countdownSeconds??NUCLEAR_COUNTDOWN_SECONDS);if(online&&network.role==='host'&&!network.authoritative){p2pGlobalAlertWasActive=(e.countdownSeconds??NUCLEAR_COUNTDOWN_SECONDS)>0;lastP2PGlobalAlertAt=time}}if(online&&network.role==='host'&&!network.authoritative)relayBattleAudio(e);if(e.type==='air-raid'&&e.team===playerTeam){document.getElementById('air-raid-banner')!.classList.remove('hidden');toast(e.message??'空襲警報：敵機接近！請疏散人員。')}if(e.type==='air-raid-clear'&&e.team===playerTeam)document.getElementById('air-raid-banner')!.classList.add('hidden');if((e.type==='nuclear-warning'||e.type==='nuclear-detected')&&e.team!==undefined&&game.isAlly(playerTeam,e.team))toast(e.message??(e.type==='nuclear-detected'?'偵測到 B-2 核打擊航線':'核彈來襲：攔截 B-2！'));if(e.type==='nuclear-explosion'&&canReceiveBattleAudio(e,playerTeam)){nuclearResultReadyAt=Math.max(nuclearResultReadyAt,performance.now()+NUCLEAR_BLAST_DURATION_SECONDS*1000);toast(e.message??'核爆發生')}if(e.type==='train'&&e.team===playerTeam&&e.producerId!==undefined&&game.selected.has(e.producerId))toast((e.unitType&&e.unitType!=='tower'?UNIT_NAMES[e.unitType]:'部隊')+'已從所選建築出兵');if(e.type==='advance'&&e.team===playerTeam)toast(`進入${ERAS[game.era[playerTeam]]}`);if(e.type==='research'&&e.team===playerTeam&&e.tech)toast(`研發完成：${TECHNOLOGIES[e.tech].name}`);if(e.type==='warning'&&(e.team===undefined||e.team===playerTeam))toast(e.message??'操作未成功：請查看資源與條件');if(e.type==='recycle'&&e.team===playerTeam)toast(e.message??'戰場回收：部分材料已回收');if(e.type==='win'){if(online&&network.role==='host'){if(!network.authoritative){const consent=matchRecordConsent,hostTeam=consent?.hostTeam??0;const seats:PublicRecordSeat[]=game.playerNames.map((name,index)=>{const team=index as Team;return{name,isHuman:team===hostTeam||(consent?.guests.has(team)??false),consented:team===hostTeam?(consent?.host??false):(consent?.guests.get(team)??false)}});const assessment=assessPublicRecord(seats);if(assessment.recordable)submitHostPublicMatchAttestation();else{status(assessment.reason);toast(assessment.reason)}}for(const [peerId] of hostHumans)sendPeerCheckpoint(peerId,'snapshot',true)}}}audio.update(dt,events.some(e=>e.type==='hit'||e.type==='blast'||e.type==='nuclear-explosion'))}
  revealBattleResultIfReady()
  if(replayMode&&game?.replayComplete){replayPlaying=false;if(!replayFinishNotified){replayFinishNotified=true;toast(game.replayVerified?'重播結束：狀態驗證通過':'重播結束：狀態驗證失敗')}}
  relayP2PGlobalNuclearState(time);if(game&&time-lastHud>220){updateHud(false);updateCeasefireBanner();updateCeasefireControls();lastHud=time}refreshNuclearWarningBanner();try{renderer.render(game,time/1000,playerTeam);consecutiveFrameFailures=0}catch(error){consecutiveFrameFailures++;console.error('戰場繪製失敗，已重設畫布狀態並繼續遊戲。',error);if(consecutiveFrameFailures>=3){frameRecoveryPaused=true;status('戰場繪製連續失敗，模擬已安全暫停；畫面與控制面板仍可使用。請重新整理後重開戰局。')}else status(`畫面正在自動復原（${consecutiveFrameFailures}/3）；若仍無法操作，請重新整理頁面。`);const context=canvas.getContext('2d');if(context){context.setTransform(1,0,0,1,0,0);context.globalAlpha=1;context.globalCompositeOperation='source-over';context.filter='none';context.clearRect(0,0,canvas.width,canvas.height)}}}
function loop(time:number){try{loopBody(time)}catch(error){consecutiveFrameFailures++;console.error('遊戲影格更新失敗，已保留畫面迴圈並嘗試復原。',error);if(consecutiveFrameFailures>=3){frameRecoveryPaused=true;status('遊戲連續發生錯誤，已安全暫停模擬；畫面與控制面板仍可使用。請重新整理後重開戰局。')}else status(`遊戲畫面正在復原（${consecutiveFrameFailures}/3）；若仍無法操作，請重新整理頁面。`);const context=canvas.getContext('2d');if(context){context.setTransform(1,0,0,1,0,0);context.globalAlpha=1;context.globalCompositeOperation='source-over';context.filter='none'}}finally{try{hideToast(time)}catch{}requestAnimationFrame(loop)}}
requestAnimationFrame(loop)
setInterval(()=>{if(!game||!online||network.authoritative||network.role!=='host'||!started||battleHolding)return;for(const [peerId] of hostHumans){if(matchmakingAiGame&&peerId===pendingChallengePeer)continue;sendPeerCheckpoint(peerId,'snapshot',peerResyncPending.has(peerId))}},150)
setInterval(()=>{if(!game||!online||network.authoritative||network.role!=='host'||!started||battleHolding)return;const now=Date.now();if(now-lastHandoffCheckpointAt>=900)sendHandoffCheckpoint(now)},300)

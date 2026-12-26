import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BUILDING, UNIT } from '../src/v2/sim.ts'
import { ACTIVE_GAME_ART_ASSETS, CORE_GAME_ART_ASSETS, BUILDING_ATLAS_CELLS, COMMON_DEDICATED_UNIT_ART, DEDICATED_BUILDING_ART, DEDICATED_UNIT_ART, ERA_HOUSE_ART, FORTIFICATION_BUILDING_ART, UNIT_ATLAS_CELLS } from '../src/v2/art-manifest.ts'

const assetRoot = fileURLToPath(new URL('../src/assets/', import.meta.url))

test('遊戲不使用 SVG 圖片資產或內嵌 SVG 標誌',()=>{
  const rasterDirs=[assetRoot,fileURLToPath(new URL('../public/',import.meta.url))]
  const svgFiles=[]
  const collectSvgFiles=folder=>{
    for(const entry of readdirSync(folder,{withFileTypes:true})){
      const path=join(folder,entry.name)
      if(entry.isDirectory())collectSvgFiles(path)
      else if(entry.isFile()&&/\.svg$/i.test(entry.name))svgFiles.push(path)
    }
  }
  rasterDirs.forEach(collectSvgFiles)
  assert.deepEqual(svgFiles,[],'game artwork and public visual assets must use reviewed raster formats')
  const gameShell=readFileSync(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.doesNotMatch(gameShell,/<svg\b/i,'game UI must not add inline SVG artwork')
})

test('每種遊戲建築與單位都有圖集格或專屬插畫', () => {
  const unitArt = new Set([...Object.keys(UNIT_ATLAS_CELLS), ...Object.keys(DEDICATED_UNIT_ART), ...Object.keys(COMMON_DEDICATED_UNIT_ART)])
  const buildingArt = new Set([...Object.keys(BUILDING_ATLAS_CELLS), ...Object.keys(DEDICATED_BUILDING_ART), ...Object.keys(FORTIFICATION_BUILDING_ART)])
  assert.deepEqual([...unitArt].sort(), Object.keys(UNIT).sort(), '新增兵種必須同時登錄圖集格或專屬插畫')
  assert.deepEqual([...buildingArt].sort(), Object.keys(BUILDING).sort(), '新增建築必須同時登錄圖集格或專屬插畫')
  const sharedAtlasCells = Object.entries(UNIT_ATLAS_CELLS).filter(([unit]) => unit !== 'carrier-plane').map(([, index]) => index)
  assert.equal(new Set(sharedAtlasCells).size, sharedAtlasCells.length, '共用陸軍圖集格不可重複')
  assert.ok(Object.values(UNIT_ATLAS_CELLS).every(index => Number.isInteger(index) && index >= 0 && index < 16))
  assert.ok(Object.values(BUILDING_ATLAS_CELLS).every(([column, row]) => column >= 0 && column < 4 && row >= 0 && row < 3))
})

test('公開 V2 清冊中的每張遊戲圖片都存在且有有效 PNG/WebP 檔頭', () => {
  assert.equal(new Set(ACTIVE_GAME_ART_ASSETS).size, ACTIVE_GAME_ART_ASSETS.length, '素材清冊不可重複')
  const rendererSources = ['../src/v2/main.ts', '../src/v2/render.ts', '../src/v2/art-manifest.ts'].map(path => readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n')
  const referencedAssets = new Set([...rendererSources.matchAll(/nanhai-[\w-]+\.(?:png|webp)/g)].map(match => match[0]).filter(name=>!name.startsWith('nanhai-home-hero-')))
  assert.ok(ACTIVE_GAME_ART_ASSETS.every(name => referencedAssets.has(name)), '每個 active V2 asset 都必須由 renderer 或素材 manifest 引用')
  for (const name of ACTIVE_GAME_ART_ASSETS) {
    const path = `${assetRoot}${name}`
    const bytes = readFileSync(path)
    assert.ok(statSync(path).size > 1024, `${name} must not be empty or truncated`)
    const png = bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    const webp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    assert.ok(png || webp, `${name} must be a supported raster image`)
  }
})

test('主建築圖集載入時不掃描完整像素緩衝區',()=>{
  const renderer=readFileSync(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  const buildingLoad=renderer.slice(renderer.indexOf('this.buildingAtlases[0].onload='),renderer.indexOf('this.startImage(this.buildingAtlases[0]'))
  assert.doesNotMatch(buildingLoad,/getImageData|removeMagentaBackdrop/,'building atlas decode must not scan the full pixel buffer')
})

test('所有啟用美術都有逐檔 SHA-256 與誠實標示的來源狀態', () => {
  const provenance = JSON.parse(readFileSync(`${assetRoot}ART-PROVENANCE.json`, 'utf8'))
  const sourceNotes = readFileSync(`${assetRoot}ART-SOURCES.md`, 'utf8')
  assert.equal(provenance.schemaVersion, 1)
  assert.equal(provenance.scope, 'ACTIVE_GAME_ART_ASSETS')
  assert.deepEqual(provenance.assets.map(asset => asset.file).sort(), [...ACTIVE_GAME_ART_ASSETS].sort(), 'each active renderer image must have exactly one provenance record')
  for (const asset of provenance.assets) {
    const digest = createHash('sha256').update(readFileSync(`${assetRoot}${asset.file}`)).digest('hex')
    assert.equal(asset.sha256, digest, `${asset.file} must match its current file checksum`)
    assert.ok(sourceNotes.includes(asset.file), `${asset.file} must have a human-readable source status`)
    if (asset.sourceStatus === 'documented-original-generation') {
      assert.equal(asset.rightsStatus, 'no-external-image-input-recorded')
      assert.equal(asset.sourceRecord, 'src/assets/ART-SOURCES.md')
      assert.ok(sourceNotes.includes(digest), `${asset.file} source note must carry its matching checksum`)
    } else if (asset.sourceStatus === 'derived-from-documented-original') {
      assert.equal(asset.rightsStatus, 'no-external-image-input-recorded')
      assert.equal(asset.sourceRecord, 'src/assets/ART-SOURCES.md')
      assert.ok(sourceNotes.includes(digest), `${asset.file} source note must carry its matching checksum`)
    } else {
      assert.equal(asset.sourceStatus, 'unverified-origin', `${asset.file} must use a recognized source status`)
      assert.equal(asset.rightsStatus, 'unverified')
      assert.match(asset.reviewNote, /source and rights status remains unverified/)
    }
  }
})

test('首頁依螢幕方向使用獨立直式與橫式主視覺素材',()=>{
  const main=readFileSync(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  const sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  const assets=[['nanhai-home-hero-portrait-v1.webp','62c225c1458a45a952f8333580b347928f0c90d72de1df1c0251edd3978ac441'],['nanhai-home-hero-landscape-v1.webp','841bc3b2a64af0d59f5e229e5eb620b5783c92516154379058cae383cb5e4646']]
  assert.match(main,/media="\(max-width: 920px\) and \(orientation: portrait\)"/,'portrait screens must select the portrait art without cropping the landscape composition')
  assert.match(main,/class="intro-art"/,'home hero art must be integrated into the intro layout')
  for(const [name,sha] of assets){
    const bytes=readFileSync(`${assetRoot}${name}`)
    assert.equal(bytes.toString('ascii',0,4),'RIFF',`${name} must be a WebP asset`)
    assert.equal(bytes.toString('ascii',8,12),'WEBP',`${name} must have a valid WebP header`)
    assert.ok(sources.includes(name)&&sources.includes(sha),`${name} must retain the user-source note and checksum`)
    assert.match(main,new RegExp(name.replaceAll('.','\\.')))
  }
})

test('工業、現代與再生時代住宅使用各自的透明原創插畫',()=>{
  const expected={1:'nanhai-house-industrial-v1.webp',2:'nanhai-house-modern-v1.webp',3:'nanhai-house-renewable-v1.webp'}
  assert.deepEqual(ERA_HOUSE_ART,expected,'each later era must switch the house silhouette, not only tint ancient artwork')
  const sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  for(const name of Object.values(expected)){
    const bytes=readFileSync(`${assetRoot}${name}`)
    assert.equal(bytes.toString('ascii',12,16),'VP8X',`${name} must be an alpha-capable extended WebP`)
    assert.ok((bytes[20]&0x10)!==0,`${name} must retain transparent background pixels`)
    const sha=createHash('sha256').update(bytes).digest('hex')
    assert.ok(sources.includes(name)&&sources.includes(sha),`${name} needs a traceable generation prompt and matching SHA-256`)
  }
})

test('新的勢力立繪有透明通道及可追溯原創提示記錄',()=>{
  const name='nanhai-faction-portraits-v3.webp',bytes=readFileSync(`${assetRoot}${name}`),sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.equal(bytes.toString('ascii',12,16),'VP8X','portrait sheet must use alpha-capable extended WebP encoding')
  assert.ok((bytes[20]&0x10)!==0,'portrait sheet must retain RGBA transparency')
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert.ok(sources.includes(name)&&sources.includes(sha),'active portrait sheet must have a matching source prompt and SHA-256 provenance entry')
})

test('教堂使用透明專屬插畫並記錄生成來源',()=>{
  const name='nanhai-church-v1.webp',bytes=readFileSync(`${assetRoot}${name}`),sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.equal(bytes.toString('ascii',12,16),'VP8L','lossless church sprite must use WebP lossless encoding')
  assert.ok((bytes[24]&0x10)!==0,'church sprite must retain RGBA transparency')
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert.ok(sources.includes(name)&&sources.includes(sha),'church art needs a traceable generation prompt and matching SHA-256')
})

test('cold-start V2 art download stays within the 13.5 MiB budget',()=>{
  const bytes=CORE_GAME_ART_ASSETS.reduce((total,name)=>total+statSync(`${assetRoot}${name}`).size,0)
  assert.ok(bytes<=13.5*1024*1024,`active art is ${(bytes/1024/1024).toFixed(2)} MiB; budget is 13.5 MiB`)
})

test('核能時代建築使用透明專屬美術並有生成來源記錄',()=>{
  const sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  for(const name of ['nanhai-mech-yard-v1.webp','nanhai-nuclear-plant-v1.webp']){
    const bytes=readFileSync(`${assetRoot}${name}`)
    assert.equal(bytes.toString('ascii',12,16),'VP8X',`${name} must retain an alpha-capable extended WebP format`)
    assert.ok((bytes[20]&0x10)!==0,`${name} must retain transparent background pixels`)
    const sha=createHash('sha256').update(bytes).digest('hex')
    assert.ok(sources.includes(name)&&sources.includes(sha),`${name} needs a traceable generation prompt and matching SHA-256`)
  }
})

test('巨神兵高解析動畫圖集包含四方向與四種姿勢列，並保留透明來源紀錄',()=>{
  const name='nanhai-giant-mech-animations-v5.webp',bytes=readFileSync(`${assetRoot}${name}`),sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.equal(COMMON_DEDICATED_UNIT_ART['giant-mech'],name)
  assert.equal(bytes.toString('ascii',12,16),'VP8X','giant mech atlas must use an alpha-capable extended WebP')
  assert.ok((bytes[20]&0x10)!==0,'giant mech atlas must retain transparent pixels')
  const width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)
  assert.equal(width,2508,'giant mech atlas must retain high-resolution four-column frames')
  assert.equal(height,2508,'giant mech atlas must retain four pose rows')
  assert.ok(Math.abs(width/4-height/4)<1,`atlas cells must be square; got ${width}×${height}`)
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert.ok(sources.includes(name)&&sources.includes(sha),'animation atlas needs a traceable prompt and matching checksum')
  const renderer=readFileSync(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  for(const row of ["pose==='death'?3","pose==='hit'?2",'attackPoseActive?1'])assert.ok(renderer.includes(row),`renderer must select the ${row} animation row`)
  const main=readFileSync(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(main,/background-size:400% 400%;background-position:0% 0%/,'unit card previews must crop one giant mech pose instead of showing the whole animation atlas')
})

test('B-2 核轟炸機使用透明 4×4 動作圖集並記錄生成來源',()=>{
  const name='nanhai-b2-animations-v1.webp',bytes=readFileSync(`${assetRoot}${name}`),sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.equal(bytes.toString('ascii',12,16),'VP8X','B-2 sprite must retain an alpha-capable extended WebP format')
  assert.ok((bytes[20]&0x10)!==0,'B-2 sprite must retain transparent background pixels')
  const width=1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),height=1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16)
  assert.equal(width,576,'B-2 animation atlas must have four exact 144px columns')
  assert.equal(height,576,'B-2 animation atlas must have four exact 144px rows')
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert.ok(sources.includes(name)&&sources.includes(sha),'B-2 art needs a traceable generation prompt and matching SHA-256')
  const renderer=readFileSync(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  assert.match(renderer,/frame\*cellWidth,row\*cellHeight,cellWidth,cellHeight/,'renderer must crop one animation cell per B-2 frame')
  assert.match(renderer,/pose==='attack'\|\|release\?1:0/,'the bomb release pose must use its own animation row')
  assert.match(renderer,/this\.drawB2Deaths\(game,time,team\)/,'B-2 crash frames must remain visible after the unit is removed')
  const main=readFileSync(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(main,/backgroundSize='400% 400%'/,'B-2 UI previews must crop one cell from the animation atlas')
})

test('古代風力發電站使用透明專屬插畫並記錄生成來源',()=>{
  const name='nanhai-windfarm-v1.webp',bytes=readFileSync(`${assetRoot}${name}`),sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.equal(bytes.toString('ascii',12,16),'VP8X','windfarm sprite must retain an alpha-capable extended WebP format')
  assert.ok((bytes[20]&0x10)!==0,'windfarm sprite must retain transparent background pixels')
  const sha=createHash('sha256').update(bytes).digest('hex')
  assert.ok(sources.includes(name)&&sources.includes(sha),'windfarm art needs a traceable generation prompt and matching SHA-256')
})

test('金屬礦坑與石礦有不同的透明專屬插畫，並連接地圖、建造卡與選取特寫',()=>{
  assert.equal(DEDICATED_BUILDING_ART.mine,'nanhai-mine-v1.webp')
  assert.equal(DEDICATED_BUILDING_ART.quarry,'nanhai-quarry-v1.webp')
  assert.notEqual(DEDICATED_BUILDING_ART.mine,DEDICATED_BUILDING_ART.quarry)
  const bytes=readFileSync(`${assetRoot}${DEDICATED_BUILDING_ART.quarry}`)
  assert.equal(bytes.toString('ascii',12,16),'VP8X','quarry art must use extended WebP with alpha support')
  assert.ok((bytes[20]&0x10)!==0,'quarry art must retain a transparent background')
  const sha=createHash('sha256').update(bytes).digest('hex')
  const sources=readFileSync(`${assetRoot}ART-SOURCES.md`,'utf8')
  assert.ok(sources.includes(DEDICATED_BUILDING_ART.quarry)&&sources.includes(sha),'quarry art needs a traceable generation prompt and matching SHA-256')
  const renderer=readFileSync(new URL('../src/v2/render.ts',import.meta.url),'utf8')
  assert.match(renderer,/b\.type==='quarry'\?this\.quarryImage:this\.mineImage/,'the world renderer must draw separate quarry and mine sprites')
  const main=readFileSync(new URL('../src/v2/main.ts',import.meta.url),'utf8')
  assert.match(main,/type==='quarry'\?quarryImageUrl:mineImageUrl/,'the build card must use the quarry illustration')
  assert.match(main,/single\.type==='quarry'\)\{art\.style\.backgroundImage=`url\('\$\{quarryImageUrl\}'\)`/,'the selected quarry preview must use the quarry illustration')
})

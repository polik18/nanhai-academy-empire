import test from 'node:test'
import assert from 'node:assert/strict'
import { preloadImageUrls } from '../src/v2/art-loader.ts'

test('素材只在載入並完成 decode 後才標記成功',async()=>{
  const progress=[]
  class LoadedImage{onload=null;onerror=null;src='';async decode(){await Promise.resolve()};constructor(){queueMicrotask(()=>this.onload?.())}}
  const result=await preloadImageUrls(['one.webp','two.webp'],()=>new LoadedImage(),(done,total)=>progress.push([done,total]))
  assert.deepEqual(result,[{url:'one.webp',loaded:true},{url:'two.webp',loaded:true}])
  assert.deepEqual(progress,[[1,2],[2,2]])
})

test('圖片請求或 decode 失敗會保留失敗結果，不會偽裝成已載入',async()=>{
  class FailedRequest{onload=null;onerror=null;_src='';set src(value){this._src=value;queueMicrotask(()=>this.onerror?.())}get src(){return this._src}async decode(){}}
  class FailedDecode{onload=null;onerror=null;_src='';set src(value){this._src=value;queueMicrotask(()=>this.onload?.())}get src(){return this._src}async decode(){throw new Error('decode failed')}}
  resultIndex=0
  const result=await preloadImageUrls(['request-failed.webp','decode-failed.webp'],()=>resultIndex++===0?new FailedRequest():new FailedDecode())
  assert.deepEqual(result,[{url:'request-failed.webp',loaded:false},{url:'decode-failed.webp',loaded:false}])
})

let resultIndex=0

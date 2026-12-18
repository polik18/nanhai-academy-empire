import test from 'node:test'
import assert from 'node:assert/strict'
import { removeMagentaBackdrop } from '../src/v2/chroma-key.ts'

test('去除與圖集外緣連通的紫紅底，不影響建築內的暖色或封閉區域',()=>{
  const width=5,height=5,pixels=new Uint8ClampedArray(width*height*4)
  for(let i=0;i<width*height;i++)pixels.set([255,0,255,255],i*4)
  pixels.set([190,80,190,255],2*4) // connected antialiased chroma fringe on image edge
  pixels.set([255,175,255,255],3*4) // pale magenta spill from antialiasing
  for(let y=1;y<=3;y++)for(let x=1;x<=3;x++)pixels.set([190,65,50,255],(y*width+x)*4)
  pixels.set([255,0,255,255],(2*width+2)*4) // enclosed magenta detail, not background
  removeMagentaBackdrop(pixels,width,height)
  assert.equal(pixels[3],0,'outer magenta background should become transparent')
  assert.equal(pixels[2*4+3],0,'connected antialiased magenta fringe should become transparent')
  assert.equal(pixels[3*4+3],0,'pale magenta spill connected to the matte should become transparent')
  assert.equal(pixels[(1*width+1)*4+3],255,'warm building colors should remain opaque')
  assert.equal(pixels[(2*width+2)*4+3],255,'disconnected magenta pixels inside a sprite should remain untouched')
})

test('去背器會拒絕尺寸不符的像素緩衝區',()=>{
  assert.throws(()=>removeMagentaBackdrop(new Uint8ClampedArray(4),2,2),/dimensions/)
})

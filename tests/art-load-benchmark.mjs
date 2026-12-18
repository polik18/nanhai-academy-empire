import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { chromium } from 'playwright-core'

const socket=createServer()
socket.listen(0,'127.0.0.1')
await new Promise(resolve=>socket.once('listening',resolve))
const port=socket.address().port
await new Promise(resolve=>socket.close(resolve))
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore'})
let browser
try{
  for(let attempt=0;attempt<80;attempt++){
    try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break}catch{}
    await new Promise(resolve=>setTimeout(resolve,100))
  }
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--no-sandbox']})
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true})
  const client=await page.context().newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Network.setCacheDisabled',{cacheDisabled:true})
  await client.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:500000,uploadThroughput:250000,connectionType:'cellular4g'})
  await client.send('Emulation.setCPUThrottlingRate',{rate:4})
  const bodies=[],failures=[],serviceFailures=[]
  page.on('response',response=>{if(response.url().includes('/src/assets/'))bodies.push(response.body().then(body=>body.length).catch(()=>0))})
  page.on('requestfailed',request=>(request.url().includes('/src/assets/')?failures:serviceFailures).push({url:request.url(),error:request.failure()?.errorText}))
  const started=Date.now()
  await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'domcontentloaded',timeout:120000})
  await page.waitForFunction(()=>document.querySelector('#art-loading')?.getAttribute('data-menu-ready')==='true',null,{timeout:120000})
  const menuReadyMs=Date.now()-started
  await page.waitForFunction(()=>document.querySelector('#art-loading progress')?.getAttribute('value')==='100',null,{timeout:180000})
  const battlefieldReadyMs=Date.now()-started
  const sizes=await Promise.all(bodies)
  console.log(JSON.stringify({profile:'390x844 DPR3 touch, 4x CPU, 4Mbps down / 2Mbps up, 150ms latency, cold cache, localhost Vite',menuReadyMs,battlefieldReadyMs,assetResponses:sizes.length,assetBytes:sizes.reduce((sum,n)=>sum+n,0),failures,serviceFailures},null,2))
  if(failures.length)process.exitCode=1
}finally{
  await browser?.close()
  server.kill()
  if(server.exitCode===null)await new Promise(resolve=>server.once('exit',resolve))
}

import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const origin=process.env.IMICALL_TEST_URL||'http://localhost:8080';
const configs={
 Chrome:[chromium,{executablePath:'/usr/bin/google-chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']}],
 Firefox:[firefox,{firefoxUserPrefs:{'media.navigator.streams.fake':true,'media.navigator.permission.disabled':true}}],
 WebKit:[webkit,{executablePath:process.env.IMICALL_WEBKIT_EXECUTABLE}],
};
const pairs=[['Chrome','Firefox'],['Chrome','WebKit']];
for(const pair of pairs){
 const browsers=[];
 try {
  const pages=[];
  for (const name of pair){
   const [engine,options]=configs[name];
   const browser=await engine.launch(options); browsers.push(browser);
   const context=await browser.newContext({permissions:name==='Firefox'?[]:['microphone'],viewport:{width:1280,height:900}});
   const page=await context.newPage(); pages.push(page); page.setDefaultTimeout(18000);
   await page.addInitScript(()=>{
    localStorage.setItem('imicall_transport','direct');
    navigator.permissions.query=async()=>({state:'granted',addEventListener(){},removeEventListener(){}});
    window.peerConnections=[];
    const Native=window.RTCPeerConnection;
    window.RTCPeerConnection=class extends Native{constructor(...args){super(...args);window.peerConnections.push(this);}};
   });
  }
  const [a,b]=pages;
  await a.goto(origin); await a.locator('.contact-select').first().waitFor();
  const line=await a.evaluate(()=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2'))[0]);
  await b.goto(`${origin}/#connect=${line.id}&pin=${line.passcode}&from=Matrix`);
  await b.getByRole('button',{name:'Connect & Save'}).click();
  await a.getByText('Available now',{exact:true}).first().waitFor();
  await a.locator('.main-call').click();
  await b.getByRole('button',{name:'Answer',exact:true}).click();
  for(const p of pages){
   await p.getByText('Call Active',{exact:true}).first().waitFor();
   await p.waitForFunction(async()=>{
    const stats=await window.peerConnections[0]?.getStats();
    return stats&&[...stats.values()].some(s=>s.type==='inbound-rtp'&&s.packetsReceived>0);
   },null,{timeout:10000});
  }
  await a.locator('[title="End Call"]').click();
  for(const p of pages) await p.getByText('Call Active',{exact:true}).first().waitFor({state:'hidden'});
  console.log(pair.join(' → '),'PASS Direct setup, inbound audio packets on both peers, hang-up');
 } catch(e){console.log(pair.join(' → '),'FAIL',e.message.split('\n').slice(0,5).join(' '));process.exitCode=1;}
 finally {await Promise.all(browsers.map(b=>b.close()));}
}

import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
const base = process.env.IMICALL_TEST_URL || 'http://localhost:8080';
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const errors=[];
try {
 const contextA=await browser.createBrowserContext(),contextB=await browser.createBrowserContext();
 await contextA.overridePermissions(base,['microphone']); await contextB.overridePermissions(base,['microphone']);
 const a=await contextA.newPage(),b=await contextB.newPage();
 for (const page of [a,b]) await page.evaluateOnNewDocument(() => {

   window.__pcs=[];window.__streams=[];window.__worklets=[];
   const Worklet=window.AudioWorkletNode;
   window.AudioWorkletNode=new Proxy(Worklet,{construct(target,args){const node=new target(...args);window.__worklets.push(node);return node;}});
   const PC=window.RTCPeerConnection;
   window.RTCPeerConnection=new Proxy(PC,{construct(target,args){const pc=new target(...args);window.__pcs.push(pc);return pc;}});
   const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
   navigator.mediaDevices.getUserMedia=async constraints=>{const stream=await gum(constraints);window.__streams.push(stream);return stream;};
 });
 for (const page of [a,b]) page.on('pageerror',e=>errors.push(e.message));
 await a.setViewport({width:1440,height:1000});
 await a.goto(base);await a.waitForSelector('.phonebook-header');
 const line=await a.evaluate(()=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2'))[0]);
 assert.match(line.passcode,/^[a-f0-9]{64}$/);
 await b.goto(`${base}/#connect=${line.id}&pin=${line.passcode}&from=Alex`);
 await b.waitForFunction(()=>document.body.innerText.includes('Connect & Save'));
 await b.evaluate(()=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent.includes('Connect & Save')).click());
 await a.waitForFunction(()=>document.body.innerText.includes('Available now'));
 await a.select('[aria-label="Next call quality"]','survival');
 await a.click('.main-call');
 await b.waitForFunction(()=>document.body.innerText.includes('Incoming Call...'));
 await b.evaluate(()=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Answer').click());
 await Promise.all([a,b].map(p=>p.waitForFunction(()=>document.body.innerText.includes('Call Active'),{timeout:20000})));
 for (const page of [a,b]) {
   await page.waitForFunction(async()=>{
     const stats=await window.__pcs[0].getStats();
     const pair=stats.get([...stats.values()].find(s=>s.type==='transport'&&s.selectedCandidatePairId)?.selectedCandidatePairId);
     return stats.get(pair?.localCandidateId)?.candidateType==='relay'&&stats.get(pair?.remoteCandidateId)?.candidateType==='relay'&&[...stats.values()].some(s=>s.type==='inbound-rtp'&&s.packetsReceived>0);
   },{timeout:10000});
 }
 console.log('Selected relay/relay candidates and inbound packets on both peers.');
 await a.click('[title="End Call"]');
 await Promise.all([a,b].map(p=>p.waitForSelector('.phonebook-panel')));
 assert.deepEqual(errors,[]);
} finally { await browser.close(); }

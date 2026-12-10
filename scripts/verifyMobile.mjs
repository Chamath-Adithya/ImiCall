import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const base=process.env.IMICALL_TEST_URL||'http://localhost:8080';
const artifactRoot=path.resolve(process.env.IMICALL_ARTIFACTS||'work/verification');await fs.mkdir(artifactRoot,{recursive:true});
const artifactDir=await fs.mkdtemp(path.join(artifactRoot,'mobile-'));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const clickText=async(p,text)=>p.evaluate(text=>{const e=Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()===text);if(!e)throw Error('Button missing: '+text);e.click();},text);
try{
 const context=await b.createBrowserContext();await context.overridePermissions(base,['microphone']);const p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:1});await p.goto(base);await p.waitForSelector('.contact-select');
 assert.equal(await p.$eval('.conversation-panel',e=>getComputedStyle(e).display),'none');
 await p.click('.contact-select');assert.equal(await p.$eval('.phonebook-panel',e=>getComputedStyle(e).display),'none');await p.click('.mobile-back');
 console.log('Phone uses a dedicated list/detail navigation flow.');
 for(const [width,height] of [[320,568],[390,844],[768,1024],[820,1180],[1024,768]]){await p.setViewport({width,height});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`overflow ${width}`);}
 await p.setViewport({width:390,height:844});
 const original=await p.evaluate(()=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2'))[0]);
 // Capture the downloadable Blob in-page. The native file-picker round trip is a physical-device check.
 await p.evaluate(()=>{
   const blobs=new Map();
   const createObjectURL=URL.createObjectURL.bind(URL);
   URL.createObjectURL=blob=>{
     const url=createObjectURL(blob);
     blobs.set(url,blob);
     return url;
   };
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){
     const blob=blobs.get(this.href);
     if(this.download!=='imicall-connections.imicall'||!blob)return click.call(this);
     blob.text().then(text=>{window.__imicallBackup=text;});
     blobs.delete(this.href);
   };
 });
 await p.click('[aria-label="Data and backup"]');await p.waitForSelector('[aria-label="Backup password"]');await p.locator('[aria-label="Backup password"]').fill('test-only-backup-password');await p.locator('[aria-label="Confirm backup password"]').fill('test-only-backup-password');await clickText(p,'Export connections');
 const link=await p.waitForSelector('a[download="imicall-connections.imicall"]');
 await link.evaluate(anchor=>anchor.click());
 await p.waitForFunction(()=>typeof window.__imicallBackup==='string');
 const backupFile=path.join(artifactDir,'imicall-connections.imicall');
 const backup=await p.evaluate(()=>window.__imicallBackup);
 assert.equal(JSON.parse(backup).format,'imicall-backup');
 await fs.writeFile(backupFile,backup,{mode:0o600});
 await p.click('[aria-label="Close settings"]');
 await p.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await new Promise(resolve=>{if(navigator.serviceWorker.controller)resolve();else navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});});reg.active.postMessage({type:'CACHE_OPTIONAL'});});
 const names=await p.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name));assert.equal(names.some(s=>s.includes('fonts.googleapis')),false);
 await p.setOfflineMode(true);const started=Date.now();await p.reload({waitUntil:'domcontentloaded'});await p.waitForSelector('.phonebook-panel');console.log(`Cached offline Phone Book visible in ${Date.now()-started} ms.`);assert.ok((await p.evaluate(()=>document.body.innerText)).includes('Offline'));
 await p.setOfflineMode(false);
 await p.click('[aria-label="Data and backup"]');await p.waitForSelector('[aria-label="Backup password"]');
 await clickText(p,'Clear all ImiCall data');await clickText(p,'Delete data from this browser');await p.waitForFunction(()=>document.body.innerText.includes('Your Phone Book is empty.'));
 assert.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('imicall_')).length),0);
 assert.equal(await p.evaluate(async()=>(await caches.keys()).filter(k=>k.startsWith('imicall-')).length),0);
 console.log('Clear data removes local connection secrets, presets and offline cache.');
 await p.waitForSelector('.device-settings',{hidden:true});await p.click('[aria-label="Data and backup"]');await clickText(p,'Restore backup');await p.waitForSelector('[aria-label="Backup password"]');await p.locator('[aria-label="Backup password"]').fill('test-only-backup-password');
 const upload=await p.$('input[type="file"]');await upload.uploadFile(backupFile);await clickText(p,'Review backup');await p.waitForSelector('.backup-preview');await clickText(p,'Merge connections');await p.click('[aria-label="Close settings"]');await p.waitForSelector('.contact-select');
 assert.equal(await p.evaluate(id=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2')).find(line=>line.id===id)?.passcode,original.id),original.passcode);
 console.log('Encrypted Blob creation and upload restore passed. Native download remains a device check.');assert.deepEqual(errors,[]);
}finally{await b.close();}

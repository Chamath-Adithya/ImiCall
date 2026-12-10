import {chromium, firefox, webkit, devices} from 'playwright';
import assert from 'node:assert/strict';
const origin = process.env.IMICALL_TEST_URL || 'http://localhost:8080';
const cases = [
  ['Chrome desktop',chromium,{executablePath:'/usr/bin/google-chrome'},{}],
  ['Chrome Android emulation',chromium,{executablePath:'/usr/bin/google-chrome'},devices['Pixel 7']],
  ['Firefox desktop',firefox,{},{}],
  ['WebKit desktop Linux',webkit,{executablePath: process.env.IMICALL_WEBKIT_EXECUTABLE},{}],
  ['WebKit iPhone emulation',webkit,{executablePath: process.env.IMICALL_WEBKIT_EXECUTABLE},devices['iPhone 13']],
];
await Promise.all(cases.filter(([name])=>!process.env.IMICALL_MATRIX_FILTER||name.includes(process.env.IMICALL_MATRIX_FILTER)).map(async ([name,engine,launch,profile])=>{
 let browser, page, errors=[], step='launch';
 try{
   browser=await engine.launch(launch);
   const context=await browser.newContext({...profile,acceptDownloads:true});
   page=await context.newPage();
   page.on('pageerror',e=>errors.push(e.message));
   page.setDefaultTimeout(12000);
   await page.addInitScript(()=>{navigator.permissions.query=async()=>({state:'granted',addEventListener(){},removeEventListener(){}});});
   await page.addInitScript(()=>{
     window.backupBlobs=new Map();
     const createObjectURL=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{
       const url=createObjectURL(blob);
       window.backupBlobs.set(url,blob);
       return url;
     };
   });
   const click=(n)=>page.getByRole('button',{name:n,exact:true}).click();
   step='render and layout';
   await page.goto(origin);
   await page.locator('.contact-select').first().waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const browse=page.getByRole('button',{name:'Browse contacts first'}); if(await browse.isVisible()) await browse.click();
   const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2'))[0]);
   step='settings keyboard and backup download';
   await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>new Promise(resolve=>{
     if(navigator.serviceWorker.controller) resolve();
     else navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
   })));
   await click('Data and backup');
   const dialog=page.getByRole('dialog',{name:'Your device'});
   await dialog.waitFor();
   await page.waitForFunction(()=>document.querySelector('.device-settings')===document.activeElement);
   await page.keyboard.press('Escape');
   await dialog.waitFor({state:'hidden'});
   await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Data and backup');
   await click('Data and backup');
   await page.getByLabel('Backup password',{exact:true}).fill('matrix-backup-test');
   await page.getByLabel('Confirm backup password').fill('matrix-backup-test');
   await click('Export connections');
   const link=page.getByRole('link',{name:'Download encrypted backup'});
   await link.waitFor();
   let file;
   if (process.env.IMICALL_NATIVE_DOWNLOAD === '1') {
     const [download]=await Promise.all([page.waitForEvent('download',{timeout:12000}),link.click()]);
     file=await download.path();
     assert.ok(file,await download.failure());
   } else {
     const backup=await link.evaluate(async anchor=>{
       const blob=window.backupBlobs.get(anchor.href);
       return blob.text();
     });
     assert.equal(JSON.parse(backup).format,'imicall-backup');
     file={name:'imicall-connections.imicall',mimeType:'application/json',buffer:Buffer.from(backup)};
   }
   await click('Close settings');
   step='clear and restore';
   await click('Data and backup');
   await click('Clear all ImiCall data');
   await click('Delete data from this browser');
   await page.getByText('Your Phone Book is empty.',{exact:true}).waitFor({state:'attached'});
   await page.locator('.device-settings').waitFor({state:'hidden'});
   assert.equal(await page.evaluate(async()=> (await caches.keys()).filter(k=>k.startsWith('imicall-')).length),0);
   await click('Import a backup');
   await click('Restore backup');
   await page.locator('input[type=file]').setInputFiles(file);
   await page.getByLabel('Backup password',{exact:true}).fill('matrix-backup-test');
   await click('Review backup');
   await page.locator('.backup-preview').waitFor();
   await click('Merge connections');
   await page.waitForFunction(id=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2')||'[]').some(c=>c.id===id),original.id);
   assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('imicall_saved_lines_list_v2')).find(c=>c.id===id).passcode,original.id),original.passcode);
   step='offline reload';
   const offlineContext=await browser.newContext(profile);
   const offlinePage=await offlineContext.newPage();
   await offlinePage.goto(origin);
   await offlinePage.locator('.contact-select').first().waitFor();
   await offlinePage.evaluate(()=>navigator.serviceWorker.ready.then(()=>new Promise(resolve=>{
     if(navigator.serviceWorker.controller) resolve();
     else navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true});
   })));
   await offlineContext.setOffline(true);
   await offlinePage.reload({waitUntil:'domcontentloaded'});
   await offlinePage.locator('.contact-select').first().waitFor();
   assert.ok(await offlinePage.evaluate(()=>Boolean(navigator.serviceWorker.controller)));
   await offlineContext.close();
   console.log(name,'PASS render, export, offline reload, clear, restore',process.env.IMICALL_NATIVE_DOWNLOAD === '1' ? '(native download)' : '(encrypted Blob)');
 }catch(e){console.log(name,'FAIL',step,e.message.split('\n').slice(0,12).join(' '));process.exitCode=1; if(errors.length) console.log(errors);}
 finally{await browser?.close();}
}));

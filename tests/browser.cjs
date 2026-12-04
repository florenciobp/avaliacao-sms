const assert = require('node:assert/strict');
const http = require('node:http');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const fs = require('node:fs');
const {chromium,webkit} = require('playwright');
const {record,config,media} = require('./fixture.cjs');
const directory=path.join(__dirname,'..');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.webmanifest':'application/manifest+json'};
const server = http.createServer(async (req,res) => {
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith('/avaliacao-sms/')) {res.writeHead(404).end();return;}
  const name=decodeURIComponent(url.pathname.slice('/avaliacao-sms/'.length));
  const file=path.join(directory,name.endsWith('/')||!name?name+'index.html':name);
  if(!file.startsWith(directory+path.sep)) {res.writeHead(403).end();return;}
  try{const body=await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'}).end(body);}
  catch{if(!res.headersSent)res.writeHead(404);res.end();}
});

async function run(engine,options) {
  const browser=await engine.launch(options);
  const base='http://127.0.0.1:'+server.address().port+'/avaliacao-sms/';
  try {
    const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror', error=>errors.push(error.message));
    const response=await page.goto(base);
    assert.equal(response.status(),200);
    await page.getByText('Entrar com e-mail e PIN',{exact:true}).waitFor();
    assert.equal(await page.locator('#avBoot').isVisible(),false);
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await ctx.setOffline(true);
    await page.reload();
    await page.getByText('Entrar com e-mail e PIN',{exact:true}).waitFor();
    assert.ok(await page.locator('a[href="recovery.html"]').first().count());
    await ctx.setOffline(false);
    await ctx.close();

    const app=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true,serviceWorkers:'block'});
    const received=[];
    const writes=[];
    let confirmWrite=false;
    await app.route('https://script.google.com/macros/**', async route=>{
      const p=route.request().postDataJSON();
      received.push(p.fn);
      if(p.fn==='appSalvar') writes.push(p.qid);
      const payload={appSalvar:confirmWrite?{id:'CONFIRMADO-01'}:{},appIniciar:{...config,email:p.tk==='outra'?'outra@example.test':config.email},appListar:[record],appAbrir:record,appMidia:media}[p.fn];
      await route.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({ok:payload!==undefined,r:payload})});
    });
    const signed=await app.newPage();
    signed.on('pageerror', error=>errors.push(error.message));
    await signed.goto(base+'#u=teste-avsms');
    await signed.getByText('Inspeção completa fictícia',{exact:true}).click();
    await signed.getByRole('button',{name:'PDF personalizado',exact:true}).click();
    await signed.getByText('Meio Ambiente · Kit Ambiental',{exact:true}).locator('..').getByRole('button',{name:'Selecionar tópico'}).click();
    await signed.getByRole('button',{name:'Pré-visualizar',exact:true}).click();
    assert.match(await signed.locator('#avReport section').innerText(),/Manta absorvente/);
    assert.doesNotMatch(await signed.locator('#avReport section').innerText(),/Travas da sonda/);
    assert.equal(await signed.getByRole('button',{name:'Baixar PDF',exact:true}).isEnabled(),true);
    await signed.getByRole('combobox',{name:'Filtrar por resultado'}).selectOption('Não conforme');
    await signed.getByRole('button',{name:'Pré-visualizar',exact:true}).click();
    assert.doesNotMatch(await signed.locator('#avReport section').innerText(),/Manta absorvente/);
    assert.match(await signed.locator('#avReport section').innerText(),/Barreira de contenção/);
    const [partialDownload] = await Promise.all([
      signed.waitForEvent('download'),
      signed.getByRole('button',{name:'Baixar PDF',exact:true}).click()
    ]);
    assert.equal(partialDownload.suggestedFilename(),'AVSMS_Parcial_TESTE-REG-01.pdf');
    const pdf=await readFile(await partialDownload.path());
    assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    await signed.getByRole('button',{name:'Voltar ao registro',exact:true}).click();

    // Directly seed one synthetic pending record to exercise the production queue code.
    await app.setOffline(true);
    await signed.getByRole('button',{name:'PDF personalizado',exact:true}).click();
    await signed.getByText('Meio Ambiente · Kit Ambiental',{exact:true}).locator('..').getByRole('button',{name:'Selecionar tópico'}).click();
    await signed.getByRole('button',{name:'Pré-visualizar',exact:true}).click();
    const [offlineDownload] = await Promise.all([
      signed.waitForEvent('download'),
      signed.getByRole('button',{name:'Baixar PDF',exact:true}).click()
    ]);
    assert.equal(offlineDownload.suggestedFilename(),'AVSMS_Parcial_TESTE-REG-01.pdf');
    await signed.getByRole('button',{name:'Voltar ao registro',exact:true}).click();

    await signed.evaluate(async ()=>{
      const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('autora@example.test'));
      const owner=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      await new Promise((resolve,reject)=>{
        const open=indexedDB.open('avsms_off_hml2_'+owner,1);
        open.onerror=()=>reject(open.error);
        open.onsuccess=()=>{
          const db=open.result,tx=db.transaction('fila','readwrite');
          tx.onerror=()=>reject(tx.error);
          tx.oncomplete=()=>{db.close();resolve();};
          const qid='Q-TESTE-PERSISTENTE';
          tx.objectStore('fila').put({qid,t:Date.now(),titulo:'Teste de sincronização',
            p:{modulo:'seguranca',titulo:'Teste de sincronização',app:{fotos:[]}},fotosMap:{}},qid);
        };
      });
    });
    const firstWrite=signed.waitForResponse(r=>r.url().includes('script.google.com') &&
      r.request().postDataJSON().fn==='appSalvar');
    await app.setOffline(false);
    await firstWrite;
    assert.deepEqual(writes,['Q-TESTE-PERSISTENTE']);
    await signed.waitForFunction(()=>window.AVSMS_DIAGNOSTICS().pending===1);
    await signed.reload();
    confirmWrite=true;
    await signed.waitForFunction(()=>window.AVSMS_DIAGNOSTICS &&
      window.AVSMS_DIAGNOSTICS().api==='respondeu' && window.AVSMS_DIAGNOSTICS().pending===0);
    assert.deepEqual(writes,['Q-TESTE-PERSISTENTE','Q-TESTE-PERSISTENTE']);
    assert.ok(received.includes('appIniciar')&&received.includes('appAbrir')&&received.includes('appMidia'));
    assert.deepEqual(errors,[]);
    await app.close();
    console.log(engine.name()+': inicialização, retorno offline da interface, link pessoal fictício, consulta, PDF do Kit e repetição da mesma chave até a confirmação conferidos.');
  } finally {await browser.close();}
}

(async()=>{
  server.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  try {
    const engine=process.argv[2]==='webkit'?webkit:chromium;
    let options={headless:true};
    if(engine===chromium && process.env.AVS_CHROMIUM_PACKAGE) {
      const loaded=require(process.env.AVS_CHROMIUM_PACKAGE);
      const custom=loaded.default || loaded;
      options={...options,executablePath:await custom.executablePath(),args:custom.args};
    } else if(engine===chromium && process.env.AVS_CHROMIUM_EXECUTABLE) {
      options.executablePath=process.env.AVS_CHROMIUM_EXECUTABLE;
    }
    await run(engine,options);
  } finally {server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../public');
const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  let file=path.join(root,url.pathname==='/'?'index.html':url.pathname);
  if (!path.extname(file))file+='.html';
  const mime={'.html':'text/html;charset=utf-8','.css':'text/css;charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.js':'application/javascript'};
  if (!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]}).end(fs.readFileSync(file));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||undefined});
 const errors=[];
 try{
 for (const width of [1440,390,320,768,1024]){
 const ctx=await browser.newContext({viewport:{width,height:width>1000?980:844}});
 await ctx.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin||url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com')return route.continue();
   if(url.hostname==='www.gstatic.com')return route.fulfill({status:200,contentType:'application/javascript',body:''});
   errors.push('Unexpected external request '+url.hostname);return route.abort();
 });
 const page=await ctx.newPage();page.setDefaultTimeout(5500);
 page.on('pageerror',error=>errors.push(error.message.slice(0,200)));
 page.on('response',r=>{if (r.url().startsWith(origin)&&r.status()>=400)errors.push('Missing resource '+new URL(r.url()).pathname)});
 const fit=async(label)=>{
   const metrics=await page.evaluate(async()=>{await document.fonts.ready;return [document.documentElement.scrollWidth,document.documentElement.clientWidth]});
   assert.ok(metrics[0]<=metrics[1]+1,label+' overflow '+metrics);
 };
 const photo=async label=>{if(process.env.FOURJ_SHOTS)await page.screenshot({path:path.join(process.env.FOURJ_SHOTS,label+'-'+width+'.png'),fullPage:true})};
 await page.goto(origin);
 const home=page.locator('#fourj-home');
 assert.ok(await home.isVisible());assert.ok(!await page.locator('#auth').isVisible());
 await fit('home');await photo('home');
 if(width<=650){
   const rooms=await home.evaluate(el=>{
     const r=document.createRange();r.selectNode(el.querySelector('h1').firstChild);
     const art=el.querySelector('.hp-art').getBoundingClientRect();
     return [art.left-r.getBoundingClientRect().right,el.querySelector('.hp-lead').getBoundingClientRect().top-art.bottom];
   });
   assert.ok(rooms.every(gap=>gap>=0),'Overlapping heading or description '+rooms);
 }
 await home.locator('.hp-links a').first().click();
 assert.equal(new URL(page.url()).hash,'#simuladores');
 const visible=home.locator('[role=tabpanel]:visible'),result=visible.locator('.hp-result strong');
 const amount=async()=> (await result.innerText()).replace(/\s/g,'');
 assert.equal(await amount(),'R$450,00');
 await visible.locator('[name=income]').fill('1.100,50');assert.equal(await amount(),'R$2.649,50');
 assert.match(await visible.innerText(),/Falta no orçamento/i);
 await visible.locator('[data-clear]').click();assert.equal(await result.count(),0);
 await visible.locator('[data-reset]').click();assert.equal(await amount(),'R$450,00');
 await home.locator('#hp-tab-goal').click();assert.equal(await amount(),'7meses');
 await visible.locator('[name=monthly]').fill('0');assert.equal(await result.count(),0);
 await visible.locator('[name=saved]').fill('3500');assert.equal(await amount(),'Metaatingida');
 await fit('goal');
 await home.locator('#hp-tab-goal').press('ArrowRight');assert.equal(await amount(),'R$1.350,00');
 await visible.locator('[name=installments]').fill('0');assert.equal(await result.count(),0);
 await visible.locator('[data-reset]').click();await fit('installments');
 await home.locator('.hp-enter').click();await page.locator('#auth-form').waitFor();assert.ok(!await home.isVisible());
 await page.goto(origin+'/?demo=1');await page.locator('#app').waitFor();assert.ok(!await home.isVisible());
 await page.goto(origin+'/#relatorios');await page.locator('#auth-form').waitFor();
 await page.goto(origin+'/aprender');await fit('Aprender');if(width===1440||width===390)await photo('aprender');
 for(const id of ['salario','cartao','dividas','familia'])assert.equal(await page.locator('#'+id).count(),1);
 await ctx.close();console.log('PASS',width);
 }
 assert.deepStrictEqual([...new Set(errors)],[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,450));process.exitCode=1}).finally(()=>server.close());

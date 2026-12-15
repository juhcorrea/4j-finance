'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const base=__dirname,source=process.argv[2]||path.join(base,'source/base.html');
const {readPublicConfig,embeddedConfig}=require('./frontend/monetization-build-config.cjs');
const monetizationConfig=readPublicConfig(base);
const adminAccountsConfig={enabled:true,apiBase:'https://4jfinance-admin-accounts.juliana07correa.workers.dev/api/admin/accounts'};
const original=fs.readFileSync(source,'utf8');
const transformed=require('./privacy/apply-privacy.cjs').applyPrivacy(original);
let html=transformed.html;
function replaceOnce(from,to){if(html.split(from).length!==2)throw new Error('Expected unique anchor: '+from.slice(0,80));html=html.replace(from,to);}
const publisher='ca-pub-9462093834252455';
replaceOnce('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="google-adsense-account" content="'+publisher+'">');
const firestoreSdk='<script defer src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>';
replaceOnce(firestoreSdk,firestoreSdk+'\n<script defer src="https://www.gstatic.com/firebasejs/10.12.2/firebase-functions-compat.js"></script>\n<script>window.MONETIZATION_CONFIG='+JSON.stringify(monetizationConfig)+';window.ADMIN_ACCOUNTS_CONFIG='+JSON.stringify(adminAccountsConfig)+';</script>');
replaceOnce('</head>','<style>\n'+['monetization.css','auth-responsive.css','admin-accounts.css','planning-watch.css','planning-page.css','planning-navigation.css'].map(file=>fs.readFileSync(path.join(base,'frontend',file),'utf8')).join('\n')+'\n</style>\n</head>');
const plannerMarker='/* Catatau: consultas locais, sem serviços de IA ou envio de mensagens. */';
replaceOnce(plannerMarker,['catatau-planner.js','planning-watch.js','planning-page.js'].map(file=>fs.readFileSync(path.join(base,'frontend',file),'utf8')).join('\n')+'\n'+plannerMarker);
const marker='if(document.modelContext?.registerTool)';
replaceOnce(marker,fs.readFileSync(path.join(base,'frontend/auth-password.js'),'utf8')+'\n'+fs.readFileSync(path.join(base,'frontend/admin-accounts.js'),'utf8')+'\n'+fs.readFileSync(path.join(base,'frontend/monetization.js'),'utf8')+'\n'+marker);
const passwordField='<label>Senha<input id="auth-password" type="password" required minlength="6" autocomplete="current-password" placeholder="Sua senha"></label>';
replaceOnce(passwordField,'<div class="auth-password-field"><label for="auth-password">Senha</label><div class="auth-password-control"><input id="auth-password" type="password" required minlength="6" autocomplete="current-password" placeholder="Sua senha"><button type="button" id="auth-password-toggle" class="auth-password-toggle" aria-label="Mostrar senha" title="Mostrar senha" aria-controls="auth-password" hidden><span class="password-eye-open"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></span><span class="password-eye-closed" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m3 3 18 18M10.6 5.1A12 12 0 0 1 12 5c6.5 0 10 7 10 7a18 18 0 0 1-3 3.8M6.1 6.1A22 22 0 0 0 2 12s3.5 7 10 7a13 13 0 0 0 5.2-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg></span></button></div></div>');
const note='<small class="muted">A demonstração usa apenas dados fictícios.</small>';
replaceOnce(note,note+'<nav class="auth-public-links" aria-label="Conheça o 4J Finance"><a class="text-button" href="conheca.html">Conheça o 4J</a><a class="text-button" href="ferramentas.html">Ferramentas gratuitas</a><a class="text-button" href="guia.html">Guia financeiro</a><a class="text-button" href="privacidade.html">Privacidade e cookies</a><a class="text-button" href="contato.html">Atendimento</a></nav>');
const authIntro='<p>Entre para acessar as finanças da sua família.</p>';
replaceOnce(authIntro,authIntro+'<nav class="auth-open-access" aria-label="Explore sem cadastro"><a href="conheca.html">Conhecer o 4J</a><span aria-hidden="true">·</span><a href="ferramentas.html">Calcular sem cadastro</a></nav>');
const storyIntro='<p>Organize o presente e construa o futuro de quem você ama.</p>';
replaceOnce(storyIntro,storyIntro+'<nav class="auth-discover-links" aria-label="Explore sem cadastro"><a href="conheca.html">Conhecer o 4J →</a><a href="ferramentas.html">Calcular sem cadastro →</a></nav>');
// The same URL still restores authenticated sessions and existing app links.
const homeFile=name=>fs.readFileSync(path.join(base,'frontend','home.'+name),'utf8');
const homeHead=`<link rel="canonical" href="https://4jfinance.com.br/">
<style>${homeFile('css')}</style>
<script>
(() => {
  const query = new URLSearchParams(location.search);
  const appEntry = ['entrar','demo','mode','oobCode','apiKey','continueUrl'].some(k=>query.has(k))
    || (location.hash && location.hash!=='#simuladores')
    || navigator.standalone || window.matchMedia?.('(display-mode: standalone)').matches;
  if (!appEntry) document.documentElement.setAttribute('data-home','');
})();
</script>`;
replaceOnce('</head>',homeHead+'\n</head>');
replaceOnce('<body>','<body>\n'+homeFile('html')+'\n<script>\n'+fs.readFileSync(path.join(base,'public/ferramentas-core.js'),'utf8')+'\n'+homeFile('js')+'\n</script>');
let inlineScripts=0;for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(match[2].trim()){new vm.Script(match[2]);inlineScripts++;}}
if(/adsbygoogle\.js/.test(html))throw new Error('AdSense script must not execute in the private finance application');
if(JSON.stringify(embeddedConfig(html))!==JSON.stringify(monetizationConfig)||monetizationConfig.adsEnabled!==false)throw new Error('Pix must match the reviewed build mode and ads must remain disabled');
const configMatch=html.match(/window\.FINANCE_CONFIG\s*=\s*(\{[\s\S]*?\});/);if(!configMatch)throw new Error('Firebase public config not found');
const publicConfig=vm.runInNewContext('('+configMatch[1]+')');
const guidePath=path.join(base,'public/guia.html');
if(fs.existsSync(guidePath)){let guide=fs.readFileSync(guidePath,'utf8');if(guide.includes('__FIREBASE_CONFIG__')){guide=guide.replace('__FIREBASE_CONFIG__',JSON.stringify(publicConfig));fs.writeFileSync(guidePath,guide);}for(const match of guide.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(match[2].trim()){if(/type=["']application\/json["']/i.test(match[1]))JSON.parse(match[2]);else new vm.Script(match[2]);}}
fs.mkdirSync(path.join(base,'public'),{recursive:true});
const output=path.join(base,'public/index.html');fs.writeFileSync(output,html);
const sourceRelative=path.relative(base,path.resolve(source));
const sourceLabel=sourceRelative.startsWith('..'+path.sep)||path.isAbsolute(sourceRelative)?path.basename(source):sourceRelative.split(path.sep).join('/');
const report={source:sourceLabel,sourceSha256:crypto.createHash('sha256').update(original).digest('hex'),output:'public/index.html',bytes:Buffer.byteLength(html),inlineScripts,privacyChanges:transformed.report,paymentsEnabled:monetizationConfig.publicPayments,pixPilotEnabled:monetizationConfig.pilotEnabled,frontendIntegrationEnabled:monetizationConfig.enabled,adsEnabled:false,realBackendChanged:false};
fs.writeFileSync(path.join(base,'build-report.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({output:report.output,bytes:report.bytes,inlineScripts,privacyChanges:report.privacyChanges.length,paymentsEnabled:monetizationConfig.publicPayments,pixPilotEnabled:monetizationConfig.pilotEnabled,frontendIntegrationEnabled:monetizationConfig.enabled,adsEnabled:false}));

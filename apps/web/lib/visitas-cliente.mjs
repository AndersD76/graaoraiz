// Contagem de visitas sem cookie: o texto do script que roda no navegador (rota POST /api/visita, tabela app.visita).
// Arquivo .mjs (sem TypeScript) porque o scripts/montar-app.mjs também o importa para pôr no index.html do app web.
//
// - Cada aba ganha um número aleatório guardado só no sessionStorage dela: some quando a aba fecha.
//   Nada vai para cookie nem é gravado no localStorage (ele só é lido, para o sinal de administrador).
// - Um aviso por página vista e outro, sem somar página, quando a aba sai da tela (hora do fim da visita).
// - Painel (/admin) e rotas internas não contam. Navegador automatizado (navigator.webdriver) não manda nada.
// - Depois de instalado, window.graoraizVisita(true) conta a página atual (a mesma página seguida só conta uma vez).

export const CHAVE_SID = 'graoraiz:sid';
/** Marca o navegador de quem entrou no painel (app/admin/(painel)/layout.tsx): as visitas dele ficam como internas. */
export const CHAVE_INTERNO = 'graoraiz:interno';

export const SCRIPT_VISITA = `(function(){try{
if(window.graoraizVisita||navigator.webdriver)return;
var sid=null,ultima=null;
function idDaAba(){if(sid)return sid;try{sid=sessionStorage.getItem('${CHAVE_SID}')}catch(e){}
if(!sid){var c=window.crypto;if(c&&c.randomUUID)sid=c.randomUUID();else if(c&&c.getRandomValues){var a=c.getRandomValues(new Uint32Array(4));sid=[a[0],a[1],a[2],a[3]].map(function(n){return n.toString(36)}).join('-')}
else sid=Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);try{sessionStorage.setItem('${CHAVE_SID}',sid)}catch(e){}}
return sid}
function interno(){var h=location.hostname;if(h==='localhost'||h==='127.0.0.1')return true;try{return localStorage.getItem('${CHAVE_INTERNO}')==='1'}catch(e){return false}}
function enviar(nova){var q=new URLSearchParams(location.search);
var c=JSON.stringify({sid:idDaAba(),pagina:location.pathname.slice(0,300),ref:(document.referrer||'').slice(0,300),
utm_source:(q.get('utm_source')||'').slice(0,100),utm_medium:(q.get('utm_medium')||'').slice(0,100),
utm_campaign:(q.get('utm_campaign')||'').slice(0,150),nova:nova,interno:interno()});
if(!(navigator.sendBeacon&&navigator.sendBeacon('/api/visita',c)))fetch('/api/visita',{method:'POST',body:c,keepalive:true}).catch(function(){})}
window.graoraizVisita=function(nova){var p=location.pathname;
if(p==='/admin'||p.indexOf('/admin/')===0||p.indexOf('/api/')===0)return;
if(nova){if(p===ultima)return;ultima=p}else if(!ultima)return;
try{enviar(nova)}catch(e){}};
document.addEventListener('visibilitychange',function(){if(document.visibilityState==='hidden')window.graoraizVisita(false)});
window.graoraizVisita(true);
}catch(e){}})();`;

/** Roda nas telas do painel: marca este navegador como interno (as visitas dele ao site não entram na contagem). */
export const SCRIPT_INTERNO = `(function(){try{localStorage.setItem('${CHAVE_INTERNO}','1')}catch(e){}})();`;

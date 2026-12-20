// 海門決戦 設定示唆メモ Service Worker
const P='kabaneri-unato-';
const C=P+'v2';
const F=['./','./index.html','./manifest.json','./icon-180.png','./icon-512.png'];
const NAV_TIMEOUT=3000;

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));
});

// 自分のアプリ（kabaneri-unato-）の古い版だけ消す。同じドメインの他アプリのキャッシュには触らない
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith(P)&&k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

function inScope(url){return url.origin===self.location.origin&&url.href.startsWith(self.registration.scope);}
function storable(res){return res&&res.ok&&res.type==='basic';}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(!inScope(url))return;
  if(req.mode==='navigate'){
    // ページ本体はネット優先（最新版を取りにいく）。圏外や3秒で返らないときは保存済みの版を出す
    const net=fetch(req).then(res=>{
      if(storable(res)){const cp=res.clone();return caches.open(C).then(c=>c.put('./index.html',cp)).then(()=>res);}
      return res;
    });
    e.waitUntil(net.catch(()=>{}));
    const cached=()=>caches.open(C).then(c=>c.match('./index.html').then(r=>r||c.match(req,{ignoreSearch:true})));
    const timeout=new Promise(resolve=>setTimeout(resolve,NAV_TIMEOUT)).then(()=>cached());
    e.respondWith(Promise.race([net.catch(()=>cached()),timeout]).then(r=>r||net).catch(()=>cached()));
    return;
  }
  // アイコンやmanifestは保存済み優先。なければ取りにいって、正常なものだけ保存
  e.respondWith(caches.open(C).then(c=>c.match(req,{ignoreSearch:true}).then(hit=>{
    if(hit)return hit;
    return fetch(req).then(res=>{
      if(storable(res)){const cp=res.clone();e.waitUntil(c.put(req,cp));}
      return res;
    });
  })));
});

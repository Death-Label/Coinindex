/* Bitcoin Index · Essential — Service Worker
   - HTML: rede primeiro. Cada abertura pega a versão publicada no GitHub; o cache só entra offline.
   - Ícones e manifest: cache primeiro, renovados em segundo plano.
   - APIs externas (Binance, CoinGecko, gold-api, fontes...): nunca passam por aqui.
   - Só apaga caches com o próprio prefixo: o domínio death-label.github.io é compartilhado
     com os outros apps (Lite, Essential, .zero// ...). Também ignora pedidos fora da própria pasta.
   - Respostas de erro (404 etc.) nunca vão para o cache.
   Ao publicar uma versão nova, troque o número em VERSION: tablets/PCs com o app aberto
   detectam a mudança em até 1 h e recarregam sozinhos. */
var VERSION='v2';
var PREFIX='btcindex-essential-';
var CACHE=PREFIX+VERSION;
var ASSETS=['./','./index.html','./manifest.json','./icons/icon-192.png','./icons/icon-512.png'];
var SCOPE_PATH=new URL(self.registration.scope).pathname;

self.addEventListener('install',function(e){
  e.waitUntil(
    caches.open(CACHE).then(function(cache){
      /* cada arquivo isolado: um que falhe não impede a instalação */
      return Promise.all(ASSETS.map(function(u){
        return fetch(u,{cache:'no-cache'}).then(function(r){if(r.ok)return cache.put(u,r);}).catch(function(){});
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate',function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.filter(function(k){return k.indexOf(PREFIX)===0&&k!==CACHE;})
                             .map(function(k){return caches.delete(k);}));
    }).then(function(){return self.clients.claim();})
  );
});

function putIfOk(req,resp){
  if(resp&&resp.ok&&resp.type==='basic'){
    var copy=resp.clone();
    caches.open(CACHE).then(function(c){c.put(req,copy);});
  }
  return resp;
}

self.addEventListener('fetch',function(e){
  var req=e.request;
  if(req.method!=='GET')return;
  var url=new URL(req.url);
  if(url.origin!==self.location.origin)return;        /* APIs externas: direto na rede */
  if(url.pathname.indexOf(SCOPE_PATH)!==0)return;     /* outro app do mesmo domínio */

  var isPage=req.mode==='navigate'||/\/$|\.html$/.test(url.pathname);
  if(isPage){
    e.respondWith(
      fetch(req,{cache:'no-cache'}).then(function(resp){return putIfOk(req,resp);})
        .catch(function(){
          return caches.match(req).then(function(c){return c||caches.match('./index.html');});
        })
    );
    return;
  }
  e.respondWith(
    caches.match(req).then(function(cached){
      var net=fetch(req).then(function(resp){return putIfOk(req,resp);}).catch(function(){return cached;});
      return cached||net;
    })
  );
});

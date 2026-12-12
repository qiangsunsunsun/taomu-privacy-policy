// 构建时注入本次发行入口与美术清单。只缓存当前试玩路径，不接管老版及其他网页。
const release = {"id":"1101631a06b280731349e47749a700b9597cb7b6d8e27f880bc6d03fd3ef43aa","entry":"9fe83cda2e7206d48411212384fb37fb4a993a3eb2d185e3d45004ddea0a0392","art":["art/arena.jpg","art/fighters/alpaca.png","art/fighters/boar.png","art/fighters/brownbear.png","art/fighters/bull.png","art/fighters/camel.png","art/fighters/cheetah.png","art/fighters/cobra.png","art/fighters/crocodile.png","art/fighters/dog.png","art/fighters/duck.png","art/fighters/elephant.png","art/fighters/fox.png","art/fighters/frog.png","art/fighters/giraffe.png","art/fighters/goat.png","art/fighters/gorilla.png","art/fighters/hedgehog.png","art/fighters/hippo.png","art/fighters/honeybadger.png","art/fighters/horse.png","art/fighters/kangaroo.png","art/fighters/komododragon.png","art/fighters/lion.png","art/fighters/monkey.png","art/fighters/octopus.png","art/fighters/orangecat.png","art/fighters/ostrich.png","art/fighters/pig.png","art/fighters/platypus.png","art/fighters/pterosaur.png","art/fighters/rhino.png","art/fighters/sikadeer.png","art/fighters/squirrel.png","art/fighters/stegosaurus.png","art/fighters/tiger.png","art/fighters/tortoise.png","art/fighters/tyrannosaurus.png","art/fighters/wolf.png","art/hud/faces.jpg","art/hud/keeper-atlas.png","art/hud/offers.jpg"]};
const base = self.registration.scope;
const prefix = 'zoo-portrait-' + base + '-';
const cacheName = prefix + release.id;
const home = new URL('./', base).href;
const images = new Set(release.art.map(p => new URL(p, base).href));
const hex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('');
self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  const page = await fetch(home, {cache:'no-cache'});
  if (!page.ok || hex(await crypto.subtle.digest('SHA-256',await page.clone().arrayBuffer())) !== release.entry)
    throw Error('入口与缓存版本不匹配，继续使用上一版');
  await cache.put(home, page);
  // 复用浏览器刚加载过的资源，限制并发，未完整下载时不顶替已可用的旧版。
  const queue = [...images];
  await Promise.all(Array.from({length:3}, async () => {
    while (queue.length) {
      const url = queue.pop();
      const response = await fetch(url,{cache:'force-cache'});
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw Error('图片未就绪');
      await cache.put(url, response);
    }
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key!==cacheName) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const req = event.request;
  if(req.method!=='GET')return;
  if(images.has(req.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(req.url) || fetch(req)));
    return;
  }
  const url = new URL(req.url);
  if(req.mode!=='navigate' || ![home,home+'index.html'].includes(url.origin+url.pathname))return;
  event.respondWith((async()=>{
    const network = fetch(req,{cache:'no-cache'}).then(r=>r.ok?r:null).catch(()=>null);
    const fresh = await Promise.race([network,new Promise(resolve=>setTimeout(()=>resolve(null),3500))]);
    if(fresh)return fresh;
    const cache = await caches.open(cacheName);
    return await cache.match(home) || await network || Response.error();
  })());
});

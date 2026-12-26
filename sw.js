// Only the public app shell belongs here. Private media stays in IndexedDB.
const ROOT = self.registration.scope;
const home = new URL('index.html',ROOT).href;
const cacheName = 'userwork-vocal-shell-1';
const version = r => r?.headers.get('X-UW-Version') || '';
const number = v => v.split('.').reduce((a,b)=>a*1000+Number(b),0);

async function download(cache) {
  const res = await fetch(home+'?_uw='+Date.now(),{cache:'no-store',credentials:'omit',redirect:'error'});
  if (!res.ok || !/^text\/html/i.test(res.headers.get('content-type'))) throw Error('invalid document');
  const bytes = await res.arrayBuffer();
  const head = new TextDecoder().decode(bytes.slice(0,1500));
  const v = head.match(/<meta name="uw-version" content="(\d{1,4}\.\d{1,3}\.\d{1,3})"/)?.[1];
  if (!v || !new TextDecoder().decode(bytes.slice(-256)).trimEnd().endsWith('</html>')) throw Error('incomplete document');
  const old = await cache.match(home);
  if (number(version(old)) >= number(v)) return old;
  const shell = new Response(bytes,{headers:{'Content-Type':'text/html; charset=utf-8','X-UW-Version':v}});
  await cache.put(home,shell.clone());
  return shell;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache = await caches.open(cacheName);
  if (!version(await cache.match(home))) await download(cache);
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u = new URL(e.request.url);
  if (e.request.mode!=='navigate' || e.request.method!=='GET' || ![ROOT,home].includes(u.origin+u.pathname)) return;
  // Use a verified local copy on slow connections too. The page checks the small
  // release manifest and atomically replaces this entry before switching.
  e.respondWith((async()=>{
    try {
      const cache = await caches.open(cacheName), saved = await cache.match(home);
      if (version(saved)) return saved;
      try { return await download(cache); } catch(err) { if(saved) return saved; }
    } catch {}
    return fetch(e.request);
  })());
});

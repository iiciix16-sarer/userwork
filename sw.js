// Cache only the public app shell. Private imports stay in IndexedDB.
const ROOT=self.registration.scope;
const cacheName="userwork-vocal-shell-1";
const home=new URL('index.html',ROOT).href;
async function saveShell(res){
  if(!res.ok || res.redirected || !/text\/html/i.test(res.headers.get('content-type')||''))throw Error('invalid document');
  const html=await res.clone().text();
  if(!html.includes('id="vs-school"')||!html.includes('id="training-content"')||!html.trimEnd().endsWith('</html>'))throw Error('incomplete document');
  const cache=await caches.open(cacheName);
  await cache.put(home,res);
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  await saveShell(await fetch(home,{cache:'no-store',credentials:'omit'}));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.mode!=='navigate'||e.request.method!=='GET'||![ROOT,home].includes(u.origin+u.pathname))return;
  const next=(async()=>{
    const r=await fetch(e.request,{cache:'no-cache'});
    if(!r.ok)throw Error('unavailable');
    return r;
  })();
  e.waitUntil(next.then(r=>saveShell(r.clone())).catch(()=>{}));
  e.respondWith((async()=>{
    const saved=(await caches.open(cacheName)).match(home);
    let timer;
    try{
      return await Promise.race([next,new Promise((_,no)=>timer=setTimeout(no,4500))]);
    }catch{
      return await saved || await next;
    }finally{clearTimeout(timer)}
  })());
});

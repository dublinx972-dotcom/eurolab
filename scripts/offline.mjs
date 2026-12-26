import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile() && x.name !== "sw.js")
  .map((x) =>
    (x.parentPath + "/" + x.name).replaceAll("\\", "/").replace(/^dist\//, ""),
  )
  .sort();
const h = createHash("sha256");
for (const f of files) {
  h.update(f);
  h.update(readFileSync("dist/" + f));
}
const id = "eurolab-" + h.digest("hex").slice(0, 15);
writeFileSync(
  "dist/sw.js",
  `const CACHE=${JSON.stringify(id)},ASSETS=${JSON.stringify(["./", ...files])}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('eurolab-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
 e.respondWith((async()=>{
 const c=await caches.open(CACHE),hit=await c.match(e.request,{ignoreSearch:true})
 if(e.request.url.includes('/db/')||e.request.mode==='navigate'){
 try{const response=await fetch(e.request,{cache:'no-cache'});if(response.ok){await c.put(e.request,response.clone());return response}}catch{}
 }
 return hit||await fetch(e.request)
 })())
})`,
);
console.log(id, files.length, "ressources hors ligne");

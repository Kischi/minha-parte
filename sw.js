/* Minha Parte — service worker
   Faz o app abrir sem internet e guarda o leitor de notas (motor + modelos, ~24 MB)
   para não baixar de novo a cada uso.

   - Tela do app (index.html): rede primeiro, com 3 s de espera; sem rede, usa a cópia guardada.
     Assim, publicar uma versão nova não exige mexer neste arquivo.
   - Motor e modelos do leitor: guardados na primeira vez e servidos direto do aparelho.
     Se trocar algum desses arquivos, aumente o número em MODELS (v1 -> v2).
   - Tesseract (leitor reserva, vem de cdn.jsdelivr.net): guardado na primeira vez que for usado. */

const SHELL = 'mp-shell-v1';
const MODELS = 'mp-models-v1';
const CDN = 'mp-cdn-v1';
const KEEP = [SHELL, MODELS, CDN];

const SHELL_FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
/* o que o leitor principal precisa; "por.wasm" (leitor reserva) só é guardado quando for usado */
const MODEL_FILES = ['ort.wasm.min.js', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'pp-det.wasm', 'pp-rec.wasm', 'pp-dict.txt'];
const HEAVY = new Set([...MODEL_FILES, 'por.wasm']);

const SCOPE = self.registration.scope;
const SCOPE_PATH = new URL(SCOPE).pathname;
const abs = f => new URL(f, SCOPE).href;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL)
      .then(c => c.addAll(SHELL_FILES.map(f => new Request(abs(f), { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('mp-') && !KEEP.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* ---------- tela do app: rede primeiro, cópia guardada se a rede falhar ou demorar ---------- */
async function page() {
  const c = await caches.open(SHELL), key = abs('./');
  const net = fetch(key, { cache: 'no-cache' }).then(res => {
    if (res.status === 200 && res.type === 'basic' && !res.redirected) c.put(key, res.clone()).catch(() => {});
    return res;
  });
  const cached = await c.match(key);
  if (!cached) return net;
  let timer;
  const slow = new Promise((_, no) => { timer = setTimeout(() => no(new Error('slow')), 3000); });
  try {
    const res = await Promise.race([net, slow]);
    return res.status === 200 && !res.redirected ? res : cached;
  } catch (err) {
    net.catch(() => {});
    return cached;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- ícones, manifest e afins: rede primeiro, cópia guardada sem rede ---------- */
async function fresh(req) {
  const c = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.status === 200 && res.type === 'basic') c.put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

/* ---------- motor e modelos: baixa uma vez, depois serve do aparelho ---------- */
const inflight = new Map();
function store(name) {
  if (!inflight.has(name)) {
    const p = (async () => {
      const c = await caches.open(MODELS), key = abs(name);
      if (await c.match(key)) return true;
      const res = await fetch(key, { cache: 'no-cache' });
      if (res.status !== 200) return false;
      await c.put(key, res);
      return true;
    })().catch(() => false).finally(() => inflight.delete(name));
    inflight.set(name, p);
  }
  return inflight.get(name);
}
async function heavy(name) {
  const c = await caches.open(MODELS), key = abs(name);
  let hit = await c.match(key);
  if (hit) return hit;
  if (await store(name)) {
    hit = await c.match(key);
    if (hit) return hit;
  }
  return fetch(key); /* não deu para guardar (sem espaço, por exemplo): vai direto pela rede */
}

/* ---------- Tesseract no CDN: endereços com versão fixa, então pode guardar para sempre ---------- */
async function cdn(url) {
  const c = await caches.open(CDN);
  const hit = await c.match(url);
  if (hit) return hit;
  const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (res.status === 200) c.put(url, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(SCOPE_PATH)) return;
    const name = url.pathname.slice(SCOPE_PATH.length);
    if (HEAVY.has(name)) { e.respondWith(heavy(name)); return; }
    if (name === 'sw.js') return;
    if (name === '' || name === 'index.html') { e.respondWith(page()); return; }
    e.respondWith(fresh(req));
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net' && /^\/npm\/tesseract\.js(-core)?@/.test(url.pathname)) {
    e.respondWith(cdn(url.href));
  }
});

/* a página pede "warm" quando o app está instalado na tela de início:
   deixa o leitor de notas baixado antes de precisar dele */
self.addEventListener('message', e => {
  if (e.data === 'warm') {
    e.waitUntil((async () => { for (const f of MODEL_FILES) await store(f); })());
  }
});

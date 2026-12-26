// Funcionar sense internet. Les pagines es demanen a la xarxa i, si falla, surten de la memoria cau; el que porta
// empremta a la ruta (/v/... i /audio/...) no canvia mai i surt primer de la memoria cau.
// Els audios NO es baixen sols: nomes quan la pagina ho demana, perque pesen uns quants megues. Hi ha una memoria per als
// comuns i una per lloro, amb l'empremta al nom: si canvia algun audio, nomes s'ha de tornar a baixar aquell grup.
const { EMPREMTA, FITXERS, LLISTA, VERSIONS } = {};   // ho omple tools/publica.mjs
const CLOSCA = 'closca-' + EMPREMTA;
const nom = g => `audios-${g}-${VERSIONS[g]}`;

self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(CLOSCA)).addAll(FITXERS.map(f => new Request(f, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const bons = new Set([CLOSCA, ...Object.keys(VERSIONS).map(nom)]);
  for (const k of await caches.keys()) if (/^(closca|audios)-/.test(k) && !bons.has(k)) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/^\/(v|audio)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r ?? fetch(e.request)));
    return;
  }
  if (!FITXERS.includes(u.pathname) && e.request.mode !== 'navigate') return;
  e.respondWith((async () => {
    const c = await caches.open(CLOSCA);
    try {
      const r = await fetch(e.request);
      if (r.ok && !r.redirected && FITXERS.includes(u.pathname)) c.put(u.pathname, r.clone());
      return r;
    } catch (err) {
      const r = await c.match(u.pathname) ?? await c.match(u.pathname + '/') ?? await c.match('/404.html');
      if (r) return r;
      throw err;
    }
  })());
});

// {mira: lloro}: que falta per jugar-hi sense internet. {desa: lloro}: baixa-ho. Es fa cua: si se'n tria un altre
// a mig baixar, el d'abans tambe s'acaba.
let cua = Promise.resolve();
self.addEventListener('message', e => {
  const { mira, desa } = e.data ?? {}, l = mira ?? desa;
  if (typeof l !== 'string' || !(l in VERSIONS)) return;
  e.waitUntil(mira ? estat(l) : cua = cua.then(() => desaAudios(l)).catch(() => avisa({ lloro: l, error: true })));
});

async function avisa(m) { for (const c of await self.clients.matchAll()) c.postMessage(m); }

const grup = k => k.match(/^(?:propi\/)?lloros\/([^/]+)\//)?.[1] ?? 'comu';
const url = k => new URL(`/audio/${VERSIONS[grup(k)]}/${k}.mp3`, location.origin).href;

async function falten(lloro) {
  const { audios, mides } = await (await caches.match(LLISTA) ?? await fetch(LLISTA)).json();
  const vull = audios.filter(k => ['comu', lloro].includes(grup(k))), te = new Set();
  for (const g of ['comu', lloro]) if (await caches.has(nom(g))) for (const r of await (await caches.open(nom(g))).keys()) te.add(r.url);
  const l = vull.filter(k => !te.has(url(k)));
  let bytes = 0;
  for (const g of ['comu', lloro]) { const meus = x => x.filter(k => grup(k) === g).length; bytes += mides[g] * meus(l) / Math.max(1, meus(vull)); }
  return { l, total: vull.length, bytes: Math.round(bytes) };
}
async function estat(lloro) { const f = await falten(lloro); await avisa({ lloro, falten: f.l.length, bytes: f.bytes }); }

async function desaAudios(lloro) {
  const { l, total } = await falten(lloro);
  let fets = total - l.length, errors = 0;
  avisa({ lloro, fets, total });
  const treballa = async () => {
    for (let k; errors < 8 && (k = l.pop());) {
      try { await (await caches.open(nom(grup(k)))).add(new Request(url(k))); fets++; } catch { errors++; }
      if (fets % 25 === 0) avisa({ lloro, fets, total });
    }
  };
  await Promise.all(Array.from({ length: 6 }, treballa));
  if (errors) await avisa({ lloro, error: true });
  await estat(lloro);
}

/* Sunucusuz çok kullanıcılı kullanım: veriler GitHub'daki ÖZEL bir depoda, uçtan uca şifreli tutulur.

   Depodaki dosyalar
     cfg.json             Ayarlar, formlar, personel (şifreli) + herkesin açık anahtarı. Kurulumu yapan bölüm müdürü ("kurucu") imzalar.
                          Kurucunun yönergeleri de buradadır: kaldırılan imzalar (reopen) ve silinen değerlendirmeler (del).
     u/<yıl>/<kişi>.json   O kişinin o yılki kayıtları; kişinin kendisi imzalar. İki zarf içerir:
                             a = öz değerlendirme + imza zamanı → kişi, bölüm müdürü ve öz değerlendirmeyi görme yetkisi olan görevler açar
                             b = diğer kayıtlar (ekip ve yönetici değerlendirmeleri, imza) → yalnızca kişi ve bölüm müdürü açar
     h/<kişi>.json         Kurucunun o kişiye devrettiği kayıtlar (veri dosyası yüklendiğinde ya da bağlantı yenilendiğinde).
     s/<yıl>/<kişi>.json   Kurucunun o kişiyle PAYLAŞTIĞI kendi değerlendirmesi: yalnızca o kişi ve kurucu açar; kurucu imzalar.
     m/maas.json           Kurucunun maaş planı: yalnızca kurucunun anahtarına şifrelenir; başka hiç kimse açamaz.

   Güven modeli
     - Depoya erişim anahtarı (token) bütün ekipte aynıdır; kimin neyi okuyabileceğini şifreleme belirler. Kurallar sunucudaki
       yetki kurallarıyla aynıdır (core.js › visible).
     - Her kişinin iki anahtar çifti vardır (ECDH P-256: şifre çözme, ECDSA P-256: imza). Açık anahtarlar cfg.json içindedir ve
       kurucunun imzasıyla doğrulanır; kurucunun imza anahtarının parmak izi kişisel bağlantıyla gelir ve cihazda sabit tutulur.
     - Kişisel bağlantı = depo adresi + erişim anahtarı + kişinin gizli tohumu. Özel anahtarlar depoda bu tohumla şifreli durur.
     - PIN yalnızca cihazdaki kopyayı korur (ekran kilidi gibi); asıl sır kişisel bağlantıdır.
     - Bir dosyayı bozan, silen ya da eskisini geri koyan olursa imza / sıra numarası tutmaz: okuyanlar son doğru kopyayı korur,
       dosyanın sahibi bir sonraki eşitlemede doğrusunu yeniden yükler.

   Tarayıcıda PDGh, Node'da (testler) module.exports olarak yüklenir. Bağımlılık yoktur; şifreleme WebCrypto ile yapılır. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.PDGh = factory(root.PDCore);
})(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const G = globalThis;
  const subtle = G.crypto && G.crypto.subtle;
  const te = new TextEncoder(), td = new TextDecoder();
  const API = 'https://api.github.com';
  // Yalnızca deneme ortamı: sayfanın kendisi de yerel adresten açılmışsa başka (yerel) bir API adresi kullanılabilir. Gerçek kullanımda hep api.github.com.
  const LOCAL_PAGE = !G.location || /^(localhost|127\.0\.0\.1)$/.test(G.location.hostname || '');
  const LOCAL_API = { test: s => LOCAL_PAGE && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(s || '')) };
  const EC = { name: 'ECDH', namedCurve: 'P-256' }, DS = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  const PBK_IT = 250000, ZIV = new Uint8Array(12);
  const PAY_PATH = 'm/maas.json';
  /* Anahtar sırasından bağımsız metin: iki veri aynı mı? */
  const canon = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, n) => { o[n] = x[n]; return o; }, {}) : x);
  const ID_OK = /^[A-Za-z0-9_-]{1,40}$/, PIN_OK = /^\d{4,8}$/;
  const FILE_RE = /^u\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\.json$/, HAND_RE = /^h\/([A-Za-z0-9_-]+)\.json$/;
  const SHARE_RE = /^s\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)\.json$/;
  const TYPES = ['self', 'down', 'up', 'sub'];

  const MSG = {
    net: 'GitHub\'a ulaşılamadı. İnternet bağlantınızı kontrol edin.',
    token: 'GitHub erişim anahtarı geçersiz ya da süresi dolmuş.',
    repo: 'Veri deposuna ulaşılamıyor. Depo adı yanlış, depo silinmiş ya da erişim anahtarının bu depoya yetkisi yok.',
    perm: 'Erişim anahtarının bu depoda yeterli izni yok. Anahtarı oluştururken “Contents” izni “Read and write” seçilmiş olmalı.',
    rate: 'GitHub şu anda çok fazla istek aldığını bildirdi. Veriler bu cihazda güvende; birkaç dakika sonra kendiliğinden gönderilecek.',
    busy: 'Depo şu anda meşgul; birazdan yeniden denenecek.',
    cfg: 'Depodaki ayar dosyası doğrulanamadı. Bölüm müdürünüze haber verin.',
    nocfg: 'Bu depoda kurulum yapılmamış.',
    rekey: 'Kişisel bağlantınız yenilenmiş. Bölüm müdürünüzden yeni bağlantıyı isteyip açın.',
    closed: 'Bu hesap kapatılmış. Bölüm müdürünüze başvurun.',
    pin: 'PIN hatalı.',
    pinfmt: 'PIN 4–8 rakam olmalı.',
    lock: 'Çok fazla hatalı deneme. Birkaç dakika sonra tekrar deneyin.',
    pub: 'Bu depo herkese açık. Veriler için ÖZEL (Private) bir depo kullanın.',
    inited: 'Bu depoda daha önce kurulum yapılmış. Kendi kişisel bağlantınızla giriş yapın ya da boş bir depo kullanın.',
    link: 'Bağlantı geçersiz ya da eksik kopyalanmış. Bölüm müdürünüzden yeniden isteyin.',
    root: 'GitHub kullanımında ayarları yalnızca kurulumu yapan bölüm müdürü değiştirebilir.',
    crypto: 'Bu tarayıcıda şifreleme kullanılamıyor. Uygulamayı güncel bir tarayıcıda ve https adresinden açın.',
    first: 'İlk giriş için internet bağlantısı gerekir.',
  };
  function fail(code, msg, extra) { const e = new Error(msg || MSG[code] || code); e.code = code; if (extra) Object.assign(e, extra); return e; }
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* ---- Bayt / metin dönüşümleri ---- */
  const b64 = buf => { const a = new Uint8Array(buf); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => { const bin = atob(s), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
  const b64u = buf => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return unb64(s); };
  const hex = buf => Array.from(new Uint8Array(buf), b => (b < 16 ? '0' : '') + b.toString(16)).join('');
  const rndBytes = n => G.crypto.getRandomValues(new Uint8Array(n));
  /* Git'in dosya kimliği (blob SHA-1): depodaki listeyle, indirilen içeriğin aynı sürüm olup olmadığı buradan anlaşılır. */
  async function blobSha(text) {
    const body = te.encode(text), head = te.encode('blob ' + body.length + '\0'), all = new Uint8Array(head.length + body.length);
    all.set(head); all.set(body, head.length);
    return hex(await subtle.digest('SHA-1', all));
  }

  /* ---- Şifreleme ---- */
  const jwk = k => ({ kty: 'EC', crv: 'P-256', x: k.x, y: k.y, d: k.d, ext: true });
  const lite = j => ({ x: j.x, y: j.y, d: j.d });
  const pubFromJwk = k => { const a = new Uint8Array(65); a[0] = 4; a.set(unb64u(k.x), 1); a.set(unb64u(k.y), 33); return b64u(a); };
  const impEpub = raw => subtle.importKey('raw', unb64u(raw), EC, false, []);
  const impSpub = raw => subtle.importKey('raw', unb64u(raw), DS, false, ['verify']);
  const impEprv = k => subtle.importKey('jwk', jwk(k), EC, false, ['deriveBits']);
  const impSprv = k => subtle.importKey('jwk', jwk(k), DS, false, ['sign']);
  async function genKeys() {
    const e = await subtle.generateKey(EC, true, ['deriveBits']), s = await subtle.generateKey(DS, true, ['sign', 'verify']);
    const prv = { e: lite(await subtle.exportKey('jwk', e.privateKey)), s: lite(await subtle.exportKey('jwk', s.privateKey)) };
    return { prv, pub: { e: pubFromJwk(prv.e), s: pubFromJwk(prv.s) } };
  }
  async function hkdfKey(secret, salt, info, usages) {
    const k = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: te.encode(info) }, k, { name: 'AES-GCM', length: 256 }, false, usages);
  }
  /* Zarf: içerik rastgele bir anahtarla (AES-256-GCM) şifrelenir; bu anahtar her alıcının açık anahtarına ayrı ayrı sarılır.
     ctx (dosya yolu + zarf adı) şifreli metne bağlanır: bir zarf başka dosyaya / yuvaya taşınırsa açılmaz. */
  async function seal(obj, recips, ctx) {
    const cek = rndBytes(32), iv = rndBytes(12);
    const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(ctx) }, key, te.encode(JSON.stringify(obj)));
    const eph = await subtle.generateKey(EC, false, ['deriveBits']);
    const er = new Uint8Array(await subtle.exportKey('raw', eph.publicKey)), w = {};
    for (const r of recips) {
      if (w[r.id]) continue;
      const bits = await subtle.deriveBits({ name: 'ECDH', public: await impEpub(r.e) }, eph.privateKey, 256);
      const kek = await hkdfKey(bits, er, 'pd1-wrap|' + r.id + '|' + ctx, ['encrypt']);
      w[r.id] = b64u(await subtle.encrypt({ name: 'AES-GCM', iv: ZIV }, kek, cek));      // anahtar tek kullanımlık: sabit IV güvenli
    }
    return { e: b64u(er), iv: b64u(iv), ct: b64(ct), w };
  }
  /* Alıcı değilsem null; alıcıysam ama açılamıyorsa (bozulmuş) hata fırlatır. */
  async function open(env, myId, myE, ctx) {
    const wr = env && env.w && env.w[myId]; if (!wr) return null;
    const er = unb64u(env.e);
    const bits = await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', er, EC, false, []) }, myE, 256);
    const kek = await hkdfKey(bits, er, 'pd1-wrap|' + myId + '|' + ctx, ['decrypt']);
    const cek = await subtle.decrypt({ name: 'AES-GCM', iv: ZIV }, kek, unb64u(wr));
    const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
    return JSON.parse(td.decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64u(env.iv), additionalData: te.encode(ctx) }, key, unb64(env.ct))));
  }
  /* İmzalı dosya: { v, p (imzalayan), b (gövde – JSON metni), s (imza) }. İmza dosya yolunu da kapsar. */
  const sigMsg = (path, by, b) => te.encode('pd1|' + path + '|' + by + '|' + b);
  async function signFile(path, by, body, sprv) {
    const b = JSON.stringify(body);
    return JSON.stringify({ v: 1, p: by, b, s: b64u(await subtle.sign(SIG, sprv, sigMsg(path, by, b))) });
  }
  async function verify(path, by, b, s, spub) {
    try { return await subtle.verify(SIG, await impSpub(spub), unb64u(s), sigMsg(path, by, b)); } catch (e) { return false; }
  }
  const fpOf = async spub => b64u(await subtle.digest('SHA-256', unb64u(spub))).slice(0, 22);
  /* Kişinin özel anahtarları depoda, kişisel bağlantıdaki gizli tohumla şifreli durur. */
  async function kxSeal(ps, prv) {
    const salt = rndBytes(16), iv = rndBytes(12), key = await hkdfKey(unb64u(ps), salt, 'pd1-kx', ['encrypt']);
    return { s: b64u(salt), iv: b64u(iv), ct: b64u(await subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(prv)))) };
  }
  async function kxOpen(ps, kx) {
    const key = await hkdfKey(unb64u(ps), unb64u(kx.s), 'pd1-kx', ['decrypt']);
    return JSON.parse(td.decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64u(kx.iv) }, key, unb64u(kx.ct))));
  }
  async function pinKey(pin, salt, it) {
    const k = await subtle.importKey('raw', te.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function encJson(key, obj) {
    const iv = rndBytes(12);
    return { iv: b64u(iv), ct: b64(await subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj)))) };
  }
  async function decJson(key, blob) { return JSON.parse(td.decode(await subtle.decrypt({ name: 'AES-GCM', iv: unb64u(blob.iv) }, key, unb64(blob.ct)))); }

  /* ---- GitHub REST istemcisi ---- */
  function client(conn, fetchFn, gap) {
    let lastMut = 0;
    const base = () => (conn.api || API) + '/repos/' + encodeURIComponent(conn.o) + '/' + encodeURIComponent(conn.r);
    const enc = p => p.split('/').map(encodeURIComponent).join('/');
    async function req(method, path, o) {
      o = o || {};
      const h = { Accept: o.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: 'Bearer ' + conn.t };
      if (o.body) h['Content-Type'] = 'application/json';
      if (o.etag) h['If-None-Match'] = o.etag;
      const mut = method !== 'GET';
      if (mut) { const w = lastMut + gap - Date.now(); if (w > 0) await sleep(w); }      // art arda yazmalar arasında kısa ara (GitHub önerisi)
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, tm = ctl ? setTimeout(() => ctl.abort(), 30000) : 0;
      let res;
      try { res = await fetchFn(base() + path, { method, headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store', signal: ctl ? ctl.signal : undefined }); }
      catch (e) { throw fail('net'); }
      finally { clearTimeout(tm); if (mut) lastMut = Date.now(); }
      if (res.status === 401) throw fail('token');
      if (res.status === 403 || res.status === 429) {
        let txt = ''; try { txt = await res.text(); } catch (e) { }
        const ra = +res.headers.get('retry-after') || 0;
        if (res.status === 429 || ra || res.headers.get('x-ratelimit-remaining') === '0' || /rate limit|abuse/i.test(txt)) throw fail('rate', null, { wait: ra });
        throw fail('perm');
      }
      if (res.status >= 500) throw fail('net');
      return res;
    }
    async function info() {
      const r = await req('GET', '');
      if (!r.ok) throw fail('repo');
      const j = await r.json();
      return { private: !!j.private, branch: j.default_branch || 'main' };
    }
    /* Depodaki bütün dosyaların listesi { yol: kimlik }. Değişmemişse (ETag) null döner; bu istek GitHub sınırından düşmez. */
    async function tree(etag, again) {
      const r = await req('GET', '/git/trees/' + encodeURIComponent(conn.br) + '?recursive=1', { etag });
      if (r.status === 304) return null;
      if (r.status === 409) return { map: {}, etag: '' };                         // depo boş
      if (r.status === 404) {                                                       // dal adı değişmiş olabilir
        const i = await info();
        if (i.branch !== conn.br && !again) { conn.br = i.branch; return tree('', true); }
        return { map: {}, etag: '' };
      }
      if (!r.ok) throw fail('net');
      const j = await r.json(), map = {};
      for (const x of (j.tree || [])) if (x.type === 'blob') map[x.path] = x.sha;
      return { map, etag: r.headers.get('etag') || '' };
    }
    async function get(path) {
      const r = await req('GET', '/contents/' + enc(path), { raw: true });
      if (r.status === 404) return null;
      if (!r.ok) throw fail('net');
      return r.text();
    }
    /* { sha } ya da { conflict: true } (dosya bu arada değişmiş ya da depoya aynı anda başka bir yazma olmuş → yeniden denenir). */
    async function put(path, text, sha) {
      const body = { message: 'pd', content: b64(te.encode(text)) }; if (sha) body.sha = sha;
      const r = await req('PUT', '/contents/' + enc(path), { body });
      if (r.status === 409 || r.status === 422) return { conflict: true };
      if (r.status === 404) { await info(); return { conflict: true }; }           // depo yerindeyse çakışmadır; değilse info() hata verir
      if (!r.ok) throw fail('net');
      let j = null; try { j = await r.json(); } catch (e) { }
      return { sha: (j && j.content && j.content.sha) || await blobSha(text) };
    }
    async function del(path, sha) {
      const r = await req('DELETE', '/contents/' + enc(path), { body: { message: 'pd', sha } });
      if (r.status === 404) return { ok: 1 };
      if (r.status === 409 || r.status === 422) return { conflict: true };
      if (!r.ok) throw fail('net');
      return { ok: 1 };
    }
    return { info, tree, get, put, del };
  }
  async function pool(jobs, n) {
    let i = 0;
    const run = async () => { while (i < jobs.length) await jobs[i++](); };
    await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, run));
  }

  /* ---- Yardımcılar ---- */
  const plainP = p => ({ id: p.id, name: p.name, roleId: p.roleId, title: p.title || '', sicil: p.sicil || '', managerId: p.managerId || '', active: p.active !== false });
  const yKey = y => String(y).replace(/[^A-Za-z0-9_-]/g, '_');
  const pathOf = (y, pid) => 'u/' + yKey(y) + '/' + pid + '.json';
  /* Kaydın biçimi ve sahibi tutarlı mı? (Bir kişi yalnızca kendi adına kayıt yazabilir.) */
  function basicOk(r, by) {
    if (!r || typeof r !== 'object' || r.by !== by || !TYPES.includes(r.type)) return false;
    if (r.k !== C.key(r.year, r.type, r.by, r.type === 'sub' ? '' : r.about)) return false;
    return r.type !== 'self' || r.about === by;
  }
  function mergeRecs(a, b) {
    const m = {};
    for (const r of [].concat(a || [], b || [])) if (!m[r.k] || (r.at || 0) > (m[r.k].at || 0)) m[r.k] = r;
    return Object.values(m);
  }
  /* "kullanıcı/depo" ya da depo adresi → { owner, repo } */
  function parseRepo(s) {
    const m = /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(String(s || '').trim());
    return m ? { owner: m[1], repo: m[2] } : null;
  }

  /* ---- Cihaz: bu tarayıcıdaki hesaplar ve oturum ---- */
  function device(storage, opt) {
    opt = opt || {};
    const fetchFn = opt.fetch || ((u, o) => G.fetch(u, o));
    const now = opt.now || (() => Date.now());
    const gap = opt.gap == null ? 400 : opt.gap;
    const pbk = opt.iterations || PBK_IT;
    const FIX_GAP = 3600000;       // depodaki dosyama geri konmuş "silinmiş" bir kaydı temizlemek için yeniden yazma: en çok saatte bir
    const accts = () => storage.get('pd_gh_accts') || [];
    const acctId = (api, o, r, pid) => C.sha256(((api || '') + '|' + o + '/' + r).toLowerCase()).slice(0, 10) + '.' + pid;
    const mkConn = o => ({ o: String(o.owner || o.o || '').trim(), r: String(o.repo || o.r || '').trim(), br: o.br || o.b || 'main', api: o.api && LOCAL_API.test(o.api) ? o.api : '', t: String(o.token || o.t || '').trim() });
    function saveAcct(a) { storage.set('pd_gh_accts', [a].concat(accts().filter(x => x.id !== a.id))); }
    /* Bağlantının hangi sırlarla kurulduğunun izi (sırların kendisi değil): aynı bağlantı yeniden açılırsa PIN sorulur, yenisi açılırsa cihaz yeniden kurulur. */
    const fpS = s => C.sha256('pd1-s|' + s).slice(0, 12);
    function match(l) {
      const id = acctId(l.a, l.o, l.r, l.p), a = accts().find(x => x.id === id);
      return a && storage.get('pd_ghk_' + id) ? { id, same: a.sf === fpS(l.s) && a.tf === fpS(l.t) } : null;
    }
    function forget(id) {
      storage.set('pd_gh_accts', accts().filter(x => x.id !== id));
      for (const k of ['pd_ghk_', 'pd_ghs_', 'pd_ghm_', 'pd_ghp_', 'pd_ghf_', 'pd_gh_logo_']) storage.del(k + id);
    }

    /* Kişisel bağlantı: adresin # sonrasındaki bölümü. Bu bölüm tarayıcıdan dışarı gönderilmez. */
    function parseLink(hash) {
      const m = /[#&]g=([A-Za-z0-9_-]+)/.exec(String(hash || '')); if (!m) return null;
      try {
        const j = JSON.parse(td.decode(unb64u(m[1])));
        if (!j || !j.o || !j.r || !j.t || !j.p || !j.s || !j.f) return null;
        if (j.a && !LOCAL_API.test(j.a)) delete j.a;
        return j;
      } catch (e) { return null; }
    }
    function mkLink(base, conn, pid, ps, fp) {
      const j = { o: conn.o, r: conn.r, b: conn.br, t: conn.t, p: pid, s: ps, f: fp }; if (conn.api) j.a = conn.api;
      return String(base || '').split('#')[0] + '#g=' + b64u(te.encode(JSON.stringify(j)));
    }

    // delSha: silme yönergelerinin (del) hangi ayar dosyasından okunduğu · delFix: kurucuda, depodaki dosyada eksik kalmış yönerge var (geri yazılacak)
    const emptyBig = () => ({ cfg: null, dir: {}, kx: {}, links: {}, root: '', reopen: {}, del: {}, delSha: '', delFix: 0, tok: '', cfgSeq: 0, cfgSha: '', cfgBad: '', files: {}, hand: {}, shr: {}, tree: {}, etag: '', syncAt: 0 });
    // Silinen değerlendirmeler için → force: o yılın dosyası hemen (onsuz) yeniden yazılacak · stale: depodaki dosyamda silinmiş bir
    // kayıt duruyor · fixAt: dosya bu nedenle en son ne zaman yeniden yazıldı
    const emptyMine = () => ({ recs: {}, dirty: {}, up: {}, force: {}, stale: {}, fixAt: {} });

    function session(acct, sec, pk0) {
      const me = acct.pid, conn = mkConn({ o: acct.o, r: acct.r, br: acct.br, api: acct.api, t: sec.t }), cl = client(conn, fetchFn, gap);
      let st = emptyBig(), mn = emptyMine(), keys = null, lkey = null, pk = pk0 || null, pkSalt = null, pkIt = pbk;
      let chain = Promise.resolve(), nBig = 0, nMine = 0, putN = 0;
      let pay = { d: null, dirty: 0, sha: '', seq: 0 }, payN = 0, nPay = 0;      // maaş planı (yalnızca kurucu)
      const lock = fn => { const p = chain.then(() => fn(), () => fn()); chain = p.then(() => { }, () => { }); return p; };

      async function init(fresh, salt, it) {
        if (salt) { pkSalt = salt; pkIt = it; }
        keys = { e: await impEprv(sec.k.e), s: await impSprv(sec.k.s), pe: pubFromJwk(sec.k.e), ps: pubFromJwk(sec.k.s) };
        lkey = await hkdfKey(unb64u(sec.ps), te.encode('pd1-local'), acct.id, ['encrypt', 'decrypt']);
        if (fresh) return;
        try { const b = storage.get('pd_ghs_' + acct.id); if (b) st = Object.assign(emptyBig(), await decJson(lkey, b)); } catch (e) { st = emptyBig(); }
        try { const m = storage.get('pd_ghm_' + acct.id); if (m) mn = Object.assign(emptyMine(), await decJson(lkey, m)); } catch (e) { mn = emptyMine(); }
        try { const p = storage.get('pd_ghp_' + acct.id); if (p) pay = Object.assign(pay, await decJson(lkey, p)); } catch (e) { }
        if (applyDel()) await saveMine();
      }
      /* Cihazdaki kopyalar şifreli saklanır: sırlar PIN'le, veriler kişinin gizli tohumundan türeyen anahtarla. */
      async function saveSecrets(pin) {
        if (pin != null) { pkSalt = rndBytes(16); pkIt = pbk; pk = await pinKey(pin, pkSalt, pkIt); }
        storage.set('pd_ghk_' + acct.id, Object.assign({ v: 1, salt: b64u(pkSalt), it: pkIt }, await encJson(pk, sec)));
      }
      async function saveBig() { const n = ++nBig, b = await encJson(lkey, st); if (n === nBig) storage.set('pd_ghs_' + acct.id, b); }
      async function saveMine() { const n = ++nMine, b = await encJson(lkey, mn); if (n === nMine) storage.set('pd_ghm_' + acct.id, b); }
      async function savePay() { const n = ++nPay, b = await encJson(lkey, pay); if (n === nPay) storage.set('pd_ghp_' + acct.id, b); }
      const saveAll = () => Promise.all([saveBig(), saveMine(), pay.d ? savePay() : null]);

      const person = id => st.cfg ? st.cfg.people.find(p => p.id === id) : undefined;
      const roleOf = p => (st.cfg && st.cfg.roles.find(r => r.id === (p && p.roleId))) || { evaluates: [], seesSelf: [], admin: false };
      const amAdmin = () => { const p = person(me); return !!p && p.active !== false && !!roleOf(p).admin; };
      const amRoot = () => !!st.root && st.root === me;
      const pubP = p => Object.assign(plainP(p), { hasPin: !!st.dir[p.id] });
      const cfgView = () => ({ settings: st.cfg.settings, departments: st.cfg.departments, roles: st.cfg.roles, forms: st.cfg.forms, people: st.cfg.people.map(pubP) });
      const reTs = (y, pid) => (st.reopen || {})[yKey(y) + '|' + pid] || 0;
      /* Bölüm müdürünün sildiği değerlendirme mi? Yönerge (st.del: kayıt anahtarı → silinen sürümün zamanı) ayar dosyasıyla, kurucunun
         imzasıyla gelir. O sürüm ve daha eskileri her cihazda yok sayılır; kişi formu yeniden doldurursa (daha yeni kayıt) geçerlidir. */
      const delTs = k => (st.del && Object.prototype.hasOwnProperty.call(st.del, k) && +st.del[k]) || 0;
      const gone = r => { const t = delTs(r.k); return !!t && (r.at || 0) <= t; };
      const hasRecs = y => Object.values(mn.recs).some(r => yKey(r.year) === y);

      /* Kimin dosyasını okumam gerekir: bölüm müdürü herkesinkini; diğerleri, öz değerlendirmesini görebildiği görevlerdekileri. */
      function wanted(pid) {
        if (amAdmin()) return true;
        const p = person(pid); if (!p) return false;
        return (roleOf(person(me)).seesSelf || []).includes(p.roleId);
      }
      /* Zarfların alıcıları (yalnızca aktif ve anahtarı olan kişiler). */
      function aud(pid, self) {
        const out = {}, add = p => { if (p && st.dir[p.id]) out[p.id] = { id: p.id, e: st.dir[p.id].e }; };
        add({ id: pid }); add({ id: st.root });
        const p = person(pid);
        for (const v of st.cfg.people) {
          if (v.active === false) continue;
          const r = roleOf(v);
          if (r.admin || (self && p && (r.seesSelf || []).includes(p.roleId))) add(v);
        }
        return Object.values(out);
      }
      const audHash = l => C.sha256(l.map(x => x.id + ':' + x.e).sort().join('|')).slice(0, 16);

      /* Başkasının kaydı bugünkü görev tanımlarına uyuyor mu? Sunucunun kayıt kabul ederken yaptığı denetimin karşılığı:
         ekip değerlendirmesini ancak o görevi değerlendirme yetkisi olan, aşağıdan yukarı değerlendirmeyi ("değerlendireni değerlendir")
         ancak görev tanımlarına göre o kişiyi değerlendirmesi beklenen yazabilir (core.js › upTargets). */
      function ruleOk(r) {
        if (r.type === 'self' || r.type === 'sub') return true;
        const au = person(r.by), ab = person(r.about); if (!au || !ab) return false;
        return r.type === 'down' ? (roleOf(au).evaluates || []).includes(ab.roleId) : C.upTargets(st.cfg, au).some(x => x.id === ab.id);
      }
      /* Görme yetkisi (core.js › visible ile aynı kural): bölüm müdürü hepsini; diğerleri yalnızca yetkili olduğu görevlerin öz değerlendirmesini. */
      function canSee(r) {
        if (amAdmin()) return true;
        if (r.type !== 'self') return false;
        const p = person(r.by);
        return !!p && (roleOf(person(me)).seesSelf || []).includes(p.roleId);
      }
      function others() {
        const out = {};
        const add = r => { if (r.by !== me && !gone(r) && canSee(r) && ruleOk(r) && (!out[r.k] || (r.at || 0) > (out[r.k].at || 0))) out[r.k] = r; };
        for (const f of Object.values(st.files)) for (const part of [f.a, f.b]) if (part) for (const r of part.recs) add(r);
        if (amAdmin()) for (const pid of Object.keys(st.hand)) for (const r of (st.hand[pid].recs || [])) add(r);
        // imzası kaldırılmış (yeniden açılmış) kişi, kendi cihazı eşitlenene kadar da imzasız görünür
        for (const k of Object.keys(out)) { const r = out[k]; if (r.type === 'sub' && r.sig && reTs(r.year, r.by) >= (r.signedAt || r.at || 1)) out[k] = Object.assign({}, r, { sig: '', signedAt: 0 }); }
        return out;
      }
      function info() {
        const seen = {}, bad = {};
        for (const p of Object.keys(st.tree || {})) { const m = FILE_RE.exec(p); if (m) seen[m[2]] = 1; }
        for (const f of Object.values(st.files)) if (f.bad) bad[f.by] = 1;
        return { repo: conn.o + '/' + conn.r, root: amRoot(), rootId: st.root, seen, bad: Object.keys(bad), cfgBad: !!st.cfgBad, syncAt: st.syncAt };
      }
      function view() {
        const recs = Object.values(others()).concat(Object.values(mn.recs)), signs = {};
        for (const f of Object.values(st.files)) {
          const p = person(f.by);
          if (f.by !== me && f.a && f.a.signedAt && p && (amAdmin() || (roleOf(person(me)).seesSelf || []).includes(p.roleId)) && !(reTs(f.year, f.by) >= f.a.signedAt)) signs[f.year + '|' + f.by] = f.a.signedAt;
        }
        for (const r of Object.values(mn.recs)) if (r.type === 'sub' && r.sig) signs[r.year + '|' + me] = r.signedAt || r.at || 1;
        // Paylaşımlar: kurucu neyi kiminle paylaştığını (shares), diğerleri kendisiyle paylaşılanı (shared) görür
        const shares = {}, shared = [];
        for (const path of Object.keys(st.shr)) {
          const x = st.shr[path], m = SHARE_RE.exec(path), on = !!x.rec && !gone(x.rec);
          if (!m) continue;
          if (amRoot()) { if (on || x.pend) shares[m[1] + '|' + m[2]] = { on, at: x.at, recAt: on ? x.rec.at : 0, pend: !!x.pend }; }
          else if (x.pid === me && on) shared.push({ rec: x.rec, at: x.at });
        }
        // Ekrana her zaman KOPYA verilir. Kayıtların kendisi verilirse ekranda yapılan değişiklik buradaki kaydı da değiştirir,
        // put() "yeni bir şey yok" sanır: cevaplar ne "gönderilecek" diye işaretlenir ne cihaza yazılır ve kaybolur.
        return C.clone({ me: pubP(person(me)), cfg: cfgView(), recs, signs, shares, shared, gh: info() });
      }
      function rawRec(pid, k) {
        let best = null;
        const see = r => { if (r.k === k && (!best || (r.at || 0) > (best.at || 0))) best = r; };
        for (const f of Object.values(st.files)) if (f.by === pid) for (const part of [f.a, f.b]) if (part) part.recs.forEach(see);
        ((st.hand[pid] || {}).recs || []).forEach(see);
        return best;
      }
      function knownRecs(pid) {
        let out = (st.hand[pid] || {}).recs || [];
        for (const f of Object.values(st.files)) if (f.by === pid) for (const part of [f.a, f.b]) if (part) out = mergeRecs(out, part.recs);
        return out.filter(r => !gone(r));
      }
      /* Anahtarı verilen kaydın bu cihazda bilinen en yeni sürümü (kendi kaydım, başkasının dosyası ya da devir). */
      function anyRec(k) {
        let best = Object.prototype.hasOwnProperty.call(mn.recs, k) ? mn.recs[k] : null;
        const see = r => { if (r.k === k && (!best || (r.at || 0) > (best.at || 0))) best = r; };
        for (const f of Object.values(st.files)) for (const part of [f.a, f.b]) if (part) part.recs.forEach(see);
        for (const h of Object.values(st.hand)) (h.recs || []).forEach(see);
        return best;
      }

      /* ---- Yerel kayıt ----
         Değişiklikler, sunucunun uyguladığı kurallarla kabul edilir (core.js › sync): yalnızca kendi adıma; ekip değerlendirmesi
         yalnızca ekibimdeki kişiye, aşağıdan yukarı değerlendirme yalnızca değerlendirmem beklenen kişiye; imzadan sonra formlar kilitli.
         Kabul edilmeyenlerin anahtarları döner. */
      function putLocal(list) {
        const rejected = [];
        const my = person(me), team = my ? C.team(st.cfg, my) : null, ups = my ? C.upTargets(st.cfg, my) : null;
        const signedBefore = {};
        for (const r of Object.values(mn.recs)) if (r.type === 'sub' && r.sig) signedBefore[yKey(r.year)] = 1;
        for (const r0 of (list || [])) {
          if (!basicOk(r0, me) || gone(r0)) continue;                                   // silinen sürüm geri gelmez (sunucudaki kuralın aynısı)
          const l = mn.recs[r0.k], newer = !l || (l.at || 0) < (r0.at || 0);
          if (team && ((r0.type === 'down' && !team.some(x => x.id === r0.about)) || (r0.type === 'up' && !ups.some(x => x.id === r0.about)))) { rejected.push(r0.k); continue; }
          if (r0.type !== 'sub' && signedBefore[yKey(r0.year)]) { if (newer) rejected.push(r0.k); continue; }
          if (r0.type === 'sub' && l && l.sig) { if (newer) rejected.push(r0.k); continue; }
          if (!newer) continue;
          const r = C.clone(r0);
          // yeniden açılan form tekrar imzalanırsa yeni imza, kaldırılan imzadan "sonra" sayılmalı (cihaz saatleri farklı olabilir)
          if (r.type === 'sub' && r.sig) { const ro = reTs(r.year, me); if (ro && (r.signedAt || 0) <= ro) r.signedAt = ro + 1; }
          mn.recs[r.k] = r; mn.dirty[r.k] = 1; putN++;
        }
        return rejected;
      }
      function put(list) { const n = putN; putLocal(list); if (putN !== n) saveMine(); }

      /* ---- Ayar dosyası ---- */
      async function pullCfg() {
        const text = await cl.get('cfg.json'); if (text == null) return false;
        const rs = await blobSha(text);
        let f, body, rp;
        try { f = JSON.parse(text); body = JSON.parse(f.b); rp = body.dir[body.root].s; } catch (e) { st.cfgBad = rs; return false; }
        if (f.p !== body.root || await fpOf(rp) !== acct.fp || !(await verify('cfg.json', body.root, f.b, f.s, rp))) { st.cfgBad = rs; return false; }
        if (st.cfgSeq && body.seq < st.cfgSeq) { st.cfgBad = rs; return false; }          // eski sürüm geri konmuş
        const mine = body.dir[me];
        if (!mine || mine.e !== keys.pe || mine.s !== keys.ps) throw fail('gone', MSG.rekey);
        let plain = null;
        try { plain = await open(body.c, me, keys.e, 'cfg.json|c'); } catch (e) { st.cfgBad = rs; return false; }
        if (!plain) throw fail('gone', MSG.closed);
        st.cfg = plain.cfg; C.normForms(st.cfg.forms); st.reopen = plain.reopen || {}; st.tok = plain.tok || '';
        // Silme yönergeleri hiçbir işlemle geri alınmaz. Kurucunun, uygulamanın eski sürümüyle açık kalmış başka bir cihazı ayarları
        // kaydederken bunları düşürmüş olabilir: her cihaz bir kez gördüğü yönergeyi korur; kurucu ayrıca bir sonraki eşitlemede
        // eksikleri dosyaya geri yazar.
        const del = plain.del && typeof plain.del === 'object' ? plain.del : {};
        for (const k of Object.keys(st.del || {})) if (!(del[k] >= st.del[k])) { del[k] = st.del[k]; if (body.root === me) st.delFix = 1; }
        st.del = del; st.delSha = rs;
        st.dir = {}; st.kx = {};
        for (const pid of Object.keys(body.dir)) { st.dir[pid] = { e: body.dir[pid].e, s: body.dir[pid].s }; if (body.root === me) st.kx[pid] = body.dir[pid].kx; }
        st.root = body.root; st.cfgSeq = body.seq; st.cfgSha = rs; st.cfgBad = '';
        if (body.root === me) { try { const l = await open(body.l, me, keys.e, 'cfg.json|l'); st.links = (l && l.ps) || {}; } catch (e) { } }
        for (const x of Object.values(st.files)) if (x.bad) x.rs = '';                     // anahtarlar değişmiş olabilir: doğrulanamayan dosyalara yeniden bak
        applyDel();
        return true;
      }
      async function pushCfg() {
        const dir = {};
        for (const pid of Object.keys(st.dir)) dir[pid] = { e: st.dir[pid].e, s: st.dir[pid].s, kx: st.kx[pid] };
        const all = st.cfg.people.filter(p => p.active !== false && st.dir[p.id]).map(p => ({ id: p.id, e: st.dir[p.id].e }));
        const seq = Math.max(now(), (st.cfgSeq || 0) + 1);
        const body = {
          seq, at: now(), root: me, dir,
          c: await seal({ cfg: st.cfg, reopen: st.reopen || {}, del: st.del || {}, tok: st.tok || '' }, all.concat([{ id: me, e: keys.pe }]), 'cfg.json|c'),
          l: await seal({ ps: st.links }, [{ id: me, e: keys.pe }], 'cfg.json|l'),
        };
        const r = await cl.put('cfg.json', await signFile('cfg.json', me, body, keys.s), st.tree['cfg.json']);
        if (r.conflict) { st.etag = ''; throw fail('busy'); }
        st.cfgSeq = seq; st.cfgSha = r.sha; st.cfgBad = ''; st.tree['cfg.json'] = r.sha; st.etag = ''; st.delSha = r.sha; st.delFix = 0;
      }
      async function listTree() {
        const t = await cl.tree(st.etag);
        if (t) { st.tree = t.map; st.etag = t.etag; }
        if (conn.br !== acct.br) { acct.br = conn.br; saveAcct(acct); }
      }
      async function refreshCfg() {
        const cs = st.tree['cfg.json'], heal = () => amRoot() && st.cfgSeq ? pushCfg() : null;
        if (!cs) { if (!(await heal()) && !st.cfg) throw fail('nocfg'); return; }        // silinmişse kurucu yeniden yükler
        // delSha farklıysa bu ayar dosyasını uygulamanın eski sürümü okumuş, silme yönergelerini görmemiştir: yeniden okunur
        if (cs === st.cfgSha && st.delSha === cs) return;
        if (cs === st.cfgBad) { await heal(); return; }
        if (!(await pullCfg())) { await heal(); if (!st.cfg) throw fail('cfg'); }
      }
      /* Kurucu erişim anahtarını yenilediyse yenisi ayarlarla birlikte (şifreli) gelir; çalışıyorsa bu cihaz da ona geçer. */
      async function adoptToken() {
        if (!st.tok || st.tok === conn.t) return;
        try { await client(Object.assign({}, conn, { t: st.tok }), fetchFn, gap).info(); } catch (e) { return; }
        conn.t = st.tok; sec.t = st.tok; await saveSecrets();
        acct.tf = fpS(sec.t); saveAcct(acct);
      }

      /* ---- Başkalarının dosyaları ---- */
      async function pullFile(path, y, pid) {
        const text = await cl.get(path); if (text == null) return;
        const rs = await blobSha(text), cur = st.files[path] || { by: pid, year: y, a: null, b: null };
        cur.rs = rs; st.files[path] = cur;
        const d = st.dir[pid]; if (!d) { cur.bad = 1; return; }
        let body;
        try { const f = JSON.parse(text); if (f.p !== pid || !(await verify(path, pid, f.b, f.s, d.s))) throw 0; body = JSON.parse(f.b); } catch (e) { cur.bad = 1; return; }
        if (cur.seq && cur.sk === d.s && body.seq < cur.seq) { cur.bad = 1; return; }      // eski sürüm geri konmuş: elimdeki kalır
        const dec = async (env, slot) => {
          try { const o = env ? await open(env, me, keys.e, path + '|' + slot) : null; return o ? Object.assign(o, { recs: (o.recs || []).filter(r => basicOk(r, pid)) }) : null; } catch (e) { return null; }
        };
        st.files[path] = { by: pid, year: y, rs, seq: body.seq, sk: d.s, a: await dec(body.a, 'a'), b: await dec(body.b, 'b') };
      }
      async function pullHand(path, pid) {
        const text = await cl.get(path); if (text == null) return;
        const rs = await blobSha(text), cur = st.hand[pid] || { recs: [] };
        cur.rs = rs; st.hand[pid] = cur;
        const rp = st.dir[st.root]; if (!rp) return;
        try {
          const f = JSON.parse(text); if (f.p !== st.root || !(await verify(path, st.root, f.b, f.s, rp.s))) return;
          const body = JSON.parse(f.b); if (cur.seq && body.seq < cur.seq) return;
          const e = await open(body.e, me, keys.e, path + '|e'); if (!e) return;
          const recs = (e.recs || []).filter(r => basicOk(r, pid));
          // kurucunun bu cihazda henüz yazılmamış bir devri varsa (pend) depodakiyle birleştirilir
          st.hand[pid] = cur.pend ? { rs, seq: body.seq, aud: body.e.aud, recs: mergeRecs(recs, cur.recs), pend: 1 } : { rs, seq: body.seq, aud: body.e.aud, recs };
        } catch (err) { }
      }
      /* Kurucunun bana devrettiği kayıtlar (veri dosyasından gelenler / bağlantım yenilendiyse eski kayıtlarım) benim kaydım olur. */
      function adoptHand() {
        const h = st.hand[me]; if (!h || amRoot()) return;
        for (const r of (h.recs || [])) { if (gone(r)) continue; const l = mn.recs[r.k]; if (!l || (r.at || 0) > (l.at || 0)) { mn.recs[r.k] = C.clone(r); mn.dirty[r.k] = 1; } }
      }
      /* Kurucu: devir dosyasını yazar; kayıt kalmadıysa dosyayı siler. */
      async function writeHand(pid, recs) {
        const path = 'h/' + pid + '.json', cur = st.hand[pid] || {};
        if (!recs.length) {
          if (st.tree[path]) { const r = await cl.del(path, st.tree[path]); if (r.conflict) { st.etag = ''; throw fail('busy'); } delete st.tree[path]; st.etag = ''; }
          delete st.hand[pid]; return;
        }
        const A = aud(pid, false);
        const body = { seq: Math.max(now(), (cur.seq || 0) + 1), at: now(), e: Object.assign({ aud: audHash(A) }, await seal({ recs }, A, path + '|e')) };
        const r = await cl.put(path, await signFile(path, me, body, keys.s), st.tree[path]);
        if (r.conflict) { st.etag = ''; throw fail('busy'); }
        st.tree[path] = r.sha; st.etag = ''; st.hand[pid] = { rs: r.sha, seq: body.seq, aud: body.e.aud, recs };
      }
      /* Kurucu: sahibi tarafından alınmış devirleri kaldırır; bekleyen, silinmiş ya da alıcısı değişmiş devir dosyalarını yeniden yazar. */
      async function cleanHand() {
        for (const pid of Object.keys(st.hand)) {
          if (pid === me) { delete st.hand[pid]; continue; }
          const h = st.hand[pid], d = st.dir[pid], path = 'h/' + pid + '.json';
          const left = (h.recs || []).filter(r => {
            if (gone(r)) return false;                                                            // silinen değerlendirme devredilmez
            const f = st.files[pathOf(r.year, pid)]; if (!f || !d || f.sk !== d.s) return true;   // yalnızca kişinin GÜNCEL anahtarıyla imzaladığı dosya sayılır
            for (const part of [f.a, f.b]) if (part) for (const x of part.recs) if (x.k === r.k && (x.at || 0) >= (r.at || 0)) return false;
            return true;
          });
          if (h.pend || left.length !== (h.recs || []).length || !st.tree[path] || h.aud !== audHash(aud(pid, false))) await writeHand(pid, left);
        }
      }
      function queueHand(pid, recs) {
        const cur = st.hand[pid] || {};
        st.hand[pid] = Object.assign({}, cur, { recs: mergeRecs(cur.recs, recs), pend: 1 });
      }
      /* Depo o an meşgulse devir dosyaları beklemede kalır (pend); bir sonraki eşitlemede yazılır. */
      const tryClean = async () => { try { await cleanHand(); } catch (e) { if (e.code !== 'busy') throw e; } };

      /* ---- Paylaşılan değerlendirmeler ---- */
      const shareAud = pid => [pid, st.root].filter(id => st.dir[id]).map(id => ({ id, e: st.dir[id].e }));
      async function pullShare(path, pid) {
        const text = await cl.get(path); if (text == null) return;
        const rs = await blobSha(text), cur = st.shr[path] || {};
        const rp = st.dir[st.root]; if (!rp) return;
        try {
          const f = JSON.parse(text); if (f.p !== st.root || !(await verify(path, st.root, f.b, f.s, rp.s))) throw 0;
          const body = JSON.parse(f.b); if (cur.seq && body.seq < cur.seq) throw 0;          // eski sürüm geri konmuş
          const e = await open(body.e, me, keys.e, path + '|e'), r = e && e.rec;
          if (!r || !basicOk(r, st.root) || r.type !== 'down' || r.about !== pid) throw 0;
          st.shr[path] = { pid, rs, seq: body.seq, aud: body.e.aud, rec: r, at: e.at };
        } catch (err) { st.shr[path] = Object.assign({ pid }, cur, { rs }, amRoot() && cur.rec ? { pend: 1 } : {}); }     // bozuksa elimdeki kalır; kurucu doğrusunu yeniden yazar
      }
      /* Kurucu: bekleyen paylaşımı yazar ya da kaldırır. true: çakışma, yeniden dene. */
      async function writeShare(path) {
        const x = st.shr[path], cur = st.tree[path];
        if (!x.rec || gone(x.rec)) {                                                        // geri alındı ya da değerlendirme silindi
          if (cur) { const r = await cl.del(path, cur); if (r.conflict) return true; delete st.tree[path]; st.etag = ''; }
          delete st.shr[path]; return false;
        }
        const A = shareAud(x.pid); if (A.length < 2) return false;                          // kişinin henüz bağlantısı yok: beklemede kalır
        const body = { seq: Math.max(now(), (x.seq || 0) + 1), at: now(), e: Object.assign({ aud: audHash(A) }, await seal({ rec: x.rec, at: x.at }, A, path + '|e')) };
        const r = await cl.put(path, await signFile(path, me, body, keys.s), cur);
        if (r.conflict) return true;
        st.tree[path] = r.sha; st.etag = '';
        st.shr[path] = { pid: x.pid, rs: r.sha, seq: body.seq, aud: body.e.aud, rec: x.rec, at: x.at };
        return false;
      }
      const shareDue = x => x.pend || (!!x.rec && (gone(x.rec) || (shareAud(x.pid).length === 2 && x.aud !== audHash(shareAud(x.pid)))));      // bağlantısı yenilenen kişi için yeniden şifrele

      /* ---- Kendi dosyalarım ---- */
      /* Depodaki dosyamda hangi kayıtların durduğunun özeti (up.h). "gönderilecek" işareti bir hata yüzünden konmamış olsa bile
         cihazdaki kayıtlar depodakinden farklıysa dosya yeniden gönderilir. Eski sürümden kalan cihazlarda özet yoktur: güncellemeden
         sonraki ilk eşitlemede kendi dosyası bir kez yeniden yazılır, yalnız cihazda kalmış cevaplar da böylece gider. */
      const recHash = recs => C.sha256(canon(recs.slice().sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0)));
      function needUpload(y) {
        const recs = Object.values(mn.recs).filter(r => yKey(r.year) === y); if (!recs.length) return false;
        if (recs.some(r => mn.dirty[r.k])) return true;
        const up = mn.up[y]; if (!up) return true;
        if (up.a !== audHash(aud(me, true)) || up.b !== audHash(aud(me, false))) return true;      // alıcılar değişmiş: yeniden şifrele
        return up.h !== recHash(recs);
      }
      /* Güncellemeden sonraki ilk birleştirme: aynı form bu arada başka cihazda yeniden açılıp birkaç şık işaretlendiyse, yalnız bu
         cihazda kalmış cevaplar silinmesin; yeni sürümde boş olanlar eskisinden tamamlanır. Eklenecek bir şey yoksa null döner. */
      function fill(newer, older) {
        if (newer.type === 'sub') return null;
        const r = C.clone(newer); let n = 0;
        r.ans = r.ans || {}; r.notes = r.notes || {};
        for (const [q, a] of Object.entries(older.ans || {})) {
          if (r.ans[q] === undefined) { r.ans[q] = C.clone(a); n++; }
          else if (a && typeof a === 'object' && typeof r.ans[q] === 'object') for (const m of Object.keys(a)) if (!r.ans[q][m]) { r.ans[q][m] = a[m]; n++; }
        }
        for (const [key, v] of Object.entries(older.notes || {})) if (v && !r.notes[key]) { r.notes[key] = v; n++; }
        if (r.kanaat == null && older.kanaat != null) { r.kanaat = older.kanaat; n++; }
        if (!n) return null;
        r.at = Math.max(now(), (newer.at || 0) + 1);
        return r;
      }
      async function buildMine(y) {
        const path = pathOf(y, me), recs = Object.values(mn.recs).filter(r => yKey(r.year) === y), sent = {};
        for (const r of recs) { if (mn.dirty[r.k]) C.prune(st.cfg, r); sent[r.k] = r.at; }
        const h = recHash(recs), sub = recs.find(r => r.type === 'sub'), A = aud(me, true), B = aud(me, false), up = mn.up[y] || {};
        const body = {
          seq: Math.max(now(), (up.seq || 0) + 1), at: now(), y,
          a: Object.assign({ aud: audHash(A) }, await seal({ recs: recs.filter(r => r.type === 'self'), signedAt: sub && sub.sig ? (sub.signedAt || sub.at || 1) : 0 }, A, path + '|a')),
          b: Object.assign({ aud: audHash(B) }, await seal({ recs: recs.filter(r => r.type !== 'self') }, B, path + '|b')),
        };
        return { path, body, sent, h, text: await signFile(path, me, body, keys.s) };
      }
      /* Depodaki kendi dosyamı (başka cihazımdan yazılmış olabilir) elimdekiyle birleştirir. true: depodaki geçersiz, kendi kopyam yeniden yüklenmeli. */
      async function pullMine(y, rejected) {
        const path = pathOf(y, me), text = await cl.get(path); if (text == null) return true;
        const rs = await blobSha(text), up = mn.up[y] || {};
        let body, a, b;
        try {
          const f = JSON.parse(text); if (f.p !== me || !(await verify(path, me, f.b, f.s, keys.ps))) throw 0;
          body = JSON.parse(f.b); if (up.seq && body.seq < up.seq) throw 0;
          a = await open(body.a, me, keys.e, path + '|a'); b = await open(body.b, me, keys.e, path + '|b'); if (!a || !b) throw 0;
        } catch (e) { return true; }
        const remote = {}; let stale = false;
        for (const r of [].concat(a.recs || [], b.recs || [])) if (basicOk(r, me)) { if (gone(r)) stale = true; else remote[r.k] = r; }
        // Depodaki dosyamda silinmiş bir değerlendirme duruyorsa (stale) dosya onsuz yeniden yazılır; temizse yazmaya gerek kalmaz.
        if (stale) mn.stale[y] = 1; else { delete mn.stale[y]; delete mn.force[y]; }
        const sk = C.key(y, 'sub', me), rsub = remote[sk], lsub = mn.recs[sk];
        // Başka cihazımda imza atılmış ve bu cihaz bunu bilmiyorduysa, buradaki gönderilmemiş değişiklikler geçersizdir (sunucudaki kuralın aynısı).
        const lockNew = !!(rsub && rsub.sig && !(lsub && lsub.sig) && (!lsub || (rsub.at || 0) > (lsub.at || 0)) && !(reTs(y, me) >= (rsub.signedAt || rsub.at || 1)));
        const h = recHash(Object.values(remote)), old = !up.h;      // old: güncellemeden sonraki ilk birleştirme (bkz. fill)
        for (const k of Object.keys(remote)) {
          const r = remote[k], l = mn.recs[k];
          if (old && l && !lockNew && (l.at || 0) !== (r.at || 0)) {
            const m = (r.at || 0) > (l.at || 0) ? fill(r, l) : fill(l, r);
            if (m) { mn.recs[k] = m; mn.dirty[k] = 1; continue; }
          }
          if (!l || (r.at || 0) > (l.at || 0)) { mn.recs[k] = r; delete mn.dirty[k]; }
          else if ((l.at || 0) > (r.at || 0)) { if (lockNew && r.type !== 'sub') { rejected.push(k); mn.recs[k] = r; delete mn.dirty[k]; } else mn.dirty[k] = 1; }
        }
        for (const k of Object.keys(mn.recs)) {
          const l = mn.recs[k]; if (yKey(l.year) !== y || remote[k]) continue;
          if (lockNew && l.type !== 'sub') { rejected.push(k); delete mn.recs[k]; delete mn.dirty[k]; } else mn.dirty[k] = 1;
        }
        mn.up[y] = { sha: rs, seq: body.seq, a: body.a.aud, b: body.b.aud, h };
        return false;
      }
      /* Bölüm müdürü imzamı kaldırdıysa formlarım yeniden açılır. Yönerge, kaldırılan imzanın zamanını taşır. */
      function applyReopen() {
        for (const key of Object.keys(st.reopen || {})) {
          const i = key.lastIndexOf('|'); if (key.slice(i + 1) !== me) continue;
          const sub = Object.values(mn.recs).find(r => r.type === 'sub' && yKey(r.year) === key.slice(0, i));
          if (sub && sub.sig && (sub.signedAt || sub.at || 1) <= st.reopen[key]) { mn.recs[sub.k] = Object.assign({}, sub, { sig: '', signedAt: 0, at: now() }); mn.dirty[sub.k] = 1; }
        }
      }
      /* Bölüm müdürünün sildiği değerlendirmeler cihazdaki kayıtlarımdan çıkar; depodaki dosyam da bir sonraki gönderimde onlarsız
         yeniden yazılır (mn.force). Kaç kayıt çıkarıldığını döndürür. */
      function applyDel() {
        let n = 0;
        for (const k of Object.keys(mn.recs)) {
          const r = mn.recs[k]; if (!gone(r)) continue;
          delete mn.recs[k]; delete mn.dirty[k]; mn.force[yKey(r.year)] = 1; n++;
        }
        return n;
      }

      /* ---- Maaş planı (yalnızca kurucu) ----
         m/maas.json yalnızca kurucunun açık anahtarına şifrelenir ve onun imzasını taşır: diğer yöneticiler dahil hiç kimse açamaz.
         Cihazlar arasında birleştirme maas.js › merge ile (satır bazında en yeni olan kalır). true: çakışma, yeniden dene. */
      async function syncPay() {
        if (!opt.payMerge || !amRoot()) return false;
        const sha = st.tree[PAY_PATH];
        if (sha && sha !== pay.sha) {
          const text = await cl.get(PAY_PATH);
          if (text != null) {
            let remote = null, seq = 0;
            try {
              const f = JSON.parse(text); if (f.p !== me || !(await verify(PAY_PATH, me, f.b, f.s, keys.ps))) throw 0;
              const body = JSON.parse(f.b); if (pay.seq && body.seq < pay.seq) throw 0;          // eski sürüm geri konmuş
              remote = await open(body.e, me, keys.e, PAY_PATH + '|e'); seq = body.seq;
            } catch (e) { remote = null; }
            if (remote) {
              const merged = opt.payMerge(remote, pay.d), was = canon(pay.d);
              pay.dirty = canon(merged) === canon(opt.payMerge(remote, null)) ? 0 : 1;
              pay.d = merged; pay.seq = seq;
              if (canon(merged) !== was) payN++;
            } else if (pay.d) pay.dirty = 1;                                                     // bozulmuş: elimdeki yeniden yüklenir
            pay.sha = sha;
          }
        } else if (!sha && pay.sha && pay.d) pay.dirty = 1;                                      // depodan silinmiş
        if (!pay.dirty || !pay.d) return false;
        const sent = payN, body = { seq: Math.max(now(), pay.seq + 1), at: now(), e: await seal(pay.d, [{ id: me, e: keys.pe }], PAY_PATH + '|e') };
        const r = await cl.put(PAY_PATH, await signFile(PAY_PATH, me, body, keys.s), sha);
        if (r.conflict) return true;
        st.tree[PAY_PATH] = r.sha; st.etag = ''; pay.sha = r.sha; pay.seq = body.seq;
        if (payN === sent) pay.dirty = 0;
        return false;
      }
      function payPut(data) {
        if (!opt.payMerge || !amRoot()) return;
        pay.d = opt.payMerge(pay.d, data); pay.dirty = 1; payN++;
        savePay().catch(() => { });
      }

      /* ---- Eşitleme ---- */
      async function syncIn(changes) {
        const rejected = putLocal(changes);
        try {
          for (let attempt = 0; ; attempt++) {
            await listTree();
            await refreshCfg();
            const my = person(me); if (!my || my.active === false) throw fail('gone', MSG.closed);
            await adoptToken();
            // 1) başkalarının dosyaları: yalnızca değişenler indirilir
            const jobs = [];
            for (const path of Object.keys(st.tree)) {
              let m = FILE_RE.exec(path);
              if (m) { if (m[2] !== me && wanted(m[2]) && !(st.files[path] && st.files[path].rs === st.tree[path])) jobs.push(() => pullFile(path, m[1], m[2])); continue; }
              m = HAND_RE.exec(path);
              if (m && (m[1] === me || amAdmin()) && !(st.hand[m[1]] && st.hand[m[1]].rs === st.tree[path])) { const pid = m[1]; jobs.push(() => pullHand(path, pid)); }
              m = SHARE_RE.exec(path);
              if (m && (amRoot() || m[2] === me) && !(st.shr[path] && (st.shr[path].pend || st.shr[path].rs === st.tree[path]))) { const pid = m[2]; jobs.push(() => pullShare(path, pid)); }
            }
            await pool(jobs, 4);
            // paylaşımı kaldırılanlar cihazdan da silinir (kurucuda gönderilmeyi bekleyenler kalır)
            for (const path of Object.keys(st.shr)) { const x = st.shr[path]; if (!(amRoot() && x.pend) && (!st.tree[path] || (!amRoot() && x.pid !== me))) delete st.shr[path]; }
            for (const path of Object.keys(st.files)) if (!wanted(st.files[path].by)) delete st.files[path];     // görme yetkim kalkmışsa cihazdaki kopya da silinir
            if (!amRoot()) for (const pid of Object.keys(st.hand)) if (!st.tree['h/' + pid + '.json'] || (pid !== me && !amAdmin())) delete st.hand[pid];
            // 2) kendi dosyalarım
            const ys = new Set(Object.values(mn.recs).map(r => yKey(r.year))), heal = {};
            for (const path of Object.keys(st.tree)) { const m = FILE_RE.exec(path); if (m && m[2] === me) ys.add(m[1]); }
            for (const y of ys) {
              const rs = st.tree[pathOf(y, me)], up = mn.up[y];
              if (rs && !(up && up.sha === rs)) { if (await pullMine(y, rejected)) heal[y] = 1; }
              else if (!rs && up) heal[y] = 1;                                                                    // depodan silinmiş
            }
            adoptHand(); applyReopen(); applyDel();
            for (const r of Object.values(mn.recs)) ys.add(yKey(r.year));
            for (const y of Object.keys(mn.force).concat(Object.keys(mn.stale))) ys.add(y);
            if (amRoot()) await tryClean();
            if (amRoot() && st.delFix) { try { await pushCfg(); } catch (e) { if (e.code !== 'busy') throw e; } }      // eksik kalan silme yönergeleri geri yazılır
            // 3) gönder
            let conflict = false;
            for (const y of ys) {
              // Değerlendirme silindiyse dosya onsuz yeniden yazılır; o yıl başka kaydım kalmadıysa depodaki dosya boşaltılır.
              // Silinmiş kaydı depodaki dosyama, uygulamanın eski sürümüyle açık kalmış başka bir cihazım geri koymuş olabilir (stale):
              // iki cihaz birbirinin yazdığını durmadan düzeltmesin diye bu temizlik en çok saatte bir yapılır (kayıt bu arada da
              // kimseye görünmez: yönerge ayar dosyasındadır).
              const has = hasRecs(y), file = !!st.tree[pathOf(y, me)];
              if (!has && !file) { delete mn.force[y]; delete mn.stale[y]; continue; }
              const force = !!mn.force[y] || (!!mn.stale[y] && !(now() - (mn.fixAt[y] || 0) < FIX_GAP));
              if (!(force || (has && (heal[y] || needUpload(y))))) continue;
              const f = await buildMine(y), r = await cl.put(f.path, f.text, st.tree[f.path]);
              if (r.conflict) { conflict = true; break; }
              st.tree[f.path] = r.sha; st.etag = ''; if (force) mn.fixAt[y] = now();
              delete mn.force[y]; delete mn.stale[y];
              mn.up[y] = { sha: r.sha, seq: f.body.seq, a: f.body.a.aud, b: f.body.b.aud, h: f.h };
              for (const k of Object.keys(f.sent)) if (mn.recs[k] && mn.recs[k].at === f.sent[k]) delete mn.dirty[k];
            }
            if (!conflict && amRoot()) for (const path of Object.keys(st.shr)) {               // paylaşımlar (yalnızca kurucu)
              if (shareDue(st.shr[path]) && await writeShare(path)) { conflict = true; break; }
            }
            if (!conflict && await syncPay()) conflict = true;                                  // maaş planı (yalnızca kurucu)
            if (!conflict) break;
            if (attempt >= 4) throw fail('busy');
            st.etag = ''; await sleep(gap ? 250 + Math.random() * 700 * (attempt + 1) : 0);
          }
          st.syncAt = now();
        } finally { await saveAll().catch(() => { }); }
        return Object.assign({ ok: 1, rejected, now: now() }, view());
      }
      const sync = changes => lock(() => syncIn(changes));

      /* ---- Kurucu (bölüm müdürü) işlemleri ---- */
      const op = fn => lock(async () => { try { return await fn(); } finally { await saveAll().catch(() => { }); } });
      const needRoot = () => { if (!amRoot()) throw fail('root'); };
      const refresh = async () => { await listTree(); await refreshCfg(); };
      function setCfg(c) {
        st.cfg = { settings: c.settings, departments: c.departments || [], roles: c.roles, forms: C.normForms(c.forms), people: c.people.map(plainP) };
        for (const pid of Object.keys(st.dir)) if (!st.cfg.people.some(p => p.id === pid)) { delete st.dir[pid]; delete st.kx[pid]; delete st.links[pid]; }
      }
      function checkCfg(c, notAdminMsg) {
        if (!c || !Array.isArray(c.people) || !Array.isArray(c.roles) || !c.forms || !c.settings) throw fail('arg', 'Geçersiz yapılandırma.');
        const mine = c.people.find(x => x.id === me), myRole = mine && c.roles.find(r => r.id === mine.roleId);
        if (!mine || mine.active === false || !myRole || !myRole.admin) throw fail('arg', notAdminMsg || 'Kendi yönetici yetkinizi kaldıramazsınız.');
        for (const p of c.people) if (!ID_OK.test(String(p.id))) throw fail('arg', 'Geçersiz personel kimliği: ' + p.id);
      }
      /* o.reopen: ayarla birlikte imzası kaldırılacak kişiler (o.year yılı). Yeni formlar eklendiğinde, formlarını imzalamış kişiler
         eksik kalanı doldurabilsin diye; ayar ve yönergeler tek yazmayla gider. */
      const saveConfig = (c, o) => op(async () => {
        needRoot();
        const re = o && Array.isArray(o.reopen) ? o.reopen : null;
        if (re) await syncIn([]); else await refresh();                                  // imzaların en güncel hâli bilinsin
        checkCfg(c);
        const was = Object.assign({}, st.reopen);
        setCfg(C.clone(c));
        for (const pid of (re || [])) {
          if (pid === me) continue;
          const s = rawRec(pid, C.key(o.year, 'sub', pid)), key = yKey(o.year) + '|' + pid;
          if (s && s.sig && !(st.reopen[key] >= (s.signedAt || s.at || 1))) st.reopen[key] = s.signedAt || s.at || 1;
        }
        try { await pushCfg(); } catch (e) { st.reopen = was; throw e; }
        if (!re) return { ok: 1, cfg: cfgView() };
        if (re.includes(me)) {
          const k = C.key(o.year, 'sub', me), s = mn.recs[k];
          if (s && s.sig) { mn.recs[k] = Object.assign({}, s, { sig: '', signedAt: 0, at: now() }); mn.dirty[k] = 1; try { await syncIn([]); } catch (e) { } }
        }
        const v = view();
        return { ok: 1, cfg: cfgView(), recs: v.recs, signs: v.signs };
      });
      /* İmzayı kaldır / formları yeniden aç. */
      const reopen = (pid, year) => op(async () => {
        needRoot(); await refresh();
        const k = C.key(year, 'sub', pid);
        if (pid === me) {
          const s = mn.recs[k];
          if (s && s.sig) { mn.recs[k] = Object.assign({}, s, { sig: '', signedAt: 0, at: now() }); mn.dirty[k] = 1; await syncIn([]); }
        } else {
          const s = rawRec(pid, k), key = yKey(year) + '|' + pid;
          if (s && s.sig && !(st.reopen[key] >= (s.signedAt || s.at || 1))) { st.reopen[key] = s.signedAt || s.at || 1; await pushCfg(); }
        }
        const v = view();
        return { ok: 1, recs: v.recs, signs: v.signs };
      });
      /* Değerlendirmeyi sil (deneme kayıtları, yanlış kişi adına doldurulan form…). Silme, ayar dosyasına kurucunun imzasıyla bir
         yönerge olarak yazılır: kaydı görebilen herkesin cihazı onu hemen yok sayar, sahibinin cihazı da ilk eşitlemesinde kendi
         dosyasından çıkarır (sahibi hiç giriş yapmamışsa devir dosyasından kaldırılır). Yönerge silinen sürümün zamanını taşır; kişi
         formu sonradan yeniden doldurursa yeni kayıt geçerlidir. Değerlendirmeyi yapan kişi imzaladıysa imzası da kalkar. */
      const delRec = k => op(async () => {
        needRoot(); await syncIn([]);                                                    // önce en güncel sürümleri al
        const r = typeof k === 'string' ? anyRec(k) : null;
        if (r && r.type !== 'sub' && !gone(r)) {
          const sk = C.key(r.year, 'sub', r.by), rk = yKey(r.year) + '|' + r.by, was = { del: st.del[k], re: st.reopen[rk] };
          const back = (o, key, v) => { if (v == null) delete o[key]; else o[key] = v; };
          st.del[k] = Math.max(1, r.at || 0, delTs(k));
          const mySub = r.by === me ? mn.recs[sk] : null, sub = r.by === me ? null : rawRec(r.by, sk);
          if (sub && sub.sig && !(st.reopen[rk] >= (sub.signedAt || sub.at || 1))) st.reopen[rk] = sub.signedAt || sub.at || 1;
          try { await pushCfg(); } catch (e) { back(st.del, k, was.del); back(st.reopen, rk, was.re); throw e; }
          if (mySub && mySub.sig) { mn.recs[sk] = Object.assign({}, mySub, { sig: '', signedAt: 0, at: now() }); mn.dirty[sk] = 1; }
          applyDel();
          try { await syncIn([]); } catch (e) { }                                        // kalanlar (kendi dosyam, devir dosyaları) sonraki eşitlemede tamamlanır
        }
        const v = view();
        return { ok: 1, recs: v.recs, signs: v.signs };
      });
      /* Kurucu: bir kişi için yaptığı değerlendirmeyi (şu anki hâliyle) o kişiye açar ya da geri alır.
         Bu cihaza hemen yazılır; depoya sıradaki eşitlemede gider (internet yokken de çalışır). */
      const share = (pid, year, on) => op(async () => {
        needRoot();
        const path = 's/' + yKey(year) + '/' + pid + '.json', r = mn.recs[C.key(year, 'down', me, pid)];
        if (on && (!r || gone(r))) throw fail('arg', 'Önce bu kişiyi değerlendirin.');
        st.shr[path] = Object.assign({}, st.shr[path], { pid, rec: on ? C.clone(r) : null, at: now(), pend: 1 });
        return { ok: 1, shares: view().shares };
      });
      async function newKeys(pid) {
        const K = await genKeys(), ps = b64u(rndBytes(32));
        st.dir[pid] = K.pub; st.kx[pid] = await kxSeal(ps, K.prv); st.links[pid] = ps;
      }
      /* Kişisel bağlantı: yoksa üretir, varsa aynısını gösterir. renew: yeni anahtar üretir, eski bağlantı geçersiz olur
         (kişinin bilinen kayıtları yeni anahtarına devredilir). */
      const link = (pid, o) => op(async () => {
        needRoot(); await refresh(); o = o || {};
        const p = person(pid); if (!p) throw fail('arg', 'Kişi bulunamadı. Önce değişiklikleri kaydedin.');
        if (o.renew && pid === me) throw fail('arg', 'Kendi bağlantınız yenilenemez.');
        let made = false;
        if (pid !== me && (!st.dir[pid] || !st.links[pid] || o.renew)) {
          const old = o.renew ? knownRecs(pid) : [];
          await newKeys(pid); await pushCfg(); made = true;
          if (old.length) queueHand(pid, old);
          await tryClean();
        }
        return { ok: 1, made, name: p.name, link: mkLink(o.base, conn, pid, pid === me ? sec.ps : st.links[pid], acct.fp), cfg: cfgView() };
      });
      const links = o => op(async () => {
        needRoot(); await refresh(); o = o || {};
        const list = [];
        for (const p of st.cfg.people) { if (p.active === false || p.id === me || (st.dir[p.id] && st.links[p.id])) continue; await newKeys(p.id); list.push(p); }
        if (list.length) { await pushCfg(); await tryClean(); }
        return { ok: 1, list: list.map(p => ({ id: p.id, name: p.name, link: mkLink(o.base, conn, p.id, st.links[p.id], acct.fp) })), cfg: cfgView() };
      });
      const myLink = base => mkLink(base, conn, me, sec.ps, acct.fp);
      /* Sunucudaki "veri dosyasını indir" ile aynı biçim (PIN'ler hariç). */
      function exportDb() {
        const recs = {}; view().recs.forEach(r => { recs[r.k] = r; });
        return C.clone({ v: 1, settings: st.cfg.settings, departments: st.cfg.departments, roles: st.cfg.roles, people: st.cfg.people.map(plainP), forms: st.cfg.forms, recs });
      }
      /* Veri dosyasındaki kayıtlar: benimkiler doğrudan, başkalarınınkiler devir yoluyla (sahibi ilk eşitlemede devralır). */
      function loadRecs(recs) {
        const by = {};
        for (const r of Object.values(recs || {})) {
          if (!r || !r.by || gone(r)) continue;                                           // silinmiş değerlendirme eski bir dosyadan geri gelmez
          if (r.by === me) { if (basicOk(r, me)) { const l = mn.recs[r.k]; if (!l || (r.at || 0) > (l.at || 0)) { mn.recs[r.k] = r; mn.dirty[r.k] = 1; } } continue; }
          if (!person(r.by) || !basicOk(r, r.by)) continue;
          const o = rawRec(r.by, r.k); if (o && (o.at || 0) >= (r.at || 0)) continue;
          (by[r.by] = by[r.by] || []).push(r);
        }
        for (const pid of Object.keys(by)) queueHand(pid, by[pid]);
      }
      const importDb = db => op(async () => {
        needRoot(); await refresh();
        if (!db || !Array.isArray(db.people) || !db.forms || !db.recs || !Array.isArray(db.roles)) throw fail('arg', 'Dosya geçerli bir veri dosyası değil.');
        const n = C.clone(db);
        checkCfg(n, 'Bu dosyada hesabınız yönetici olarak bulunmuyor; içe aktarılmadı.');
        setCfg(n); await pushCfg();
        loadRecs(n.recs);
        await syncIn([]);
        const v = view();
        return { ok: 1, cfg: v.cfg, recs: v.recs, signs: v.signs };
      });
      async function changePin(oldPin, pin) {
        const blob = storage.get('pd_ghk_' + acct.id);
        try { await decJson(await pinKey(oldPin, unb64u(blob.salt), blob.it), blob); } catch (e) { return { err: 'Mevcut PIN hatalı.' }; }
        if (!PIN_OK.test(String(pin || ''))) return { err: MSG.pinfmt };
        await saveSecrets(pin);
        return { ok: 1 };
      }
      /* Erişim anahtarını yenile: yenisi ayarlara (şifreli) yazılır; diğer cihazlar eski anahtar çalışırken yenisine kendiliğinden geçer. */
      const setToken = tok => op(async () => {
        needRoot(); tok = String(tok || '').trim(); if (!tok) throw fail('arg', 'Erişim anahtarı boş.');
        const old = conn.t, oldTok = st.tok;
        try {
          conn.t = tok; st.etag = '';
          if (!(await cl.info()).private) throw fail('pub');
          await listTree();
          if (!st.tree['cfg.json']) throw fail('repo');
          await refreshCfg(); st.tok = tok; await pushCfg();
        } catch (e) { conn.t = old; st.tok = oldTok; st.etag = ''; throw e; }
        sec.t = tok; await saveSecrets();
        acct.tf = fpS(tok); saveAcct(acct);
        return { ok: 1 };
      });
      /* İlk kurulum: ayar dosyasını yazar; veri dosyasından gelen kayıtları yerleştirir. */
      const bootstrap = (db, pub, ps) => op(async () => {
        await listTree();
        st.root = me; st.dir[me] = pub; st.kx[me] = await kxSeal(ps, sec.k); st.links[me] = ps;
        checkCfg(db); setCfg(db); await pushCfg();
        loadRecs(db.recs);
        try { await syncIn([]); } catch (e) { }           // kalan adımlar sonraki eşitlemede tamamlanır
      });

      return {
        acct, view, put, sync, saveConfig, reopen, delRec, share, link, links, myLink, exportDb, importDb, changePin, setToken,
        dirty: () => Object.keys(mn.dirty), ready: () => !!st.cfg && !!person(me),
        payPut, payGet: () => amRoot() && pay.d ? C.clone(pay.d) : null, payDirty: () => !!pay.dirty && amRoot(), payVer: () => payN,
        _init: init, _saveSecrets: saveSecrets, _bootstrap: bootstrap, _inited: () => !!st.cfgSeq,
      };
    }

    /* Depoyu ve erişim anahtarını sına (kurulum sihirbazı). */
    async function probe(o) {
      if (!subtle) throw fail('crypto');
      const conn = mkConn(o); if (!conn.o || !conn.r || !conn.t) throw fail('arg', 'Depo adresi ve erişim anahtarı gerekli.');
      const cl = client(conn, fetchFn, gap), i = await cl.info(); conn.br = i.branch;
      const t = await cl.tree('');
      return { ok: 1, private: i.private, branch: i.branch, inited: !!t.map['cfg.json'], empty: !Object.keys(t.map).length };
    }
    const orgOf = s => ({ company: s.company || '', appTitle: s.appTitle || '', year: s.year });
    /* İlk kurulum (bölüm müdürü): { owner, repo, token, db, adminId, pin } */
    async function setup(o) {
      if (!PIN_OK.test(String(o.pin || ''))) throw fail('arg', MSG.pinfmt);
      const pr = await probe(o);
      if (!pr.private) throw fail('pub');
      if (pr.inited) throw fail('inited');
      const conn = mkConn(o), db = C.clone(o.db), admin = (db.people || []).find(p => p.id === o.adminId);
      if (!admin || admin.active === false || !((db.roles || []).find(r => r.id === admin.roleId) || {}).admin) throw fail('arg', 'Kurulum yalnızca bölüm müdürü tarafından yapılabilir.');
      const K = await genKeys(), ps = b64u(rndBytes(32)), id = acctId(conn.api, conn.o, conn.r, admin.id);
      const acct = { id, o: conn.o, r: conn.r, br: pr.branch, api: conn.api, pid: admin.id, fp: await fpOf(K.pub.s), sf: fpS(ps), tf: fpS(conn.t), name: admin.name, title: admin.title || '', org: orgOf(db.settings || {}) };
      const ses = session(acct, { t: conn.t, ps, k: K.prv }, null);
      await ses._init(true);
      await ses._saveSecrets(o.pin); saveAcct(acct); storage.del('pd_ghf_' + id);
      try { await ses._bootstrap(db, K.pub, ps); } catch (e) { if (!ses._inited()) forget(id); throw e; }
      storage.set('pd_gh_logo_' + id, (db.settings || {}).logo || '');
      return ses;
    }
    /* Kişisel bağlantıyı doğrula: kimin bağlantısı olduğunu döndürür (PIN sorulmadan önce gösterilir). */
    async function peek(l) {
      if (!subtle) throw fail('crypto');
      if (!l) throw fail('link');
      const conn = mkConn({ o: l.o, r: l.r, br: l.b, api: l.a, t: l.t }), cl = client(conn, fetchFn, gap);
      const text = await cl.get('cfg.json'); if (text == null) throw fail('link');
      let f, body, rp;
      try { f = JSON.parse(text); body = JSON.parse(f.b); rp = body.dir[body.root].s; } catch (e) { throw fail('cfg'); }
      if (f.p !== body.root || await fpOf(rp) !== l.f || !(await verify('cfg.json', body.root, f.b, f.s, rp))) throw fail('cfg');
      const mine = body.dir[l.p]; if (!mine || !mine.kx) throw fail('gone', MSG.rekey);
      let prv; try { prv = await kxOpen(l.s, mine.kx); } catch (e) { throw fail('gone', MSG.rekey); }
      if (pubFromJwk(prv.e) !== mine.e || pubFromJwk(prv.s) !== mine.s) throw fail('gone', MSG.rekey);
      let plain = null; try { plain = await open(body.c, l.p, await impEprv(prv.e), 'cfg.json|c'); } catch (e) { throw fail('cfg'); }
      const p = plain && plain.cfg.people.find(x => x.id === l.p);
      if (!p || p.active === false) throw fail('gone', MSG.closed);
      return { name: p.name, title: p.title || '', org: orgOf(plain.cfg.settings), logo: plain.cfg.settings.logo || '', ctx: { l, prv } };
    }
    /* Bu cihaza kur: PIN belirlenir, sırlar PIN'le şifrelenip cihazda saklanır. */
    async function enroll(pv, pin) {
      if (!PIN_OK.test(String(pin || ''))) throw fail('arg', MSG.pinfmt);
      const l = pv.ctx.l, id = acctId(l.a, l.o, l.r, l.p);
      const acct = { id, o: l.o, r: l.r, br: l.b || 'main', api: l.a || '', pid: l.p, fp: l.f, sf: fpS(l.s), tf: fpS(l.t), name: pv.name, title: pv.title, org: pv.org };
      const ses = session(acct, { t: l.t, ps: l.s, k: pv.ctx.prv }, null);
      await ses._init(false);                 // aynı bağlantıyla yeniden kurulumda bu cihazdaki gönderilmemiş değişiklikler korunur
      await ses._saveSecrets(pin); saveAcct(acct); storage.del('pd_ghf_' + id);
      storage.set('pd_gh_logo_' + id, pv.logo || '');
      try { await ses.sync([]); } catch (e) { if (e.code === 'gone' || e.code === 'cfg' || e.code === 'nocfg') forget(id); throw e; }
      return ses;
    }
    async function login(id, pin) {
      if (!subtle) throw fail('crypto');
      const acct = accts().find(a => a.id === id), blob = storage.get('pd_ghk_' + id);
      if (!acct || !blob) throw fail('arg', 'Hesap bu cihazda bulunamadı. Kişisel bağlantınızı yeniden açın.');
      const fl = storage.get('pd_ghf_' + id) || { n: 0, until: 0 };
      if (now() < fl.until) throw fail('lock');
      let sec, pk;
      try { pk = await pinKey(pin, unb64u(blob.salt), blob.it); sec = await decJson(pk, blob); }
      catch (e) { if (++fl.n >= 5) { fl.n = 0; fl.until = now() + 5 * 60000; } storage.set('pd_ghf_' + id, fl); throw fail('pin'); }
      storage.del('pd_ghf_' + id);
      const ses = session(acct, sec, pk);
      await ses._init(false, unb64u(blob.salt), blob.it);
      if (!ses.ready()) { try { await ses.sync([]); } catch (e) { throw e.code === 'net' ? fail('net', MSG.first) : e; } }
      saveAcct(acct);
      return ses;
    }
    const accounts = () => accts().map(a => ({ id: a.id, pid: a.pid, name: a.name, title: a.title, org: a.org || {}, repo: a.o + '/' + a.r, logo: storage.get('pd_gh_logo_' + a.id) || '' }));
    /* Giriş ekranında görünen ad / kurum bilgisi (ayarlar değiştiyse) güncel kalsın. */
    function touchAcct(id, v) {
      const a = accts().find(x => x.id === id); if (!a || !v) return;
      const s = v.cfg.settings, org = orgOf(s);
      if (a.name !== v.me.name || a.title !== v.me.title || JSON.stringify(a.org) !== JSON.stringify(org)) { a.name = v.me.name; a.title = v.me.title; a.org = org; saveAcct(a); }
      if ((storage.get('pd_gh_logo_' + id) || '') !== (s.logo || '')) storage.set('pd_gh_logo_' + id, s.logo || '');
    }

    return { ok: !!subtle, accounts, parseLink, match, probe, setup, peek, enroll, login, forget, touchAcct };
  }

  return { device, parseRepo, MSG, _t: { seal, open, genKeys, signFile, verify, blobSha, b64u, unb64u, kxOpen } };
});

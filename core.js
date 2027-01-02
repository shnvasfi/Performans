/* Ortak çekirdek: yetki kuralları, puanlama, kayıt birleştirme.
   Hem sunucuda (server.js) hem de sunucusuz kullanımda tarayıcıda aynı kod çalışır. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PDCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  /* ---- SHA-256 (yalnızca ASCII girdi) ---- */
  function sha256(ascii) {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32);
    let i, j, result = '';
    const words = [], bitLen = ascii.length * 8;
    let hash = sha256.h = sha256.h || [];
    const k = sha256.k = sha256.k || [];
    let pc = k.length;
    const comp = {};
    for (let c = 2; pc < 64; c++) {
      if (!comp[c]) {
        for (i = 0; i < 313; i += c) comp[i] = c;
        hash[pc] = (Math.pow(c, .5) * maxWord) | 0;
        k[pc++] = (Math.pow(c, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) { j = ascii.charCodeAt(i); words[i >> 2] |= (j & 255) << ((3 - i) % 4) * 8; }
    words[words.length] = ((bitLen / maxWord) | 0);
    words[words.length] = (bitLen);
    for (j = 0; j < words.length;) {
      const w = words.slice(j, j += 16), old = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ ((~e) & hash[6])) + k[i] +
          (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; result += ((b < 16) ? 0 : '') + b.toString(16); }
    return result;
  }
  function rnd(n) {
    const a = new Uint8Array(n || 16);
    const c = (typeof globalThis !== 'undefined' && globalThis.crypto) || null;
    if (c && c.getRandomValues) c.getRandomValues(a); else for (let i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, b => (b < 16 ? '0' : '') + b.toString(16)).join('');
  }
  function hashPin(salt, pin) {
    let h = salt + '|' + encodeURIComponent(String(pin));
    for (let i = 0; i < 1200; i++) h = sha256(h + salt);
    return h;
  }
  const randPin = () => String(100000 + (parseInt(rnd(4), 16) % 900000));
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---- Form yapısı ----
     Form:   { id, name, kind: 'role' | 'up', kanaatMax, sections: [bölüm] }
     Bölüm:  { id, title, kind: 'yet' | 'gor', items: [soru] }
             'yet' = yetkinlik bölümü: her soru bir harf (A–E) alır ve ağırlığıyla (w) çarpılır.
             'gor' = görev tanımı bölümü: her soru 0–4 puan alır; bölümün puanı sorularının ortalamasıdır.
     Soru:   { id, t (başlık), q (soru), w (ağırlık), m: [ { id, n (madde adı), o: [A, B, C, D, E ifadeleri] } ] }
     Her madde ayrı seçilir; sorunun harfi / puanı maddelerinin ortalamasından çıkar (bkz. Puanlama).
     Eski biçimler de okunur:  { c: [madde adları], o: [düzey][madde] }  ve  { o: [5 metin] } (tek maddeli). */
  const LTR = ['A', 'B', 'C', 'D', 'E'];
  const MIDS = 'abcdefghijklmnopqrstuvwxyz';
  const str = v => (v == null ? '' : String(v));
  const lvArr = v => Array.isArray(v) ? v : str(v).split(/\r?\n/);
  function maddeler(it) {
    if (Array.isArray(it.m)) return it.m;
    const c = Array.isArray(it.c) ? it.c : [], o = LTR.map((_, i) => lvArr((it.o || [])[i]));
    const n = Math.max(1, c.length, ...o.map(a => a.length)), out = [];
    for (let k = 0; k < n; k++) out.push({ id: MIDS[k] || 'm' + k, n: str(c[k]), o: o.map(a => str(a[k])) });
    return out;
  }
  function normItem(it) {
    const used = {};
    it.m = maddeler(it).map(m => {
      let id = str(m && m.id).replace(/[^\w-]/g, '');
      if (!id || used[id]) { id = ''; for (const ch of MIDS) if (!used[ch]) { id = ch; break; } if (!id) id = 'm' + rnd(2); }
      used[id] = 1;
      const o = Array.isArray(m && m.o) ? m.o : [], x = { id, n: str(m && m.n), o: LTR.map((_, i) => str(o[i])) };
      if (m && m.off) x.off = 1;                                        // birleştirilen sorular (aşağıda)
      if (m && Array.isArray(m.from) && m.from.length) x.from = m.from.map(str);
      return x;
    });
    if (!it.m.length) it.m = [{ id: 'a', n: '', o: ['', '', '', '', ''] }];
    delete it.c; delete it.o;
    return it;
  }
  function normForms(forms) {
    for (const f of Object.values(forms || {})) {
      f.sections = Array.isArray(f.sections) ? f.sections : [];
      for (const s of f.sections) {
        // Bölüm türü yalnızca İK formlarında (kind 'role') vardır. Türü yazılmamış eski formlarda 'gor' kimlikli bölüm görev tanımı sayılır.
        if (f.kind === 'up') delete s.kind;
        else { s.kind = s.kind === 'gor' || (s.kind == null && s.id === 'gor') ? 'gor' : 'yet'; delete s.weight; }
        s.items = Array.isArray(s.items) ? s.items : []; s.items.forEach(normItem);
      }
    }
    return forms;
  }

  /* ---- Birleştirilen sorular ----
     Aynı şeyi soran maddeler birleştirildiğinde fazlası formdan SİLİNMEZ, off: 1 ile işaretlenir: ekranda ve puanda yoktur, eski
     yanıtları kayıtlarda aynen durur. Birleşik maddedeki from: ['k3.r', …] o eski maddeleri de karşıladığını gösterir; bu maddede
     yeniden seçim yapılana kadar (rec.mg['soru.madde']) kendi yanıtı ile eski yanıtların EN DÜŞÜĞÜ sayılır. */
  const active = it => maddeler(it).filter(m => !m.off);
  const given = (rec, qid, mid) => { const a = rec && rec.ans ? rec.ans[qid] : null; return typeof a === 'string' ? a : a && a[mid]; };
  /* Bir maddenin sayılan yanıtı ('' = boş). gor: görev tanımı maddesi (ara puanlar da geçerli). */
  function letter(rec, it, m, gor) {
    const ok = L => typeof L === 'string' && (gor ? Object.prototype.hasOwnProperty.call(PTS, L) : LTR.includes(L));
    let out = given(rec, it.id, m.id); if (!ok(out)) out = '';
    if (m.from && !(rec && rec.mg && rec.mg[it.id + '.' + m.id])) for (const f of m.from) {
      const k = f.split('.'); let L = given(rec, k[0], k[1]);
      if (!gor && typeof L === 'string' && L.length === 2) L = L[1];   // görevdeki ara puan yetkinliğe alt harfiyle gelir
      if (ok(L) && (!out || PTS[L] < PTS[out])) out = L;
    }
    return out;
  }
  /* Formun sorulan hâli (kaldırılanlar olmadan). Ekran, PDF ve dökümler bunu kullanır; düzenleme ekranı ve kayıtlar formun kendisini. */
  function activeForm(f) {
    if (!f || !Array.isArray(f.sections)) return f;
    return Object.assign({}, f, { sections: f.sections.map(s => Object.assign({}, s, {
      items: s.items.filter(it => !it.off).map(it => maddeler(it).some(m => m.off) ? Object.assign({}, it, { m: active(it), all: maddeler(it).map(m => m.id) }) : it),
    })) });
  }

  /* ---- Puanlama: İK standardı (Performans Değerlendirme Sonuç Formu, İK/FR/012) ----
     Yanıt:  rec.ans[soruId] = { maddeId: 'A'..'E' }.  Eski kayıtlardaki tek harf, sorunun bütün maddelerine uygulanır.

     Yetkinlik sorusu:  maddelerin değer ortalaması → harf (settings.bands eşikleri: 90+ A, 75+ B, 50+ C, 25+ D, altı E).
                        DEĞER = harfin değeri (settings.scale: A 95, B 82, C 62, D 37, E 13);  P×A = DEĞER × ağırlık.
     Yetkinlik bölümü:  ΣP×A / ΣA.   Yetkinlik Değerlendirme Puanı = bütün yetkinlik bölümlerinde ΣP×A / ΣA.
     Görev tanımı:      her soru 0–4 puan (madde puanlarının ortalaması; A=4 … E=0, iki ifadenin arası için yarım puan:
                        'AB' = 3,5 · 'BC' = 2,5 · 'CD' = 1,5 · 'DE' = 0,5); bölüm = sorularının ortalaması;
                        Ortalama = bölüm ortalamalarının ortalaması;  yüzdesi = Ortalama × 100 / 4.
     Toplam:            Yetkinlik × %80  +  Görev yüzdesi × %10  +  Kanaat notu (0–10).
     Genel yazımı (ağırlıklar settings.hr, kanaat üst sınırı formdan):
        kanaat hariç puan = (Yetkinlik × hr.yet + Görev yüzdesi × hr.gor) / (hr.yet + hr.gor)
        toplam            = kanaat hariç puan × (100 − kanaatMax) / 100 + kanaat notu
     Öz değerlendirmede kanaat notu yoktur; puan "kanaat hariç puan"dır.
     "Yöneticimi değerlendir" formu (kind 'up') İK formu değildir; düz ortalama ile puanlanır (scoreAvg). */
  const PTS = { A: 4, AB: 3.5, B: 3, BC: 2.5, C: 2, CD: 1.5, D: 1, DE: 0.5, E: 0 }, GMAX = 4, HR = { yet: 80, gor: 10 };
  function bandOf(v, settings) {
    for (const b of settings.bands) if (v >= b[1]) return b[0];
    return settings.bands[settings.bands.length - 1][0];
  }
  /* Bir sorunun yanıt durumu. letters: madde sırasıyla seçilen yanıtlar ('' = boş).
     gor = false (yetkinlik):   yalnızca A–E geçerlidir;  score = harf değerlerinin ortalaması.
     gor = true  (görev tanımı): ara puanlar da geçerlidir; pts = 0–4 puanların ortalaması. */
  function itemScore(it, rec, scale, gor) {
    const ms = active(it), letters = [];
    let n = 0, sum = 0, pts = 0;
    for (const m of ms) {
      const L = letter(rec, it, m, gor);
      const ok = !!L && (gor || scale[L] != null);
      if (ok) { n++; if (gor) pts += PTS[L]; else sum += +scale[L]; letters.push(L); } else letters.push('');
    }
    return { n, of: ms.length, score: !gor && n ? sum / n : null, pts: gor && n ? pts / n : null, letters, done: ms.length > 0 && n === ms.length };
  }
  function scoreAvg(form, rec, settings) {
    const scale = settings.scale, secs = [], items = {};
    let answered = 0, total = 0, qDone = 0, qTotal = 0, wsum = 0, acc = 0, psum = 0, pn = 0;
    for (const sec of form.sections) {
      let sw = 0, sa = 0, n = 0;
      const its = sec.items.filter(it => !it.off);
      for (const it of its) {
        const x = itemScore(it, rec, scale), w = +it.w || 1;
        total += x.of; answered += x.n; qTotal++; if (x.done) qDone++;
        items[it.id] = { kind: 'ort', n: x.n, of: x.of, done: x.done, letters: x.letters, w, val: x.score };
        if (x.n) { n++; sw += w; sa += x.score * w; }
      }
      const s = sw ? sa / sw : null, wt = +sec.weight || 0;
      secs.push({ id: sec.id, title: sec.title, kind: 'ort', weight: wt, score: s, n, of: its.length });
      if (s != null) { wsum += wt; acc += s * wt; psum += s; pn++; }
    }
    const base = wsum ? acc / wsum : (pn ? psum / pn : null);
    return { method: 'ort', items, secs, answered, total, qDone, qTotal, base, final: base, km: 0, kan: null, complete: total > 0 && answered === total };
  }
  function score(form, rec, settings) {
    if (form.kind === 'up') return scoreAvg(form, rec, settings);
    const scale = settings.scale, hr = settings.hr || HR, items = {}, secs = [];
    let answered = 0, total = 0, qDone = 0, qTotal = 0;             // answered / total: madde sayıları
    let sumA = 0, sumPxA = 0, gSum = 0, gN = 0, hasYet = false, hasGor = false;
    for (const sec of form.sections) {
      const gor = sec.kind === 'gor';
      const its = sec.items.filter(it => !it.off);
      const s = { id: sec.id, title: sec.title, kind: gor ? 'gor' : 'yet', n: 0, of: its.length, allA: 0, sumA: 0, sumPxA: 0, score: null };
      let pts = 0;
      for (const it of its) {
        const x = itemScore(it, rec, scale, gor), w = gor ? 0 : (+it.w || 1);
        total += x.of; answered += x.n; qTotal++; if (x.done) qDone++;
        const r = items[it.id] = { kind: s.kind, n: x.n, of: x.of, done: x.done, letters: x.letters, w, avg: x.score, letter: null, deger: null, pxa: null, pts: null };
        if (gor) { hasGor = true; if (x.done) { r.pts = x.pts; pts += x.pts; s.n++; } continue; }
        hasYet = true; s.allA += w;
        if (x.done) {     // soru ancak bütün maddeleri yanıtlanınca harf alır
          r.letter = x.letters.every(l => l === x.letters[0]) ? x.letters[0] : bandOf(x.score, settings);
          r.deger = +scale[r.letter]; r.pxa = r.deger * w;
          s.sumA += w; s.sumPxA += r.pxa; s.n++;
        }
      }
      if (gor) { if (s.n) { s.score = pts / s.n; gSum += s.score; gN++; } }
      else { if (s.sumA) s.score = s.sumPxA / s.sumA; sumA += s.sumA; sumPxA += s.sumPxA; }
      secs.push(s);
    }
    const yet = sumA ? sumPxA / sumA : null, gor = gN ? gSum / gN : null, gorPct = gor == null ? null : gor * 100 / GMAX;
    let wY = hasYet ? Math.max(0, +hr.yet || 0) : 0, wG = hasGor ? Math.max(0, +hr.gor || 0) : 0;
    if (!wY && !wG) { wY = hasYet ? 1 : 0; wG = hasGor ? 1 : 0; }
    let num = 0, den = 0;
    if (yet != null && wY) { num += yet * wY; den += wY; }
    if (gorPct != null && wG) { num += gorPct * wG; den += wG; }
    const base = den ? num / den : null;                             // kanaat hariç puan (0–100)
    const km = rec.type === 'down' ? Math.max(0, Math.min(100, +form.kanaatMax || 0)) : 0;
    const hasK = rec.kanaat != null && rec.kanaat !== '';
    const kan = km && hasK ? Math.max(0, Math.min(km, +rec.kanaat || 0)) : null;
    const final = km && base != null && kan != null ? base * (100 - km) / 100 + kan : base;
    const share = (wY + wG) || 1;                                    // sonuç tablosundaki ağırlıklar (80 / 10 / 10)
    return {
      method: 'hr', items, secs, yet, gor, gorPct, gmax: GMAX, wY, wG, km, kan,
      aY: (100 - km) * wY / share, aG: (100 - km) * wG / share,
      answered, total, qDone, qTotal, base, final, complete: total > 0 && answered === total && (!km || hasK),
    };
  }
  function grade(v, settings) {
    if (v == null) return null;
    for (const b of settings.bands) if (v >= b[1]) return { g: b[0], label: b[2] };
    return null;
  }

  /* ---- Yardımcılar ---- */
  const person = (db, id) => db.people.find(p => p.id === id);
  const roleOf = (db, p) => db.roles.find(r => r.id === (p && p.roleId)) || { evaluates: [], seesSelf: [], admin: false };
  const key = (year, type, by, about) => year + '|' + type + '|' + by + (about ? '|' + about : '');
  const pub = p => ({ id: p.id, name: p.name, roleId: p.roleId, title: p.title || '', sicil: p.sicil || '', managerId: p.managerId || '', active: p.active !== false, hasPin: !!p.pin });
  const cfgOf = db => ({ settings: db.settings, departments: db.departments, roles: db.roles, forms: db.forms, people: db.people.map(pub) });
  const signedMap = db => { const m = {}; for (const r of Object.values(db.recs)) if (r.type === 'sub' && r.sig) m[r.year + '|' + r.by] = 1; return m; };
  /* Bölüm müdürünün sildiği değerlendirmeler: { kayıt anahtarı: silinen sürümün zamanı }. O sürüm ve daha eskileri yok sayılır. */
  const delAt = (db, k) => (db.dels && Object.prototype.hasOwnProperty.call(db.dels, k) && +db.dels[k]) || 0;

  /* Kullanıcının görebileceği kayıtlar.
     Öz değerlendirmeler, görevinde "seesSelf" tanımlı olanlara (ör. yönetici → teknisyen) çalışan doldururken de
     görünür; imza beklenmez. Sürüyor mu / imzalandı mı bilgisini istemci, signs() çıktısından gösterir. */
  function visible(db, u) {
    const role = roleOf(db, u), out = [];
    for (const r of Object.values(db.recs)) {
      if (r.by === u.id || role.admin) { out.push(r); continue; }
      if (r.type === 'self') {
        const pr = person(db, r.by);
        if (pr && (role.seesSelf || []).includes(pr.roleId)) out.push(r);
      }
    }
    return out;
  }
  /* Kimin imzalayıp gönderdiği: { 'yıl|kişi': imza zamanı }. İmza görüntüsünü içermez.
     Bölüm müdürü (admin) herkesi; diğerleri yalnızca kendini ve öz değerlendirmesini görebildiği kişileri alır. */
  function signs(db, u) {
    const role = roleOf(db, u), out = {};
    const ok = id => {
      if (role.admin || id === u.id) return true;
      const pr = person(db, id);
      return !!pr && (role.seesSelf || []).includes(pr.roleId);
    };
    for (const r of Object.values(db.recs)) if (r.type === 'sub' && r.sig && ok(r.by)) out[r.year + '|' + r.by] = r.signedAt || r.at || 1;
    return out;
  }
  /* Bölüm müdürünün kişilerle paylaştığı kendi değerlendirmeleri: db.shares = { 'yıl|kişi': { at, rec } }.
     Müdür neyi paylaştığını (shares), diğerleri yalnızca kendisiyle paylaşılanı (shared) alır. */
  function shareView(db, u) {
    const shares = {}, shared = [], admin = !!roleOf(db, u).admin;
    for (const [k, x] of Object.entries(db.shares || {})) {
      const del = delAt(db, x.rec.k); if (del && (x.rec.at || 0) <= del) continue;          // silinen değerlendirme paylaşılmaz
      if (admin) shares[k] = { on: true, at: x.at, recAt: x.rec.at, pend: false };
      else if (x.rec.about === u.id) shared.push({ rec: x.rec, at: x.at });
    }
    return { shares, shared };
  }
  /* Kullanıcının değerlendireceği kişiler */
  function team(cfg, u) {
    const role = cfg.roles.find(r => r.id === u.roleId) || { evaluates: [] };
    return cfg.people.filter(p => p.active !== false && p.id !== u.id && (role.evaluates || []).includes(p.roleId));
  }

  /* ---- Aşağıdan yukarı değerlendirme ("değerlendireni değerlendir", kayıt türü 'up') ----
     Görev tanımında:  upBy = bu görevdeki kişiyi kısa formla değerlendiren görevler,  upFormId = kullanılan form (kind 'up').
     Hiçbir görevde upBy tanımlı değilse eski düzen geçerlidir: herkes yalnızca bağlı olduğu yöneticiyi, settings.upFormId formuyla
     değerlendirir. Birden çok kişinin bulunduğu bir görevde (ör. iki yönetici) kişi yalnızca bağlı olduğu yöneticiyi değerlendirir;
     bağlı olduğu kişi o görevde değilse görevdeki herkesi (ör. tek otomasyon sorumlusu, tek bölüm müdürü).
     cfg: { settings, roles, forms, people } (veritabanının kendisi de olabilir). */
  function upForm(cfg, about) {
    const r = about && cfg.roles.find(x => x.id === about.roleId);
    return (r && Array.isArray(r.upBy) && cfg.forms[r.upFormId]) || cfg.forms[cfg.settings.upFormId];
  }
  function upTargets(cfg, u) {
    const ok = p => !!p && p.active !== false && p.id !== u.id && !!upForm(cfg, p);
    if (!cfg.roles.some(r => Array.isArray(r.upBy))) { const m = cfg.people.find(p => p.id === u.managerId); return ok(m) ? [m] : []; }
    const out = [];
    for (const r of cfg.roles) {
      if (!Array.isArray(r.upBy) || !r.upBy.includes(u.roleId)) continue;
      const ps = cfg.people.filter(p => p.roleId === r.id && ok(p)), own = ps.filter(p => p.id === u.managerId);
      for (const p of (own.length ? own : ps)) out.push(p);
    }
    return out;
  }
  /* Eski düzendeki ayarı (herkes bağlı olduğu yöneticiyi değerlendirir) görev bazlı alanlara çevirir; davranış aynı kalır.
     Yönetim ekranı ayarları bu biçimde düzenler ve kaydeder. */
  function upNorm(cfg) {
    if (!cfg.roles.some(r => Array.isArray(r.upBy))) {
      for (const r of cfg.roles) r.upBy = [];
      if (cfg.forms[cfg.settings.upFormId]) for (const p of cfg.people) {
        if (p.active === false) continue;
        const m = cfg.people.find(x => x.id === p.managerId), r = m && m.active !== false && m.id !== p.id ? cfg.roles.find(x => x.id === m.roleId) : null;
        if (r && !r.upBy.includes(p.roleId)) r.upBy.push(p.roleId);
      }
    }
    for (const r of cfg.roles) { if (!Array.isArray(r.upBy)) r.upBy = []; if (!cfg.forms[r.upFormId]) r.upFormId = cfg.settings.upFormId; }
    return cfg;
  }

  /* Formda karşılığı kalmamış yanıtları atar. Sorular değiştikten sonra eski sayfası açık kalmış bir cihazdan gelen
     yanıtlar (eski soru / madde kimlikleriyle) kayıtta birikmesin, sonradan eklenecek bir maddeye de karışmasın. */
  function prune(db, r) {
    if (r.type === 'sub' || !r.ans || typeof r.ans !== 'object') return;
    const f = r.type === 'up' ? upForm(db, person(db, r.about)) : db.forms[roleOf(db, person(db, r.about)).formId];
    if (!f || !Array.isArray(f.sections)) return;
    const its = {};
    for (const s of f.sections) for (const it of (s.items || [])) its[it.id] = it;
    for (const iid of Object.keys(r.ans)) {
      const it = its[iid], a = r.ans[iid];
      if (!it) { delete r.ans[iid]; continue; }
      if (a && typeof a === 'object') {
        const ids = maddeler(it).map(m => m.id);
        for (const mid of Object.keys(a)) if (!ids.includes(mid)) delete a[mid];
        if (!Object.keys(a).length) delete r.ans[iid];
      }
    }
  }

  function auth(db, token) {
    if (!token) return null;
    const s = db.sessions[sha256(String(token))];
    if (!s) return null;
    const p = person(db, s.pid);
    return p && p.active !== false ? p : null;
  }
  const fails = {};

  /* ---- İstek işleyici ---- */
  function handle(db, op, p) {
    p = p || {};
    const admins = () => db.people.filter(x => roleOf(db, x).admin && x.active !== false);
    const okPin = pin => /^\d{4,8}$/.test(String(pin || ''));
    const setPin = (pr, pin) => { const salt = rnd(8); pr.pin = { salt, hash: hashPin(salt, pin) }; };

    if (op === 'boot') {
      return {
        ok: 1, needSetup: !admins().some(x => x.pin), now: Date.now(),
        settings: { company: db.settings.company, appTitle: db.settings.appTitle, year: db.settings.year, logo: db.settings.logo },
        departments: db.departments,
        roles: db.roles.map(r => ({ id: r.id, name: r.name, deptId: r.deptId, admin: !!r.admin })),
        people: db.people.filter(x => x.active !== false).map(x => ({ id: x.id, name: x.name, roleId: x.roleId, title: x.title, hasPin: !!x.pin })),
      };
    }
    if (op === 'setup') {
      if (admins().some(x => x.pin)) return { err: 'Kurulum zaten yapılmış.' };
      const pr = person(db, p.personId);
      if (!pr || !roleOf(db, pr).admin) return { err: 'Kurulum yalnızca bölüm müdürü tarafından yapılabilir.' };
      if (!okPin(p.pin)) return { err: 'PIN 4–8 rakam olmalı.' };
      setPin(pr, p.pin); db._dirty = 1;
      return { ok: 1 };
    }
    if (op === 'login') {
      const pr = person(db, p.personId);
      if (!pr || pr.active === false) return { err: 'Kişi bulunamadı.' };
      if (!pr.pin) return { err: 'Bu kişi için henüz PIN tanımlanmamış. Bölüm müdürünüze başvurun.' };
      const f = fails[pr.id] || (fails[pr.id] = { n: 0, until: 0 });
      if (Date.now() < f.until) return { err: 'Çok fazla hatalı deneme. Birkaç dakika sonra tekrar deneyin.' };
      if (hashPin(pr.pin.salt, p.pin) !== pr.pin.hash) {
        if (++f.n >= 5) { f.n = 0; f.until = Date.now() + 5 * 60000; }
        return { err: 'PIN hatalı.' };
      }
      f.n = 0;
      const token = rnd(24);
      db.sessions[sha256(token)] = { pid: pr.id, at: Date.now() };
      db._dirty = 1;
      return Object.assign({ ok: 1, token, me: pub(pr), cfg: cfgOf(db), recs: visible(db, pr), signs: signs(db, pr), now: Date.now() }, shareView(db, pr));
    }

    const me = auth(db, p.token);
    if (!me) return { err: 'auth' };
    const isAdmin = !!roleOf(db, me).admin;

    if (op === 'sync') {
      const sm = signedMap(db);
      const rejected = [];
      let ups = null;                                                                           // değerlendireceği üstleri (ilk gerektiğinde hesaplanır)
      for (const r of (p.changes || [])) {
        if (!r || !r.k || r.by !== me.id || !['self', 'down', 'up', 'sub'].includes(r.type)) continue;
        if (r.k !== key(r.year, r.type, r.by, r.type === 'sub' ? '' : r.about)) continue;
        const gone = delAt(db, r.k);
        if (gone && (r.at || 0) <= gone) continue;                                              // bölüm müdürünün sildiği sürüm geri gelmez
        if (r.type === 'down' && !team(cfgOf(db), me).some(x => x.id === r.about)) { rejected.push(r.k); continue; }
        if (r.type === 'self' && r.about !== me.id) continue;
        if (r.type === 'up' && !(ups || (ups = upTargets(db, me))).some(x => x.id === r.about)) { rejected.push(r.k); continue; }
        const ex = db.recs[r.k];
        if (r.type !== 'sub' && sm[r.year + '|' + me.id]) { rejected.push(r.k); continue; }   // imzalandıktan sonra kilitli
        if (r.type === 'sub' && ex && ex.sig) { rejected.push(r.k); continue; }
        if (!ex || (r.at || 0) > (ex.at || 0)) { prune(db, r); db.recs[r.k] = r; db._dirty = 1; }
      }
      return Object.assign({ ok: 1, me: pub(me), cfg: cfgOf(db), recs: visible(db, me), signs: signs(db, me), rejected, now: Date.now() }, shareView(db, me));
    }
    if (op === 'changePin') {
      if (hashPin(me.pin.salt, p.oldPin) !== me.pin.hash) return { err: 'Mevcut PIN hatalı.' };
      if (!okPin(p.pin)) return { err: 'PIN 4–8 rakam olmalı.' };
      setPin(me, p.pin); db._dirty = 1;
      return { ok: 1 };
    }
    if (op === 'logout') { delete db.sessions[sha256(String(p.token))]; db._dirty = 1; return { ok: 1 }; }

    if (!isAdmin) return { err: 'Bu işlem için yetkiniz yok.' };

    if (op === 'saveConfig') {
      const c = p.cfg;
      if (!c || !Array.isArray(c.people) || !Array.isArray(c.roles) || !c.forms || !c.settings) return { err: 'Geçersiz yapılandırma.' };
      const mine = c.people.find(x => x.id === me.id);
      const myRole = mine && c.roles.find(r => r.id === mine.roleId);
      if (!mine || mine.active === false || !myRole || !myRole.admin) return { err: 'Kendi yönetici yetkinizi kaldıramazsınız.' };
      const pins = {}; db.people.forEach(x => { if (x.pin) pins[x.id] = x.pin; });
      db.settings = c.settings; db.departments = c.departments || []; db.roles = c.roles; db.forms = normForms(c.forms);
      db.people = c.people.map(x => { const o = pub(x); delete o.hasPin; if (pins[x.id]) o.pin = pins[x.id]; return o; });
      db._dirty = 1;
      // Ayarla birlikte kaldırılacak imzalar: yeni formlar eklendiğinde, formlarını imzalamış kişiler eksik kalanı doldurabilsin.
      if (Array.isArray(p.reopen)) {
        for (const pid of p.reopen) {
          const k = key(p.year, 'sub', pid), s = Object.prototype.hasOwnProperty.call(db.recs, k) ? db.recs[k] : null;
          if (s && s.sig) db.recs[k] = Object.assign({}, s, { sig: '', signedAt: 0, at: Date.now() });
        }
        const u = person(db, me.id);
        return { ok: 1, cfg: cfgOf(db), recs: visible(db, u), signs: signs(db, u) };
      }
      return { ok: 1, cfg: cfgOf(db) };
    }
    if (op === 'setPin') {
      const pr = person(db, p.personId);
      if (!pr) return { err: 'Kişi bulunamadı.' };
      const pin = p.pin || randPin();
      if (!okPin(pin)) return { err: 'PIN 4–8 rakam olmalı.' };
      setPin(pr, pin); db._dirty = 1;
      for (const [h, s] of Object.entries(db.sessions)) if (s.pid === pr.id && pr.id !== me.id) delete db.sessions[h];
      return { ok: 1, pin, cfg: cfgOf(db) };
    }
    if (op === 'genPins') {
      const list = [];
      for (const pr of db.people) {
        if (pr.active === false || pr.pin) continue;
        const pin = randPin(); setPin(pr, pin); list.push({ id: pr.id, name: pr.name, pin });
      }
      db._dirty = 1;
      return { ok: 1, list, cfg: cfgOf(db) };
    }
    if (op === 'reopen') {
      const k = key(p.year, 'sub', p.personId);
      if (db.recs[k]) { db.recs[k] = Object.assign({}, db.recs[k], { sig: '', signedAt: 0, at: Date.now() }); db._dirty = 1; }
      return { ok: 1, recs: visible(db, me), signs: signs(db, me) };
    }
    /* Değerlendirmeyi sil (deneme kayıtları, yanlış kişi adına doldurulan form…). Silinen sürümün zamanı saklanır (db.dels):
       çevrimdışı kalmış bir cihaz aynı ya da daha eski sürümü sonradan gönderirse kabul edilmez; kişi formu yeniden doldurursa
       yeni kayıt geçerlidir. Değerlendirmeyi yapan kişi formlarını imzaladıysa imzası da kalkar (eksilen formu doldurabilsin). */
    if (op === 'delRec') {
      const r = typeof p.k === 'string' && Object.prototype.hasOwnProperty.call(db.recs, p.k) ? db.recs[p.k] : null;
      if (r && r.k === p.k && r.type !== 'sub') {
        if (!db.dels) db.dels = {};
        db.dels[r.k] = Math.max(1, r.at || 0, delAt(db, r.k));
        delete db.recs[r.k];
        const sk = key(r.year, 'sub', r.by), s = db.recs[sk];
        if (s && s.sig) db.recs[sk] = Object.assign({}, s, { sig: '', signedAt: 0, at: Date.now() });
        db._dirty = 1;
      }
      return { ok: 1, recs: visible(db, me), signs: signs(db, me) };
    }
    /* Müdürün bir kişi için yaptığı değerlendirmeyi (şu anki hâliyle) o kişiye açar ya da geri alır. */
    if (op === 'share') {
      const k = p.year + '|' + p.personId;
      if (p.on) {
        const rk = key(p.year, 'down', me.id, p.personId);
        if (!Object.prototype.hasOwnProperty.call(db.recs, rk)) return { err: 'Önce bu kişiyi değerlendirin.' };
        (db.shares || (db.shares = {}))[k] = { at: Date.now(), rec: clone(db.recs[rk]) };
      } else if (db.shares) delete db.shares[k];
      db._dirty = 1;
      return { ok: 1, shares: shareView(db, me).shares };
    }
    if (op === 'export') {
      const out = clone(db); delete out.sessions; delete out._dirty;
      return { ok: 1, db: out };
    }
    if (op === 'import') {
      const n = p.db;
      if (!n || !Array.isArray(n.people) || !n.forms || !n.recs || !Array.isArray(n.roles)) return { err: 'Dosya geçerli bir veri dosyası değil.' };
      const m2 = n.people.find(x => x.id === me.id);
      if (!m2 || !(n.roles.find(r => r.id === m2.roleId) || {}).admin) return { err: 'Bu dosyada hesabınız yönetici olarak bulunmuyor; içe aktarılmadı.' };
      if (!m2.pin) m2.pin = me.pin;
      const keep = db.sessions;
      for (const k of Object.keys(db)) delete db[k];
      Object.assign(db, n, { sessions: keep, _dirty: 1 });
      normForms(db.forms);
      return { ok: 1, cfg: cfgOf(db), recs: visible(db, person(db, me.id)), signs: signs(db, person(db, me.id)) };
    }
    return { err: 'Bilinmeyen işlem.' };
  }

  return { handle, score, itemScore, maddeler, active, letter, activeForm, normItem, normForms, grade, bandOf, team, upTargets, upForm, upNorm, key, prune, sha256, hashPin, rnd, clone, LTR, PTS, GMAX, HR };
});

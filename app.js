/* Yılmaz Makine – Yıllık Performans Değerlendirme (istemci) */
(() => {
'use strict';
const C = PDCore;
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Cihaz hafızası dolu – veriler kaydedilemedi!'); return false; } },
};
const app = $('#app');
const LTR = ['A', 'B', 'C', 'D', 'E'];
const TYPE = { self: 'Öz değerlendirme', down: 'Yönetici değerlendirmesi', up: 'Yöneticimi değerlendir' };
const NOTES = {
  down: [['yorum', 'Performansın yorumlanması', 'Yıl içinde yapılan çalışmaları özetleyin.', 4], ['guclu', 'Güçlü yönleri', '', 2], ['gelisim', 'Geliştirilmesi gereken yönleri', '', 2], ['egitim', 'Önerilen eğitimler', '', 2], ['diger', 'Diğer yorumlar (varsa)', '', 2]],
  self: [['yorum', 'Yıl içindeki çalışmalarım ve performansımla ilgili görüşlerim', '', 4], ['beklenti', 'Kişisel beklentilerim', '', 3], ['egitim', 'Almak istediğim eğitimler', '', 2]],
  up: [['guclu', 'Yöneticimin güçlü bulduğum yönleri', '', 3], ['oneri', 'Yöneticime önerilerim', '', 3]],
};
// Kısa formlar ("değerlendireni değerlendir") yazılı görüş kutularının başlıklarını kendileri taşıyabilir (form.notes).
const notesOf = (type, f) => type === 'up' && f && Array.isArray(f.notes) && f.notes.length ? f.notes : NOTES[type];

/* Çalışma biçimi (MODE):  server = kendi sunucusu (server.js) · gh = veriler GitHub'daki özel depoda, şifreli (gh.js) · local = yalnızca bu cihaz */
let MODE = 'local', ONLINE = true, BOOT = null, S = null, V = { name: 'login', step: 'roles' };
let D = null, Ddirty = false;            // yönetim ekranı taslağı
let syncing = false, syncT = 0, persistT = 0;
let GHS = null, SYNCERR = '', SOFT = false, STATIC = false, SEED0 = null;     // GitHub oturumu · eşitleme hatası (SOFT: kendiliğinden geçer) · sunucusuz yayın (ör. GitHub Pages)
let lastUp = 0, lastSync = 0, nextTry = 0, dirtyAt = 0;                       // son gönderim · son eşitleme · hatadan sonra en erken yeni deneme · gönderilmemiş ilk değişiklik
const GH = window.PDGh ? PDGh.device({ get: k => LS.get(k, null), set: (k, v) => LS.set(k, v), del: k => { try { localStorage.removeItem(k); } catch (e) { } } }, { payMerge: window.PDMaas && PDMaas.merge }) : null;
/* GitHub kullanımında her gönderim depoya bir kayıt düşer ve GitHub, bir hesabın saatte yapabileceği yazma sayısını sınırlar
   (herkes aynı erişim anahtarını kullanır). Bu yüzden değişiklikler cihazda hemen (şifreli) saklanır, depoya ise toplu gönderilir:
   20 sn duraklayınca, art arda en çok 5 dakikada bir, en geç 6 dakikada. Formdan çıkınca ve imzalayınca beklemeden gönderilir. */
const GH_QUIET = 20000, GH_GAP = 300000, GH_MAX = 360000, GH_POLL = 120000;
/* Sürüm numarası: her yayında bir artar ve sw.js'teki önbellek adıyla ("pd-v" + aynı sayı) BİRLİKTE değiştirilir. Ekranda "v12" gibi
   görünür; uygulama, yayındaki sw.js'e bakarak daha yeni bir sürüm olup olmadığını kendisi denetler (aşağıda: checkVersion). */
const VERSION = 27;
const verTxt = () => 'v' + VERSION;

/* ---------- Altyapı ---------- */
function localDb() { const db = LS.get('pd_localdb') || PDSeed(); C.normForms(db.forms); return db; }
const seed0 = () => SEED0 || (SEED0 = PDSeed());
/* GitHub kullanımı: istekler sunucu yerine gh.js'e gider; yanıtlar sunucununkiyle aynı biçimdedir. */
const appBase = () => location.origin + location.pathname;
async function ghApi(op, p) {
  p = p || {};
  if (!GHS) return { err: 'auth' };
  try {
    let r;
    if (op === 'sync') r = await GHS.sync(p.changes || []);
    else if (op === 'saveConfig') r = await GHS.saveConfig(p.cfg, Array.isArray(p.reopen) ? { reopen: p.reopen, year: p.year } : null);
    else if (op === 'reopen') r = await GHS.reopen(p.personId, p.year);
    else if (op === 'delRec') r = await GHS.delRec(p.k);
    else if (op === 'share') return await GHS.share(p.personId, p.year, p.on);        // cihaza yazılır; depoya sıradaki eşitlemede gider
    else if (op === 'export') return { ok: 1, db: GHS.exportDb() };
    else if (op === 'changePin') return await GHS.changePin(p.oldPin, p.pin);
    else if (op === 'import') r = await GHS.importDb(p.db);
    else if (op === 'link') r = await GHS.link(p.personId, { renew: !!p.renew, base: appBase() });
    else if (op === 'links') r = await GHS.links({ base: appBase() });
    else if (op === 'setToken') r = await GHS.setToken(p.tok);
    else return { err: 'Bilinmeyen işlem.' };
    SYNCERR = ''; SOFT = false; nextTry = 0; setOnline(true);
    return r;
  } catch (e) {
    const code = e && e.code;
    if (code === 'net') { if (op === 'sync') nextTry = Date.now() + 30000; setOnline(false); throw e; }
    if (code === 'gone') return { err: 'gone', msg: e.message };                     // hesap kapatılmış / kişisel bağlantı yenilenmiş
    if (op !== 'sync') { if (code) return { err: e.message + (code === 'token' && op !== 'setToken' ? tokFix() : '') }; throw e; }
    SOFT = code === 'rate' || code === 'busy';                                       // yoğunluk: veriler cihazda, sonra kendiliğinden gönderilir
    SYNCERR = code ? e.message + (code === 'token' ? tokFix() : '') : 'Eşitleme sırasında beklenmeyen bir hata oluştu.';
    nextTry = Date.now() + (code === 'rate' ? Math.max(300000, (e.wait || 0) * 1000) : code === 'busy' ? 60000 : 120000);
    paintSync(); throw e;
  }
}
/* Erişim anahtarı geçersizse kimin ne yapacağı: kurucu müdür anahtarı yeniler; diğerleri (yeni anahtarı taşıyan) bağlantılarını yeniden açar. */
const TOKLINK = ' Bölüm müdürünüzden kişisel bağlantınızı yeniden isteyip açın.';
const tokFix = () => S && S.gh && S.gh.root ? ' GitHub’da yeni bir anahtar oluşturup Yönetim › Ayarlar › “Erişim anahtarını yenile” ile girin.' : TOKLINK;
/* Giriş ekranı, oturum açılmadan önce yalnızca bu cihazda kayıtlı hesabın kurum bilgisini (başlık, yıl, logo) gösterir. */
function ghBoot(o) {
  const a = GH ? GH.accounts()[0] : null, d = seed0().settings, org = o || (a && Object.assign({ logo: a.logo }, a.org)) || {};
  return { ok: 1, gh: 1, settings: { appTitle: org.appTitle || d.appTitle, company: org.company || d.company, year: org.year || d.year, logo: o || a ? (org.logo || '') : (d.logo || '') } };
}
/* Oturum düştü (sunucu: süre doldu · GitHub: hesap kapatıldı ya da kişisel bağlantı yenilendi). */
function kick(msg) {
  persist(); S = null; D = null; Ddirty = false; closeModal(); closeAsk();
  if (MODE === 'gh') { GHS = null; BOOT = ghBoot(); go({ name: 'login', step: 'gh', note: msg || 'Oturum kapandı; lütfen tekrar giriş yapın.' }); }
  else { toast('Oturum süresi doldu, lütfen tekrar giriş yapın.'); go({ name: 'login', step: 'roles' }); }
}
async function api(op, payload) {
  if (MODE === 'gh') return ghApi(op, payload);
  if (MODE === 'local') {
    const db = localDb();
    if (op === 'login') db.sessions = {};
    const r = C.handle(db, op, payload); delete db._dirty; LS.set('pd_localdb', db);
    return r;
  }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 20000);
  try {
    const res = await fetch('api/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload || {}), signal: ctl.signal });
    if (!res.ok) throw new Error('http');
    const j = await res.json(); setOnline(true); return j;
  } catch (e) { setOnline(false); throw e; } finally { clearTimeout(t); }
}
function setOnline(v) { if (ONLINE !== v) { ONLINE = v; paintSync(); } }
function persist() {
  clearTimeout(persistT); if (!S) return;
  if (MODE === 'server') LS.set('pd_c_' + S.me.id, S);
  else if (MODE === 'gh' && GHS) GHS.put(Object.keys(S.dirty).map(k => S.recs[k]).filter(Boolean));     // cihazda şifreli saklanır
}
function persistSoon() { clearTimeout(persistT); persistT = setTimeout(persist, MODE === 'gh' ? 300 : 500); }
function scheduleSync(ms) {
  clearTimeout(syncT);
  if (ms == null) {
    if (MODE !== 'gh') ms = 900;
    else { const t = Date.now(); if (!dirtyAt) dirtyAt = t; ms = Math.max(1000, Math.min(Math.max(GH_QUIET, GH_GAP - (t - lastUp)), GH_MAX - (t - dirtyAt)), nextTry - t); }
  }
  syncT = setTimeout(sync, ms);
}
async function sync() {
  if (!S || syncing) return;
  const s0 = S;                              // yanıt gelene kadar çıkış yapılır ya da başka hesaba geçilirse yanıt o oturuma uygulanmaz
  syncing = true; paintSync();
  const hard = () => !!(SYNCERR && !SOFT), hadErr = hard();
  try {
    const keys = Object.keys(S.dirty), changes = keys.map(k => S.recs[k]).filter(Boolean), sent = {};
    changes.forEach(r => sent[r.k] = r.at);
    const res = await api('sync', { token: S.token, changes });
    if (S !== s0) return;
    if (res.err === 'auth' || res.err === 'gone') { kick(res.msg); return; }
    if (res.ok && S) {
      lastSync = Date.now(); if (changes.length) lastUp = lastSync;
      dirtyAt = 0;
      if (res.gh) { S.gh = res.gh; if (GHS) GH.touchAcct(GHS.acct.id, res); }
      for (const k of keys) if (!S.recs[k] || S.recs[k].at === sent[k]) delete S.dirty[k];
      const next = {}; res.recs.forEach(r => next[r.k] = r);
      for (const k of Object.keys(S.dirty)) if (S.recs[k]) next[k] = S.recs[k];
      // Form açıkken sorular değiştiyse (Yönetim › Formlar veya güncelleme) ekran yeni sorularla yenilenir
      const formsChanged = V.name === 'eval' && JSON.stringify(res.cfg.forms) !== JSON.stringify(S.cfg.forms);
      // Ekranda açık olan değerlendirme bu arada silindiyse (bölüm müdürü) ya da görme yetkisi kalktıysa ekran eski yanıtlarla kalmasın
      const openBy = V.name === 'eval' ? (V.by || S.me.id) : '', openK = openBy ? C.key(year(), V.type, openBy, V.about) : '';
      const lost = !!openK && !!S.recs[openK] && !next[openK];
      const unshared = !!openK && !S.recs[openK] && (S.shared || []).some(z => z.rec.k === openK) && !(res.shared || []).some(z => z.rec.k === openK);
      S.recs = next; S.cfg = res.cfg; S.me = res.me; S.signs = res.signs || {}; S.shares = res.shares || {}; S.shared = res.shared || []; persist();
      if (unshared) { toast('Bu değerlendirmenin paylaşımı kaldırıldı.'); go({ name: 'home' }); }
      else if (lost && openBy !== S.me.id) { toast('Bu değerlendirme silinmiş ya da artık görüntülenemiyor.'); const f = V.from; go(f && f.name !== 'login' ? f : { name: 'home' }); }
      else if (lost) { toast('Bu değerlendirme bölüm müdürü tarafından silindi; form boş açıldı.'); render(true); }
      else if (formsChanged) { toast('Sorular güncellendi; form yeni sorularla açıldı.'); render(true); }
      if (res.rejected && res.rejected.length) toast('Bazı değişiklikler kabul edilmedi (form imzalanmış veya yetki değişmiş).');
      if (V.name === 'home' || (V.name === 'admin' && V.tab === 'ozet') || V.name === 'person') render(true);
      if (PAY) PAY.refresh();
    }
  } catch (e) { /* çevrimdışı ya da geçici hata – sonra denenecek */ }
  finally {
    syncing = false; paintSync();
    if (S && S !== s0) { SYNCERR = ''; SOFT = false; nextTry = 0; setTimeout(sync, 0); }     // bu arada başka oturum açıldı: onun ilk eşitlemesi şimdi yapılır
    else if (MODE === 'gh' && S) {
      if (Object.keys(S.dirty).length || (GHS && GHS.payDirty())) scheduleSync();   // eşitleme sürerken yapılan ya da gönderilemeyen değişiklikler: sıradaki tura
      if (hard() !== hadErr && V.name === 'home') render(true);                // ana sayfadaki uyarı görünsün / kalksın
    }
  }
}
function paintSync() {
  const el = $('#sync'); if (!el) return;
  const n = S ? Object.keys(S.dirty).length + (GHS && GHS.payDirty() ? 1 : 0) : 0, wait = n ? ' · ' + n + ' bekliyor' : '';
  el.title = '';
  if (MODE === 'local') { el.className = 'chip'; el.innerHTML = '<i></i>Bu cihazda'; el.title = 'Veriler yalnızca bu tarayıcıda tutuluyor'; return; }
  if (MODE === 'gh' && !ONLINE) { el.className = 'chip off'; el.innerHTML = '<i></i>Çevrimdışı' + wait; el.title = 'Değişiklikler bu cihazda kayıtlı; bağlantı gelince gönderilir'; }
  else if (MODE === 'gh' && syncing) { el.className = 'chip pend'; el.innerHTML = '<i></i>Eşitleniyor…'; }
  else if (MODE === 'gh' && SYNCERR && !SOFT) { el.className = 'chip off'; el.innerHTML = '<i></i>Eşitlenemedi' + wait; el.title = SYNCERR; }
  else if (MODE === 'gh' && n) { el.className = 'chip pend'; el.innerHTML = '<i></i>Kaydedildi · gönderilecek'; el.title = SYNCERR || 'Değişiklikler bu cihazda kayıtlı; birazdan ya da formdan çıkınca gönderilir'; }
  else if (!ONLINE) { el.className = 'chip off'; el.innerHTML = '<i></i>Çevrimdışı' + wait; }
  else if (n || syncing) { el.className = 'chip pend'; el.innerHTML = '<i></i>Gönderiliyor…'; }
  else { el.className = 'chip'; el.innerHTML = '<i></i>Senkron'; }
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3800); }
/* Sürüm denetimi: yayındaki sw.js'in önbellek adı sürüm numarasını taşır. Açık olan sayfa ondan eskiyse (uygulama güncellenmiş,
   sayfa henüz yenilenmemiş) üstte "yeni sürüm hazır" uyarısı çıkar. En çok 10 dakikada bir bakılır; çevrimdışıyken sessizce geçilir. */
let NEWVER = 0, verAt = 0;
async function checkVersion() {
  if (location.protocol.indexOf('http') !== 0 || Date.now() - verAt < 600000) return;
  verAt = Date.now();
  try {
    const r = await fetch('sw.js', { cache: 'no-store' }); if (!r.ok) return;
    const m = /pd-v(\d+)/.exec(await r.text()), n = m ? +m[1] : 0;
    if (n > VERSION && n !== NEWVER) { NEWVER = n; paintUpdate(); }
  } catch (e) { verAt = 0; }
}
function paintUpdate() {
  let b = $('#upd');
  if (!NEWVER) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'upd'; b.setAttribute('role', 'status'); document.body.appendChild(b); }
  b.innerHTML = '<span>Uygulamanın yeni sürümü hazır (v' + NEWVER + '). Sizdeki: ' + verTxt() + '</span><button class="btn red sm" data-a="update">Yenile</button>';
}
function modal(html) { const m = $('#modal'); m.innerHTML = '<div class="mbox">' + html + '</div>'; m.hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; LINKS = null; }
/* Evet / hayır sorusu. Tarayıcının kendi onay penceresi yerine uygulama içi pencere kullanılır: her tarayıcıda
   (gömülü görünümler dahil) aynı çalışır, düğmeleri Türkçedir. Yanıtı (true / false) bir Promise ile verir. */
let askDone = null;
function ask(msg, yes) {
  if (askDone) return Promise.resolve(false);          // açık bir soru varken ikincisi sorulmaz
  return new Promise(res => {
    const w = document.createElement('div'), box = document.createElement('div'), p = document.createElement('p'), row = document.createElement('div');
    const no = document.createElement('button'), sp = document.createElement('span'), ok = document.createElement('button'), prev = document.activeElement;
    w.id = 'ask'; w.setAttribute('role', 'alertdialog'); w.setAttribute('aria-modal', 'true');
    box.className = 'mbox'; p.textContent = msg; row.className = 'row'; sp.className = 'sp';
    no.type = ok.type = 'button'; no.className = 'btn ghost'; no.textContent = 'Vazgeç'; ok.className = 'btn red'; ok.textContent = yes || 'Evet';
    row.append(no, sp, ok); box.append(p, row); w.append(box);
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); askDone(false); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === ok ? no : ok).focus(); }      // odak pencerenin içinde kalsın
    };
    askDone = v => { askDone = null; document.removeEventListener('keydown', key, true); w.remove(); if (prev && prev.isConnected && prev.focus) prev.focus(); res(!!v); };
    no.onclick = () => askDone(false); ok.onclick = () => askDone(true);
    document.addEventListener('keydown', key, true);
    document.body.appendChild(w); ok.focus();
  });
}
const closeAsk = () => { if (askDone) askDone(false); };
function go(v) { V = v; render(); window.scrollTo(0, 0); }

/* ---------- Veri yardımcıları ---------- */
const cfg = () => S.cfg, st = () => S.cfg.settings, year = () => S.cfg.settings.year;
const person = id => cfg().people.find(p => p.id === id);
const roleOf = p => cfg().roles.find(r => r.id === (p && p.roleId)) || { name: '', evaluates: [], seesSelf: [] };
const isAdmin = () => !!roleOf(S.me).admin;
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toLocaleUpperCase('tr');
const fmt = n => n == null ? '–' : (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');
const fdate = t => t ? new Date(t).toLocaleDateString('tr-TR') : '';
const fnum = (n, d) => n == null ? '–' : String(+(+n).toFixed(d == null ? 2 : d)).replace('.', ',');   // en çok d ondalık; sondaki sıfırlar yazılmaz
const upper = s => String(s == null ? '' : s).toLocaleUpperCase('tr');
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const HALF = ['AB', 'BC', 'CD', 'DE'];      // görev tanımında iki ifadenin arası: 3,5 · 2,5 · 1,5 · 0,5 puan
/* Değerlendirmenin formu: öz / yönetici değerlendirmesinde kişinin görevinin İK formu; aşağıdan yukarı değerlendirmede ('up')
   değerlendirilen kişinin görevine bağlı kısa form (yönetici, otomasyon sorumlusu, bölüm müdürü…). c: ayarlar (taslak da olabilir). */
function formOf(c, type, aboutId) {
  const p = c.people.find(x => x.id === aboutId);
  // birleştirilip artık sorulmayan maddeler ekrana gelmez (eski yanıtları kayıtlarda durur)
  return C.activeForm(type === 'up' ? C.upForm(c, p) : c.forms[(c.roles.find(r => r.id === (p && p.roleId)) || {}).formId]);
}
const formFor = (type, aboutId) => formOf(cfg(), type, aboutId);
function getRec(type, about, by) {
  by = by || S.me.id;
  const k = C.key(year(), type, by, about);
  // S.shared: bölüm müdürünün benimle paylaştığı değerlendirme (salt okunur; diğer kayıtlarıma karışmaz)
  return S.recs[k] || ((S.shared || []).find(z => z.rec.k === k) || {}).rec || { k, year: year(), type, by, about, ans: {}, notes: {}, kanaat: null, at: 0 };
}
/* at her değişiklikte mutlaka büyür: başka cihazın saati ileride olsa bile buradaki yeni cevap "eski" sayılıp atılmasın. */
function putRec(rec) { rec.at = Math.max(Date.now(), (rec.at || 0) + 1); S.recs[rec.k] = rec; S.dirty[rec.k] = 1; persistSoon(); scheduleSync(); paintSync(); }
const subOf = pid => S.recs[C.key(year(), 'sub', pid)];
const signed = pid => { const s = subOf(pid); return !!(s && s.sig); };
// Başkasının imza zamanı (0 = imzalamadı): bölüm müdürü imza kaydının kendisini, diğerleri sunucunun gönderdiği zamanı görür.
const signedAt = pid => { const s = subOf(pid); return s && s.sig ? (s.signedAt || s.at || 1) : ((S.signs || {})[year() + '|' + pid] || 0); };
/* Aynı kişi hakkındaki, bu kullanıcının görebildiği diğer değerlendirmeler: öz değerlendirme ("Öz") ve başkalarının yaptığı
   değerlendirmeler ("Yönetici", "Sorumlu" …; kendi kaydınız "Siz"). S.recs yalnızca görme yetkisi olan kayıtları içerir:
   yönetici → ekibinin öz değerlendirmesi, bölüm müdürü → hepsi; sorumluya ve çalışana başkasının kaydı gelmez.
   exceptKey: ekranda açık olan kaydın kendisi (listeye girmez). Kayıt, çalışan doldururken de görünür (imza beklenmez).
   Her öğe: { rec, sc (puan durumu), self, mine, by, label, title, cls }. */
const shortRole = r => String((r && r.name) || '').split(' (')[0].trim() || 'Değerlendiren';
function refsFor(aboutId, exceptKey) {
  const p = person(aboutId), form = p && formFor('self', aboutId);
  if (!form) return [];
  const out = [];
  for (const r of Object.values(S.recs)) {
    if (r.year !== year() || r.about !== aboutId || r.k === exceptKey || (r.type !== 'self' && r.type !== 'down')) continue;
    const sc = C.score(form, r, st());
    if (!sc.answered) continue;
    const by = person(r.by) || { id: r.by, name: '?' }, role = roleOf(by), self = r.type === 'self', mine = !self && r.by === S.me.id;
    out.push({
      rec: r, sc, self, mine, by, ord: self ? -1 : (role.evaluates || []).length, cls: self ? 'self' : mine ? 'me' : 'down',
      label: self ? 'Öz' : mine ? 'Siz' : shortRole(role), title: self ? p.name + ' – öz değerlendirme' : by.name + ' (' + (role.name || 'değerlendiren') + ')',
    });
  }
  out.sort((a, b) => a.ord - b.ord || String(a.by.name).localeCompare(String(b.by.name), 'tr'));
  for (const x of out) x.dup = !x.self && !x.mine && out.filter(y => y.label === x.label).length > 1;    // aynı görevden iki değerlendiren
  for (const x of out) if (x.dup) x.label += ' ' + initials(x.by.name);
  return out;
}
/* Bir kişinin yapacağı değerlendirmeler: ekibi (yukarıdan aşağı), kendisi (görevi öz değerlendirme yapıyorsa) ve
   kısa formla değerlendirdiği kişiler (aşağıdan yukarı: yöneticisi, otomasyon sorumlusu, bölüm müdürü…). */
function tasksFor(c, u) {
  const t = C.team(c, u).map(p => ({ type: 'down', p }));
  if (!(c.roles.find(r => r.id === u.roleId) || {}).noSelf) t.push({ type: 'self', p: u });
  for (const p of C.upTargets(c, u).reverse()) t.push({ type: 'up', p });      // en yakından yukarı doğru: sorumlu, yönetici, bölüm müdürü
  return t;
}
const tasks = () => tasksFor(cfg(), S.me);
function stat(type, about, by) {
  const rec = getRec(type, about, by), form = formFor(type, about);
  if (!form) return { rec, form: null, sc: { answered: 0, total: 0, complete: false, final: null, secs: [] }, state: 'new' };
  const sc = C.score(form, rec, st());
  return { rec, form, sc, state: sc.complete ? 'done' : (sc.answered || rec.at ? 'wip' : 'new') };
}
const gradeHtml = v => { const g = C.grade(v, st()); return g ? '<span class="gr ' + g.g + '">' + g.g + '</span>' : ''; };
/* Sunum yaparken diğer değerlendirenlerin puanları gizlenebilir. Anahtar: 'self' (Öz) ya da değerlendirenin görev kimliği.
   Seçim bu cihazda saklanır ve o puanları gösteren bütün ekranlarda geçerlidir. */
const hiddenKeys = () => LS.get('pd_gizli_' + S.me.id, []);
const shown = k => !hiddenKeys().includes(k);
const evKey = (self, byId) => self ? 'self' : (person(byId) || {}).roleId;
const evLabel = (self, byId) => self ? 'Öz' : shortRole(roleOf(person(byId))).replace(/^Bölüm Müdürü$/, 'Müdür');
const showBox = (k, label) => '<label class="shw"><input type="checkbox" data-show="' + esc(k) + '"' + (shown(k) ? ' checked' : '') + '>' + label + '</label>';
/* "Göster: ☑ Öz ☑ Sorumlu …" satırı. keys: [[anahtar, ad]] (yinelenenler bir kez; sıra ana sayfadaki sütun sırası) */
const showBar = keys => {
  const rank = k => k === 'self' ? -1 : ((cfg().roles.find(r => r.id === k) || {}).evaluates || []).length;
  const m = new Map(keys.filter(x => x[0]));
  return m.size ? '<div class="showbar"><b>Göster:</b>' + [...m].sort((a, b) => rank(a[0]) - rank(b[0])).map(([k, l]) => showBox(k, esc(l))).join('') + '</div>' : '';
};
/* Sunumda ya da personelle birlikte bakarken: gizlenen kişi listelerde, Genel bakış'ta, kişi sayfalarında ve maaş ekranında görünmez
   (veri silinmez, hesaplar değişmez). Maaş kartı ana sayfada yalnız işaretlenirse durur. Maaş ekranındaki zam oranları tablosunun
   ayrı bir seçimi vardır; kişi gizlemek onu kapatmaz. Seçimler bu cihazda saklanır. */
const hidKey = () => 'pd_kisi_gizli_' + S.me.id, cardKey = () => 'pd_maas_kart_' + S.me.id, bandsKey = () => 'pd_maas_tablo_' + S.me.id;
const setBands = on => { LS.set(bandsKey(), on); render(true); };
const isHidden = id => LS.get(hidKey(), []).includes(id);
const setHidden = ids => LS.set(hidKey(), ids);
/* Listelerimde adı geçen kişiler: müdürde (kendisi dışında) herkes, diğerlerinde değerlendirdikleri. Görev sırasıyla. */
const listPeople = () => {
  const mine = new Set(tasks().filter(t => t.type === 'down').map(t => t.p.id)), order = cfg().roles.map(r => r.id);
  return cfg().people.filter(p => p.active !== false && p.id !== S.me.id && (isAdmin() || mine.has(p.id))).sort((a, b) => order.indexOf(a.roleId) - order.indexOf(b.roleId));
};
const viewBtn = () => {
  const n = listPeople().filter(p => isHidden(p.id)).length;
  return '<button class="viewbtn" data-a="viewbox" title="Kimlerin ve nelerin görüneceğini seçin">👁 Görünüm' + (n ? ' <b>' + n + ' gizli</b>' : '') + '</button>';
};
function viewBox() {
  const ppl = listPeople(), box = (attr, on, label) => '<label class="vbp"><input type="checkbox" ' + attr + (on ? ' checked' : '') + '>' + label + '</label>';
  let h = '<h3>Ekranda neler görünsün?</h3><p>İşaretsizler gizlenir; hiçbir şey silinmez.</p><div class="row"><button class="btn ghost sm" data-a="viewall">Hepsini göster</button><button class="btn ghost sm" data-a="viewnone">Hepsini gizle</button></div>';
  for (const r of cfg().roles) {
    const g = ppl.filter(p => p.roleId === r.id);
    if (g.length) h += '<div class="vbg">' + esc(r.name) + '</div>' + g.map(p => box('data-vp="' + esc(p.id) + '"', !isHidden(p.id), esc(p.name))).join('');
  }
  const cols = [];
  if (ppl.some(p => !roleOf(p).noSelf && (isAdmin() || (roleOf(S.me).seesSelf || []).includes(p.roleId)))) cols.push(['self', 'Öz']);
  if (isAdmin()) for (const r of cfg().roles.slice().sort((a, b) => (a.evaluates || []).length - (b.evaluates || []).length))
    if (r.id !== S.me.roleId && (r.evaluates || []).some(i => ppl.some(p => p.roleId === i))) cols.push([r.id, shortRole(r)]);
  if (cols.length) h += '<div class="vbg">Puan sütunları</div>' + cols.map(([k, l]) => box('data-show="' + esc(k) + '"', shown(k), esc(l))).join('');
  if (PAY && PAY.can()) h += '<div class="vbg">Maaş</div>' + box('data-vm', LS.get(cardKey(), false), 'Maaş ve zam planı ana sayfada görünsün') + box('data-vz', LS.get(bandsKey(), true), 'Zam oranları tablosu görünsün');
  modal(h + '<div class="row" style="margin-top:14px"><span class="sp"></span><button class="btn red" data-a="close">Tamam</button></div>');
}
/* Sağ tık (tablette uzun basma): kişinin üstünde “gizle / yalnız o görünsün”, boş yerde “gizlileri göster / kimler görünsün”. */
const closeCtx = () => { const m = $('#ctx'); if (m) m.remove(); };
function ctxMenu(x, y, items) {
  closeCtx();
  const m = document.createElement('div'); m.id = 'ctx';
  m.innerHTML = items.map((it, i) => '<button data-i="' + i + '">' + esc(it[0]) + '</button>').join('');
  m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; closeCtx(); items[+b.dataset.i][1](); });
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
}
function onContext(e) {
  closeCtx();
  if (!S || !(V.name === 'home' || V.name === 'maas' || V.name === 'person' || (V.name === 'admin' && V.tab === 'ozet'))) return;
  if (e.target.closest('input,textarea,select,#modal,#ask')) return;
  const ppl = listPeople(); if (!ppl.length) return;
  const row = e.target.closest('[data-person]'), p = row && ppl.find(q => q.id === row.dataset.person);
  if (!p && String(getSelection())) return;                     // seçili yazıyı kopyalamak isteyen tarayıcının menüsünü görsün
  const set = ids => { setHidden(ids); render(true); }, hid = LS.get(hidKey(), []), n = ppl.filter(q => hid.includes(q.id)).length, items = [];
  if (p) items.push(['Gizle: ' + p.name, () => set(hid.concat(p.id))], ['Yalnız ' + p.name + ' görünsün', () => set(ppl.filter(q => q.id !== p.id).map(q => q.id))]);
  else if (e.target.closest('[data-maascard]')) items.push(['Maaş kartını gizle', () => { LS.set(cardKey(), false); render(true); }]);
  else if (e.target.closest('[data-bands]')) items.push(['Zam tablosunu gizle', () => setBands(false)]);
  if (!p && V.name === 'maas' && !LS.get(bandsKey(), true)) items.push(['Zam tablosunu göster', () => setBands(true)]);
  if (n) items.push(['Gizlileri göster (' + n + ')', () => set([])]);
  items.push(['Kimler görünsün…', viewBox]);
  e.preventDefault(); ctxMenu(e.clientX, e.clientY, items);
}
/* Firma logosu (vektör). Yönetim › Ayarlar'dan başka bir logo yüklenmediği sürece her yerde bu kullanılır:
   açılış sayfası, üst şerit, PDF çıktıları. (Aynı çizim icon.svg içinde uygulama simgesi olarak da durur.) */
const LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="266" height="143" viewBox="12 10 133 71.5"><path fill="#DB0032" d="M13.62 19.51H22.35L71.09 59.2Q78.45 65.19 85.81 59.2L134.55 19.51H143.28L88.05 69.87Q87.05 70.8 87.65 72C88.05 73.3 91.45 74.3 98.05 76.9Q98.4 77 98.45 77.4L98.6 79.75H58.3L58.45 77.4Q58.5 77 58.85 76.9C65.45 74.3 68.85 73.3 69.25 72Q69.85 70.8 68.85 69.87Z"/><path fill="#002E6D" d="M44.7 34.25H112.2L84.93 56.6Q78.45 61.91 71.97 56.6Z"/><path fill="#DB0032" fill-rule="evenodd" d="M38.1 19.3H42.4L44.5 23.4L46.6 19.3H50.9L46.5 26.9V31.5H42.5V26.9ZM53.1 19.3H57V31.5H53.1ZM60.3 19.3H64.2V28.8H69.7V31.5H60.3ZM71 19.3H76.3L78 26.8L79.7 19.3H85V31.5H81.45V25.1L79.9 31.5H76.1L74.55 25.1V31.5H71ZM91.6 19.3H95.9L100.3 31.5H96.1L95.6 29.7H91.9L91.3 31.5H87.1ZM93.75 22.8L92.3 27.3H95.2ZM102.5 19.3H113V22L107.3 28.8H113.2V31.5H102.3V28.8L108 22H102.5Z"/><circle cx="116.95" cy="15.3" r="2.7" fill="none" stroke="#DB0032" stroke-width=".9"/><path d="M115.95 17V13.65H117.1Q118.05 13.65 118.05 14.5Q118.05 15.35 117.1 15.35H115.95M117.05 15.35L118.2 17" fill="none" stroke="#DB0032" stroke-width=".62"/></svg>';
const LOGO0 = 'data:image/svg+xml,' + encodeURIComponent(LOGO_SVG);
const logoSrc = s => (s && s.logo) || LOGO0;
const logo = (cls) => '<img class="' + (cls || '') + '" src="' + esc(logoSrc(st0())) + '" alt="Logo">';
const st0 = () => (S ? S.cfg.settings : BOOT.settings);

/* Soruların maddeleri çekirdekten gelir: her madde { id, n (ad), o: [A..E ifadeleri] }; her biri ayrı seçilir.
   ansOf: bir kaydın o sorudaki yanıtları { maddeId: yanıt }. Yetkinlik sorularında yanıt A–E'dir; görev tanımı sorularında (gor)
   iki ifadenin arası için ara puanlar da geçerlidir (AB = 3,5 …). Eski kayıtlardaki tek harf, sorunun tüm maddelerine uygulanır. */
const mds = it => C.active(it);
const isGor = (form, sec) => !!form && form.kind !== 'up' && sec.kind === 'gor';
function ansOf(rec, it, gor) {
  const out = {};
  for (const m of mds(it)) { const L = C.letter(rec, it, m, gor); if (L) out[m.id] = L; }   // birleşik maddede eski yanıtlar da hesaba katılır
  return out;
}
const findItem = (form, id) => { for (const s of form.sections) for (const it of s.items) if (it.id === id) return [it, s]; return [null, null]; };
const mName = (it, m, k) => String(m.n || '').trim() || (mds(it).length > 1 ? (k + 1) + '. madde' : '');
const optText = (m, L) => String((m.o || [])[LTR.indexOf(L)] || '').trim() || st().levels[L] || L;   // ifade boşsa düzey adı
const mText = (m, L) => HALF.includes(L) ? '“' + optText(m, L[0]) + '” ile “' + optText(m, L[1]) + '” arası' : optText(m, L);
const grChip = L => L ? '<span class="gr ' + L + '">' + L + '</span>' : '<span class="gr nil">–</span>';
const ptChip = L => L ? '<span class="gr ' + L[0] + '">' + fnum(C.PTS[L]) + '</span>' : '<span class="gr nil">–</span>';   // görev tanımı: 0–4 puan
const ptCls = p => p >= 3.5 ? 'A' : p >= 2.5 ? 'B' : p >= 1.5 ? 'C' : p >= 0.5 ? 'D' : 'E';                                    // 0–4 puanın renk sınıfı
/* ---------- Görünümler ---------- */
function render(soft) {
  const y = window.scrollY;
  const fn = { login: vLogin, home: vHome, eval: vEval, sign: vSign, print: vPrint, admin: vAdmin, person: vPerson, maas: () => PAY.view() }[V.name];
  app.innerHTML = fn();
  if (V.name === 'maas') PAY.paint();
  document.title = V.name === 'print' ? V.title : st0().appTitle + ' – ' + st0().company;
  if (V.name === 'sign') initSig();
  if (V.name === 'login' && $('#pin')) $('#pin').focus();
  paintSync();
  /* Tablo başlığı üst çubuğun hemen altında sabit kalsın (çubuk yüksekliği cihaza göre değişir) */
  if ($('.top')) document.documentElement.style.setProperty('--toph', $('.top').offsetHeight + 'px');
  if (soft) window.scrollTo(0, y);
}

function topbar(title, sub, back, extra) {
  return '<div class="top">' + (back ? '<button class="tbtn back" data-a="' + back + '" aria-label="Geri">‹</button>' : '<span class="logo">' + logo() + '</span>') +
    '<div class="ttl"><b>' + esc(title) + '</b><small>' + esc(sub || '') + '</small></div><span id="sync" class="chip"></span>' + (extra || '') + '</div>';
}

/* --- Giriş --- */
const heroHtml = s => '<div class="hero"><img class="biglogo" src="' + esc(logoSrc(s)) + '" alt="Logo">' +
  '<h1>' + esc(s.appTitle) + '</h1><p>' + esc(s.year) + ' dönemi</p></div>';
const pinInput = (id, ph, enter) => '<input id="' + id + '" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="' + ph + '"' + (enter ? ' data-enter="' + enter + '"' : '') + '>';

/* GitHub kullanımında giriş: kişisel bağlantıyla cihaz kurulur, sonraki açılışlarda yalnızca PIN sorulur. */
function vGhLogin() {
  const accs = GH ? GH.accounts() : [], s = BOOT.settings;
  const note = V.note ? '<div class="note">' + esc(V.note) + '</div>' : '';
  let body = '', foot = 'Veriler, GitHub’daki özel depoda şifreli tutulur';
  if (V.step === 'ghlink') {
    if (V.busy) body = '<div class="pinbox"><div class="spin"></div><h2>Bağlantınız doğrulanıyor…</h2><p class="sub">Birkaç saniye sürebilir.</p></div>';
    else if (V.err) body = '<div class="pinbox"><h2>Bağlantı açılamadı</h2><div class="note" style="text-align:left">' + esc(V.err) + '</div>' +
      (V.retry ? '<button class="btn red full" data-a="ghretry">Tekrar dene</button>' : '') + '<button class="link" data-a="ghhome">‹ Giriş ekranına dön</button></div>';
    else body = '<div class="pinbox"><div class="av dark">' + esc(initials(V.pv.name)) + '</div><h2>' + esc(V.pv.name) + '</h2><p class="sub">' + esc(V.pv.title || '') + '</p>' +
      '<p class="hint">Bu cihaz için bir <b>PIN</b> belirleyin (4–8 rakam). Uygulamayı her açtığınızda bu PIN sorulur; PIN yalnızca bu cihazda geçerlidir.</p>' +
      pinInput('pin', 'PIN') + pinInput('pin2', 'Tekrar', 'ghenroll') +
      '<button class="btn red full" data-a="ghenroll">Bu cihaza kur ve giriş yap</button><p class="foot">Bu kişi siz değilseniz devam etmeyin; bölüm müdürünüze haber verin.</p></div>';
  } else if (V.step === 'wiz') {
    body = vWizard(); foot = 'Kurulum bir kez yapılır';
  } else if (V.step === 'land' || !accs.length) {
    body = '<h2>Hoş geldiniz</h2>' + note;
    if (!GH || !GH.ok) body += '<div class="note">' + esc(PDGh.MSG.crypto) + '</div>';
    else body += '<p class="sub">Bu uygulamaya, bölüm müdürünüzün size gönderdiği <b>kişisel bağlantı</b> ile girilir. Bağlantıya dokunmanız yeterlidir; açılmadıysa bağlantıyı kopyalayıp aşağıya yapıştırın.</p>' +
      '<div class="fld"><label for="lnk">Kişisel bağlantınız</label><textarea id="lnk" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https:// ile başlayan bağlantıyı buraya yapıştırın"></textarea></div>' +
      '<button class="btn red full" data-a="ghpaste">Devam et</button><div class="or"><span>ya da</span></div>' +
      '<button class="btn ghost full" data-a="wiz">Bölüm müdürüyüm – ilk kurulumu yap</button>';
    body += '<div style="text-align:center;margin-top:6px"><button class="link" data-a="trylocal">Yalnızca bu cihazda dene (veriler paylaşılmaz)</button></div>';
    foot = 'Sunucu gerekmez · veriler GitHub’daki özel depoda şifreli tutulur';
  } else {
    const a = accs.find(x => x.id === V.aid) || (accs.length === 1 ? accs[0] : null);
    if (a) body = note + '<div class="pinbox"><div class="av dark">' + esc(initials(a.name)) + '</div><h2>' + esc(a.name) + '</h2><p class="sub">' + esc(a.title || '') + '</p>' +
      pinInput('pin', 'PIN', 'ghlogin') + '<button class="btn red full" data-a="ghlogin" data-id="' + esc(a.id) + '">Giriş yap</button>' +
      '<button class="link" data-a="ghforgot">PIN’imi unuttum</button>' + (accs.length > 1 ? '<button class="link" data-a="ghhome">‹ Başka hesap seç</button>' : '') +
      '<button class="link" data-a="ghremove" data-id="' + esc(a.id) + '">Bu cihazdan hesabı kaldır</button></div>';
    else body = '<h2>Hesabınızı seçin</h2>' + note + '<p class="sub">Bu cihazda birden fazla hesap kurulu.</p><div class="grid">' +
      accs.map(x => '<button class="rolec" data-a="ghpick" data-id="' + esc(x.id) + '"><span class="av">' + esc(initials(x.name)) + '</span><span><span class="n">' + esc(x.name) + '</span><small>' + esc((x.org.company || '') + ' · ' + (x.title || '')) + '</small></span></button>').join('') + '</div>';
  }
  return heroHtml(s) + '<div class="login"><div class="panel">' + body + '</div><div class="foot">' + foot + '<br><span class="ver">Sürüm ' + verTxt() + '</span></div></div>';
}
/* İlk kurulum sihirbazı (bölüm müdürü): 1 hazırlık · 2 depo ve anahtar · 3 veriler · 4 PIN */
function vWizard() {
  const z = V.wz, w = V.w || 1, back = '<div style="text-align:center"><button class="link" data-a="wzback">‹ Geri</button></div>';
  const err = z.err ? '<div class="note">' + esc(z.err) + '</div>' : '';
  let h = '<div class="wzs">' + ['Hazırlık', 'Depo', 'Veriler', 'PIN'].map((t, i) => '<span class="' + (i + 1 === w ? 'on' : i + 1 < w ? 'ok' : '') + '"><em>' + (i + 1 < w ? '✓' : i + 1) + '</em>' + t + '</span>').join('') + '</div>';
  if (w === 1) {
    h += '<h2>İlk kurulum</h2><p class="sub">Bu adımları yalnızca bir kez, bölüm müdürü yapar. Personeliniz GitHub hesabı açmaz; onlara yalnızca kişisel bağlantılarını gönderirsiniz.</p>' +
      '<ol class="steps"><li><b>github.com</b> adresine kendi hesabınızla girin. (GitHub’ın sayfaları İngilizcedir; düğme adları aşağıda aynen yazılıdır.)</li>' +
      '<li><b>Veriler için özel bir depo oluşturun.</b> Sağ üstteki <b>+</b> › <b>New repository</b>. Ad olarak <code>performans-veri</code> yazın, görünürlüğü <b>Private</b> seçin, <b>Add a README file</b> seçeneğini açın ve <b>Create repository</b> düğmesine basın.</li>' +
      '<li><b>Erişim anahtarı oluşturun.</b> Sağ üstte profil resminiz › <b>Settings</b> › sol menünün en altında <b>Developer settings</b> › <b>Personal access tokens</b> › <b>Fine-grained tokens</b> › <b>Generate new token</b>.' +
      '<ul><li><b>Token name:</b> <code>Performans</code></li><li><b>Expiration:</b> <b>No expiration</b> (bir süre seçerseniz, süre dolmadan Yönetim › Ayarlar’dan anahtarı yenilemeniz gerekir)</li>' +
      '<li><b>Repository access:</b> <b>Only select repositories</b> › <code>performans-veri</code></li><li><b>Permissions</b> › Repository permissions › <b>Contents:</b> <b>Read and write</b></li></ul>' +
      '<b>Generate token</b> düğmesine basın ve yalnızca bir kez gösterilen, <code>github_pat_</code> ile başlayan anahtarı kopyalayın.</li></ol>' +
      '<div class="note info">Değerlendirmeler bu özel depoda <b>şifreli</b> tutulur: depoya bakan biri adları da puanları da okuyamaz. Herkes yalnızca görmeye yetkili olduğu kayıtları açabilir.</div>' +
      '<button class="btn red full" data-a="wznext">Hazırım, devam</button><div style="text-align:center"><button class="link" data-a="ghhome">‹ Vazgeç</button></div>';
  } else if (w === 2) {
    h += '<h2>Depo ve erişim anahtarı</h2><p class="sub">Az önce GitHub’da oluşturduğunuz deponun adresini ve anahtarı girin.</p>' +
      '<div class="fld"><label for="wzrepo">Veri deposunun adresi</label><small>Depo sayfasının adresi. Örnek: https://github.com/kullaniciadiniz/performans-veri</small><input id="wzrepo" type="text" data-wz="repo" value="' + esc(z.repo) + '" autocomplete="off" autocapitalize="off" spellcheck="false"></div>' +
      '<div class="fld"><label for="wztok">Erişim anahtarı</label><small>github_pat_ ile başlayan anahtar. Bu cihazda, PIN’inizle şifrelenerek saklanır.</small><input id="wztok" type="password" data-wz="tok" value="' + esc(z.tok) + '" autocomplete="off"></div>' +
      err + '<button class="btn red full" data-a="wzprobe">Bağlantıyı sına ve devam et</button>' + back;
  } else if (w === 3) {
    const admins = z.db ? z.db.people.filter(p => p.active !== false && (z.db.roles.find(r => r.id === p.roleId) || {}).admin) : [];
    h += '<h2>Veriler</h2><div class="note ok">✓ Depoya ulaşıldı: <b>' + esc(z.owner + '/' + z.repoName) + '</b> (özel depo)</div>' +
      '<label class="optrow"><input type="radio" name="wzsrc" data-wz="src" value="seed"' + (z.src === 'seed' ? ' checked' : '') + '><span><b>Hazır şablonla başla</b><small>Görevler, sorular ve örnek personel listesi hazır gelir. Personel adlarını girişten sonra Yönetim › Personel’de düzenlersiniz.</small></span></label>' +
      '<label class="optrow"><input type="radio" name="wzsrc" data-wz="src" value="file"' + (z.src === 'file' ? ' checked' : '') + '><span><b>Mevcut veri dosyamı yükle</b><small>Uygulamayı daha önce bilgisayarınızda kullandıysanız: oradaki Yönetim › Ayarlar › “Veri dosyasını indir” ile aldığınız dosya. Personel, formlar ve yapılmış değerlendirmeler aktarılır.</small></span></label>';
    if (z.src === 'file') h += '<div class="row" style="margin:4px 0 14px"><button class="btn ghost sm" data-a="wzfile">' + (z.db ? 'Başka dosya seç' : 'Dosya seç') + '</button><span style="font-size:14px;color:var(--ink2)">' + esc(z.dbInfo || 'Henüz dosya seçilmedi') + '</span></div>' +
      (z.db ? '<div class="fld"><label for="wzadm">Siz kimsiniz?</label><small>Kurulumu yapan bölüm müdürü</small><select id="wzadm" data-wz="adminId">' + admins.map(p => '<option value="' + esc(p.id) + '"' + (p.id === z.adminId ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select></div>' : '');
    else h += '<div class="fld"><label for="wzname">Adınız Soyadınız</label><small>Bölüm müdürü olarak siz</small><input id="wzname" type="text" data-wz="name" value="' + esc(z.name) + '" autocomplete="name"></div>';
    h += err + '<button class="btn red full" data-a="wznext">Devam</button>' + back;
  } else {
    const nm = wzAdmin().name;
    h += '<div class="pinbox"><div class="av dark">' + esc(initials(nm)) + '</div><h2>' + esc(nm) + '</h2><p class="sub">Bölüm müdürü · kurulumu yapan</p>' +
      '<p class="hint">Bu cihaz için bir <b>PIN</b> belirleyin (4–8 rakam). Uygulamayı her açtığınızda bu PIN sorulur.</p>' +
      pinInput('pin', 'PIN') + pinInput('pin2', 'Tekrar', 'wzfinish') + err +
      '<button class="btn red full" data-a="wzfinish">Kurulumu tamamla</button></div>' + back;
  }
  return h;
}
/* Sihirbazda seçilen veriler ve kurulumu yapan kişi. */
function wzDb() {
  const z = V.wz; if (z.src === 'file') return z.db;
  const db = PDSeed(), a = db.people.find(p => (db.roles.find(r => r.id === p.roleId) || {}).admin);
  if (a && String(z.name || '').trim()) a.name = String(z.name).trim();
  return db;
}
function wzAdmin() {
  const z = V.wz, db = wzDb(); if (!db) return { id: '', name: '' };
  return (z.src === 'file' ? db.people.find(p => p.id === z.adminId) : db.people.find(p => (db.roles.find(r => r.id === p.roleId) || {}).admin)) || { id: '', name: '' };
}

function vLogin() {
  if (BOOT.gh) return vGhLogin();
  const b = BOOT, s = b.settings;
  let body = '';
  if (b.needSetup) {
    const admins = b.people.filter(p => (b.roles.find(r => r.id === p.roleId) || {}).admin);
    body = '<h2>İlk kurulum</h2><p class="sub">Uygulama ilk kez açılıyor. Bölüm müdürü olarak kendinize bir PIN belirleyin; diğer personelin PIN\'lerini giriş yaptıktan sonra Yönetim ekranından üretirsiniz.</p>' +
      '<div class="pinbox"><div class="fld"><label>Bölüm müdürü</label><select id="setupWho">' + admins.map(p => '<option value="' + p.id + '">' + esc(p.name) + '</option>').join('') + '</select></div>' +
      '<input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="PIN">' +
      '<input id="pin2" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="Tekrar">' +
      '<button class="btn red full" data-a="setup">Kurulumu tamamla</button></div>';
  } else if (V.step === 'pin') {
    const p = b.people.find(x => x.id === V.pid);
    body = '<div class="pinbox"><div class="av dark">' + esc(initials(p.name)) + '</div><h2>' + esc(p.name) + '</h2><p class="sub">' + esc(p.title || '') + '</p>' +
      '<input id="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="PIN" data-enter="login">' +
      '<button class="btn red full" data-a="login">Giriş yap</button><button class="link" data-a="lstep" data-step="people">‹ Başka kişi seç</button></div>';
  } else if (V.step === 'people') {
    const r = b.roles.find(x => x.id === V.rid), ppl = b.people.filter(p => p.roleId === V.rid);
    body = '<h2>' + esc(r.name) + '</h2><p class="sub">Adınızı seçin.</p><div class="grid">' +
      (ppl.map(p => '<button class="rolec" data-a="lperson" data-id="' + p.id + '"><span class="av">' + esc(initials(p.name)) + '</span><span><span class="n">' + esc(p.name) + '</span><small>' + esc(p.title || '') + '</small></span></button>').join('') || '<p class="sub">Bu görevde tanımlı personel yok.</p>') +
      '</div><button class="link" data-a="lstep" data-step="roles">‹ Görev seçimine dön</button>';
  } else {
    body = '<h2>Görevinizi seçin</h2><p class="sub">Önce görevinizi, ardından adınızı seçip PIN\'inizle giriş yapın.</p>';
    for (const d of b.departments) {
      const rs = b.roles.filter(r => r.deptId === d.id);
      if (!rs.length) continue;
      body += '<div class="dept">' + esc(d.name) + '</div><div class="grid">' + rs.map(r => {
        const n = b.people.filter(p => p.roleId === r.id).length;
        return '<button class="rolec" data-a="lrole" data-id="' + r.id + '"><span class="av dark">' + n + '</span><span><span class="n">' + esc(r.name) + '</span><small>' + n + ' kişi</small></span></button>';
      }).join('') + '</div>';
    }
  }
  return heroHtml(s) + '<div class="login"><div class="panel">' + body + '</div>' +
    '<div class="foot">' + (MODE === 'local' ? 'Tek cihaz kullanımı – veriler yalnızca bu cihazda tutulur, kimseyle paylaşılmaz' + (STATIC ? '<br><button class="link" data-a="ghhome">‹ Başlangıç ekranına dön</button>' : '') : (ONLINE ? 'Sunucuya bağlı' : 'Çevrimdışı – daha önce giriş yapılan hesaplar kullanılabilir')) + '<br><span class="ver">Sürüm ' + verTxt() + '</span></div></div>';
}

/* --- Ana sayfa --- */
function vHome() {
  const me = S.me, ts = tasks(), lock = signed(me.id);
  const sts = ts.map(t => Object.assign({}, t, stat(t.type, t.p.id)));
  const done = sts.filter(x => x.state === 'done').length;
  // Ekibim: satır = kişi, sütun = değerlendiren (Öz, Sorumlu, Yönetici, Müdür); mavi sütun benim değerlendirmem.
  // Görme yetkim olmayan sütun hiç çizilmez. Hücreye dokununca o form açılır (başkasınınki salt okunur).
  const teamTable = down => {
    const mine = roleOf(me), rank = r => (r.evaluates || []).length, rids = down.map(x => x.p.roleId);
    const seesSelfOf = p => !roleOf(p).noSelf && (isAdmin() || (mine.seesSelf || []).includes(p.roleId));
    const cols = down.some(x => seesSelfOf(x.p)) ? [{ self: true, label: 'Öz' }] : [];
    const evals = isAdmin() ? cfg().roles.filter(r => r.id === mine.id || (r.evaluates || []).some(i => rids.includes(i))) : [mine];
    for (const r of evals.slice().sort((a, b) => rank(a) - rank(b))) cols.push({ role: r, mine: r.id === mine.id, label: shortRole(r).replace(/^Bölüm Müdürü$/, 'Müdür') });
    const val = s => s.state === 'done' ? '<span class="tmv"><b class="scr">' + fmt(s.sc.final) + '</b>' + gradeHtml(s.sc.final) + '</span>'
      : s.sc.answered ? '<span class="pill wip" title="Yanıtlanan / toplam madde">' + s.sc.answered + ' / ' + s.sc.total + '</span>' : '';
    const open = (type, about, by, inner, title, cls) => '<button class="tmc' + (cls || '') + '" data-a="open" data-type="' + type + '" data-id="' + about + '"' + (by ? ' data-by="' + by + '"' : '') + ' title="' + esc(title) + '">' + inner + '</button>';
    const none = txt => '<span class="tmc na">' + txt + '</span>';
    const keyOf = c => c.self ? 'self' : c.role.id, sh = canDelRec();      // sh: paylaşım yalnızca bölüm müdüründe
    const shareCell = x => {
      const s = (S.shares || {})[year() + '|' + x.p.id], on = !!(s && s.on);
      if (!on && !(s && s.pend) && x.state !== 'done') return '<span class="tms"></span>';
      const [cls, ico, txt, tip] = s && s.pend ? ['pend', '…', on ? 'Gönderilecek' : 'Kaldırılacak', 'İnternet olunca kendiliğinden gönderilir']
        : !on ? ['', '↗', 'Paylaş', x.p.name + ' de sizin değerlendirmenizi görsün']
          : x.rec.at > s.recAt ? ['chg', '↻', 'Güncelle', 'Paylaştıktan sonra değiştirdiniz']
            : ['on', '✓', 'Paylaşıldı', x.p.name + ' görebiliyor. Geri almak için dokunun.'];
      return '<button class="tms ' + cls + '" data-a="share" data-id="' + x.p.id + '" title="' + esc(tip) + '"><i>' + ico + '</i><span>' + txt + '</span></button>';
    };
    const cell = (x, c) => {
      const p = x.p;
      if (c.mine) return open('down', p.id, '', val(x) || '<span class="pill">Başla</span>', p.name + ' – değerlendirmem', ' my');
      if (!shown(keyOf(c))) return '<span class="tmc off"></span>';
      if (c.self) {
        if (!seesSelfOf(p)) return none('–');
        const v = val(stat('self', p.id, p.id));
        return v ? open('self', p.id, p.id, v + '<small>' + (signedAt(p.id) ? 'imzaladı' : 'imzalamadı') + '</small>', p.name + ' – öz değerlendirme') : none('Bekliyor');
      }
      const raters = cfg().people.filter(u => u.roleId === c.role.id && u.id !== p.id && C.team(cfg(), u).some(q => q.id === p.id));
      if (!raters.length) return none('–');
      const got = raters.map(u => ({ u, v: val(stat('down', p.id, u.id)) })).filter(o => o.v);
      if (!got.length) return none('Bekliyor');
      // Aynı görevde birden çok değerlendiren varsa her birinin net puanı ayrı ayrı yazılır (ortalama yok)
      const one = o => open('down', p.id, o.u.id, o.v + (raters.length > 1 ? '<small>' + esc(initials(o.u.name)) + '</small>' : ''), o.u.name + ' (' + c.role.name + ')');
      return got.length === 1 ? one(got[0]) : '<span class="tmc multi">' + got.map(one).join('') + '</span>';
    };
    const lab = c => '<em>' + esc(upper(c.label)) + '</em><em>' + esc(upper(c.label).slice(0, 3)) + '</em>';
    const vis = down.filter(x => !isHidden(x.p.id));
    let h = '<div class="tm' + (sh ? ' sh' : '') + '" style="--n:' + cols.length + '"><div class="tmr tmh"><span class="tmn">Personel</span>' +
      cols.map(c => c.mine ? '<span class="tmc my">' + lab(c) + '</span>' : '<span class="tmc' + (shown(keyOf(c)) ? '' : ' off') + '">' + showBox(keyOf(c), lab(c)) + '</span>').join('') +
      '<span class="tmp"></span>' + (sh ? '<span class="tms"><em>PAYLAŞ</em><em>↗</em></span>' : '') + '</div>';
    for (const r of cfg().roles) {
      const g = vis.filter(x => x.p.roleId === r.id); if (!g.length) continue;
      h += '<div class="tmg">' + esc(r.name) + '</div>';
      for (const x of g) h += '<div class="tmr" data-person="' + x.p.id + '"><button class="tmn" data-a="open" data-type="down" data-id="' + x.p.id + '"><span class="av">' + esc(initials(x.p.name)) + '</span><span class="pinfo"><b>' + esc(x.p.name) + '</b><small>' + esc(x.p.title || r.name) + '</small></span></button>' +
        cols.map(c => cell(x, c)).join('') +
        (x.state !== 'new' ? '<button class="tmp" data-a="pdf" data-type="down" data-id="' + x.p.id + '">PDF</button>' : '<span class="tmp"></span>') + (sh ? shareCell(x) : '') + '</div>';
    }
    if (!vis.length) h += '<div class="tmg">Herkes gizli. “Görünüm”den kimlerin görüneceğini seçin.</div>';
    return h + '</div>' + (cols.length > 1 ? '<p class="foot" style="text-align:left;margin-top:4px">Mavi sütun sizin değerlendirmeniz. Bir puana dokununca o form açılır. Başlıktaki tiki kaldırırsanız o puanlar, kişinin satırına sağ tıklayıp gizlerseniz o kişi görünmez.' + (sh ?' “Paylaş” dediğiniz kişi, sizin onun için yaptığınız değerlendirmeyi görebilir.' : '') + '</p>' : '');
  };
  const card = x => {
    let right = x.state === 'done' ? (x.type === 'up' ? '<span class="pill done">Tamamlandı</span>' : '<span class="scr">' + fmt(x.sc.final) + '</span> ' + gradeHtml(x.sc.final))
      : x.state === 'wip' ? '<span class="pill wip">' + x.sc.answered + ' / ' + x.sc.total + '</span>' : '<span class="pill">Başlanmadı</span>';
    return '<div class="pcard"><button class="main" data-a="open" data-type="' + x.type + '" data-id="' + x.p.id + '"><span class="av' + (x.type === 'self' ? ' dark' : '') + '">' + esc(initials(x.p.name)) + '</span>' +
      '<span class="pinfo"><b>' + esc(x.type === 'self' ? 'Kendi değerlendirmem' : x.p.name) + '</b><small>' + esc(x.type === 'self' ? 'Kendinizi değerlendirin' : x.p.title || roleOf(x.p).name) + '</small>' +
      '</span><span class="row" style="gap:6px">' + right + '</span></button>' +
      (x.state !== 'new' && x.type !== 'up' ? '<button class="side" data-a="pdf" data-type="' + x.type + '" data-id="' + x.p.id + '">PDF</button>' : '') + '</div>';
  };
  // Çalışan, öz değerlendirmesini kimlerin görebildiğini bilsin (kendi görevi dışındaki yetkili görevler).
  const seers = cfg().roles.filter(r => r.id !== me.roleId && (r.admin || (r.seesSelf || []).includes(me.roleId))).map(r => r.name);
  const seerTxt = seers.length > 1 ? seers.slice(0, -1).join(', ') + ' ve ' + seers[seers.length - 1] : seers[0];
  let h = topbar(st().appTitle, st().company + ' · ' + year() + ' · ' + verTxt(), null,
    (isAdmin() ? '<button class="tbtn" data-a="admin">Yönetim</button>' : '') + '<button class="tbtn" data-a="menu">☰</button>');
  h += '<div class="wrap"><div class="hello"><div class="ring" style="--p:' + (ts.length ? done / ts.length * 100 : 0) + '"><span>' + done + '/' + ts.length + '</span></div><div><h1>Merhaba, ' + esc(me.name.split(' ')[0]) + '</h1><p>' + esc(me.title || roleOf(me).name) + ' · ' + year() + ' performans değerlendirmesi</p></div>' + (listPeople().length || (PAY && PAY.can()) ? viewBtn() : '') + '</div>';
  if (MODE === 'gh') {
    if (SYNCERR && !SOFT) h += '<div class="note"><b>Eşitlenemedi.</b> ' + esc(SYNCERR) + ' Yaptığınız değişiklikler bu cihazda saklanıyor; sorun giderilince kendiliğinden gönderilir.</div>';
    else if (S.gh && S.gh.root && cfg().people.some(p => p.active && p.id !== me.id && !p.hasPin)) h += '<div class="note info"><b>Sıradaki adım:</b> personelinizin uygulamaya girebilmesi için kişisel bağlantılarını üretip gönderin. <button class="link" data-a="topersonel">Yönetim › Personel’i aç</button></div>';
  }
  if (lock) h += '<div class="note ok"><b>Değerlendirmeleriniz imzalandı ve gönderildi</b> (' + fdate(subOf(me.id).signedAt) + '). Formlar kilitlidir; ' + (isAdmin() ? 'değişiklik gerekiyorsa Yönetim › Genel bakış’ta kendi adınıza dokunup imzanızı kaldırabilirsiniz.' : 'değişiklik gerekiyorsa bölüm müdürünüze başvurun.') + '</div>';
  h += schemeNote() + birlesimNote();
  // Bölüm müdürünün benimle paylaştığı değerlendirme (salt okunur)
  for (const z of (S.shared || [])) {
    const r = z.rec, f = formFor('down', me.id); if (!f || r.year !== year() || r.about !== me.id) continue;
    const sc = C.score(f, r, st()), at = 'data-type="down" data-id="' + me.id + '" data-by="' + r.by + '"';
    h += '<div class="pcard shared"><button class="main" data-a="open" ' + at + '><span class="av dark">★</span><span class="pinfo"><b>Bölüm müdürünüzün değerlendirmesi</b><small>Sizinle ' + fdate(z.at) + ' tarihinde paylaşıldı</small></span><span class="row" style="gap:6px"><span class="scr">' + fmt(sc.final) + '</span> ' + gradeHtml(sc.final) + '</span></button><button class="side" data-a="pdf" ' + at + '>PDF</button></div>';
  }
  if (PAY && PAY.can() && LS.get(cardKey(), false)) h += '<div class="pcard" data-maascard><button class="main" data-a="maas"><span class="av dark">₺</span><span class="pinfo"><b>Maaş ve zam planı</b><small>Yalnız siz görürsünüz</small></span><span class="pill">Aç ›</span></button></div>';
  let n = 1;
  const down = sts.filter(x => x.type === 'down');
  if (down.length) h += '<div class="step"><h2><em>' + (n++) + '</em>Ekibimi değerlendir</h2>' + teamTable(down) + '</div>';
  const self = sts.filter(x => x.type === 'self');          // görevi öz değerlendirme yapmıyorsa (ör. bölüm müdürü) bu adım yoktur
  if (self.length) h += '<div class="step"><h2><em>' + (n++) + '</em>Kendimi değerlendir</h2>' + self.map(card).join('') +
    (seers.length ? '<p class="foot" style="text-align:left;margin-top:4px">Öz değerlendirmenizi ' + esc(seerTxt) + ' görebilir; siz doldururken de görünür.</p>' : '') + '</div>';
  const up = sts.filter(x => x.type === 'up');
  if (up.length) {
    // Kısa formlar: yönetici, otomasyon sorumlusu, bölüm müdürü… Yalnızca bölüm müdürü görür; değerlendirilen diğer kişiler kendi hakkındakini göremez.
    const hid = up.filter(x => !roleOf(x.p).admin).map(x => x.p.name), hidTxt = hid.length > 1 ? hid.slice(0, -1).join(', ') + ' ve ' + hid[hid.length - 1] : hid[0];
    h += '<div class="step"><h2><em>' + (n++) + '</em>Değerlendireni değerlendir</h2>' + up.map(card).join('') + '<p class="foot" style="text-align:left;margin-top:4px">' + (up.length > 1 ? 'Bu değerlendirmeleri' : 'Bu değerlendirmeyi') + ' yalnızca bölüm müdürü görür' +
      (hid.length ? '; ' + esc(hidTxt) + (hid.length > 1 ? ' kendileri' : ' kendisi') + ' hakkında yazılanı göremez.' : '.') + '</p></div>';
  }
  h += '<div class="step"><h2><em>' + n + '</em>İmzala ve gönder</h2>' + (lock
    ? '<div class="pcard"><div class="main"><span class="av dark">✓</span><span class="pinfo"><b>İmzalandı</b><small>' + fdate(subOf(me.id).signedAt) + '</small></span><img class="sigimg" src="' + subOf(me.id).sig + '" alt="İmza" style="max-height:44px"></div></div>'
    : '<div class="pcard"><button class="main" data-a="sign"><span class="av">✎</span><span class="pinfo"><b>İmza bölümü</b><small>' + (done === ts.length ? 'Tüm değerlendirmeler tamam – imzalayabilirsiniz' : (ts.length - done) + ' değerlendirme henüz tamamlanmadı') + '</small></span><span class="pill' + (done === ts.length ? ' done' : '') + '">' + (done === ts.length ? 'Hazır' : 'Bekliyor') + '</span></button></div>') + '</div>';
  return h + '</div>';
}

/* --- Değerlendirme formu --- */
function evalCtx() {
  const by = V.by || S.me.id, about = person(V.about), x = stat(V.type, V.about, by);
  const ro = by !== S.me.id || signed(S.me.id);
  // Aynı kişi hakkında görebildiğim diğer değerlendirmeler; soruların yanında küçük etiketlerle gösterilir (gizlenenler hariç).
  const all = x.form && V.type !== 'up' ? refsFor(V.about, x.rec.k) : [], refs = all.filter(rf => rf.mine || shown(evKey(rf.self, rf.by.id)));
  return Object.assign(x, { by, about, ro, refs, allRefs: all });
}
/* Soru başlığının yanındaki küçük etiket: o kişinin bu soruya verdiği harf (yetkinlik) veya puan (görev tanımı). */
function refChip(rf, it, gor) {
  const r = rf.sc.items[it.id]; if (!r) return '';
  let val, tip;
  if (!r.n) { val = '<b class="nil">–</b>'; tip = 'bu soruyu henüz yanıtlamadı'; }
  else if (!r.done) { val = '<b class="nil">' + r.n + '/' + r.of + '</b>'; tip = r.of + ' maddeden ' + r.n + ' tanesini yanıtladı'; }
  else if (gor) { val = '<b class="' + ptCls(r.pts) + '">' + fnum(r.pts) + '</b>'; tip = fnum(r.pts) + ' / ' + C.GMAX + ' puan'; }
  else { val = '<b class="' + r.letter + '">' + r.letter + '</b>'; tip = r.letter + ' – ' + (st().levels[r.letter] || '') + (r.letters.some(l => l !== r.letter) ? ' (maddeler: ' + r.letters.join(' · ') + ')' : ''); }
  return '<span class="rf ' + rf.cls + '" title="' + esc(rf.title + ': ' + tip) + '"><i>' + esc(rf.label) + '</i>' + val + '</span>';
}
/* Madde tablosunun sütunları: açık olan form (now: seçim bu sütuna yapılır) ile aynı kişiyi değerlendirip kayıtlarını
   görebildiğim diğerleri. Sıra: Öz, Sorumlu, Yönetici, Müdür (daha az görevi değerlendiren önce gelir).
   Bölüm müdürü her şeyi gördüğü için henüz değerlendirmemiş olanların sütunu da boş olarak durur. */
function columnsFor(c) {
  const col = (by, self, rec, now) => {
    const role = roleOf(by);
    return { by, self, rec, now, ord: self ? -1 : (role.evaluates || []).length, label: self ? 'Öz' : shortRole(role).replace(/^Bölüm Müdürü$/, 'Müdür'),
      title: self ? c.about.name + ' – öz değerlendirme' : by.name + ' (' + (role.name || 'değerlendiren') + ')' };
  };
  const out = [col(person(c.by) || S.me, V.type === 'self', c.rec, true)];
  if (V.type === 'up') out[0].label = 'Seçim';
  else {
    for (const rf of c.allRefs) out.push(col(rf.by, rf.self, rf.rec, false));
    if (isAdmin()) {
      const has = (self, id) => out.some(x => x.self === self && (self || x.by.id === id));
      if (!has(true) && !roleOf(c.about).noSelf) out.push(col(c.about, true, null, false));
      for (const u of cfg().people) if (u.id !== V.about && !has(false, u.id) && C.team(cfg(), u).some(p => p.id === V.about)) out.push(col(u, false, null, false));
    }
  }
  out.sort((a, b) => a.ord - b.ord || String(a.by.name).localeCompare(String(b.by.name), 'tr'));
  const twin = out.map(x => !x.self && out.some(y => y !== x && !y.self && y.label === x.label));   // aynı görevden iki değerlendiren
  out.forEach((x, i) => { x.short = twin[i] ? initials(x.by.name) : upper(x.label).slice(0, 3); if (twin[i]) x.label += ' ' + initials(x.by.name); });
  return out;
}
function vEval() {
  const c = evalCtx(), f = c.form, rec = c.rec, lv = st().levels;
  if (!f) return topbar('Form bulunamadı', '', 'home') + '<div class="wrap"><div class="note">Bu görev için tanımlı bir değerlendirme formu yok. Yönetim › Görevler ekranından form atayın.</div></div>';
  const hr = f.kind !== 'up', hasGor = hr && f.sections.some(s => s.kind === 'gor');
  const who = V.type === 'self' ? (c.by === S.me.id ? 'Kendi değerlendirmem' : c.about.name + ' – öz değerlendirme') : c.about.name;
  const kim = V.type === 'self' ? 'sizi' : V.type === 'up' ? 'değerlendirdiğiniz kişiyi' : 'kişiyi';
  const subt = (V.type === 'up' ? f.name : (c.about.title || roleOf(c.about).name)) + (c.by !== S.me.id ? ' · Değerlendiren: ' + (person(c.by) || {}).name : '');
  let h = topbar(who, subt, 'back', V.type !== 'up' || isAdmin() ? '<button class="tbtn" data-a="pdf" data-type="' + V.type + '" data-id="' + V.about + '" data-by="' + c.by + '">PDF</button>' : '');
  h += '<div class="wrap"><div class="ehead"><div class="bar"><i id="pbar" style="width:' + (c.sc.total ? c.sc.answered / c.sc.total * 100 : 0) + '%"></i></div><div class="meta"><span id="pcount"></span><span id="pscore"></span></div></div>';
  if (c.ro) h += '<div class="note info">' + (c.by !== S.me.id ? 'Bu formu yalnızca görüntülüyorsunuz.' : 'Form imzalandığı için kilitlidir.') + '</div>';
  else h += (!hr && f.intro ? '<div class="note ok">' + esc(f.intro) + '</div>' : '') + '<div class="note info">' + (hr
    ? '<b>Her madde için</b> ' + kim + ' en iyi tanımlayan ifadeyi seçin. Yetkinlik sorularında harf (A–E), maddelerin ortalamasından çıkar ve İK formundaki ağırlığıyla puana girer' + (hasGor ? '; görev tanımı sorularında her görev 0–4 puan alır' : '') + '. '
    : (f.sections.some(s => s.items.some(it => mds(it).length > 1)) ? 'Her soru birkaç maddeden oluşur. <b>Her madde için</b> ' + kim + ' en iyi tanımlayan ifadeyi seçin; sorunun puanı maddelerinin ortalamasıdır. ' : 'Her soru için ' + kim + ' en iyi tanımlayan ifadeyi seçin. ')) +
    (V.type === 'self' ? 'Dürüst bir değerlendirme, gelişiminiz için en değerli olandır. ' : '') + 'Seçimleriniz otomatik kaydedilir.</div>' +
    // A düzeyi bilerek neredeyse ulaşılmaz yazılmıştır (A'ları çok olan kişi terfi adayıdır)
    '<div class="note atop"><b>A' + (hasGor ? ' ve görevlerdeki 4 puan' : '') + ' neredeyse ulaşılmaz bir düzeydir:</b> kusursuz, yıl boyunca tek bir istisnası olmayan ve başkalarına örnek gösterilen kişi içindir. Tek bir istisna bile varsa ' + (hasGor ? 'B’yi (3 puanı)' : 'B’yi') + ' seçin; ' + (V.type === 'up' ? 'çok iyi olanın' : 'çok iyi bir çalışanın') + ' karşılığı B’dir.</div>';
  h += '<div class="lgd">' + LTR.map(L => '<span>' + grChip(L) + esc(lv[L]) + (hr ? '<small>' + fnum(st().scale[L]) + '</small>' : '') + '</span>').join('') + '</div>';
  const allCols = columnsFor(c), mineCol = col => col.now || (!col.self && col.by.id === S.me.id);
  if (c.about.id !== S.me.id) h += showBar(allCols.filter(col => !mineCol(col)).map(col => [evKey(col.self, col.by.id), evLabel(col.self, col.by.id)]));
  if (c.refs.length) {
    h += '<div class="note ok refsum"><b>Karşılaştırma:</b> ' + c.refs.map(rf => '<span class="rsi"><span class="rf ' + rf.cls + '"><i>' + esc(rf.label) + '</i></span>' + esc(rf.self ? 'kendine verdiği puan' : rf.mine ? 'sizin değerlendirmeniz' : rf.by.name) + ': ' +
      (rf.sc.complete ? '<b>' + fmt(rf.sc.final) + '</b>' + gradeHtml(rf.sc.final) + (rf.self && !signedAt(V.about) ? '<small>(henüz imzalamadı, değiştirebilir)</small>' : '')
        : '<small>sürüyor, ' + rf.sc.answered + ' / ' + rf.sc.total + ' madde' + (rf.sc.final == null ? '' : ' · şimdilik ' + fmt(rf.sc.final)) + '</small>') + '</span>').join('') +
      '<div class="rsh">Her ifadenin sağındaki sütunlarda kimin neyi seçtiği görünür; mavi sütun ' + (c.ro ? 'açık olan formdur' : 'sizin seçiminizdir') + '.</div></div>';
  }
  const cols = allCols.filter(col => mineCol(col) || shown(evKey(col.self, col.by.id)));
  let qn = 0, ri = 0, gi = 0;
  for (const sec of f.sections) {
    const gor = isGor(f, sec);
    if (gor && !gi) h += '<div class="sech sup"><h2>' + (ROMAN[ri] || '') + ' · Görev Tanımına Göre Yetkinlik</h2><small id="ss--gorall"></small></div><div class="note info">Aşağıdaki görevlerin her biri <b>0–4 puan</b> alır; ifadeler 4’ten 0’a sıralıdır. İki ifadenin arasında kaldıysanız altındaki <b>ara puan</b>lardan birini seçin.</div>';
    h += '<section class="sec' + (gor ? ' sub' : '') + '"><div class="sech"><h2>' + esc(!hr ? sec.title : gor ? (++gi) + '. ' + sec.title : (ROMAN[ri++] || '') + ' · ' + sec.title) + '</h2><small id="ss-' + sec.id + '"></small></div>';
    for (const it of sec.items) {
      qn++;
      const ms = mds(it), a = ansOf(rec, it, gor), ra = cols.map(col => col.now ? a : ansOf(col.rec, it, gor));
      const chips = ms.length > 1 ? c.refs.map(rf => refChip(rf, it, gor)).join('') : '';   // tek maddeli soruda tablo zaten gösteriyor
      h += '<div class="q' + (ms.every(m => a[m.id]) ? ' ans' : '') + '" id="q-' + it.id + '"><div class="qh"><span class="qn">' + qn + '</span><div class="qt"><div class="qtl"><h3>' + esc(it.t) + '</h3>' + (chips ? '<span class="refs">' + chips + '</span>' : '') + '</div><p>' + esc(it.q) + '</p></div>' +
        '<div class="qr"><span class="qs" id="qs-' + it.id + '"></span>' + (hr && !gor ? '<small class="qw" title="İK formundaki ağırlık (A)">ağırlık ' + fnum(+it.w || 1) + '</small>' : '') + '</div></div>';
      ms.forEach((m, k) => {
        const nm = mName(it, m, k), cur = a[m.id], vals = ra.map(x => x[m.id]);
        const mark = v => '<i class="' + v[0] + '">' + (gor ? fnum(C.PTS[v]) : v) + '</i>';
        const cells = fn => cols.map((col, i) => '<span class="mtd' + (col.now ? ' my' : '') + '">' + fn(col, vals[i]) + '</span>').join('');   // satırın sağındaki sütunlar
        h += '<div class="mb" data-m="' + esc(m.id) + '" style="--n:' + cols.length + '"><div class="mth"><b>' + esc(nm) + '</b>' +
          cols.map(col => '<span class="mtd' + (col.now ? ' my' : '') + '" title="' + esc(col.title) + '"><em>' + esc(upper(col.label)) + '</em><em>' + esc(col.short) + '</em></span>').join('') + '</div><div class="opts">' +
          LTR.map(L => '<button class="opt ' + L + (cur === L ? ' sel' : '') + '" data-a="pick" data-q="' + it.id + '" data-m="' + esc(m.id) + '" data-v="' + L + '"' + (c.ro ? ' disabled' : '') + '><span class="ltr">' + (gor ? C.PTS[L] : L) + '</span><span class="otx">' + esc(mText(m, L)) + '</span>' +
            cells((col, v) => col.now || v === L ? mark(L) : '') + '</button>').join('') +
          (gor ? '<div class="half"><span class="ltr">½</span><span class="hbs"><small>Ara puan</small>' + HALF.map(H => '<button class="hb ' + H[0] + (cur === H ? ' sel' : '') + '" data-a="pick" data-q="' + it.id + '" data-m="' + esc(m.id) + '" data-v="' + H + '" title="' + C.PTS[H[0]] + ' ile ' + C.PTS[H[1]] + ' puanlık ifadelerin arası"' + (c.ro ? ' disabled' : '') + '>' + fnum(C.PTS[H]) + '</button>').join('') + '</span>' +
            cells((col, v) => HALF.includes(v) ? mark(v) : '') + '</div>' : '') +
          '</div></div>';
      });
      h += '</div>';
    }
    h += '</section>';
  }
  h += '<section class="sec"><div class="sech"><h2>' + (V.type === 'down' ? 'Değerlendirenin görüşleri' : 'Görüşlerim') + '</h2></div><div class="q">';
  if (V.type === 'down' && c.sc.km) {
    h += '<div class="fld"><label>Kanaat notu (0 – ' + c.sc.km + ')</label><small>Formdaki sorularla ölçülemeyen genel kanaatiniz. Toplam puana doğrudan eklenir.</small><div class="kan"><input type="range" min="0" max="' + c.sc.km + '" step="0.5" value="' + (rec.kanaat == null ? 0 : rec.kanaat) + '" data-kan' + (c.ro ? ' disabled' : '') + '><output id="kanv">' + (rec.kanaat == null ? 'Verilmedi' : fmt(+rec.kanaat)) + '</output></div></div>';
  }
  for (const [k, label, hint, rows] of notesOf(V.type, f)) {
    h += '<div class="fld"><label>' + esc(label) + '</label>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '<textarea rows="' + rows + '" data-note="' + k + '"' + (c.ro ? ' readonly' : '') + '>' + esc(rec.notes[k] || '') + '</textarea></div>';
  }
  if (V.type === 'down') {
    h += '<div class="fld"><label>Uygun aksiyon</label>' + st().actions.map((a, i) => '<label class="radio"><input type="radio" name="aks" value="' + i + '" data-radio="aksiyon"' + (String(rec.notes.aksiyon) === String(i) ? ' checked' : '') + (c.ro ? ' disabled' : '') + '>' + esc(a) + '</label>').join('') + '</div>' +
      '<div class="fld"><label>Potansiyel değerlendirmesi</label><small>Ölçütler: inisiyatif, yaratıcılık, analiz yeteneği, problem çözme, liderlik.</small><div class="row">' + [['var', 'Var'], ['yok', 'Yok']].map(([v, t]) => '<label class="radio" style="flex:1"><input type="radio" name="pot" value="' + v + '" data-radio="pot"' + (rec.notes.pot === v ? ' checked' : '') + (c.ro ? ' disabled' : '') + '>' + t + '</label>').join('') + '</div></div>';
  }
  h += '</div></section></div>' + (c.ro ? '' : '<button class="btn red missbtn" id="pmiss" data-a="nextmiss" hidden></button>') + '<div class="sticky"><div class="in"><div><span class="big" id="fscore"></span><small id="fhint"></small></div><span class="sp"></span><button class="btn" data-a="back">' + (c.ro ? 'Kapat' : 'Kaydet ve kapat') + '</button></div></div>';
  setTimeout(paintEval, 0);
  return h;
}
/* Cevapsız kalanlar, ekrandaki sırasıyla: madde blokları ve (verilmediyse) kanaat notu. Puanlamanın saydığı ölçüye bakılır. */
let missAt = null;
function missingEls(c) {
  const out = [];
  if (!c.form || c.ro) return out;
  for (const sec of c.form.sections) for (const it of sec.items) {
    const r = c.sc.items[it.id], card = $('#q-' + it.id);
    if (!r || !card || r.done) continue;
    const blocks = $$('.mb', card);
    r.letters.forEach((L, k) => { if (!L && blocks[k]) out.push(blocks[k]); });
  }
  // kanaat notu ancak maddeler bitince sıraya girer: düğmedeki sayı ile durak sayısı aynı kalsın
  const kan = !out.length && c.sc.km && (c.rec.kanaat == null || c.rec.kanaat === '') ? $('.kan') : null;
  if (kan) out.push(kan.closest('.fld'));
  return out;
}
function paintEval() {
  if (V.name !== 'eval') return;
  const c = evalCtx(); if (!c.form) return;
  const sc = c.sc, left = sc.total - sc.answered, hr = sc.method === 'hr';
  $('#pbar').style.width = (sc.total ? sc.answered / sc.total * 100 : 0) + '%';
  $('#pcount').textContent = sc.answered + ' / ' + sc.total + ' madde yanıtlandı';
  $('#pscore').innerHTML = !hr ? (sc.final == null ? '' : 'Puan: <b>' + fmt(sc.final) + '</b>')
    : [sc.yet == null ? '' : 'Yetkinlik <b>' + fnum(sc.yet, 1) + '</b>', sc.gor == null ? '' : 'Görev <b>' + fnum(sc.gor) + '</b> / ' + sc.gmax].filter(Boolean).join(' · ');
  const ga = $('#ss--gorall'); if (ga) ga.textContent = 'Ortalama ' + fnum(sc.gor) + ' / ' + sc.gmax;
  for (const s of sc.secs) {
    const el = $('#ss-' + s.id); if (!el) continue;
    el.textContent = s.kind === 'gor' ? fnum(s.score) + ' / ' + sc.gmax
      : s.kind === 'yet' ? (s.score == null ? '' : fnum(s.score, 1) + ' puan · ') + 'ağırlık ' + fnum(s.allA)
        : (s.score == null ? '' : fmt(s.score) + ' puan');
  }
  for (const sec of c.form.sections) for (const it of sec.items) {
    const el = $('#qs-' + it.id), r = sc.items[it.id]; if (!el || !r) continue;
    if (!r.done) { el.textContent = r.n + ' / ' + r.of; el.title = 'Yanıtlanan madde sayısı'; }
    else if (r.kind === 'gor') { el.textContent = fnum(r.pts) + ' / ' + sc.gmax; el.title = 'Görevin puanı' + (r.of > 1 ? ' (maddelerinin ortalaması)' : ''); }
    else if (r.kind === 'yet') {      // harf, maddelerin ortalamasından; değer İK ölçeğinden
      el.innerHTML = '<b>' + r.letter + '</b> · ' + fnum(r.deger);
      el.title = (r.of > 1 ? 'Maddelerin ortalaması ' + fnum(r.avg, 1) + ' → ' : '') + r.letter + ' (' + (st().levels[r.letter] || '') + ') · değer ' + fnum(r.deger) + ' × ağırlık ' + fnum(r.w) + ' = ' + fnum(r.pxa);
    } else { el.textContent = fmt(r.val); el.title = 'Sorunun puanı (maddelerinin ortalaması)'; }
  }
  // "Cevapsızı göster": form yarım kaldıysa (ya da yalnız kanaat notu eksikse) görünür
  const miss = missingEls(c), pm = $('#pmiss');
  if (pm) { pm.hidden = !miss.length || !sc.answered; pm.textContent = left ? 'Cevapsızı göster (' + left + ') ↓' : 'Kanaat notuna git ↓'; }
  $$('.mb.miss,.fld.miss').forEach(e => { if (!miss.includes(e)) e.classList.remove('miss'); });
  const g = C.grade(sc.final, st());
  $('#fscore').innerHTML = sc.final == null ? '–' : fmt(sc.final) + ' ' + gradeHtml(sc.final);
  $('#fhint').textContent = sc.complete ? (g ? g.label : '') + (hr && c.rec.type === 'self' ? ' · kanaat notu hariç' : '') : (left ? left + ' madde kaldı' : 'Kanaat notu bekleniyor');
}
/* --- İmza --- */
function vSign() {
  const ts = tasks().map(t => Object.assign({}, t, stat(t.type, t.p.id))), miss = ts.filter(x => x.state !== 'done');
  let h = topbar('İmzala ve gönder', S.me.name, 'home') + '<div class="wrap">';
  h += miss.length ? '<div class="note"><b>' + miss.length + ' değerlendirme tamamlanmadı:</b> ' + miss.map(x => esc(x.type === 'self' ? 'Kendi değerlendirmem' : x.type === 'up' ? x.p.name + ' (' + x.form.name + ')' : x.p.name)).join(', ') + '. Tamamlamadan imzalamanız önerilmez.</div>'
    : '<div class="note ok">Tüm değerlendirmeleriniz tamamlandı.</div>';
  h += '<div class="q"><div class="fld"><label>İmzanız</label><small>Parmağınızla, kalemle veya fareyle imzalayın. İmzaladıktan sonra formlarınız kilitlenir ve PDF çıktılarında bu imza yer alır.</small><div class="sig" id="sigbox"><canvas id="sigc" width="700" height="240"></canvas></div></div>' +
    '<div class="row"><button class="btn ghost" data-a="sigclear">Temizle</button><span class="sp"></span><button class="btn red" data-a="dosign">İmzala ve gönder</button></div></div></div>';
  return h;
}
let sigInk = false;
function initSig() {
  const cv = $('#sigc'), ctx = cv.getContext('2d'); sigInk = false;
  ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1b4d';
  let on = false;
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.onpointerdown = e => { on = true; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + .1, y + .1); ctx.stroke(); sigInk = true; $('#sigbox').classList.add('ink'); e.preventDefault(); };
  cv.onpointermove = e => { if (!on) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); e.preventDefault(); };
  cv.onpointerup = cv.onpointercancel = () => { on = false; };
}

/* --- PDF / yazdırma ---
   İK formları (öz değerlendirme, yönetici değerlendirmesi) İK'nın "Performans Değerlendirme Sonuç Formu" düzeninde basılır:
   1. sayfa sonuç tabloları, 2. sayfa görüşler ve imzalar, isteğe bağlı ek sayfada madde madde seçilen ifadeler.
   "Yöneticimi değerlendir" formu sade bir tabloyla basılır. */
function vPrint() {
  const by = V.by || S.me.id, about = person(V.about), evr = person(by) || { name: '' }, x = stat(V.type, V.about, by), f = x.form, rec = x.rec, sc = x.sc, s = st();
  const bar = extra => '<div class="pbar"><button class="tbtn back" data-a="back">‹</button><span class="sp" style="flex:1">PDF önizleme</span>' + (extra || '') + '</div>';
  if (!f || !about) { V.title = s.appTitle; return bar() + '<div class="wrap"><div class="note">Bu görev için tanımlı bir değerlendirme formu yok.</div></div>'; }
  const hr = sc.method === 'hr', ek = hr && V.ek !== false, down = V.type === 'down', g = C.grade(sc.final, s), sub = subOf(by);
  const dept = (cfg().departments.find(d => d.id === roleOf(about).deptId) || {}).name || '';
  const selfNotes = (down && (S.recs[C.key(year(), 'self', V.about, V.about)] || {}).notes) || {};
  // Kısa formlarda (aşağıdan yukarı) başlık formun adıdır: "Yöneticimi Değerlendir", "Otomasyon Sorumlusunu Değerlendir", "Bölüm Müdürünü Değerlendir"…
  const heading = V.type === 'self' ? 'PERFORMANS ÖZ DEĞERLENDİRME FORMU' : V.type === 'up' ? upper(f.name) + ' FORMU' : 'PERFORMANS DEĞERLENDİRME SONUÇ FORMU';
  V.title = about.name + '_' + year() + '_' + (V.type === 'self' ? 'Oz_Degerlendirme' : V.type === 'up' ? String(f.name).replace(/[^\wığüşöçİĞÜŞÖÇ]+/g, '_') + '_' + evr.name : 'Performans');
  const secOf = id => sc.secs.find(z => z.id === id) || {};
  const box = (t, v, cls) => '<div class="box ' + (cls || '') + '"><b>' + t + '</b>' + esc(v || '') + '</div>';
  const sgn = (ttl, name, date, img, wet) => '<table class="sg"><tr><th colspan="3">' + ttl + '</th></tr><tr><td><small>Adı Soyadı</small>' + esc(name) + '</td><td><small>Tarih</small>' + (date || (wet ? '…… / …… / …………' : '')) + '</td><td><small>İmza</small>' + (img ? '<img src="' + img + '" alt="imza">' : '') + '</td></tr></table>';
  const gtxt = g ? g.g + ' – ' + esc(g.label) : '–';
  const rng = (b, i) => (b[1] || 1) + ' – ' + (i ? s.bands[i - 1][1] - 1 : 100);
  let h = bar((hr ? '<label class="pchk"><input type="checkbox" data-ek' + (ek ? ' checked' : '') + '>Ek: seçilen ifadeler</label>' : '') + '<button class="btn red sm" data-a="doprint">Yazdır / PDF olarak kaydet</button>') +
    '<div class="pwrap"><div class="sheet' + (hr && f.sections.reduce((a, z) => a + z.items.length, 0) > 28 ? ' dense' : '') + '">';      // uzun (yönetici) formu: 1. sayfa tek A4'e sığsın
  h += '<div class="ph"><div class="lg">' + logo() + '</div><div class="ct"><b>' + esc(s.company) + '</b><span>' + heading + ' (' + year() + ')</span></div><div class="fn">' + (s.formNo && hr ? 'Form No: ' + esc(s.formNo) + '<br>' : '') + fdate(Date.now()) + '</div></div>';
  h += '<table class="inf"><tr><td>Personelin Adı Soyadı</td><td>' + esc(about.name) + '</td><td>Sicil No</td><td>' + esc(about.sicil || '') + '</td></tr><tr><td>Bölümü</td><td>' + esc(dept) + '</td><td>Yılı</td><td>' + year() + '</td></tr>' +
    '<tr><td>Unvanı</td><td>' + esc(about.title || roleOf(about).name) + '</td><td>Değerlendiren</td><td>' + esc(evr.name) + (V.type === 'self' ? ' (öz değerlendirme)' : '') + '</td></tr></table>';

  if (!hr) {      // "Yöneticimi değerlendir": her madde seçilen ifadesiyle, soru puanı madde ortalaması
    for (const sec of f.sections) {
      h += '<table class="sh"><tr><th>' + esc(sec.title) + '</th><th class="c" style="width:18mm">Harf</th><th class="c" style="width:14mm">Puan</th></tr>';
      for (const it of sec.items) {
        const r = sc.items[it.id], a = ansOf(rec, it);
        h += '<tr><td><b>' + esc(it.t) + '</b>' + mds(it).map((m, k) => { const L = a[m.id], nm = mName(it, m, k); return '<div class="d"><i>' + (L || '–') + '</i>' + (nm ? '<span>' + esc(nm) + (L ? ':' : '') + '</span> ' : '') + (L ? esc(mText(m, L)) : '') + '</div>'; }).join('') +
          '</td><td class="c"><b>' + (r.n ? r.letters.map(l => l || '–').join(' · ') : '–') + '</b></td><td class="c">' + (r.val == null ? '–' : fmt(r.val)) + '</td></tr>';
      }
      h += '<tr><th>Bölüm puanı</th><th class="c" colspan="2">' + fmt(secOf(sec.id).score) + '</th></tr></table>';
    }
    h += '<table><tr class="tot"><td>TOPLAM PUAN</td><td class="c" style="width:26mm">' + fmt(sc.final) + '</td><td class="c" style="width:70mm">' + gtxt + '</td></tr></table>' +
      '<div class="leg">' + s.bands.map((b, i) => b[0] + ' – ' + esc(b[2]) + ' (' + rng(b, i) + ')').join(' &nbsp;·&nbsp; ') + (sc.complete ? '' : ' &nbsp;·&nbsp; <b>Değerlendirme henüz tamamlanmadı.</b>') + '</div>' +
      '<h4>Görüşler</h4>' + notesOf('up', f).map(([k, label]) => box(esc(label), rec.notes[k])).join('') + sgn('DEĞERLENDİREN', evr.name, sub && sub.sig ? fdate(sub.signedAt) : '', sub && sub.sig, !(sub && sub.sig));
    return h + '</div></div>';
  }

  // ---- 1. sayfa: yetkinlikler (P = harf, DEĞER = harfin değeri, A = ağırlık, P×A) ----
  h += '<table class="yk"><tr><th>YETKİNLİK</th><th class="c" style="width:13mm">P</th><th class="c" style="width:17mm">DEĞER</th><th class="c" style="width:13mm">A</th><th class="c" style="width:19mm">P×A</th></tr>';
  let ri = 0;
  for (const sec of f.sections) {
    if (sec.kind === 'gor') continue;
    const ss = secOf(sec.id), R = ROMAN[ri++] || String(ri);
    h += '<tr class="sh"><th colspan="5">' + R + ' - ' + esc(upper(sec.title)) + '</th></tr>';
    for (const it of sec.items) {
      const r = sc.items[it.id];
      h += '<tr><td>' + esc(it.t) + '</td><td class="c"><b>' + (r.letter || '–') + '</b></td><td class="c">' + fnum(r.deger) + '</td><td class="c">' + fnum(r.w) + '</td><td class="c">' + fnum(r.pxa) + '</td></tr>';
    }
    h += '<tr class="sub"><td>' + R + '. PERFORMANS PUANI =</td><td class="c" colspan="2">' + fnum(ss.score) + '</td><td class="c">' + fnum(ss.sumA) + '</td><td class="c">' + fnum(ss.sumPxA) + '</td></tr>';
  }
  const gy = C.grade(sc.yet, s);
  h += '<tr class="tot"><td>YETKİNLİK DEĞERLENDİRME PUANI</td><td class="c" colspan="2">' + fnum(sc.yet) + '</td><td class="c" colspan="2">' + (gy ? gy.g : '–') + '</td></tr></table>';
  // ---- görev tanımına göre yetkinlik (0–4) ----
  const gs = f.sections.filter(z => z.kind === 'gor');
  if (gs.length) {
    h += '<table class="gt"><tr class="sh"><th>' + (ROMAN[ri] || '') + ' - GÖREV TANIMINA GÖRE YETKİNLİK</th><th class="c" style="width:17mm">PUAN</th><th class="c" style="width:17mm">MAKS.</th></tr>';
    gs.forEach((sec, gi) => {
      h += '<tr class="grp"><td>' + (gi + 1) + '. ' + esc(sec.title) + '</td><td class="c">' + fnum(secOf(sec.id).score) + '</td><td class="c">' + sc.gmax + '</td></tr>' +
        sec.items.map((it, k) => '<tr><td class="in">' + ('abcdefghijklmnopqrstuvwxyz'[k] || '•') + '. ' + esc(String(it.q || '').trim() || it.t) + '</td><td class="c">' + fnum(sc.items[it.id].pts) + '</td><td class="c">' + sc.gmax + '</td></tr>').join('');
    });
    h += '<tr class="tot"><td>Ortalama</td><td class="c">' + fnum(sc.gor) + '</td><td class="c">' + sc.gmax + '</td></tr></table>';
  }
  // ---- kategoriler: yetkinlik %80 + görev tanımı %10 + kanaat notu 10 (ağırlıklar ayarlardan, kanaat üst sınırı formdan) ----
  const kmF = Math.max(0, Math.min(100, +f.kanaatMax || 0)), share = (sc.wY + sc.wG) || 1;
  const aY = (100 - kmF) * sc.wY / share, aG = (100 - kmF) * sc.wG / share;
  const pY = sc.yet == null ? null : sc.yet * aY / 100, pG = sc.gorPct == null ? null : sc.gorPct * aG / 100, kan = down ? fnum(sc.kan) : '–';
  h += '<table class="kt"><tr><th>KATEGORİLER</th><th class="c">PUANLAR</th><th class="c">MAKS. PUAN</th><th class="c">A. ORT.</th><th class="c">GENEL TOP.</th><th class="c">AĞIRLIKLI ORT.</th></tr>' +
    '<tr><td>Ana Değerlendirme Raporu</td><td class="c">' + fnum(sc.yet) + '</td><td class="c">100</td><td class="c">' + fnum(aY) + '</td><td class="c">' + fnum(sc.yet) + '</td><td class="c">' + fnum(pY) + '</td></tr>' +
    (sc.wG ? '<tr><td>Görev Tanımına Göre Yetkinlik</td><td class="c">' + fnum(sc.gor) + '</td><td class="c">' + sc.gmax + '</td><td class="c">' + fnum(aG) + '</td><td class="c">' + fnum(sc.gorPct) + '</td><td class="c">' + fnum(pG) + '</td></tr>' : '') +
    (kmF ? '<tr><td>Kanaat Notu' + (down ? '' : ' <small>(öz değerlendirmede verilmez)</small>') + '</td><td class="c">' + kan + '</td><td class="c">' + fnum(kmF) + '</td><td class="c">' + fnum(kmF) + '</td><td class="c">' + kan + '</td><td class="c">' + kan + '</td></tr>' : '') +
    (down || !kmF
      ? '<tr class="tot"><td>TOPLAM PERFORMANS</td><td class="c">' + fnum(sc.final) + '</td><td class="c">100</td><td class="c">100</td><td class="c" colspan="2">' + gtxt + '</td></tr>'
      : '<tr class="sub"><td>Ara toplam (kanaat notu hariç)</td><td class="c">' + fnum(pY == null && pG == null ? null : (pY || 0) + (pG || 0)) + '</td><td class="c">' + fnum(100 - kmF) + '</td><td class="c">' + fnum(100 - kmF) + '</td><td class="c" colspan="2"></td></tr>' +
        '<tr class="tot"><td>ÖZ DEĞERLENDİRME PUANI (100 üzerinden)</td><td class="c">' + fnum(sc.final) + '</td><td class="c">100</td><td class="c">100</td><td class="c" colspan="2">' + gtxt + '</td></tr>') +
    '</table>';
  if (down) h += '<table class="aks"><tr><th style="width:60%">UYGUN AKSİYON</th><th>POTANSİYEL DEĞERLENDİRMESİ</th></tr><tr><td>' + s.actions.map((a, i) => '<div><span class="cb">' + (String(rec.notes.aksiyon) === String(i) ? 'X' : '') + '</span>' + esc(a) + '</div>').join('') +
    '</td><td><div><span class="cb">' + (rec.notes.pot === 'var' ? 'X' : '') + '</span>Var &nbsp;&nbsp;&nbsp; <span class="cb">' + (rec.notes.pot === 'yok' ? 'X' : '') + '</span>Yok</div><div class="sm">Ölçütler: inisiyatif, yaratıcılık, analiz yeteneği, problem çözme, liderlik.</div></td></tr></table>';
  h += '<table class="acik"><tr><th>AÇIKLAMA</th>' + s.bands.map((b, i) => '<td class="' + (sc.complete && g && g.g === b[0] ? 'on' : '') + '"><b>' + b[0] + '</b> – ' + esc(b[2]) + '<br>' + rng(b, i) + '</td>').join('') + '</tr></table>';
  if (!sc.complete) h += '<div class="leg"><b>Değerlendirme henüz tamamlanmadı</b> (' + sc.answered + ' / ' + sc.total + ' madde yanıtlandı' + (down && sc.km && sc.kan == null ? ', kanaat notu verilmedi' : '') + '); puanlar geçicidir.</div>';

  // ---- 2. sayfa: görüşler ve imzalar ----
  const ph2 = '<div class="ph2"><b>' + esc(about.name) + '</b> · ' + heading + ' (' + year() + ')</div>';
  h += '<div class="pgb">' + ph2;
  if (down) {
    h += '<h4>A. DEĞERLENDİRENİN GÖRÜŞLERİ</h4>' + box('Performansın Yorumlanması', rec.notes.yorum, 'lines') + box('Güçlü Yönleri', rec.notes.guclu) + box('Geliştirilmesi Gereken Yönler', rec.notes.gelisim) + box('Önerilen Eğitimler', rec.notes.egitim) + box('Diğer Yorumlar', rec.notes.diger) +
      sgn('DEĞERLENDİREN', evr.name, sub && sub.sig ? fdate(sub.signedAt) : fdate(rec.at), sub && sub.sig) +
      '<h4>B. DEĞERLENDİRİLENİN GÖRÜŞLERİ</h4>' + box('Performansın Yorumlanması ile İlgili Görüşleri', selfNotes.yorum, 'lines') + box('Kişisel Beklentileri', selfNotes.beklenti, 'lines') + sgn('DEĞERLENDİRİLEN', about.name, '', '', true);
  } else {
    h += '<h4>DEĞERLENDİRİLENİN GÖRÜŞLERİ</h4>' + NOTES.self.map(([k, label]) => box(label, rec.notes[k], k === 'yorum' ? 'lines' : '')).join('') +
      sgn('DEĞERLENDİRİLEN', evr.name, sub && sub.sig ? fdate(sub.signedAt) : '', sub && sub.sig, !(sub && sub.sig)) + sgn('YÖNETİCİ', (person(about.managerId) || {}).name || '', '', '', true);
  }
  h += '</div>';

  // ---- ek: seçilen ifadeler (yetkinlik harfinin / görev puanının hangi ifadelerden çıktığı) ----
  if (ek) {
    h += '<div class="pgb">' + ph2 + '<h4>EK – SEÇİLEN İFADELER</h4><div class="leg">Yetkinliklerde harf, maddelerde seçilen ifadelerin ortalamasından çıkar. Görev tanımında her ifade 4’ten 0’a puandır; görevin puanı maddelerinin ortalamasıdır.</div>';
    let r2 = 0, g2 = 0;
    for (const sec of f.sections) {
      const gor = sec.kind === 'gor';
      h += '<table class="ekt"><tr class="sh"><th style="width:13mm" class="c">' + (gor ? 'PUAN' : 'HARF') + '</th><th>' + esc(gor ? 'GÖREV TANIMI · ' + (++g2) + '. ' + sec.title : (ROMAN[r2++] || '') + ' - ' + upper(sec.title)) + '</th></tr>';
      for (const it of sec.items) {
        const r = sc.items[it.id], a = ansOf(rec, it, gor);
        h += '<tr><td class="c"><b>' + (r.done ? (gor ? fnum(r.pts) : r.letter) : '–') + '</b></td><td><b>' + esc(it.t) + '</b>' + mds(it).map((m, k) => { const L = a[m.id], nm = mName(it, m, k); return '<div class="d"><i>' + (L ? (gor ? fnum(C.PTS[L]) : L) : '–') + '</i>' + (nm ? '<span>' + esc(nm) + (L ? ':' : '') + '</span> ' : '') + (L ? esc(mText(m, L)) : '') + '</div>'; }).join('') + '</td></tr>';
      }
      h += '</table>';
    }
    h += '</div>';
  }
  return h + '</div></div>';
}
/* --- Yönetim --- */
const TABS = [['ozet', 'Genel bakış'], ['personel', 'Personel'], ['gorevler', 'Görevler'], ['formlar', 'Formlar'], ['ayarlar', 'Ayarlar']];
function vAdmin() {
  // Taslakta "değerlendireni değerlendir" ayarı her zaman görev bazlıdır (eski düzendeki veri de buna çevrilir; davranış aynı kalır).
  if (!D) { D = C.upNorm(C.clone(cfg())); C.normForms(D.forms); if (!D.settings.hr) D.settings.hr = C.clone(C.HR); Ddirty = false; }
  let h = topbar('Yönetim', st().company + ' · ' + year() + ' · ' + verTxt(), 'home') + '<div class="tabs">' + TABS.map(([k, t]) => '<button class="' + (V.tab === k ? 'on' : '') + '" data-a="tab" data-tab="' + k + '">' + t + '</button>').join('') + '</div><div class="wrap wide' + (V.tab === 'ozet' ? ' xl' : '') + '">';
  if (MODE === 'gh' && !ghRoot()) h += '<div class="note info">' + esc(PDGh.MSG.root) + ' Bu ekranları görüntüleyebilirsiniz.</div>';
  h += { ozet: aOzet, personel: aPersonel, gorevler: aGorevler, formlar: aFormlar, ayarlar: aAyarlar }[V.tab]();
  h += '</div><div class="savebar' + (Ddirty ? ' on' : '') + '" id="savebar"><div class="in"><span>Kaydedilmemiş değişiklikler var</span><span class="sp"></span><button class="btn ghost sm" data-a="discard">Vazgeç</button><button class="btn red sm" data-a="savecfg">Kaydet</button></div></div>';
  return h;
}
function touch() { Ddirty = true; const b = $('#savebar'); if (b) b.classList.add('on'); }
const recsAbout = (pid, type) => Object.values(S.recs).filter(r => r.year === year() && r.type === type && r.about === pid);
function evBadge(r) {
  const f = formFor(r.type, r.about); if (!f) return '';
  const sc = C.score(f, r, st()), by = person(r.by) || { name: '?' };
  return '<span class="ev">' + (r.type === 'self' ? '' : '<small>' + esc(by.name) + '</small> ') + (sc.complete ? '<b class="scr">' + fmt(sc.final) + '</b> ' + gradeHtml(sc.final) : '<span class="pill wip">' + sc.answered + '/' + sc.total + '</span>') + '</span>';
}
/* --- Genel bakış ---
   "Kim, kime puan verdi" tablosu (bölümün kendi çizelgesindeki düzen): satırlar kişiler, sütunlar değerlendirilen görevler.
   Her sütun çifti: kişi o değerlendirmeyi yapacak mı (✓ / boş kutu) ve sonucu. İkinci görünüm aynı tabloyu puanı alan kişiye göre
   kurar ("kim, kimden puan aldı"). Aynı kişilerce değerlendirilen ve aynı kişileri değerlendiren görevler tek sütunda toplanır
   (ör. teknisyen + müşteri temsilcisi + yedek parça / mikro ihracat). */
function ozData() {
  const c = cfg(), ppl = c.people.filter(p => p.active), rid = id => (person(id) || {}).roleId, pairs = [], sig = {};
  // Görev tanımlarına göre yapılması beklenen bütün değerlendirmeler
  for (const p of ppl) for (const t of tasksFor(c, p)) if (formFor(t.type, t.p.id)) pairs.push({ type: t.type, by: p.id, about: t.p.id });
  for (const x of pairs) {
    if (x.type === 'self') continue;
    const a = rid(x.by), b = rid(x.about);
    (sig[a] = sig[a] || {})['>' + b + ':' + x.type] = 1; (sig[b] = sig[b] || {})['<' + a + ':' + x.type] = 1;
  }
  const groups = [];
  c.roles.forEach((r, i) => {
    if (!sig[r.id]) return;                                    // kimseyi değerlendirmeyen, kimsenin de değerlendirmediği görev: sütunu olmaz
    const s = Object.keys(sig[r.id]).sort().join(' ');
    let g = groups.find(z => z.s === s);
    if (!g) groups.push(g = { s, ids: [], names: [], ord: i });
    g.ids.push(r.id); g.names.push(shortRole(r)); g.ord = Math.max(g.ord, i);
  });
  groups.sort((a, b) => b.ord - a.ord);                        // çizelgedeki sıra: en alttaki görevden bölüm müdürüne doğru
  return { ppl, pairs, groups, rid };
}
const ozScore = x => { const r = S.recs[C.key(year(), x.type, x.by, x.about)]; return r ? C.score(formFor(x.type, x.about), r, st()) : null; };
/* Tablodaki bir hücre: tek değerlendirme → harf ve puan (sürüyorsa yanıtlanan / toplam madde, başlanmadıysa "Bekliyor").
   Birden çok kişi (ör. yöneticinin ekibine verdikleri, ekibin bölüm müdürüne verdikleri) → ORTALAMA ALINMAZ: her kişinin net puanı
   adıyla alt alta yazılır (got: adlar puanı verenlerdir; değilse puanı alanlar). */
const recShown = r => r.type === 'up' || r.by === S.me.id && r.type !== 'self' || shown(evKey(r.type === 'self', r.by));      // gizlenen değerlendirenin puanı mı?
function ozCell(list, got, named) {
  const one = sc => !sc ? '<span class="pill">Bekliyor</span>' : sc.complete ? gradeHtml(sc.final) + '<b class="scr">' + fmt(sc.final) + '</b>' : '<span class="pill wip" title="Yanıtlanan / toplam madde">' + sc.answered + ' / ' + sc.total + '</span>';
  const scs = list.map(ozScore);
  if (scs.length === 1 && !named) return one(scs[0]);          // named: listeden kişi gizlendiyse kalanın kimin puanı olduğu yine yazılır
  return '<small class="olh">' + scs.filter(sc => sc && sc.complete).length + ' / ' + scs.length + ' tamamlandı</small><div class="ol">' + list.map((x, i) => {
    const n = (person(got ? x.by : x.about) || {}).name || '?';
    return '<div><span class="oln" title="' + esc(n) + '">' + esc(n) + '</span><span class="olv">' + one(scs[i]) + '</span></div>';
  }).join('') + '</div>';
}
function aOzet() {
  const d = ozData(), ppl = d.ppl, got = V.oz === 'got';
  const nSigned = ppl.filter(p => signed(p.id)).length, nDone = d.pairs.filter(x => { const sc = ozScore(x); return !!(sc && sc.complete); }).length;
  const cols = d.groups.filter(g => d.pairs.some(x => x.type !== 'self' && g.ids.includes(d.rid(got ? x.by : x.about))));
  let h = '<div class="row" style="margin:6px 0 14px"><div><h1 style="font-size:20px">' + year() + ' değerlendirme durumu</h1><p style="color:var(--mute);font-size:14px">' + nDone + ' / ' + d.pairs.length + ' değerlendirme tamamlandı · ' + nSigned + ' / ' + ppl.length + ' kişi formlarını imzalayıp gönderdi</p></div><span class="sp"></span><button class="btn ghost sm" data-a="csv">Excel\'e aktar (CSV)</button></div>';
  h += schemeNote() + birlesimNote();
  h += showBar(d.pairs.filter(x => x.type !== 'up' && (x.type === 'self' || x.by !== S.me.id)).map(x => [evKey(x.type === 'self', x.by), evLabel(x.type === 'self', x.by)]));
  h += '<div class="row" style="margin-bottom:10px"><div class="seg"><button class="' + (got ? '' : 'on') + '" data-a="ozview" data-v="gave">Kim, kime puan verdi</button><button class="' + (got ? 'on' : '') + '" data-a="ozview" data-v="got">Kim, kimden puan aldı</button></div><span class="sp"></span>' + viewBtn() + '</div>';
  // Gizlenen kişi: satırı çizilmez; başkasının hücresinde adı (puan verilen ya da aşağıdan yukarı puan veren olarak) geçmez
  const out = id => id !== S.me.id && isHidden(id), pairShown = x => x.type === 'self' || (got ? !(x.type === 'up' && out(x.by)) : !out(x.about));
  h += '<div class="note info" style="margin-bottom:12px">Ayrıntıyı görmek, imzayı kaldırmak' + (canDelRec() ? ' ya da bir <b>değerlendirmeyi silmek</b>' : '') + ' için kişinin satırına dokunun.</div>';
  const yn = '<th class="yn">Evet/<wbr>Hayır</th><th class="pv">Puan</th>', N = 4 + cols.length * 2;
  h += '<div class="tblw"><table class="t mx"><tr><th rowspan="3" class="pn">Personel</th><th colspan="2" rowspan="2" class="gl gt">Kendine verdiği puan</th>' +
    (cols.length ? '<th colspan="' + cols.length * 2 + '" class="gl gs">' + (got ? 'Kimden aldığı puan' : 'Kime verdiği puan') + '</th>' : '') + '<th rowspan="3" class="gl">İmza</th></tr>' +
    '<tr>' + cols.map(g => '<th colspan="2" class="gl gt">' + g.names.map(esc).join('<i> · </i>') + '</th>').join('') + '</tr><tr>' + yn + cols.map(() => yn).join('') + '</tr>';
  // Evet → yapılacak değerlendirme var: sonucu yazılır.  Hayır → neden yapılmadığı yazılır (çizelgedeki gibi).
  let tall = false;      // satırda kişi kişi liste varsa hücreler üstten hizalanır
  const cell = (list, why) => {
    if (list.length > 1) tall = true;
    const vis = list.filter(x => recShown(x) && pairShown(x));
    return list.length ? '<td class="yn"><span class="yb on">✓</span></td><td class="pv' + (vis.length > 1 ? ' ml' : '') + '">' + (vis.length ? ozCell(vis, got, list.length > 1) : '') + '</td>' :'<td class="yn"><span class="yb"></span></td><td class="pv na">' + why + '</td>';
  };
  for (const r of cfg().roles) {
    const g = ppl.filter(p => p.roleId === r.id && !out(p.id)); if (!g.length) continue;
    h += '<tr class="grpr"><td colspan="' + N + '">' + esc(r.name) + '</td></tr>';
    for (const p of g) {
      tall = false;
      const body = cell(d.pairs.filter(x => x.type === 'self' && x.by === p.id), 'Değerlendirme yapmayacak') +
        cols.map(c => {
          const list = d.pairs.filter(x => x.type !== 'self' && (got ? x.about === p.id && c.ids.includes(d.rid(x.by)) : x.by === p.id && c.ids.includes(d.rid(x.about))));
          const peers = ppl.some(q => q.id !== p.id && c.ids.includes(q.roleId));
          return cell(list, c.ids.includes(p.roleId) ? (peers ? 'Zaten kendisi veya dengi' : 'Zaten kendisi') : got ? 'Değerlendirmeyecek' : 'Değerlendirme yapmayacak');
        }).join('');
      h += '<tr class="clk' + (tall ? ' tall' : '') + '" data-a="person" data-id="' + p.id + '" data-person="' + p.id + '"><td><b>' + esc(p.name) + '</b><br><small style="color:var(--mute)">' + esc(p.title || '') + '</small></td>' + body +
        '<td class="gl sg">' + (signed(p.id) ? '<span class="pill done">' + fdate(subOf(p.id).signedAt) + '</span>' : '<span class="pill">Bekliyor</span>') + '</td></tr>';
    }
  }
  return h + '</table></div><p class="foot" style="text-align:left"><b>Evet / Hayır:</b> ' + (got ? 'o görevdekiler bu kişiyi değerlendirecek mi' : 'kişi o değerlendirmeyi yapacak mı') + ' (Yönetim › Görevler’deki tanımlardan gelir). <b>Puan:</b> tamamlandıysa harf ve puan; sürüyorsa yanıtlanan / toplam madde. Ortalama alınmaz: birden çok kişi söz konusuysa her kişinin puanı adıyla alt alta yazılır.</p>';
}
function vPerson() {
  const p = person(V.id), f = formFor('self', p.id), self = recsAbout(p.id, 'self')[0], downs = recsAbout(p.id, 'down');
  const ups = recsAbout(p.id, 'up').filter(r => !isHidden(r.by));          // gizlenen kişinin yazdıkları (ve ortalamaya etkisi) burada görünmez
  const nm = id => (person(id) || {}).name || '?';
  let h = topbar(p.name, p.title || roleOf(p).name, 'adminback') + '<div class="wrap wide">';
  h += '<div class="row" style="margin-bottom:12px"><span class="pill ' + (signed(p.id) ? 'done' : '') + '">' + (signed(p.id) ? 'İmzaladı: ' + fdate(subOf(p.id).signedAt) : 'Henüz imzalamadı') + '</span>' + (signed(p.id) ? '<button class="btn ghost sm" data-a="reopen" data-id="' + p.id + '">İmzayı kaldır / formları yeniden aç</button>' : '') + '<span class="sp"></span>' + viewBtn() + '</div>';
  // Sil: deneme amaçlı ya da yanlış kişi adına doldurulmuş değerlendirmeler için (GitHub kullanımında yalnızca kurulumu yapan bölüm müdürü)
  const canDel = canDelRec();
  // gave: kişinin yaptığı değerlendirmeler listesi (kimi değerlendirdiği yazılır); değilse hakkındaki değerlendirmeler (kimin yaptığı yazılır)
  const rowsFor = (list, label, gave) => list.map(r => '<div class="pcard"><button class="main" data-a="open" data-type="' + r.type + '" data-id="' + r.about + '" data-by="' + r.by + '"><span class="av">' + esc(initials(nm(gave ? r.about : r.by))) + '</span><span class="pinfo"><b>' + (typeof label === 'function' ? label(r) : label) + '</b><small>' + (gave ? 'Değerlendirilen: ' + esc(nm(r.about)) : 'Değerlendiren: ' + esc(nm(r.by))) + ' · ' + fdate(r.at) + '</small></span>' + (recShown(r) ? evBadge(r).replace(/<small>.*?<\/small> /, '') : '') + '</button><button class="side" data-a="pdf" data-type="' + r.type + '" data-id="' + r.about + '" data-by="' + r.by + '">PDF</button>' +
    (canDel ? '<button class="side del" data-a="delrec" data-k="' + esc(r.k) + '" title="Bu değerlendirmeyi sil">Sil</button>' : '') + '</div>').join('');
  const allCols = (self ? [self] : []).concat(downs), cols = allCols.filter(recShown);
  h += showBar(allCols.concat(Object.values(S.recs).filter(r => r.year === year() && r.by === p.id && r.type === 'down')).filter(r => r.type === 'self' || r.by !== S.me.id)
    .map(r => [evKey(r.type === 'self', r.by), evLabel(r.type === 'self', r.by)]));
  h += '<div class="step"><h2>Bu kişi hakkındaki değerlendirmeler</h2>' + (rowsFor(allCols.filter(r => r === self && recShown(r)), 'Öz değerlendirme') + rowsFor(downs.filter(recShown), 'Yönetici değerlendirmesi') ||
    '<div class="note info">' + (allCols.length ? 'Puanları görmek için yukarıdaki tikleri açın.' : 'Henüz değerlendirme yok.') + '</div>') + '</div>';
  if (f && cols.length) {
    // Soru bazında karşılaştırma: yetkinlikte sorunun harfi (maddeler farklı harf aldıysa yanında madde harfleri), görev tanımında 0–4 puan.
    const scs = cols.map(r => C.score(f, r, st())), hr = f.kind !== 'up';
    const cell = (r, gor) => !r || !r.n ? '–' : !r.done ? '<small>' + r.n + ' / ' + r.of + '</small>' : gor ? '<b>' + fnum(r.pts) + '</b>'
      : hr ? grChip(r.letter) + (r.letters.some(l => l !== r.letter) ? '<small class="ml">' + r.letters.join('·') + '</small>' : '') : '<span class="grs">' + r.letters.map(grChip).join('') + '</span>';
    h += '<div class="step"><h2>Soru bazında karşılaştırma</h2><div class="tblw"><table class="t cmp"><tr><th>Soru</th><th>Ağırlık</th>' + cols.map(r => '<th title="' + esc(r.type === 'self' ? 'Öz değerlendirme' : (person(r.by) || {}).name || '') + '">' + (r.type === 'self' ? 'Öz' : esc(initials((person(r.by) || {}).name))) + '</th>').join('') + '</tr>';
    let ri = 0;
    for (const sec of f.sections) {
      const gor = isGor(f, sec);
      h += '<tr class="grpr"><td colspan="2">' + esc(!hr ? sec.title : gor ? 'Görev tanımı · ' + sec.title : (ROMAN[ri++] || '') + ' · ' + sec.title) + '</td>' + scs.map(sc => { const z = sc.secs.find(q => q.id === sec.id); return '<td>' + (!z || z.score == null ? '' : gor ? fnum(z.score) : fnum(z.score, 1)) + '</td>'; }).join('') + '</tr>' +
        sec.items.map(it => {
          const ms = mds(it), names = ms.map((m, k) => mName(it, m, k)).filter(Boolean);
          return '<tr><td>' + esc(it.t) + (names.length ? '<br><small>' + names.map(esc).join(' · ') + '</small>' : '') + '</td><td>' + (hr && !gor ? fnum(+it.w || 1) : '') + '</td>' + scs.map(sc => '<td>' + cell(sc.items[it.id], gor) + '</td>').join('') + '</tr>';
        }).join('');
    }
    const foot = (label, fn) => '<tr class="sumr"><td colspan="2"><b>' + label + '</b></td>' + scs.map((sc, i) => '<td>' + fn(sc, cols[i]) + '</td>').join('') + '</tr>';
    if (hr) h += foot('Yetkinlik değerlendirme puanı', sc => sc.yet == null ? '–' : fnum(sc.yet, 1) + ' ' + gradeHtml(sc.yet)) +
      (f.sections.some(z => z.kind === 'gor') ? foot('Görev tanımı ortalaması (0–4)', sc => fnum(sc.gor)) : '') +
      foot('Kanaat notu', (sc, r) => r.type === 'down' ? fnum(sc.kan) : '<small>verilmez</small>');
    h += foot(hr ? 'TOPLAM PERFORMANS' : 'Toplam puan', sc => '<b>' + fmt(sc.final) + '</b> ' + gradeHtml(sc.final)) + '</table></div><p class="foot" style="text-align:left">' +
      (hr ? 'Harfin yanındaki küçük harfler, sorunun maddelerine soldan sağa verilen yanıtlardır (maddeler aynı harfi aldıysa gösterilmez). Öz değerlendirmede kanaat notu yoktur; toplamı, kanaat notu hariç 100 üzerinden puandır.' : 'Harfler, sorunun altında yazılı maddelere soldan sağa karşılık gelir.') + '</p></div>';
  }
  // Aşağıdan yukarı değerlendirmeler (kısa form): yöneticiyi / otomasyon sorumlusunu ekibi, bölüm müdürünü bütün çalışanlar değerlendirir.
  const uf = C.activeForm(C.upForm(cfg(), p));
  if (ups.length && uf) {
    const boss = !!roleOf(p).admin, scl = st().scale, low = [], pidx = id => cfg().people.findIndex(x => x.id === id);
    ups.sort((a, b) => pidx(a.by) - pidx(b.by));                // sütunlar personel listesindeki sırayla
    const usc = ups.map(r => C.score(uf, r, st())), N = ups.length + 2;
    // Açık döküm: her sütun bir değerlendiren, her hücre o kişinin o maddeye verdiği harf (net); ortalama yalnızca en sonda, ek bilgi olarak.
    let tb = '';
    for (const sec of uf.sections) for (const it of sec.items) {
      const ms = mds(it);
      if (ms.length > 1 || mName(it, ms[0], 0)) tb += '<tr class="grpr"><td colspan="' + N + '">' + esc(it.t) + '</td></tr>';
      ms.forEach((m, k) => {
        const ls = ups.map(r => ansOf(r, it)[m.id] || ''), got = ls.filter(Boolean), name = mName(it, m, k);
        const avg = got.length ? got.reduce((a, L) => a + scl[L], 0) / got.length : null;
        if (avg != null) low.push({ name: name && name !== it.t ? it.t + ' › ' + name : it.t, avg });
        tb += '<tr><td>' + esc(name || it.t) + '</td>' + ls.map(L => '<td>' + grChip(L) + '</td>').join('') + '<td class="ort">' + (avg == null ? '–' : fmt(avg)) + '</td></tr>';
      });
    }
    const fin = usc.filter(sc => sc.complete);
    tb += '<tr class="sumr"><td><b>Verdiği toplam puan</b></td>' + usc.map(sc => '<td>' + (sc.complete ? '<b>' + fmt(sc.final) + '</b><br>' + gradeHtml(sc.final) : '<small>' + sc.answered + ' / ' + sc.total + '</small>') + '</td>').join('') +
      '<td class="ort">' + (fin.length ? fmt(fin.reduce((a, sc) => a + sc.final, 0) / fin.length) : '–') + '</td></tr>';
    h += '<div class="step"><h2>' + (boss ? 'Çalışanların bölüm müdürü için değerlendirmesi' : 'Ekibinin bu kişi için değerlendirmesi') + ' (' + ups.length + ')</h2>' + rowsFor(ups, esc(uf.name)) +
      '<p class="foot" style="text-align:left;margin:2px 0 10px">Bu değerlendirmeleri yalnızca bölüm müdürü görür' + (boss ? '.' : '; ' + esc(p.name) + ' kendisi göremez.') + '</p>';
    // Geliştirilecek yön tabloyu taramadan görünsün: ortalaması en düşük üç madde
    if (low.length > 3) h += '<div class="note"><b>En düşük puan alan yönler:</b> ' + low.sort((a, b) => a.avg - b.avg).slice(0, 3).map(x => esc(x.name) + ' <b>' + fmt(x.avg) + '</b> ' + gradeHtml(x.avg)).join(' &nbsp;·&nbsp; ') + '</div>';
    h += '<div class="tblw"><table class="t cmp nm"><tr><th>Kim, hangi maddeye ne verdi</th>' + ups.map(r => '<th class="vh"><span>' + esc(nm(r.by)) + '</span></th>').join('') + '<th class="vh"><span>Ortalama</span></th></tr>' + tb + '</table></div></div>';
    // Yazılı görüşler: herkesin yazdığı bir arada
    const cm = notesOf('up', uf).map(([k, label]) => {
      const xs = ups.map(r => [nm(r.by), String((r.notes || {})[k] || '').trim()]).filter(x => x[1]);
      return xs.length ? '<div class="ecard"><span class="lbl">' + esc(label) + '</span>' + xs.map(x => '<p class="cmt"><b>' + esc(x[0]) + ':</b> ' + esc(x[1]) + '</p>').join('') + '</div>' : '';
    }).join('');
    if (cm) h += '<div class="step"><h2>Yazılı görüşler</h2>' + cm + '</div>';
  }
  // Bu kişinin başkaları için doldurduğu formlar (genel bakıştaki "kime verdiği puan" sütunlarının ayrıntısı)
  const ridx = r => cfg().roles.indexOf(roleOf(person(r.about)));
  const gave = Object.values(S.recs).filter(r => r.year === year() && r.by === p.id && (r.type === 'down' || r.type === 'up') && person(r.about) && !isHidden(r.about))
    .sort((a, b) => (a.type === b.type ? 0 : a.type === 'down' ? -1 : 1) || ridx(a) - ridx(b) || String(nm(a.about)).localeCompare(String(nm(b.about)), 'tr'));
  if (gave.length) h += '<div class="step"><h2>Bu kişinin yaptığı değerlendirmeler (' + gave.length + ')</h2>' + rowsFor(gave, r => r.type === 'up' ? esc((formFor('up', r.about) || {}).name || 'Değerlendirme') : 'Yönetici değerlendirmesi', true) + '</div>';
  return h + '</div>';
}
const ghRoot = () => !!(S && S.gh && S.gh.root);
// Değerlendirme silebilir mi: bölüm müdürü (GitHub kullanımında yalnızca kurulumu yapan)
const canDelRec = () => isAdmin() && (MODE !== 'gh' || ghRoot());
/* ---- "Kim kimi değerlendirir" düzenine geçiş (Aralık 2026) ----
   Hazır şablondan kurulmuş veride (görev kimlikleri mud / yon / oto / tek / mt / mi) bölümün çizelgesindeki düzen tek dokunuşla uygulanır:
     • otomasyon sorumlusu teknisyenleri, müşteri temsilcisini ve yedek parça / mikro ihracatı değerlendirir,
     • bu kişiler otomasyon sorumlusunu, herkes bölüm müdürünü kısa bir formla değerlendirir,
     • yöneticiyi otomasyon sorumlusu ve ekibin tamamı değerlendirir (zaten böyleydi), bölüm müdürü öz değerlendirme yapmaz.
   Var olan formlara ve değerlendirmelere dokunulmaz; yalnızca iki kısa form eklenir ve görev tanımları güncellenir.
   Uygulandığında settings.scheme = 2 olur ve uyarı bir daha çıkmaz. Sonrası Yönetim › Görevler'den elle değiştirilebilir. */
const schemeDue = () => {
  if (!S || !canDelRec() || st().scheme >= 2) return false;
  const R = id => cfg().roles.find(r => r.id === id);
  return !!(R('mud') && R('mud').admin && R('yon') && R('oto'));
};
const schemeNote = () => schemeDue() ? '<div class="note info"><b>Yeni değerlendirme düzeni hazır.</b> “Kim kimi değerlendirir” çizelgeniz tek dokunuşla uygulanır: otomasyon sorumlusu ekibi değerlendirir; ekip otomasyon sorumlusunu, herkes bölüm müdürünü kısa bir formla değerlendirir; bölüm müdürü öz değerlendirme yapmaz. <button class="btn sm" data-a="scheme" style="margin:6px 0 0 4px">Düzeni uygula</button></div>' : '';
/* Aynı şeyi soran soruların birleştirilmesi (Ocak 2027, bkz. seed.js › BIRLESIM). Yalnızca ilgili sorular değişir, eski yanıtlar
   silinmez. Uygulandığında settings.birlesim son tur numarası olur; uyarı yeni bir tur eklenirse ya da işaretler sonradan kaybolursa
   (güncellenmemiş bir cihazdan ayar kaydedilmişse) yeniden çıkar. Uygulanmış turların cümlelerine bir daha dokunulmaz. */
const birlesimDue = () => !!S && canDelRec() && PDSeed.birlestir(C.clone(cfg().forms), st().birlesim) > 0;
const birlesimNote = () => birlesimDue() ? '<div class="note info"><b>Tekrar eden sorular için birleştirme hazır.</b> Kalkan maddeler gizlenir, eski cevaplar silinmez. İmzalanmış bir formun bugünkü hâlini saklamak isterseniz önce PDF’ini alın. <button class="btn sm" data-a="birlesim" style="margin:6px 0 0 4px">Soruları birleştir</button></div>' : '';
function schemeApply(c) {
  const seed = seed0(), R = id => c.roles.find(r => r.id === id), low = ['tek', 'mt', 'mi'].filter(R), uniq = a => a.filter((x, i) => a.indexOf(x) === i);
  C.upNorm(c);                                                   // eski düzendeki "bağlı olduğu yöneticiyi değerlendirir" bilgisi kaybolmasın
  for (const id of ['upoto', 'upmud']) if (!c.forms[id]) c.forms[id] = C.clone(seed.forms[id]);
  if (!c.forms[c.settings.upFormId]) { if (!c.forms.up) c.forms.up = C.clone(seed.forms.up); c.settings.upFormId = 'up'; }
  const mud = R('mud'), yon = R('yon'), oto = R('oto');
  oto.evaluates = uniq((oto.evaluates || []).concat(low)); oto.upBy = uniq(oto.upBy.concat(low)); oto.upFormId = 'upoto';
  yon.upBy = uniq(yon.upBy.concat(['oto'], low)); yon.upFormId = c.settings.upFormId;
  mud.noSelf = true; mud.upBy = c.roles.filter(r => r.id !== 'mud' && !r.admin).map(r => r.id); mud.upFormId = 'upmud';
  c.settings.scheme = 2;
  C.normForms(c.forms);
  return c;
}
function aPersonel() {
  const gh = MODE === 'gh', seen = (gh && S.gh && S.gh.seen) || {};
  // GitHub kullanımında PIN yerine kişisel bağlantı: hasPin = bağlantısı üretilmiş · seen = depoda kaydı var (kullanmaya başlamış)
  const access = p => !gh
    ? '<span class="pill ' + (p.hasPin ? 'done' : 'wip') + '">' + (p.hasPin ? 'PIN tanımlı' : 'PIN yok') + '</span><span class="sp"></span><button class="btn ghost sm" data-a="setpin" data-id="' + p.id + '">' + (p.hasPin ? 'PIN yenile' : 'PIN ata') + '</button>'
    : (p.id === (S.gh || {}).rootId ? '<span class="pill done" title="Kurulumu yapan; ayarları değiştirebilen kişi">Kurucu</span>'
      : '<span class="pill ' + (seen[p.id] ? 'done' : p.hasPin ? '' : 'wip') + '"' + (seen[p.id] ? ' title="Değerlendirme kaydetmeye başladı"' : '') + '>' + (seen[p.id] ? 'Kullanıyor' : p.hasPin ? 'Bağlantı hazır' : 'Bağlantı yok') + '</span>') + '<span class="sp"></span>' +
      (p.active ? '<button class="btn ghost sm" data-a="ghlink" data-id="' + p.id + '">' + (p.id === S.me.id ? 'Kendi bağlantım' : p.hasPin ? 'Bağlantıyı göster' : 'Bağlantı üret') + '</button>' : '');
  let h = '<div class="row" style="margin:6px 0 14px"><h1 style="font-size:20px">Personel</h1><span class="sp"></span>' + (gh ? '<button class="btn ghost sm" data-a="genlinks">Eksik bağlantıları üret</button>' : '<button class="btn ghost sm" data-a="genpins">Eksik PIN\'leri üret</button>') + '<button class="btn sm" data-a="addperson">+ Personel ekle</button></div>';
  if (gh) h += '<div class="note info">Her personel uygulamaya <b>kişisel bağlantısıyla</b> girer: bağlantıyı üretin, yalnızca sahibine gönderin (WhatsApp, e-posta…). Kişi bağlantıyı açınca kendi PIN’ini belirler. Yeni eklediğiniz kişi için önce <b>Kaydet</b>’e basın, sonra bağlantısını üretin.</div>';
  for (const r of D.roles) {
    const g = D.people.map((p, i) => [p, i]).filter(([p]) => p.roleId === r.id); if (!g.length) continue;
    h += '<div class="grp">' + esc(r.name) + '</div>';
    for (const [p, i] of g) {
      h += '<div class="ecard"><div class="fg"><div><label>Ad Soyad</label><input type="text" data-bind="people.' + i + '.name" value="' + esc(p.name) + '"></div><div><label>Unvan</label><input type="text" data-bind="people.' + i + '.title" value="' + esc(p.title) + '"></div>' +
        '<div><label>Görev</label><select data-bind="people.' + i + '.roleId" data-re>' + D.roles.map(x => '<option value="' + x.id + '"' + (x.id === p.roleId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
        '<div><label>Bağlı olduğu yönetici</label><select data-bind="people.' + i + '.managerId"><option value="">– Yok –</option>' + D.people.filter(x => x.id !== p.id).map(x => '<option value="' + x.id + '"' + (x.id === p.managerId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' +
        '<div><label>Sicil No</label><input type="text" data-bind="people.' + i + '.sicil" value="' + esc(p.sicil) + '"></div></div>' +
        '<div class="row" style="margin-top:10px"><label class="chk"><input type="checkbox" data-bind="people.' + i + '.active"' + (p.active ? ' checked' : '') + '>Aktif</label>' + access(p) + '<button class="btn ghost sm" data-a="delperson" data-i="' + i + '">Sil</button></div></div>';
    }
  }
  return h;
}
function aGorevler() {
  let h = '<div class="row" style="margin:6px 0 14px"><h1 style="font-size:20px">Görevler ve yetkiler</h1><span class="sp"></span><button class="btn sm" data-a="addrole">+ Görev ekle</button></div><div class="note info">Her görevin kimleri değerlendireceğini ve kimlerin öz değerlendirmesini görebileceğini buradan belirlersiniz. Öz değerlendirmeler, sahibi doldururken de görünür (imza beklenmez); imzalayıp imzalamadığı ayrıca belirtilir. Öz değerlendirmesini görebilen kişi, o çalışanı değerlendirirken her sorunun yanında çalışanın kendine verdiği harfi / puanı da görür; bölüm müdürü ayrıca diğer değerlendirenlerin (yönetici, sorumlu) verdiklerini görür. <b>Değerlendireni değerlendir:</b> bir görevdeki kişiyi (yönetici, otomasyon sorumlusu, bölüm müdürü…) kimlerin kısa formla değerlendireceğini o görevin kartında seçersiniz; bu değerlendirmeleri yalnızca bölüm müdürü görür.</div>';
  const ups = Object.values(D.forms).filter(f => f.kind === 'up');
  D.roles.forEach((r, i) => {
    const others = D.roles.filter(x => x.id !== r.id);
    const chips = (key) => others.map(x => '<label class="chk"><input type="checkbox" data-arr="roles.' + i + '.' + key + '" value="' + x.id + '"' + ((r[key] || []).includes(x.id) ? ' checked' : '') + '>' + esc(x.name) + '</label>').join('');
    h += '<div class="ecard"><div class="fg"><div><label>Görev adı</label><input type="text" data-bind="roles.' + i + '.name" value="' + esc(r.name) + '"></div>' +
      '<div><label>Bölüm</label><select data-bind="roles.' + i + '.deptId">' + D.departments.map(d => '<option value="' + d.id + '"' + (d.id === r.deptId ? ' selected' : '') + '>' + esc(d.name) + '</option>').join('') + '</select></div>' +
      '<div><label>Değerlendirme formu</label><select data-bind="roles.' + i + '.formId">' + Object.values(D.forms).filter(f => f.kind !== 'up').map(f => '<option value="' + f.id + '"' + (f.id === r.formId ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</select></div></div>' +
      '<div style="margin-top:10px"><span class="lbl">Değerlendirdiği görevler</span>' + chips('evaluates') + '</div><div style="margin-top:8px"><span class="lbl">Öz değerlendirmesini görebildiği görevler</span>' + chips('seesSelf') + '</div>' +
      // Aşağıdan yukarı ("değerlendireni değerlendir"): bu görevdeki kişiyi kısa formla kimler değerlendirir, hangi formla
      '<div style="margin-top:8px"><span class="lbl">Bu görevdeki kişiyi kısa formla değerlendiren görevler (değerlendireni değerlendir)</span>' + chips('upBy') + '</div>' +
      (ups.length ? '<div class="fg" style="margin-top:6px"><div><label>Bunun için kullanılan kısa form</label><select data-bind="roles.' + i + '.upFormId">' + ups.map(f => '<option value="' + f.id + '"' + (f.id === r.upFormId ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</select></div></div>' : '') +
      '<div class="row" style="margin-top:8px"><label class="chk"><input type="checkbox" data-bind="roles.' + i + '.noSelf"' + (r.noSelf ? ' checked' : '') + '>Öz değerlendirme yapmaz</label><label class="chk"><input type="checkbox" data-bind="roles.' + i + '.admin"' + (r.admin ? ' checked' : '') + '>Bölüm müdürü yetkisi (her şeyi görür, Yönetim ekranını kullanır)</label><span class="sp"></span><button class="btn ghost sm" data-a="delrole" data-i="' + i + '">Görevi sil</button></div></div>';
  });
  return h;
}
function aFormlar() {
  const ids = Object.keys(D.forms); if (!D.forms[V.fid]) V.fid = ids[0];
  const f = D.forms[V.fid], base = 'forms.' + V.fid, up = f.kind === 'up', scl = D.settings.scale, hrw = D.settings.hr || C.HR;
  V.open = V.open || {};
  const harf = 'Harf değerleri: A=' + scl.A + ', B=' + scl.B + ', C=' + scl.C + ', D=' + scl.D + ', E=' + scl.E;
  let h = '<div class="row" style="margin:6px 0 14px"><h1 style="font-size:20px">Formlar</h1><span class="sp"></span><select data-formsel style="max-width:320px">' + ids.map(id => '<option value="' + id + '"' + (id === V.fid ? ' selected' : '') + '>' + esc(D.forms[id].name) + '</option>').join('') + '</select></div>';
  h += '<div class="row" style="margin-bottom:12px"><button class="btn ghost sm" data-a="dupform">Formu çoğalt</button><button class="btn ghost sm" data-a="expform">Dışa aktar</button><button class="btn ghost sm" data-a="impform">İçe aktar</button>' + (PDSeed().forms[V.fid] ? '<button class="btn ghost sm" data-a="resetform">Varsayılana döndür</button>' : '') + '<button class="btn ghost sm" data-a="delform">Formu sil</button></div>';
  if (up) {
    const sum = f.sections.reduce((a, s) => a + (+s.weight || 0), 0);
    h += '<div class="ecard"><div class="fg"><div><label>Form adı</label><input type="text" data-bind="' + base + '.name" value="' + esc(f.name) + '"></div></div>' +
      '<div class="fg" style="margin-top:8px"><div><label>Formun başında gösterilen açıklama (isteğe bağlı)</label><textarea rows="2" data-bind="' + base + '.intro">' + esc(f.intro || '') + '</textarea></div></div>' +
      '<p class="foot" style="text-align:left">Bu kısa form İK formu değildir; “değerlendireni değerlendir” adımında kullanılır (kimin için kullanılacağı Görevler sekmesinden seçilir): her sorunun puanı maddelerinin ortalamasıdır; bölümler ağırlıklarıyla (toplam <b>' + sum + '</b>) ortalanır. ' + harf + '.</p></div>';
  } else {
    // İK standardı: toplam = yetkinlik × %aY + görev tanımı × %aG + kanaat notu (üst sınır bu formda, ağırlıklar Ayarlar'da)
    const yw = f.sections.filter(s => s.kind !== 'gor').reduce((a, s) => a + s.items.reduce((b, it) => b + (it.off ? 0 : +it.w || 0), 0), 0);
    const km = Math.max(0, Math.min(100, +f.kanaatMax || 0)), wY = f.sections.some(s => s.kind !== 'gor') ? Math.max(0, +hrw.yet || 0) : 0, wG = f.sections.some(s => s.kind === 'gor') ? Math.max(0, +hrw.gor || 0) : 0, share = (wY + wG) || 1;
    h += '<div class="ecard"><div class="fg"><div><label>Form adı</label><input type="text" data-bind="' + base + '.name" value="' + esc(f.name) + '"></div><div><label>Kanaat notu (en fazla puan)</label><input type="number" min="0" max="50" data-bind="' + base + '.kanaatMax" data-num value="' + esc(f.kanaatMax) + '"></div></div>' +
      '<p class="foot" style="text-align:left">İK standardı: <b>Toplam = Yetkinlik × %' + fnum((100 - km) * wY / share, 1) + ' + Görev tanımı × %' + fnum((100 - km) * wG / share, 1) + ' + Kanaat notu (en çok ' + fnum(km) + ')</b>. ' +
      'Yetkinlik ağırlıkları toplamı: <b>' + fnum(yw) + '</b>' + (yw === 100 ? '' : ' – İK formunda 100’dür; farklı bırakırsanız ağırlıklar kendi aralarında oranlanır') + '. ' + harf + ' (Ayarlar sekmesinden değişir).</p></div>';
  }
  // Birleştirilip kalkan soru ve maddeler (off) burada da gösterilmez; dizideki sıraları korunur.
  f.sections.forEach((sec, si) => {
    let no = 0;
    const sb = base + '.sections.' + si, gor = !up && sec.kind === 'gor', sw = sec.items.reduce((a, it) => a + (it.off ? 0 : +it.w || 0), 0);
    h += '<div class="ecard"><div class="fg"><div><label>Bölüm başlığı</label><input type="text" data-bind="' + sb + '.title" value="' + esc(sec.title) + '"></div>' +
      (up ? '<div><label>Bölüm ağırlığı</label><input type="number" min="0" data-bind="' + sb + '.weight" data-num value="' + esc(sec.weight) + '"></div>'
        : '<div><label>Bölüm türü</label><select data-bind="' + sb + '.kind" data-re><option value="yet"' + (gor ? '' : ' selected') + '>Yetkinlik – harf × ağırlık</option><option value="gor"' + (gor ? ' selected' : '') + '>Görev tanımı – 0–4 puan</option></select></div>') + '</div>' +
      (up ? '' : '<p class="hint" style="margin:8px 0 0">' + (gor ? 'Görev tanımı grubu: her soru 0–4 puan alır; grubun puanı sorularının, görev tanımı puanı grupların ortalamasıdır.' : 'Yetkinlik bölümü: her soru bir harf alır ve ağırlığıyla çarpılır. Bu bölümün ağırlık toplamı: <b>' + fnum(sw) + '</b>.') + '</p>') + '<div style="margin-top:12px">';
    sec.items.forEach((it, ii) => {
      if (it.off) return;
      const ib = sb + '.items.' + ii;
      let mk = 0;
      h += '<details class="it" data-id="' + it.id + '"' + (V.open[it.id] ? ' open' : '') + '><summary>' + (++no) + '. ' + esc(it.t || '(başlıksız)') + '<small>' + C.active(it).length + ' madde · ' + (gor ? '0–4 puan' : 'ağırlık ' + esc(it.w)) + '</small></summary><div class="body"><div class="fg"><div><label>Başlık</label><input type="text" data-bind="' + ib + '.t" value="' + esc(it.t) + '"></div>' +
        (gor ? '' : '<div><label>Ağırlık</label><input type="number" min="0" data-bind="' + ib + '.w" data-num value="' + esc(it.w) + '"></div>') + '</div>' +
        '<div style="margin:8px 0"><label class="lbl">' + (gor ? 'Görev (İK formunda yazan görev cümlesi)' : 'Soru') + '</label><textarea rows="2" data-bind="' + ib + '.q">' + esc(it.q) + '</textarea></div>' +
        '<span class="lbl" style="margin-top:12px">Maddeler</span><p class="hint">' +
        (gor ? 'Bir maddenin beş ifadesi sırasıyla 4, 3, 2, 1 ve 0 puandır; değerlendiren iki ifadenin arasında kalırsa ara puan (3,5 · 2,5 · 1,5 · 0,5) verebilir. Görevin puanı maddelerinin ortalamasıdır.'
          : up ? 'Her madde ayrı seçilir ve ayrı puanlanır; sorunun puanı maddelerinin ortalamasıdır.' : 'Her madde ayrı seçilir; sorunun harfi maddelerinin ortalamasından çıkar (örn. B ve C → C).') +
        ' Bir maddenin beş ifadesi aynı konuyu anlatmalı, yalnızca düzeyi değişmelidir. En üst ifade (' + (gor ? '4 puan' : 'A') + ') neredeyse ulaşılmaz düzeyi anlatır: yıl boyunca tek bir istisnası olmayan, örnek gösterilen kişi. İfadeleri boş bırakırsanız seçenek olarak düzey adları (' + esc(D.settings.levels.A) + ' … ' + esc(D.settings.levels.E) + ') görünür.</p><div class="crits">' +
        it.m.map((m, k) => m.off ? '' : '<div class="crit"><div class="crh"><span class="cn">' + (++mk) + '</span><input type="text" placeholder="Madde adı (örn. Hata sıklığı)" data-bind="' + ib + '.m.' + k + '.n" value="' + esc(m.n) + '"><button class="btn ghost sm" data-a="delcrit" data-s="' + si + '" data-i="' + ii + '" data-k="' + k + '">Sil</button></div>' +
          LTR.map((L, oi) => '<div class="optrow"><span class="gr ' + L + '">' + (gor ? C.PTS[L] : L) + '</span><textarea rows="2" data-bind="' + ib + '.m.' + k + '.o.' + oi + '">' + esc(m.o[oi] || '') + '</textarea></div>').join('') + '</div>').join('') +
        '</div><div class="row" style="margin:0 0 14px"><button class="btn ghost sm" data-a="addcrit" data-s="' + si + '" data-i="' + ii + '">+ Madde ekle</button></div>' +
        '<div class="row"><button class="btn ghost sm" data-a="mvitem" data-s="' + si + '" data-i="' + ii + '" data-d="-1">↑ Yukarı</button><button class="btn ghost sm" data-a="mvitem" data-s="' + si + '" data-i="' + ii + '" data-d="1">↓ Aşağı</button><span class="sp"></span><button class="btn ghost sm" data-a="delitem" data-s="' + si + '" data-i="' + ii + '">Soruyu sil</button></div></div></details>';
    });
    h += '</div><div class="row"><button class="btn sm" data-a="additem" data-s="' + si + '">+ ' + (gor ? 'Görev' : 'Soru') + ' ekle</button><span class="sp"></span><button class="btn ghost sm" data-a="delsec" data-s="' + si + '">Bölümü sil</button></div></div>';
  });
  return h + '<button class="btn ghost" data-a="addsec">+ Bölüm ekle</button><div class="note" style="margin-top:14px">Değerlendirme dönemi başladıktan sonra soru silmek veya ağırlık değiştirmek, verilmiş puanları etkiler. Mümkünse dönem başlamadan düzenleyin.</div>';
}
function aAyarlar() {
  const s = D.settings;
  let h = '<h1 style="font-size:20px;margin:6px 0 14px">Ayarlar</h1><div class="ecard"><div class="fg"><div><label>Şirket adı</label><input type="text" data-bind="settings.company" value="' + esc(s.company) + '"></div><div><label>Uygulama başlığı</label><input type="text" data-bind="settings.appTitle" value="' + esc(s.appTitle) + '"></div>' +
    '<div><label>Değerlendirme yılı</label><input type="number" data-bind="settings.year" data-num value="' + esc(s.year) + '"></div><div><label>Form No (PDF\'te görünür)</label><input type="text" data-bind="settings.formNo" value="' + esc(s.formNo) + '"></div></div>' +
    '<p class="foot" style="text-align:left">Yılı değiştirdiğinizde yeni dönem boş başlar; eski yılın kayıtları silinmez, yılı geri alarak görüntüleyebilirsiniz.</p></div>';
  h += '<div class="ecard"><span class="lbl">Puanlama (İK standardı)</span><div class="fg">' + LTR.map(L => '<div><label>' + L + ' – ' + esc(s.levels[L]) + '</label><input type="number" step="0.5" min="0" max="100" data-bind="settings.scale.' + L + '" data-num value="' + esc(s.scale[L]) + '"></div>').join('') + '</div>' +
    '<div class="fg" style="margin-top:10px"><div><label>Yetkinlik ağırlığı (%)</label><input type="number" min="0" max="100" data-bind="settings.hr.yet" data-num value="' + esc(s.hr.yet) + '"></div><div><label>Görev tanımı ağırlığı (%)</label><input type="number" min="0" max="100" data-bind="settings.hr.gor" data-num value="' + esc(s.hr.gor) + '"></div></div>' +
    '<p class="foot" style="text-align:left">Harf değerleri, İK formundaki “DEĞER” sütunudur. <b>Toplam performans = Yetkinlik değerlendirme puanı × %' + fnum(s.hr.yet) + ' + Görev tanımı ortalaması (0–4, yüzdeye çevrilir) × %' + fnum(s.hr.gor) + ' + Kanaat notu.</b> Kanaat notunun üst sınırı her formda ayrıca yazılıdır (Formlar sekmesi; İK formunda 10). Üçünün toplamı 100 olmalıdır; değilse yetkinlik ve görev ağırlıkları kalan puana oranlanır. Harf aralıkları: ' + s.bands.map((b, i) => (b[1] || 1) + '–' + (i ? s.bands[i - 1][1] - 1 : 100) + ' ' + b[0]).join(' · ') + '.</p></div>';
  h += '<div class="ecard"><span class="lbl">Logo</span><div class="row"><div><img src="' + esc(logoSrc(s)) + '" alt="Logo" style="max-height:56px;max-width:220px"></div><span class="sp"></span><button class="btn ghost sm" data-a="logoup">Logo yükle</button>' + (s.logo ? '<button class="btn ghost sm" data-a="logodel">Firma logosuna dön</button>' : '') + '</div><p class="foot" style="text-align:left">Açılış sayfasında ve PDF çıktılarında kullanılır. Logo yüklemezseniz firma logosu kullanılır; başka bir logo için PNG, JPG veya SVG dosyası yükleyebilirsiniz.</p></div>';
  h += '<div class="ecard"><span class="lbl">Bölümler</span>' + D.departments.map((d, i) => '<div class="row" style="margin-bottom:6px"><input type="text" style="flex:1" data-bind="departments.' + i + '.name" value="' + esc(d.name) + '"></div>').join('') + '<button class="btn ghost sm" data-a="adddept">+ Bölüm ekle</button><p class="foot" style="text-align:left">Yeni bölüm ekledikten sonra Görevler sekmesinden o bölümün görevlerini, Formlar sekmesinden formlarını oluşturun.</p></div>';
  if (MODE === 'gh') {
    const g = S.gh || {};
    h += '<div class="ecard"><span class="lbl" lang="en">GitHub</span><p style="font-size:14.5px;color:var(--ink2);margin-bottom:10px">Veriler, GitHub’daki <b>' + esc(g.repo || '') + '</b> özel deposunda şifreli tutulur' + (g.syncAt ? ' (son eşitleme: ' + new Date(g.syncAt).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) + ')' : '') + '.</p>' +
      (ghRoot() ? '<div class="row"><button class="btn ghost sm" data-a="mylink">Kendi bağlantım (diğer cihazlarım için)</button><button class="btn ghost sm" data-a="newtoken">Erişim anahtarını yenile</button></div>' +
        '<p class="foot" style="text-align:left">Erişim anahtarının süresi dolacaksa ya da ayrılan biri olduysa GitHub’da yeni bir anahtar oluşturup buradan yenileyin; personelin cihazları yeni anahtara kendiliğinden geçer.</p>' : '') + '</div>';
    h += '<div class="ecard"><span class="lbl">Yedek (veri dosyası)</span><p style="font-size:14.5px;color:var(--ink2);margin-bottom:10px">Tüm ayarların ve değerlendirmelerin şifresi çözülmüş bir kopyasını indirebilirsiniz. <b>Düzenli olarak indirip güvenli bir yerde saklayın;</b> bu dosya herkesin değerlendirmesini açık olarak içerir, kimseyle paylaşmayın.</p><div class="row"><button class="btn sm" data-a="expdb">Veri dosyasını indir</button>' + (ghRoot() ? '<button class="btn ghost sm" data-a="impdb">Veri dosyası yükle</button>' : '') + '</div></div>';
    return h;
  }
  h += '<div class="ecard"><span class="lbl">Veri dosyası</span><p style="font-size:14.5px;color:var(--ink2);margin-bottom:10px">' + (MODE === 'server' ? 'Veriler sunucudaki <b>veri.json</b> dosyasında tutulur. Buradan bir kopyasını indirebilir veya yedekten geri yükleyebilirsiniz.' : 'Tek cihaz kullanımındasınız: veriler yalnızca bu tarayıcıda tutulur. Düzenli olarak veri dosyasını indirip saklayın.') + '</p><div class="row"><button class="btn sm" data-a="expdb">Veri dosyasını indir</button><button class="btn ghost sm" data-a="impdb">Veri dosyası yükle</button></div></div>';
  return h;
}

/* ---------- İşlemler ---------- */
function setPath(o, path, val) { const ks = path.split('.'); for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; }
function getPath(o, path) { return path.split('.').reduce((a, k) => a[k], o); }
function download(name, text, mime) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function pickFile(accept, cb, asData) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => cb(r.result, f); asData ? r.readAsDataURL(f) : r.readAsText(f); }; i.click(); }
const needOnline = () => { if (MODE === 'server' && !ONLINE) { toast('Bu işlem için internet bağlantısı gerekli.'); return false; } return true; };
const needSaved = () => { if (Ddirty) { toast('Önce değişiklikleri kaydedin.'); return false; } return true; };
async function adminCall(op, payload) {
  if (!needOnline()) return null;
  try {
    const r = await api(op, Object.assign({ token: S.token }, payload));
    if (r.err === 'gone') { kick(r.msg); return null; }
    if (r.err) { toast(r.err === 'auth' ? 'Oturum süresi doldu.' : r.err); return null; }
    if (r.cfg) { S.cfg = r.cfg; persist(); }
    return r;
  } catch (e) {
    toast(MODE !== 'gh' ? 'Sunucuya ulaşılamadı.' : e && e.code === 'net' ? PDGh.MSG.net : 'İşlem tamamlanamadı; lütfen tekrar deneyin.');
    return null;
  }
}
async function leaveAdmin() { if (Ddirty && !(await ask('Kaydetmediğiniz değişiklikler var. Kaydetmeden çıkarsanız bu değişiklikler silinir.\n\nKaydetmeden çıkılsın mı?', 'Evet, çık'))) return false; D = null; Ddirty = false; return true; }
/* Uzun süren işlemde düğmeyi kilitler ve üzerine ne yapıldığını yazar. */
async function busyBtn(el, label, fn) {
  const old = el ? el.textContent : '';
  if (el) { el.disabled = true; el.textContent = label; }
  try { return await fn(); } finally { if (el && el.isConnected) { el.disabled = false; el.textContent = old; } }
}
/* Panoya kopyalar; tarayıcı izin vermezse eski yöntemi dener. Başarılıysa true döner. */
async function copyText(t) {
  let ok = false;
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; } } catch (e) { }
  if (!ok) {
    try {
      const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(a); a.select(); ok = document.execCommand('copy'); a.remove();
    } catch (e) { }
  }
  toast(ok ? 'Kopyalandı.' : 'Kopyalanamadı; bağlantıyı elle seçip kopyalayın.');
  return ok;
}
function shareLink(name, link) {
  if (!navigator.share) return copyText(link);
  navigator.share({ title: 'Performans değerlendirme', text: name + ' – kişisel giriş bağlantısı (yalnızca size özeldir, kimseyle paylaşmayın):', url: link }).catch(() => { });
}

/* ---------- GitHub kullanımı: giriş ve kurulum ---------- */
const testApi = () => /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? (new URLSearchParams(location.search).get('ghapi') || '') : '';     // yalnızca yerel deneme ortamı
let LINKS = null;                                   // "Eksik bağlantıları üret" penceresindeki liste (yalnızca pencere açıkken bellekte)
function ghEnter(ses, msg) {
  GHS = ses; MODE = 'gh'; LS.set('pd_mode', 'gh'); SYNCERR = ''; SOFT = false; nextTry = 0; lastUp = 0; dirtyAt = 0;
  const v = ses.view();
  S = { me: v.me, token: 'gh', cfg: v.cfg, recs: {}, dirty: {}, signs: v.signs || {}, shares: v.shares || {}, shared: v.shared || [], gh: v.gh };
  v.recs.forEach(r => S.recs[r.k] = r);
  ses.dirty().forEach(k => { if (S.recs[k]) S.dirty[k] = 1; });
  lastSync = v.gh.syncAt && Date.now() - v.gh.syncAt < 5000 ? Date.now() : 0;        // kurulum / ilk giriş az önce eşitlediyse yeniden eşitleme
  GH.touchAcct(ses.acct.id, v); BOOT = ghBoot();
  go({ name: 'home' }); if (msg) toast(msg);
  if (!lastSync || Object.keys(S.dirty).length) sync();
}
/* Kişisel bağlantı açıldı: bu cihaz aynı bağlantıyla zaten kuruluysa PIN sorulur; değilse bağlantı doğrulanır ve PIN belirlenir. */
async function ghOpenLink(l, force) {
  MODE = 'gh'; S = null; GHS = null; BOOT = ghBoot();
  const m = force ? null : GH.match(l);
  if (m && m.same) { const a = GH.accounts().find(x => x.id === m.id); BOOT = ghBoot(Object.assign({ logo: a.logo }, a.org)); return go({ name: 'login', step: 'gh', aid: m.id, l }); }
  V = { name: 'login', step: 'ghlink', l, busy: 1 }; render();
  try {
    const pv = await GH.peek(l);
    BOOT = ghBoot(Object.assign({ logo: pv.logo }, pv.org)); V = { name: 'login', step: 'ghlink', l, pv };
  } catch (e) {
    if (!e || !e.code) console.error(e);
    V = { name: 'login', step: 'ghlink', l, err: e && e.code ? e.message + (e.code === 'token' ? TOKLINK : '') : 'Bağlantı doğrulanamadı. Lütfen tekrar deneyin.', retry: !e || !e.code || e.code === 'net' || e.code === 'rate' };
  }
  render();
}
function ghHome() {
  if (LS.get('pd_mode') === 'local') LS.set('pd_mode', '');
  MODE = 'gh'; S = null; GHS = null; BOOT = ghBoot(); go({ name: 'login', step: GH && GH.accounts().length ? 'gh' : 'land' });
}
const actBtn = (el, a) => (el && el.dataset && el.dataset.a === a) ? el : $('[data-a="' + a + '"]');      // Enter tuşuyla gelindiyse ilgili düğme
const pinPair = () => {
  const pin = $('#pin').value, p2 = $('#pin2').value;
  if (!/^\d{4,8}$/.test(pin)) { toast('PIN 4–8 rakamdan oluşmalı.'); return ''; }
  if (pin !== p2) { toast('PIN’ler aynı değil.'); return ''; }
  return pin;
};
function linkModal(p, link, made) {
  const own = p.id === S.me.id;
  modal('<h3>' + esc(p.name) + '</h3><p>' + (own
    ? 'Bu sizin kişisel bağlantınız. <b>Güvenli bir yere kaydedin:</b> PIN’inizi unutursanız, bu cihaz bozulursa ya da tarayıcı verileri silinirse hesabınıza yalnızca bu bağlantıyla dönebilirsiniz. Başka bir cihazınızda (telefon, tablet) açarak aynı hesapla da çalışabilirsiniz. <b>Kimseyle paylaşmayın:</b> tüm değerlendirmeleri görme yetkinizi taşır.'
    : (made ? 'Bağlantı üretildi. ' : '') + 'Bu bağlantıyı <b>yalnızca ' + esc(p.name) + '</b> adlı kişiye gönderin. Bağlantıyı açan kişi kendi PIN’ini belirler ve onun adına giriş yapar.') + '</p>' +
    '<textarea id="lnkout" class="lnk" readonly rows="4">' + esc(link) + '</textarea>' +
    '<div class="row" style="margin-top:12px"><button class="btn" data-a="copylink">Kopyala</button>' + (navigator.share ? '<button class="btn ghost" data-a="sharelink" data-n="' + esc(p.name) + '">Paylaş…</button>' : '') + '<span class="sp"></span><button class="btn ghost" data-a="close">Kapat</button></div>' +
    (own ? '' : '<p class="foot" style="text-align:left">Kişi PIN’ini unutursa aynı bağlantıyı yeniden açması yeterlidir. Bağlantı başkasının eline geçtiyse ya da cihaz kaybolduysa <button class="link" style="padding:0" data-a="renewlink" data-id="' + esc(p.id) + '">bağlantıyı yenileyin</button>; eskisi geçersiz olur.</p>'));
}

const A = {
  lrole(el) { go({ name: 'login', step: 'people', rid: el.dataset.id }); },
  lperson(el) { go({ name: 'login', step: 'pin', rid: V.rid, pid: el.dataset.id }); },
  lstep(el) { go({ name: 'login', step: el.dataset.step, rid: V.rid }); },
  async setup() {
    const pin = $('#pin').value, p2 = $('#pin2').value, pid = $('#setupWho').value;
    if (!/^\d{4,8}$/.test(pin)) return toast('PIN 4–8 rakamdan oluşmalı.');
    if (pin !== p2) return toast('PIN\'ler aynı değil.');
    try { const r = await api('setup', { personId: pid, pin }); if (r.err) return toast(r.err); BOOT = await api('boot'); LS.set('pd_boot', BOOT); await doLogin(pid, pin); } catch (e) { toast('Sunucuya ulaşılamadı.'); }
  },
  login() { const pin = $('#pin').value; if (!pin) return; doLogin(V.pid, pin); },
  /* GitHub kullanımı: giriş */
  ghhome() { ghHome(); },
  ghpick(el) { const a = GH.accounts().find(x => x.id === el.dataset.id); if (!a) return; BOOT = ghBoot(Object.assign({ logo: a.logo }, a.org)); go({ name: 'login', step: 'gh', aid: a.id }); },
  async ghlogin(el) {
    const btn = actBtn(el, 'ghlogin'), pin = $('#pin').value; if (!pin || !btn || btn.disabled) return;
    await busyBtn(btn, 'Giriş yapılıyor…', async () => {
      try { ghEnter(await GH.login(btn.dataset.id, pin)); }
      catch (e) { if (!e || !e.code) console.error(e); toast(e && e.code ? e.message : 'Giriş yapılamadı; lütfen tekrar deneyin.'); const i = $('#pin'); if (i) { i.value = ''; i.focus(); } }
    });
  },
  ghforgot() {
    if (V.l) return ghOpenLink(V.l, true);            // kişisel bağlantıyla gelindiyse doğrudan yeni PIN belirlenir
    modal('<h3>PIN’imi unuttum</h3><p><b>Kişisel bağlantınızı</b> yeniden açın ya da aşağıya yapıştırın; yeni bir PIN belirlersiniz. Bu cihazdaki değişiklikleriniz korunur. Bağlantıyı bulamıyorsanız bölüm müdürünüzden yeniden isteyin. (Kurulumu yapan bölüm müdürüyseniz, kurulumda sakladığınız kendi bağlantınızı kullanın.)</p>' +
      '<div class="fld"><textarea id="lnk" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https:// ile başlayan bağlantıyı buraya yapıştırın"></textarea></div>' +
      '<div class="row"><button class="btn ghost" data-a="close">Vazgeç</button><span class="sp"></span><button class="btn red" data-a="ghpaste">Devam et</button></div>');
  },
  ghpaste() {
    const l = GH.parseLink(String(($('#lnk') || {}).value || '').replace(/\s+/g, ''));
    if (!l) return toast(PDGh.MSG.link);
    closeModal(); ghOpenLink(l, true);
  },
  ghretry() { ghOpenLink(V.l, true); },
  async ghenroll(el) {
    const btn = actBtn(el, 'ghenroll'), pin = pinPair(); if (!pin || !btn || btn.disabled) return;
    await busyBtn(btn, 'Kuruluyor…', async () => {
      try { ghEnter(await GH.enroll(V.pv, pin), 'Bu cihaz hazır. Bundan sonra yalnızca PIN’iniz sorulacak.'); }
      catch (e) {
        if (!e || !e.code) console.error(e);
        const msg = e && e.code ? e.message + (e.code === 'token' ? TOKLINK : '') : 'Kurulum tamamlanamadı; lütfen tekrar deneyin.';
        if (e && (e.code === 'gone' || e.code === 'cfg' || e.code === 'nocfg' || e.code === 'token')) { V = { name: 'login', step: 'ghlink', l: V.l, err: msg }; render(); } else toast(msg);
      }
    });
  },
  async ghremove(el) {
    const a = GH.accounts().find(x => x.id === el.dataset.id); if (!a) return;
    if (!(await ask(a.name + ' hesabı bu cihazdan kaldırılsın mı?\n\nBu cihazda olup henüz gönderilmemiş değişiklikler varsa silinir. Yeniden giriş için kişisel bağlantınız gerekir.', 'Evet, kaldır'))) return;
    if (S) return;
    GH.forget(a.id); ghHome();
  },
  async trylocal() { LS.set('pd_mode', 'local'); MODE = 'local'; S = null; GHS = null; BOOT = await api('boot'); go({ name: 'login', step: 'roles' }); },
  /* GitHub kullanımı: ilk kurulum sihirbazı */
  wiz() { go({ name: 'login', step: 'wiz', w: 1, wz: { repo: '', tok: '', src: 'seed', db: null, dbInfo: '', adminId: '', name: '', owner: '', repoName: '', err: '' } }); },
  wzback() { V.wz.err = ''; if (V.w > 1) { V.w--; render(); window.scrollTo(0, 0); } else ghHome(); },
  wznext() {
    const z = V.wz; z.err = '';
    if (V.w === 3) {
      if (z.src === 'file' && !z.db) z.err = 'Önce veri dosyanızı seçin.';
      else if (z.src === 'file' && !wzAdmin().id) z.err = 'Kurulumu yapan kişiyi seçin.';
      else if (z.src !== 'file' && String(z.name || '').trim().length < 3) z.err = 'Adınızı ve soyadınızı yazın.';
      if (z.err) return render(true);
    }
    V.w++; render(); window.scrollTo(0, 0);
  },
  async wzprobe(el) {
    const z = V.wz, rp = PDGh.parseRepo(z.repo), tok = String(z.tok || '').trim();
    if (!rp) { z.err = 'Depo adresini “https://github.com/kullaniciadi/depo-adi” biçiminde yazın.'; return render(true); }
    if (!tok) { z.err = 'Erişim anahtarını yapıştırın.'; return render(true); }
    await busyBtn(actBtn(el, 'wzprobe'), 'Sınanıyor…', async () => {
      try {
        const r = await GH.probe({ owner: rp.owner, repo: rp.repo, token: tok, api: testApi() });
        if (!r.private) z.err = PDGh.MSG.pub;
        else if (r.inited) z.err = PDGh.MSG.inited;
        else { z.owner = rp.owner; z.repoName = rp.repo; z.tok = tok; z.err = ''; V.w = 3; }
      } catch (e) { if (!e || !e.code) console.error(e); z.err = e && e.code ? e.message + (e.code === 'token' ? ' Anahtarı eksiksiz kopyaladığınızdan emin olun; gerekirse GitHub’da yeniden oluşturun.' : '') : 'Bağlantı sınanamadı; lütfen tekrar deneyin.'; }
      render(); if (!z.err) window.scrollTo(0, 0);
    });
  },
  wzfile() {
    pickFile('.json,application/json', (txt, f) => {
      const z = V.wz; if (!z) return;
      let db = null; try { db = JSON.parse(txt); } catch (e) { }
      const admins = db && Array.isArray(db.people) && Array.isArray(db.roles) && db.forms && db.settings && db.recs ? db.people.filter(p => p.active !== false && (db.roles.find(r => r.id === p.roleId) || {}).admin) : null;
      if (!admins) { z.db = null; z.dbInfo = ''; z.err = 'Bu dosya geçerli bir veri dosyası değil. Yönetim › Ayarlar › “Veri dosyasını indir” ile alınan dosyayı seçin.'; }
      else if (!admins.length) { z.db = null; z.dbInfo = ''; z.err = 'Bu dosyada bölüm müdürü (yönetici yetkili görev) bulunamadı.'; }
      else { z.db = db; z.adminId = admins[0].id; z.err = ''; z.dbInfo = f.name + ' · ' + db.people.length + ' kişi · ' + Object.values(db.recs).filter(r => r && r.type !== 'sub').length + ' değerlendirme'; }
      render(true);
    });
  },
  async wzfinish(el) {
    const btn = actBtn(el, 'wzfinish'), z = V.wz, pin = pinPair(); if (!pin || !btn || btn.disabled) return;
    await busyBtn(btn, 'Kuruluyor…', async () => {
      try {
        const ses = await GH.setup({ owner: z.owner, repo: z.repoName, token: z.tok, api: testApi(), db: wzDb(), adminId: wzAdmin().id, pin });
        const seed = z.src !== 'file';
        ghEnter(ses);
        modal('<h3>Kurulum tamamlandı</h3><p>Veri deponuz hazır. Şimdi sırasıyla:</p><ol class="steps"><li><b>Önce kendi bağlantınızı saklayın</b> (aşağıdaki düğme). PIN’inizi unutursanız ya da bu bilgisayar bozulursa verilere ancak o bağlantıyla ulaşabilirsiniz; telefonunuzda çalışmak için de aynı bağlantıyı kullanırsınız.</li>' +
          '<li><b>Yönetim › Personel</b>’de personel listenizi kontrol edin' + (seed ? ' (örnek adları kendi personelinizle değiştirin)' : '') + ' ve <b>Kaydet</b>’e basın.</li>' +
          '<li><b>Eksik bağlantıları üret</b> düğmesiyle herkesin kişisel bağlantısını oluşturup sahiplerine gönderin.</li></ol>' +
          '<p class="foot" style="text-align:left;margin:0 0 12px">Kendi bağlantınıza sonradan <b>Yönetim › Ayarlar</b>’dan da ulaşabilirsiniz.</p>' +
          '<div class="row"><button class="btn" data-a="mylink">Kendi bağlantımı göster</button><span class="sp"></span><button class="btn ghost" data-a="close">Sonra</button></div>');
      } catch (e) { if (!e || !e.code) console.error(e); z.err = e && e.code ? e.message : 'Kurulum tamamlanamadı; lütfen tekrar deneyin.'; render(true); }
    });
  },
  topersonel() { D = null; go({ name: 'admin', tab: 'personel' }); },
  open(el) { go({ name: 'eval', type: el.dataset.type, about: el.dataset.id, by: el.dataset.by || '', from: V }); },
  pdf(el) { go({ name: 'print', type: el.dataset.type, about: el.dataset.id, by: el.dataset.by || '', from: V }); },
  /* Bölüm müdürü: kendi değerlendirmesini değerlendirilen kişiye açar (o anki hâliyle), değiştiyse günceller ya da geri alır. */
  async share(el) {
    const pid = el.dataset.id, p = person(pid), x = stat('down', pid), s = (S.shares || {})[year() + '|' + pid];
    const on = !s || !s.on || (!s.pend && x.rec.at > s.recAt);
    if (on && MODE === 'gh' && !p.hasPin) return toast(p.name + ' için henüz kişisel bağlantı üretilmemiş (Yönetim › Personel).');
    const msg = !on ? p.name + ' artık bu değerlendirmeyi göremeyecek (daha önce gördüğü ya da indirdiği kendisinde kalır).\n\nPaylaşım geri alınsın mı?'
      : s && s.on ? 'Paylaştıktan sonra değerlendirmenizi değiştirdiniz.\n\n' + p.name + ' yeni hâlini görsün mü?'
        : p.name + ', sizin onun için yaptığınız değerlendirmenin tamamını görebilecek: puanlar, seçtiğiniz ifadeler, yazdığınız görüşler, uygun aksiyon ve potansiyel işaretleri.' + (!signedAt(pid) && !roleOf(p).noSelf ? '\n\nDikkat: henüz imzalamadı; puanlarınızı gördükten sonra kendi cevaplarını değiştirebilir.' : '') + '\n\nPaylaşılsın mı?';
    if (!(await ask(msg, on ? 'Evet, paylaş' : 'Evet, geri al'))) return;
    if (!S) return;
    persist();                                   // son cevaplar da paylaşılan kopyaya girsin
    try {
      const r = await api('share', { token: S.token, personId: pid, year: year(), on });
      if (r.err) return toast(r.err);
      S.shares = r.shares || {};
    } catch (e) { return toast('Sunucuya ulaşılamadı.'); }
    if (V.name === 'home') render(true);
    scheduleSync(0);
  },
  doprint() { window.print(); },
  back() { flush(); const f = V.from; go(f && f.name !== 'login' ? f : { name: 'home' }); },
  async home() { if (V.name === 'admin' && !(await leaveAdmin())) return; if (S) go({ name: 'home' }); },
  adminback() { go({ name: 'admin', tab: 'ozet' }); },
  admin() { D = null; go({ name: 'admin', tab: 'ozet' }); },
  tab(el) { V.tab = el.dataset.tab; render(); window.scrollTo(0, 0); },
  person(el) { if (!needSaved()) return; go({ name: 'person', id: el.dataset.id }); },
  sign() { go({ name: 'sign' }); },
  sigclear() { render(); },
  async dosign() {
    if (!sigInk) return toast('Lütfen önce imzanızı atın.');
    const miss = tasks().filter(t => stat(t.type, t.p.id).state !== 'done').length, me = S.me.id;
    const sig = $('#sigc').toDataURL('image/png');          // imza, soru sorulmadan önce alınır
    if (!(await ask((miss ? miss + ' değerlendirme tamamlanmadı. ' : '') + 'İmzaladıktan sonra formlarınızı değiştiremezsiniz. Devam edilsin mi?', 'Evet, imzala'))) return;
    if (!S || S.me.id !== me || V.name !== 'sign') return;
    const k = C.key(year(), 'sub', S.me.id);
    putRec({ k, year: year(), type: 'sub', by: S.me.id, sig, signedAt: Date.now() });
    persist(); scheduleSync(0); toast('İmzalandı ve gönderildi.'); go({ name: 'home' });
  },
  /* Her basışta sıradaki cevapsıza gider; sona gelince başa döner. */
  nextmiss() {
    const list = missingEls(evalCtx()); if (!list.length) return;
    const el = (missAt && missAt.isConnected && list.find(e => missAt.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING)) || list[0];
    $$('.mb.miss,.fld.miss').forEach(e => e.classList.remove('miss'));
    missAt = el; el.classList.add('miss'); el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },
  pick(el) {
    const c = evalCtx(); if (c.ro) return;
    const [it, sec] = findItem(c.form, el.dataset.q); if (!it) return;
    const gor = isGor(c.form, sec), mid = el.dataset.m, v = el.dataset.v, rec = c.rec, ms = mds(it), m = ms.find(x => x.id === mid);
    if (!m || (!LTR.includes(v) && !(gor && HALF.includes(v)))) return;
    const before = ansOf(rec, it, gor), wasDone = ms.every(x => before[x.id]);
    // Yalnızca dokunulan maddenin yanıtı değişir: birleştirilip artık sorulmayan maddelerin eski yanıtları yerinde kalır.
    const prev = rec.ans[it.id];
    const store = typeof prev === 'string' ? Object.fromEntries((it.all || ms.map(x => x.id)).map(k => [k, prev])) : Object.assign({}, prev);
    if (before[mid] === v) delete store[mid]; else store[mid] = v;          // aynı seçeneğe tekrar basmak seçimi kaldırır
    if (m.from) (rec.mg = rec.mg || {})[it.id + '.' + mid] = 1;             // birleşik maddede yeni seçim geçerlidir
    if (Object.keys(store).length) rec.ans[it.id] = store; else delete rec.ans[it.id];
    putRec(rec); persist();      // şık seçimi beklemeden cihaza yazılır
    const a = ansOf(rec, it, gor), card = $('#q-' + it.id), mb = el.closest('.mb'), done = ms.every(x => a[x.id]);
    $$('.opt,.hb', mb).forEach(b => b.classList.toggle('sel', b.dataset.v === a[mid]));
    const hc = $('.half .mtd.my', mb); if (hc) hc.innerHTML = HALF.includes(a[mid]) ? '<i class="' + a[mid][0] + '">' + fnum(C.PTS[a[mid]]) + '</i>' : '';
    card.classList.toggle('ans', done);
    paintEval();
    // sorunun son maddesi de yanıtlanınca sıradaki tamamlanmamış soruya geç
    if (!wasDone && done) { const nx = $$('.q[id^="q-"]').find(x => !x.classList.contains('ans') && (x.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_PRECEDING)); if (nx) setTimeout(() => nx.scrollIntoView({ behavior: 'smooth', block: 'start' }), 220); }
  },
  menu() {
    modal('<h3>' + esc(S.me.name) + '</h3><p>' + esc(S.me.title || '') + '</p><div style="display:grid;gap:8px"><button class="btn ghost" data-a="pinform">PIN değiştir</button><button class="btn ghost" data-a="syncnow">Şimdi eşitle</button><button class="btn" data-a="logout">Çıkış yap</button><button class="link" data-a="close">Kapat</button></div>');
  },
  close() { closeModal(); },
  viewbox() { viewBox(); },
  viewall() { setHidden([]); render(true); viewBox(); },
  viewnone() { setHidden(listPeople().map(p => p.id)); render(true); viewBox(); },
  syncnow() { closeModal(); sync().then(() => toast(MODE === 'local' ? 'Veriler bu cihazda kayıtlı.' : !ONLINE ? 'Çevrimdışı – bağlantı gelince gönderilecek.' : MODE === 'gh' && SYNCERR ? SYNCERR : 'Eşitlendi.')); },
  pinform() { modal('<h3>PIN değiştir</h3><div class="fld"><label>Mevcut PIN</label><input id="op" type="password" inputmode="numeric" maxlength="8"></div><div class="fld"><label>Yeni PIN (4–8 rakam)</label><input id="np" type="password" inputmode="numeric" maxlength="8"></div><div class="row"><button class="btn ghost" data-a="close">Vazgeç</button><span class="sp"></span><button class="btn red" data-a="pinsave">Kaydet</button></div>'); },
  async pinsave() {
    const np = $('#np').value, r = await adminCall('changePin', { oldPin: $('#op').value, pin: np }); if (!r) return;
    if (MODE === 'server') { const salt = C.rnd(8); LS.set('pd_auth_' + S.me.id, { salt, h: C.hashPin(salt, np) }); }
    closeModal(); toast('PIN değiştirildi.');
  },
  async logout() {
    closeModal(); flush(true);
    if (Object.keys(S.dirty).length && !(await ask('Henüz ' + (MODE === 'gh' ? 'GitHub’a' : 'sunucuya') + ' gönderilmemiş değişiklikler var. Bu cihazda saklanacak ve tekrar giriş yaptığınızda gönderilecek. Çıkılsın mı?', 'Evet, çık'))) return;
    if (!S) return;
    if (MODE === 'gh') { persist(); clearTimeout(syncT); S = null; D = null; Ddirty = false; GHS = null; BOOT = ghBoot(); return go({ name: 'login', step: 'gh' }); }
    S = null; D = null; try { BOOT = await api('boot'); LS.set('pd_boot', BOOT); } catch (e) { }
    go({ name: 'login', step: 'roles' });
  },
  /* yönetim */
  discard() { D = null; Ddirty = false; render(); },
  async savecfg() {
    for (const p of D.people) if (!String(p.name).trim()) return toast('Adı boş olan personel var.');
    const hw = D.settings.hr || (D.settings.hr = C.clone(C.HR));
    hw.yet = Math.max(0, +hw.yet || 0); hw.gor = Math.max(0, +hw.gor || 0);
    if (!(hw.yet + hw.gor > 0)) return toast('Yetkinlik ve görev tanımı ağırlıklarının toplamı sıfırdan büyük olmalı (Ayarlar › Puanlama).');
    for (const L of LTR) if (!(+D.settings.scale[L] >= 0 && +D.settings.scale[L] <= 100)) return toast('Harf değerleri 0 ile 100 arasında olmalı (Ayarlar › Puanlama).');
    // Formlar: tamamen boş bırakılmış maddeleri at; ifadeleri yarım kalan maddeyi haber ver
    let eksik = '', temiz = false;
    Object.values(D.forms).forEach(f => (f.sections || []).forEach(s => (s.items || []).forEach(it => {
      C.normItem(it);
      for (let k = it.m.length - 1; k >= 0 && C.active(it).length > 1; k--) if (!it.m[k].n.trim() && it.m[k].o.every(t => !t.trim())) { it.m.splice(k, 1); temiz = true; }
      if (!eksik && it.m.some(m => { const n = m.o.filter(t => t.trim()).length; return n > 0 && n < 5; })) eksik = f.name + ' › ' + (it.t || 'başlıksız soru');
    })));
    if (eksik && !(await ask('“' + eksik + '” sorusunda bir maddenin bazı düzeyleri boş bırakılmış; boş düzeylerde yalnızca düzey adı görünür. Yine de kaydedilsin mi?', 'Yine de kaydet'))) { if (temiz && D) render(true); return; }
    if (!S || !D) return;
    const r = await adminCall('saveConfig', { cfg: D }); if (!r) { if (temiz) render(true); return; }
    D = null; Ddirty = false; toast('Kaydedildi.'); render(true);
  },
  addperson() { D.people.push({ id: 'p' + C.rnd(4), name: '', roleId: D.roles[D.roles.length - 1].id, title: '', sicil: '', managerId: '', active: true, hasPin: false }); touch(); render(true); toast('Yeni personel, görev grubunun sonuna eklendi.'); },
  async delperson(el) {
    const i = +el.dataset.i, p = D.people[i]; if (p.id === S.me.id) return toast('Kendinizi silemezsiniz.');
    if (!(await ask((p.name || 'Bu kişi') + ' silinsin mi?\n\nGeçmiş kayıtları korumak için silmek yerine “Aktif” işaretini kaldırabilirsiniz.', 'Evet, sil'))) return;
    if (!D || D.people[i] !== p) return;
    D.people.splice(i, 1); D.people.forEach(x => { if (x.managerId === p.id) x.managerId = ''; }); touch(); render(true);
  },
  async setpin(el) {
    if (!needSaved()) return; const p = person(el.dataset.id); if (!p) return toast('Önce kaydedin.');
    if (!(await ask(p.name + ' için yeni bir PIN üretilsin mi?' + (p.hasPin ? ' Eski PIN geçersiz olacak.' : ''), 'Evet, üret'))) return;
    if (!S) return;
    const r = await adminCall('setPin', { personId: p.id }); if (!r) return;
    D = null; render(true);
    modal('<h3>' + esc(p.name) + '</h3><p>Yeni PIN aşağıdadır. Bu PIN bir daha gösterilmez; kişiye iletin. Kişi giriş yaptıktan sonra menüden kendi PIN\'ini değiştirebilir.</p><div class="bigpin">' + r.pin + '</div><button class="btn full" data-a="close">Tamam</button>');
  },
  async genpins() {
    if (!needSaved()) return; const r = await adminCall('genPins', {}); if (!r) return;
    D = null; render(true);
    modal(r.list.length ? '<h3>Üretilen PIN\'ler</h3><p>Bu liste bir daha gösterilmez. Not alın veya yazdırıp kişilere iletin.</p><table class="t">' + r.list.map(x => '<tr><td>' + esc(x.name) + '</td><td><b style="letter-spacing:.15em">' + x.pin + '</b></td></tr>').join('') + '</table><div class="row" style="margin-top:12px"><button class="btn ghost" data-a="copypins" data-t="' + esc(r.list.map(x => x.name + '\t' + x.pin).join('\n')) + '">Kopyala</button><span class="sp"></span><button class="btn" data-a="close">Tamam</button></div>' : '<h3>Eksik PIN yok</h3><p>Tüm aktif personelin PIN\'i tanımlı.</p><button class="btn full" data-a="close">Tamam</button>');
  },
  copypins(el) { navigator.clipboard && navigator.clipboard.writeText(el.dataset.t).then(() => toast('Kopyalandı.'), () => toast('Kopyalanamadı.')); },
  /* GitHub kullanımı: kişisel bağlantılar ve erişim anahtarı */
  async ghlink(el) {
    if (!needSaved()) return; const p = person(el.dataset.id); if (!p) return toast('Önce değişiklikleri kaydedin.');
    const r = await busyBtn(el, 'Hazırlanıyor…', () => adminCall('link', { personId: p.id })); if (!r) return;
    D = null; render(true); linkModal(p, r.link, r.made);
  },
  async mylink(el) {
    if (!needSaved()) return;
    const r = await busyBtn(el, 'Hazırlanıyor…', () => adminCall('link', { personId: S.me.id })); if (r) linkModal(S.me, r.link, false);
  },
  async renewlink(el) {
    const p = person(el.dataset.id); if (!p) return;
    if (!(await ask(p.name + ' için YENİ bir bağlantı üretilecek.\n\nEski bağlantı ve kişinin cihazlarındaki girişler geçersiz olur; kişi yeni bağlantıyı açıp yeniden PIN belirler. Daha önce gönderdiği değerlendirmeler korunur.\n\nDevam edilsin mi?', 'Evet, yenile'))) return;
    if (!S) return;
    const r = await busyBtn(el, 'yenileniyor…', () => adminCall('link', { personId: p.id, renew: true })); if (!r) return;
    D = null; render(true); linkModal(p, r.link, false); toast('Yeni bağlantı üretildi; eskisi artık çalışmaz.');
  },
  async genlinks(el) {
    if (!needSaved()) return;
    const r = await busyBtn(el, 'Üretiliyor…', () => adminCall('links', {})); if (!r) return;
    D = null; render(true);
    if (!r.list.length) return modal('<h3>Eksik bağlantı yok</h3><p>Tüm aktif personelin kişisel bağlantısı üretilmiş. Birinin bağlantısını yeniden görmek için satırındaki “Bağlantıyı göster” düğmesini kullanın.</p><button class="btn full" data-a="close">Tamam</button>');
    modal('<h3>Kişisel bağlantılar (' + r.list.length + ')</h3><p>Her bağlantıyı <b>yalnızca sahibine</b> gönderin. Bu listeyi kapatsanız da bağlantıları Personel sekmesinden yeniden görebilirsiniz.</p><div class="lnklist">' +
      r.list.map((x, i) => '<div class="row"><b>' + esc(x.name) + '</b><span class="sp"></span><button class="btn ghost sm" data-a="copyone" data-i="' + i + '">Kopyala</button>' + (navigator.share ? '<button class="btn ghost sm" data-a="shareone" data-i="' + i + '">Paylaş</button>' : '') + '</div>').join('') +
      '</div><div class="row" style="margin-top:12px"><span class="sp"></span><button class="btn" data-a="close">Tamam</button></div>');
    LINKS = r.list;
  },
  async copylink() { const t = $('#lnkout'); if (!(await copyText(t.value))) { t.focus(); t.select(); } },
  sharelink(el) { shareLink(el.dataset.n, $('#lnkout').value); },
  async copyone(el) {
    const x = LINKS && LINKS[+el.dataset.i]; if (!x) return;
    if (await copyText(x.link)) { el.textContent = 'Kopyalandı ✓'; return; }
    // pano kullanılamıyorsa bağlantı satırın altında açılır; elle seçilip kopyalanabilir
    const row = el.closest('.row'); if (!row || (row.nextElementSibling && row.nextElementSibling.tagName === 'TEXTAREA')) return;
    const ta = document.createElement('textarea'); ta.className = 'lnk'; ta.readOnly = true; ta.rows = 3; ta.value = x.link; row.after(ta); ta.focus(); ta.select();
  },
  shareone(el) { const x = LINKS && LINKS[+el.dataset.i]; if (x) shareLink(x.name, x.link); },
  newtoken() {
    modal('<h3>Erişim anahtarını yenile</h3><p>GitHub’da aynı izinlerle (yalnızca veri deposu · Contents: Read and write) yeni bir anahtar oluşturup buraya yapıştırın.</p>' +
      '<div class="fld"><label for="ntok">Yeni erişim anahtarı</label><input id="ntok" type="password" autocomplete="off"></div>' +
      '<p class="foot" style="text-align:left;margin:0 0 12px">Eski anahtar hâlâ geçerliyken yenilerseniz herkesin cihazı kendiliğinden yeni anahtara geçer; eski anahtarı birkaç gün sonra GitHub’dan silebilirsiniz. Eski anahtarın süresi çoktan dolduysa, kaydettikten sonra personelin bağlantılarını yeniden gönderin (Personel › Bağlantıyı göster).</p>' +
      '<div class="row"><button class="btn ghost" data-a="close">Vazgeç</button><span class="sp"></span><button class="btn red" data-a="tokensave">Kaydet</button></div>');
  },
  async tokensave(el) {
    const tok = $('#ntok').value.trim(); if (!tok) return toast('Yeni anahtarı yapıştırın.');
    const r = await busyBtn(el, 'Sınanıyor…', () => adminCall('setToken', { tok })); if (!r) return;
    closeModal(); toast('Erişim anahtarı yenilendi.');
  },
  addrole() { D.roles.push({ id: 'r' + C.rnd(3), deptId: D.departments[0].id, name: 'Yeni görev', formId: Object.keys(D.forms)[0], admin: false, evaluates: [], seesSelf: [], upBy: [], upFormId: D.settings.upFormId }); touch(); render(true); },
  delrole(el) { const r = D.roles[+el.dataset.i]; if (D.people.some(p => p.roleId === r.id)) return toast('Bu görevde personel var; önce personeli başka göreve alın.'); D.roles.splice(+el.dataset.i, 1); D.roles.forEach(x => { for (const k of ['evaluates', 'seesSelf', 'upBy']) x[k] = (x[k] || []).filter(i => i !== r.id); }); touch(); render(true); },
  adddept() { D.departments.push({ id: 'd' + C.rnd(3), name: 'Yeni bölüm' }); touch(); render(true); },
  // Yeni maddeler rastgele kimlik alır: silinen bir maddenin eski yanıtları yeni maddeye yapışmasın.
  additem(el) {
    const bos = () => ({ id: 'm' + C.rnd(2), n: '', o: ['', '', '', '', ''] }), f = D.forms[V.fid], sec = f.sections[+el.dataset.s], gor = isGor(f, sec);
    const it = gor ? { id: 'q' + C.rnd(3), t: 'Yeni görev', q: '', w: 1, m: [bos()] } : { id: 'q' + C.rnd(3), t: 'Yeni soru', q: '', w: 5, m: [bos(), bos()] };
    sec.items.push(it); V.open[it.id] = 1; touch(); render(true);
  },
  addcrit(el) { const it = D.forms[V.fid].sections[+el.dataset.s].items[+el.dataset.i]; it.m.push({ id: 'm' + C.rnd(2), n: '', o: ['', '', '', '', ''] }); touch(); render(true); },
  async delcrit(el) {
    const it = D.forms[V.fid].sections[+el.dataset.s].items[+el.dataset.i], k = +el.dataset.k, m = it.m[k];
    if (C.active(it).length < 2) return toast('Her soruda en az bir madde kalmalı.');
    if (!(await ask('“' + (m.n.trim() || (k + 1) + '. madde') + '” maddesi, beş düzeydeki ifadesiyle birlikte silinsin mi? Bu maddeye verilmiş yanıtlar da puanlamadan çıkar.', 'Evet, sil'))) return;
    if (!D || it.m[k] !== m) return;
    it.m.splice(k, 1); touch(); render(true);
  },
  async resetform() {
    const fid = V.fid, def = PDSeed().forms[fid]; if (!def) return;
    if (!(await ask('“' + D.forms[fid].name + '” formunun bölümleri, soruları ve maddeleri varsayılan metinlere döndürülecek; bu formda yaptığınız değişiklikler silinecek. Devam edilsin mi?', 'Evet, döndür'))) return;
    if (!D || V.fid !== fid || !D.forms[fid]) return;
    D.forms[fid] = def; C.normForms(D.forms); touch(); render(true); toast('Varsayılan sorular yüklendi. Geçerli olması için Kaydet’e basın.');
  },
  async delitem(el) {
    const a = D.forms[V.fid].sections[+el.dataset.s].items, i = +el.dataset.i, it = a[i];
    if (!(await ask('“' + (it.t || 'Başlıksız soru') + '” sorusu silinsin mi?', 'Evet, sil'))) return;
    if (!D || a[i] !== it) return;
    a.splice(i, 1); touch(); render(true);
  },
  mvitem(el) { const a = D.forms[V.fid].sections[+el.dataset.s].items, i = +el.dataset.i, d = +el.dataset.d; let j = i + d; while (a[j] && a[j].off) j += d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; touch(); render(true); },
  addsec() { const f = D.forms[V.fid]; f.sections.push(f.kind === 'up' ? { id: 's' + C.rnd(3), title: 'Yeni bölüm', weight: 10, items: [] } : { id: 's' + C.rnd(3), title: 'Yeni bölüm', kind: 'yet', items: [] }); touch(); render(true); },
  async delsec(el) {
    const a = D.forms[V.fid].sections, i = +el.dataset.s, sec = a[i];
    if (!(await ask('“' + (sec.title || 'Bölüm') + '” bölümü ve içindeki tüm sorular silinsin mi?', 'Evet, sil'))) return;
    if (!D || a[i] !== sec) return;
    a.splice(i, 1); touch(); render(true);
  },
  // Kopya, aslının türünü korur: İK formu ya da kısa form ("değerlendireni değerlendir"; Görevler sekmesinde "kısa form" olarak seçilir).
  dupform() { const f = C.clone(D.forms[V.fid]); f.id = 'f' + C.rnd(3); f.name += ' (kopya)'; if (f.kind !== 'up') { f.kind = 'role'; if (f.kanaatMax == null) f.kanaatMax = 10; } D.forms[f.id] = f; C.normForms(D.forms); V.fid = f.id; touch(); render(true); toast('Kopya oluşturuldu; adını değiştirip Görevler sekmesinden bir göreve atayın.'); },
  async delform() {
    const id = V.fid; if (id === D.settings.upFormId || D.roles.some(r => r.formId === id || ((r.upBy || []).length && r.upFormId === id))) return toast('Bu form kullanımda; önce Görevler sekmesinden başka form atayın.');
    if (!(await ask('“' + D.forms[id].name + '” formu silinsin mi?', 'Evet, sil'))) return;
    if (!D || V.fid !== id || !D.forms[id]) return;
    delete D.forms[id]; V.fid = ''; touch(); render(true);
  },
  expform() { const f = D.forms[V.fid]; download(f.name.replace(/[^\wığüşöçİĞÜŞÖÇ]+/g, '_') + '_form.json', JSON.stringify(f, null, 2)); },
  impform() { pickFile('.json,application/json', txt => { try { const f = JSON.parse(txt); if (!f.sections || !Array.isArray(f.sections)) throw 0; f.id = 'f' + C.rnd(3); f.kind = f.kind === 'up' ? 'up' : 'role'; f.name = (f.name || 'İçe aktarılan form'); f.sections.forEach(s => { if (!s.id) s.id = 's' + C.rnd(3); s.items = Array.isArray(s.items) ? s.items : []; s.items.forEach(it => { if (!it.id) it.id = 'q' + C.rnd(3); C.normItem(it); }); }); if (f.kanaatMax == null) f.kanaatMax = 10; D.forms[f.id] = f; C.normForms(D.forms); V.fid = f.id; touch(); render(true); toast('Form içe aktarıldı.'); } catch (e) { toast('Dosya geçerli bir form değil.'); } }); },
  logoup() { pickFile('image/*', data => { if (data.length > 400000) return toast('Logo dosyası çok büyük (en fazla ~300 KB).'); D.settings.logo = data; touch(); render(true); }, true); },
  logodel() { D.settings.logo = ''; touch(); render(true); },
  async expdb() { const r = await adminCall('export', {}); if (r) download('performans-veri-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(r.db)); },
  impdb() {
    if (!needSaved()) return;
    pickFile('.json,application/json', async txt => {
      let db; try { db = JSON.parse(txt); } catch (e) { return toast('Dosya okunamadı.'); }
      if (!(await ask(MODE === 'gh' ? 'Dosyadaki ayarlar (personel, görevler, formlar) geçerli olacak; dosyadaki değerlendirmeler mevcut kayıtlarla birleştirilecek (daha yeni olan kalır). Devam edilsin mi?' : 'Mevcut TÜM veriler bu dosyadakilerle değiştirilecek. Emin misiniz?', 'Evet, yükle'))) return;
      if (!S) return;
      const r = await adminCall('import', { db }); if (!r) return;
      S.recs = {}; r.recs.forEach(x => S.recs[x.k] = x); S.signs = r.signs || {}; S.dirty = {}; persist(); D = null; toast('Veri dosyası yüklendi.'); render();
    });
  },
  async reopen(el) {
    const p = person(el.dataset.id);
    if (!(await ask(p.name + ' adlı kişinin imzası kaldırılacak ve formları yeniden düzenlenebilir olacak. Devam edilsin mi?', 'Evet, kaldır'))) return;
    if (!S) return;
    const r = await adminCall('reopen', { personId: p.id, year: year() }); if (!r) return;
    const keep = {}; Object.keys(S.dirty).forEach(k => keep[k] = S.recs[k]); S.recs = {}; r.recs.forEach(x => S.recs[x.k] = x); Object.assign(S.recs, keep); S.signs = r.signs || {}; persist(); render(true); toast('Formlar yeniden açıldı.');
  },
  ozview(el) { V.oz = el.dataset.v; render(true); },
  /* "Kim kimi değerlendirir" düzenini uygula (bkz. schemeApply). Yeni formlar eklendiği için, formlarını imzalamış ve artık eksiği olan
     kişilerin imzası aynı işlemde kaldırılır: eksik kalanı doldurup yeniden imzalarlar. */
  async scheme(el) {
    if (!schemeDue() || !needSaved() || !needOnline()) return;
    const c = schemeApply(C.clone(cfg())), nm = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' ve ' + l[l.length - 1] : l[0];
    const scOf = (cf, type, by, about) => { const f = formOf(cf, type, about), r = S.recs[C.key(year(), type, by, about)]; return f && r ? C.score(f, r, cf.settings) : null; };
    const re = c.people.filter(u => u.active && signed(u.id) && tasksFor(c, u).some(t => { const sc = scOf(c, t.type, u.id, t.p.id); return !(sc && sc.complete); }));
    // Formu değişen kişi (bölüm müdürü) için eski formla doldurulmuş değerlendirmeler yeni kısa formla baştan doldurulur
    const old = Object.values(S.recs).filter(r => { if (r.year !== year() || r.type !== 'up') return false; const a = formFor('up', r.about), b = formOf(c, 'up', r.about); return !!(a && b && a.id !== b.id && C.score(a, r, st()).answered); });
    const msg = 'Yeni değerlendirme düzeni uygulanacak:\n\n• Otomasyon sorumlusu teknisyenleri, müşteri temsilcisini ve yedek parça / mikro ihracatı değerlendirir.\n• Bu kişiler otomasyon sorumlusunu kısa bir formla değerlendirir.\n• Herkes bölüm müdürünü kısa bir formla değerlendirir.\n• Bölüm müdürü öz değerlendirme yapmaz.\n\nMevcut değerlendirmeler silinmez.' +
      (re.length ? '\n\nFormlarını imzalamış ' + re.length + ' kişinin (' + nm(re.map(u => u.name)) + ') imzası kaldırılır; yeni formları doldurup yeniden imzalamaları gerekir.' : '') +
      (old.length ? '\n\nBölüm müdürü için eski formla yapılmış ' + old.length + ' değerlendirme yeni kısa formla yeniden doldurulur.' : '') + '\n\nUygulansın mı?';
    if (!(await ask(msg, 'Evet, uygula'))) return;
    if (!S || !schemeDue()) return;
    persist();                                             // bu cihazda bekleyen değişiklikler önce yerine yazılsın
    const r = await busyBtn(el, 'Uygulanıyor…', () => adminCall('saveConfig', { cfg: c, reopen: re.map(u => u.id), year: year() })); if (!r) return;
    if (r.recs) { const keep = {}; Object.keys(S.dirty).forEach(k => { if (S.recs[k]) keep[k] = S.recs[k]; }); S.recs = {}; r.recs.forEach(x => S.recs[x.k] = x); Object.assign(S.recs, keep); S.signs = r.signs || {}; }
    D = null; Ddirty = false; persist(); render(true); toast('Yeni düzen uygulandı.');
  },
  async birlesim(el) {
    if (!birlesimDue() || !needSaved() || !needOnline()) return;
    if (!(await ask('Aynı şeyi soran sorular birleştirilecek.\n\n• Kalkan maddeler silinmez, yalnızca gizlenir; eski cevaplar kayıtlarda kalır.\n• Birleşen soruların cümleleri yenilenir.\n• İki eski cevap farklıysa birleşik maddede düşük olanı sayılır.\n• Kimse formu yeniden doldurmaz; toplam puanlar biraz değişebilir.\n\nUygulansın mı?', 'Evet, birleştir'))) return;
    if (!S || !birlesimDue()) return;
    const c = C.clone(cfg()); PDSeed.birlestir(c.forms, c.settings.birlesim); C.normForms(c.forms); c.settings.birlesim = PDSeed.tur;
    persist();
    const r = await busyBtn(el, 'Uygulanıyor…', () => adminCall('saveConfig', { cfg: c })); if (!r) return;
    D = null; Ddirty = false; persist(); render(true); toast('Sorular birleştirildi. Eski cevaplar duruyor.');
  },
  /* Yeni sürüme geç ("yeni sürüm hazır" uyarısındaki düğme). Doldurulan formlar cihazda saklıdır; sayfa yeni sürümle yeniden açılır. */
  async update(el) {
    if (Ddirty && !(await ask('Kaydedilmemiş yönetim değişiklikleri var. Sayfa yenilenirse bunlar kaybolur. Devam edilsin mi?', 'Evet, yenile'))) return;
    if (S) persist();
    if (el) { el.disabled = true; el.textContent = 'Yenileniyor…'; }
    try { const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null; if (reg) await reg.update(); } catch (e) { }
    location.reload();
  },
  /* Bölüm müdürü bir değerlendirmeyi siler (deneme kayıtları, yanlış kişi adına doldurulan form…). Kaydı görebilen herkesten kalkar;
     değerlendirmeyi yapan kişi formu baştan doldurabilir. Kişi formlarını imzaladıysa imzası da kaldırılır. */
  async delrec(el) {
    const r = S.recs[el.dataset.k]; if (!r || r.type === 'sub') return;
    const by = (person(r.by) || {}).name || '?', ab = (person(r.about) || {}).name || '?', mine = r.by === S.me.id;
    const what = r.type === 'self' ? 'Öz değerlendirme · ' + by : (r.type === 'up' ? (formFor('up', r.about) || {}).name || 'Kısa form' : 'Yönetici değerlendirmesi') + ' · Değerlendiren: ' + by + ' · Değerlendirilen: ' + ab;
    const msg = 'Şu değerlendirme silinecek:\n\n' + what + '\n\nSilinen değerlendirme geri getirilemez; ' + (mine ? 'formu baştan doldurabilirsiniz.' : 'değerlendirmeyi yapan kişi formu baştan doldurabilir.') +
      (signed(r.by) ? '\n\n' + (mine ? 'Formlarınızı imzalamıştınız; imzanız' : by + ' formlarını imzalamış; imzası') + ' da kaldırılacak.' : '') + '\n\nSilinsin mi?';
    if (!(await ask(msg, 'Evet, sil'))) return;
    if (!S) return;
    persist();                                             // bu cihazda bekleyen değişiklikler önce yerine yazılsın
    const res = await busyBtn(el, 'Siliniyor…', () => adminCall('delRec', { k: r.k })); if (!res) return;
    delete S.dirty[r.k];
    const keep = {}; Object.keys(S.dirty).forEach(k => { if (S.recs[k]) keep[k] = S.recs[k]; });
    S.recs = {}; res.recs.forEach(x => S.recs[x.k] = x); Object.assign(S.recs, keep); S.signs = res.signs || {}; persist(); render(true); toast('Değerlendirme silindi.');
  },
  csv() {
    const rows = [['Değerlendirilen', 'Görev', 'Tür', 'Değerlendiren', 'Toplam puan', 'Harf', 'Durum', 'Yetkinlik puanı', 'Görev tanımı ort. (0-4)', 'Kanaat notu']];
    for (const r of Object.values(S.recs)) {
      if (r.year !== year() || r.type === 'sub') continue;
      const f = formFor(r.type, r.about), ab = person(r.about), by = person(r.by); if (!f || !ab) continue;
      const sc = C.score(f, r, st()), g = C.grade(sc.final, st());
      rows.push([ab.name, roleOf(ab).name, r.type === 'up' ? f.name : TYPE[r.type], by ? by.name : '', sc.final == null ? '' : fnum(sc.final), sc.complete && g ? g.g : '', sc.complete ? 'Tamamlandı' : sc.answered + '/' + sc.total,
        sc.yet == null ? '' : fnum(sc.yet), sc.gor == null ? '' : fnum(sc.gor), sc.kan == null ? '' : fnum(sc.kan)]);
    }
    download('performans-' + year() + '.csv', '\ufeff' + rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n'), 'text/csv');
  },
};

async function doLogin(pid, pin) {
  let res;
  try { res = await api('login', { personId: pid, pin }); }
  catch (e) {
    const a = LS.get('pd_auth_' + pid), c = LS.get('pd_c_' + pid);
    if (!a || !c) return toast('İnternet bağlantısı yok ve bu cihazda bu hesapla daha önce giriş yapılmamış.');
    if (C.hashPin(a.salt, pin) !== a.h) return toast('PIN hatalı.');
    S = c; S.dirty = S.dirty || {}; go({ name: 'home' }); toast('Çevrimdışı çalışıyorsunuz. Bağlantı gelince veriler gönderilecek.'); return;
  }
  if (res.err) return toast(res.err);
  const old = MODE === 'server' ? LS.get('pd_c_' + pid) : null;
  S = { me: res.me, token: res.token, cfg: res.cfg, recs: {}, dirty: {}, signs: res.signs || {}, shares: res.shares || {}, shared: res.shared || [] };
  res.recs.forEach(r => S.recs[r.k] = r);
  if (old && old.dirty) for (const k of Object.keys(old.dirty)) { const r = old.recs[k]; if (r && (!S.recs[k] || r.at > (S.recs[k].at || 0))) { S.recs[k] = r; S.dirty[k] = 1; } }
  if (MODE === 'server') { const salt = C.rnd(8); LS.set('pd_auth_' + pid, { salt, h: C.hashPin(salt, pin) }); }
  persist(); go({ name: 'home' }); if (Object.keys(S.dirty).length) sync();
}
/* Bekleyen değişiklikleri sakla ve gönder. GitHub kullanımında az önce gönderim yapıldıysa (force değilse) sıradaki toplu gönderime bırakılır. */
function flush(force) {
  if (!S) return; persist();
  if (!Object.keys(S.dirty).length && !(GHS && GHS.payDirty())) return;
  if (MODE === 'gh' && !force && (Date.now() - lastUp < 45000 || Date.now() < nextTry)) return scheduleSync();
  clearTimeout(syncT); sync();
}

/* ---------- Maaş ve zam planı (yalnızca kurucu müdür; maas.js) ---------- */
const PAY = window.PDMaas ? PDMaas.ui({
  esc, $, C, LS, env: () => ({ MODE, S, GHS, V }), st, cfg, year, person, roleOf, formFor, topbar, go, render, ask, toast, modal, closeModal, download, pickFile, verTxt,
  grade: v => gradeHtml(v), changed: () => { scheduleSync(); paintSync(); }, hidden: id => isHidden(id), viewBtn: () => viewBtn(), showBands: () => LS.get(bandsKey(), true),
}) : null;
if (PAY) Object.assign(A, PAY.actions);

/* ---------- Olaylar ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const fn = A[el.dataset.a]; if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.enter) A[e.target.dataset.enter](); else if (e.key === 'Enter' && e.target.dataset && e.target.dataset.pay != null) e.target.blur(); });
document.addEventListener('contextmenu', onContext);
document.addEventListener('pointerdown', e => { if (!e.target.closest('#ctx')) closeCtx(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCtx(); });
window.addEventListener('scroll', closeCtx, true); window.addEventListener('resize', closeCtx);
/* Maaş ekranındaki bir kutuya girince yazının tamamı seçilir: yazılan sayı eskisine eklenmez, yerine geçer. */
let justSelected = null;
document.addEventListener('focusin', e => { const t = e.target; if (t.dataset && t.dataset.pay != null && t.type === 'text') { t.select(); justSelected = t; } });
document.addEventListener('mouseup', e => { if (e.target === justSelected) e.preventDefault(); justSelected = null; });
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.note != null && V.name === 'eval') { const c = evalCtx(); if (c.ro) return; c.rec.notes[t.dataset.note] = t.value; putRec(c.rec); }
  else if (t.dataset.kan != null) { const c = evalCtx(); if (c.ro) return; c.rec.kanaat = +t.value; putRec(c.rec); $('#kanv').textContent = fmt(+t.value); paintEval(); }
  else if (t.dataset.bind && D && t.type !== 'checkbox' && t.tagName !== 'SELECT') { setPath(D, t.dataset.bind, t.dataset.num != null ? (t.value === '' ? 0 : +t.value) : t.value); touch(); }
  else if (t.dataset.wz && V.wz && t.type !== 'radio' && t.tagName !== 'SELECT') V.wz[t.dataset.wz] = t.value;       // kurulum sihirbazı alanları
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.pay != null) { if (PAY && V.name === 'maas') PAY.change(t); }
  else if (t.dataset.radio && V.name === 'eval') { const c = evalCtx(); if (c.ro) return; c.rec.notes[t.dataset.radio] = t.value; putRec(c.rec); }
  else if (t.dataset.kan != null) { const c = evalCtx(); if (c.ro) return; c.rec.kanaat = +t.value; putRec(c.rec); $('#kanv').textContent = fmt(+t.value); paintEval(); }
  else if (t.dataset.formsel != null) { V.fid = t.value; render(); }
  else if (t.dataset.ek != null && V.name === 'print') { V.ek = t.checked; render(true); }
  else if (t.dataset.show != null && S) { const h = hiddenKeys().filter(k => k !== t.dataset.show); if (!t.checked) h.push(t.dataset.show); LS.set('pd_gizli_' + S.me.id, h); render(true); }
  else if (t.dataset.vp != null && S) { const h = LS.get(hidKey(), []).filter(i => i !== t.dataset.vp); if (!t.checked) h.push(t.dataset.vp); setHidden(h); render(true); }
  else if (t.dataset.vm != null && S) { LS.set(cardKey(), t.checked); render(true); }
  else if (t.dataset.vz != null && S) setBands(t.checked);
  else if (t.dataset.arr && D) { const a = getPath(D, t.dataset.arr) || []; const i = a.indexOf(t.value); if (t.checked && i < 0) a.push(t.value); if (!t.checked && i >= 0) a.splice(i, 1); setPath(D, t.dataset.arr, a); touch(); }
  else if (t.dataset.bind && D && (t.type === 'checkbox' || t.tagName === 'SELECT')) { setPath(D, t.dataset.bind, t.type === 'checkbox' ? t.checked : t.value); touch(); if (t.dataset.re != null) render(true); }
  else if (t.dataset.bind && D && t.dataset.num != null) render(true);
  else if (t.dataset.wz && V.wz && (t.type === 'radio' || t.tagName === 'SELECT')) { V.wz[t.dataset.wz] = t.value; V.wz.err = ''; if (t.type === 'radio') render(true); }
});
document.addEventListener('toggle', e => { const t = e.target; if (t.matches && t.matches('details.it') && V.open) V.open[t.dataset.id] = t.open ? 1 : 0; }, true);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
/* Uygulama açıkken adres çubuğuna kişisel bağlantı yapıştırılırsa sayfa yeniden yüklenmez; bağlantı burada yakalanır. */
window.addEventListener('hashchange', async () => {
  if (!/[#&]g=/.test(location.hash)) return;
  const l = GH ? GH.parseLink(location.hash) : null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }      // bağlantı adres çubuğunda ve geçmişte kalmasın
  if (!l) return toast(PDGh.MSG.link);
  closeAsk();
  if (S && Ddirty && !(await ask('Kaydedilmemiş yönetim değişiklikleri var. Kişisel bağlantı açılırsa bunlar kaybolur. Devam edilsin mi?', 'Evet, devam et'))) return;
  if (S) { flush(true); persist(); clearTimeout(syncT); }
  closeModal(); D = null; Ddirty = false;
  ghOpenLink(l);
});
window.addEventListener('online', () => { checkVersion(); if (S) { nextTry = 0; sync(); } });
window.addEventListener('offline', () => setOnline(false));
window.addEventListener('beforeunload', () => flush());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkVersion();
  if (document.hidden) flush();
  else if (S && MODE === 'server') sync();
  else if (S && MODE === 'gh' && Date.now() - lastSync > 60000 && Date.now() >= nextTry) sync();
});
setInterval(() => {
  if (!document.hidden) checkVersion();
  if (!S || syncing) return;
  const quiet = V.name === 'home' || V.name === 'maas' || (V.name === 'admin' && V.tab === 'ozet' && !Ddirty);        // yeni kayıtların görünmesinin işe yaradığı ekranlar
  if (MODE === 'server') { if (Object.keys(S.dirty).length || quiet) sync(); }
  else if (MODE === 'gh' && quiet && !document.hidden && Date.now() >= nextTry && Date.now() - lastSync >= GH_POLL) sync();
}, 30000);

/* ---------- Başlangıç ----------
   1) Adreste kişisel bağlantı varsa: GitHub kullanımı, cihaz kurulumu.   2) Bu cihazda GitHub hesabı kuruluysa: PIN ile giriş.
   3) Kendi sunucusundan (server.js) açıldıysa: sunucu kullanımı.         4) Sunucusuz yayın (ör. GitHub Pages): başlangıç ekranı.
   5) Dosyadan (file://) açıldıysa: tek cihaz kullanımı. */
(async function start() {
  const http = location.protocol.indexOf('http') === 0;
  const link = GH ? GH.parseLink(location.hash) : null;
  if (/[#&]g=/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } }     // bağlantı adres çubuğunda ve geçmişte kalmasın
  if (http && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  // Görünüm dosyası uygulamayla aynı sürümden olsun: tarayıcı eski app.css'i tutmuş olsa bile adresine sürüm eklenince yenisi gelir
  const css = $('link[rel="stylesheet"]');
  if (http && css) { const yeni = css.cloneNode(); yeni.href = 'app.css?v=' + VERSION; yeni.onload = () => css.remove(); css.after(yeni); }
  checkVersion();
  if (link) return ghOpenLink(link);
  const ghReady = () => !!GH && GH.accounts().length > 0;
  if (http && LS.get('pd_mode') === 'gh' && ghReady()) { STATIC = true; MODE = 'gh'; BOOT = ghBoot(); V = { name: 'login', step: 'gh' }; return render(); }
  if (http) {
    try { MODE = 'server'; BOOT = await api('boot'); if (!BOOT || !BOOT.ok) throw 0; LS.set('pd_mode', 'server'); LS.set('pd_boot', BOOT); }
    catch (e) {
      if (LS.get('pd_mode') === 'server' && LS.get('pd_boot')) { MODE = 'server'; BOOT = LS.get('pd_boot'); BOOT.needSetup = false; ONLINE = false; }
      else {
        STATIC = true; ONLINE = true;
        if (LS.get('pd_mode') === 'local' && !ghReady()) { MODE = 'local'; BOOT = await api('boot'); }
        else { MODE = 'gh'; BOOT = ghBoot(); V = { name: 'login', step: ghReady() ? 'gh' : 'land' }; }
      }
    }
  } else { MODE = 'local'; BOOT = await api('boot'); }
  render();
})();
})();

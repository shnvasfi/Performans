/* Maaş ve zam planı – yalnızca kurulumu yapan bölüm müdürünün ekranı.

   Puanlar, müdürün o yıl için yaptığı yönetici değerlendirmesinden kendiliğinden gelir. GitHub kullanımında veriler yalnızca
   müdürün anahtarıyla şifrelenir (gh.js › maaş planı). Bu dosyada hiçbir maaş ya da personel bilgisi YOKTUR.
   Üst bölüm hesap (Node'da da yüklenir), alt bölüm (ui) ekran.

   Veri: { v, bands, bandsAt, years: { "2026": { cfg: {t, m, fit, all, at}, rows: { kişi: {a, p, b, s, note, at} }, final: {at, tab, rows} } } }
     y yılı: a = y maaşı, puan = y değerlendirmesi, sonuç = y+1 maaşı. Birleştirmede satır bazında en yeni (at) kalır. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PDMaas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* [puan alt sınırı (dahil), katsayı %]: zam oranı = firma oranı × katsayı. En düşük sınırın altında zam hesaplanmaz. */
  const BANDS = [[92.61, 120], [88.76, 115], [84.9, 110], [77.18, 100], [69.46, 90], [65.6, 85], [61.74, 80]];
  const TABS = [['perf', 'Performansa göre'], ['oran', 'Oranla zam'], ['yeni', 'Yeni maaşı gir']];
  const HINT = {
    perf: 'Zam, verdiğiniz performans puanından “Zam oranları” tablosuna göre kendiliğinden hesaplanır.',
    oran: 'Her kişiye vermek istediğiniz zam yüzdesini yazın; boş bırakılan firma oranını alır.',
    yeni: 'Her kişi için hedeflediğiniz yeni maaşı yazın; zam yüzdesi kendiliğinden çıkar.',
  };
  const round = n => Math.round(n * 100 + 1e-7) / 100;
  const isNum = v => typeof v === 'number' && isFinite(v);
  /* "45.000,50" · "45000,5" · "%20" → sayı; anlaşılmıyorsa NaN. dec: en çok kaç ondalık */
  function parseNum(v, dec = 2) {
    v = String(v).trim().replace(/[₺%\s]/g, '');
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v)) v = v.split('.').join('');
    const m = /^\d+(?:[.,](\d+))?$/.exec(v);
    return m && (m[1] || '').length <= dec ? Number(v.replace(',', '.')) : NaN;
  }
  function norm(d) {
    const out = { v: 1, bands: null, bandsAt: 0, years: {} };
    if (!d || typeof d !== 'object') return out;
    if (Array.isArray(d.bands)) out.bands = d.bands.filter(b => Array.isArray(b) && isNum(b[0]) && isNum(b[1])).map(b => [b[0], b[1]]);
    out.bandsAt = +d.bandsAt || 0;
    for (const y of Object.keys(d.years || {})) { const Y = d.years[y] || {}; out.years[y] = { cfg: Y.cfg || null, rows: Object.assign({}, Y.rows), final: Y.final || null }; }
    return out;
  }
  const newer = (a, b) => !a ? b : !b ? a : ((b.at || 0) > (a.at || 0) ? b : a);
  function merge(a, b) {
    a = norm(a); b = norm(b);
    const x = b.bandsAt > a.bandsAt ? b : a, out = { v: 1, bands: x.bands, bandsAt: x.bandsAt, years: {} };
    for (const y of Object.keys(Object.assign({}, a.years, b.years))) {
      const A = a.years[y] || { rows: {} }, B = b.years[y] || { rows: {} }, rows = {};
      for (const id of Object.keys(Object.assign({}, A.rows, B.rows))) rows[id] = newer(A.rows[id], B.rows[id]);
      out.years[y] = { cfg: newer(A.cfg, B.cfg) || null, rows, final: newer(A.final, B.final) || null };
    }
    return out;
  }
  /* Zam tablosu ekranda yazıldığı sırayla durur; hesap için puana göre sıralanır. */
  const tableOf = d => d.bands && d.bands.length ? d.bands : BANDS;
  /* Katsayısı 100 olan satır tabandır (firma oranı). Taban puanı, o yıl puanı olan herkesin ortalamasıdır; diğer sınırlar tablodaki
     oranlarını koruyarak ona göre hesaplanır. Kimsenin puanı yokken tablo yazıldığı gibi kullanılır ve taban puanı elle girilebilir. */
  const baseIx = T => T.findIndex(b => Math.abs(b[1] - 100) < 1e-9);
  const rebase = (T, score) => T.map(b => [round(score * b[1] / 100), b[1]]);
  const follows = (T, mean) => mean > 0 && baseIx(T) >= 0 && T[baseIx(T)][0] > 0;
  /* Satırın tabana oranı. Puanı katsayısıyla uyuşuyorsa (yalnız yuvarlama farkı varsa) tam katsayı alınır: ortalama 80 iken
     %120 satırı 96,01 değil 96 olsun. Elle başka bir puan yazılmışsa o puanın tabana oranı korunur. */
  const ratio = (T, i) => { const base = T[baseIx(T)][0], f = T[i][1] / 100; return Math.abs(T[i][0] - base * f) < 0.012 ? f : T[i][0] / base; };
  const scaled = (T, mean) => follows(T, mean) ? T.map((b, i) => [round(mean * ratio(T, i)), b[1]]) : T;
  function factor(bands, score) {
    if (score == null) return null;
    for (const b of bands) if (score >= b[0] - 1e-9) return b[1];
    return null;
  }
  /* Yılın ayarı: yazılmamışsa önceki yılınki, o da yoksa varsayılan. */
  function cfgOf(d, y) {
    const def = { t: 20, m: 0, fit: false, all: {} };
    if (d.years[y] && d.years[y].cfg) return Object.assign(def, d.years[y].cfg);
    const prev = Object.keys(d.years).filter(k => +k < +y && d.years[k].cfg).sort((a, b) => b - a)[0];
    return prev ? Object.assign(def, { t: d.years[prev].cfg.t, m: d.years[prev].cfg.m }) : def;
  }
  const finalOf = (d, y, id) => { const f = d.years[y] && d.years[y].final; return (f && f.rows[id]) || null; };
  /* Hesap. list: [{ id, auto }] (auto: müdürün verdiği puan ya da null) · tab: perf | oran | yeni */
  function calc(d, y, list, tab) {
    const cfg = cfgOf(d, y), R = (d.years[y] || {}).rows || {};
    const rows = list.map(p => {
      const r = R[p.id] || {}, prev = finalOf(d, String(+y - 1), p.id);      // maaş yazılmadıysa geçen yıl kesinleşen maaş
      // Elle yazılan puan değerlendirmedekiyle aynıysa (ör. deneyip geri yazılmışsa) "elle yazıldı" sayılmaz
      const manual = r.s != null && !(p.auto != null && round(r.s) === round(p.auto)), score = manual ? r.s : p.auto;
      return { id: p.id, r, a: r.a != null ? r.a : prev ? prev.n : 0, carried: r.a == null && !!prev, auto: p.auto, score, manual };
    });
    const scored = rows.filter(x => x.score != null), sum = round(scored.reduce((s, x) => s + x.score, 0)), mean = scored.length ? round(sum / scored.length) : null;
    const table = scaled(tableOf(d), mean), bands = table.slice().sort((a, b) => b[0] - a[0]);
    for (const x of rows) x.m = factor(bands, x.score);
    /* "Bütçeye sığdır": puanı olanların toplam zammı tam firma oranına denk gelecek şekilde taban oran ayarlanır. */
    let rate = cfg.t;
    if (cfg.fit) {
      const q = rows.filter(x => x.a && x.m != null);
      const weighted = q.reduce((s, x) => s + (cfg.m ? 1 : x.a) * x.m / 100, 0), whole = q.reduce((s, x) => s + (cfg.m ? 1 : x.a), 0);
      if (weighted) rate = cfg.t * whole / weighted;
    }
    const newOf = (x, tb) => {
      if (!x.a) return 0;
      if (cfg.all[tb]) return round(x.a * (1 + cfg.t / 100));
      if (tb === 'perf') return x.m == null ? x.a : round(x.a * (1 + rate * x.m / 10000));
      if (tb === 'oran') return round(x.a * (1 + (x.r.p != null ? x.r.p : cfg.t) / 100));
      return x.r.b != null ? x.r.b : round(x.a * (1 + cfg.t / 100));
    };
    const totals = tb => {
      let a = 0, b = 0, k = 0, s = 0;
      for (const x of rows) if (x.a) { const n = newOf(x, tb); a += x.a; b += n; k++; s += (n - x.a) * 100 / x.a; }
      return { a: round(a), b: round(b), k, avg: k ? s / k : 0, pct: a ? (b - a) * 100 / a : 0 };
    };
    for (const x of rows) { x.n = newOf(x, tab); x.z = x.a ? round(x.n - x.a) : 0; x.pct = x.a ? (x.n - x.a) * 100 / x.a : 0; }
    return { cfg, bands, table, mean, sum, count: scored.length, rate, rows, tot: totals(tab), totals };
  }

  /* ---------- Ekran ---------- */
  function ui(X) {
    const esc = X.esc, $ = X.$, C = X.C, KEY = 'pd_maas';
    const nf = (n, d) => (+n).toLocaleString('tr-TR', { maximumFractionDigits: d == null ? 2 : d });
    const tl = n => nf(n) + ' ₺', pc = n => '%' + nf(n);
    const tabName = k => (TABS.find(t => t[0] === k) || TABS[0])[1];
    let P = norm(null), ver = -1;
    const env = () => X.env();
    const can = () => {
      const e = env(); if (!e.S) return false;
      return e.MODE === 'gh' ? !!(e.GHS && e.S.gh && e.S.gh.root) : e.MODE === 'local' && !!X.roleOf(e.S.me).admin;
    };
    const load = () => {
      const e = env();
      if (e.MODE === 'gh') { P = norm(e.GHS.payGet()); ver = e.GHS.payVer(); } else P = norm(X.LS.get(KEY, null));
    };
    const save = () => { const e = env(); if (e.MODE === 'gh') { e.GHS.payPut(P); X.changed(); } else X.LS.set(KEY, P); };
    const yr = () => env().V.y || String(X.year());
    const tab = () => env().V.tab || 'perf';
    const yearOf = y => P.years[y] || (P.years[y] = { cfg: null, rows: {}, final: null });
    function people() {
      const me = env().S.me.id, order = X.cfg().roles.map(r => r.id);
      return X.cfg().people.filter(p => p.active !== false && p.id !== me)
        .sort((a, b) => order.indexOf(a.roleId) - order.indexOf(b.roleId) || a.name.localeCompare(b.name, 'tr'));
    }
    /* Müdürün o yıl o kişi için yaptığı değerlendirme: tamamlandıysa puanı */
    function mine(pid, y) {
      const S = env().S, rec = S.recs[C.key(y, 'down', S.me.id, pid)], form = X.formFor('down', pid);
      if (!rec || !form) return { score: null, part: null };
      const sc = C.score(form, rec, X.st());
      return sc.complete ? { score: round(sc.final), part: null } : { score: null, part: sc.answered ? sc : null };
    }
    function compute(y, t) {
      const ppl = people(), m = {};
      ppl.forEach(p => { m[p.id] = mine(p.id, y); });
      return { ppl, m, R: calc(P, y, ppl.map(p => ({ id: p.id, auto: m[p.id].score })), t) };
    }

    const inp = (k, label, extra) => '<input type="text" inputmode="decimal" autocomplete="off" data-pay="' + k + '" aria-label="' + esc(label) + '"' + (extra || '') + '>';

    function view() {
      load();
      const y = yr(), t = tab(), y1 = +y + 1, all = people();
      // Gizlenen kişinin satırı çizilmez; biri gizliyken toplamlar da kapanır (yoksa gizlenenin rakamı hesaplanabilir).
      // Zam oranları tablosunda maaş yoktur; kendi "görünsün" seçimine uyar.
      const ppl = X.hidden ? all.filter(p => !X.hidden(p.id)) : all, some = ppl.length < all.length;
      let h = X.topbar('Maaş ve zam planı', 'Yalnız siz görürsünüz · ' + X.verTxt(), 'home') + '<div class="wrap wide xl pay' + (some ? ' filtered' : '') + '">';
      h += '<div class="payhead"><button class="btn ghost sm" data-a="payyear" data-d="-1" aria-label="Önceki yıl">‹</button><h1>' + esc(y) + ' → ' + y1 + '</h1><button class="btn ghost sm" data-a="payyear" data-d="1" aria-label="Sonraki yıl">›</button><span class="sp"></span>' + (X.viewBtn ? X.viewBtn() : '') +
        '<button class="btn ghost sm" data-a="paycsv">Excel (CSV)</button><button class="btn ghost sm" data-a="payprint">Yazdır / PDF</button><button class="btn ghost sm" data-a="paybackup">Yedek al</button><button class="btn ghost sm" data-a="payrestore">Dosyadan yükle</button></div>';
      if (some) h += '<p class="paynote">Gizli kişi olduğu için toplamlar ve ayarlar kapalı.</p>';
      h += '<div class="paykpi" id="payKpi"></div>';
      h += '<div class="paycard"><div class="payctl"><label>Firma zam oranı (%)' + inp('t', 'Firma zam oranı') + '</label>' +
        '<label>Hedef yöntemi<select data-pay="m"><option value="0">Bütçe artışı</option><option value="1">Kişi ortalaması</option></select></label>' +
        '<label class="chk"><input type="checkbox" data-pay="all"> Firma oranını herkese uygula</label>' +
        '<label class="chk" id="payFitL"><input type="checkbox" data-pay="fit"> Performans dağılımını bütçeye sığdır</label></div>' +
        '<div class="paybud" id="payBud"></div><div class="paymeter"><i id="payBar"></i></div><p class="paynote" id="payNote"></p></div>';
      if (!X.showBands || X.showBands()) h += '<details class="paycard bandscard" data-bands open><summary>Zam oranları tablosu</summary><div id="payBands"></div><p class="paynote" id="payMean"></p><p class="paynote">Siyah satır firma zam oranıdır; puanı, ekibin puan ortalamasıdır ve kendiliğinden gelir. Öbür satırların puanı bu ortalamayla birlikte aynı oranda değişir; oranları ve o puanları elle de değiştirebilirsiniz. En düşük puanın altındakine zam hesaplanmaz (“inceleme”).</p></details>';
      h += '<div class="seg">' + TABS.map(([k, n]) => '<button class="' + (k === t ? 'on' : '') + '" data-a="paytab" data-k="' + k + '">' + n + '</button>').join('') + '</div>' + (some ? '' : '<p class="paynote">' + HINT[t] + '</p>');
      h += '<div class="tblw"><table class="t payt"><thead><tr><th>Personel</th><th>Puanım</th><th>' + esc(y) + ' maaşı (₺)</th><th>Zam (%)</th><th>Zam (₺)</th><th>' + y1 + ' maaşı (₺)</th><th>Firma oranına göre</th></tr></thead><tbody>';
      let role = null;
      for (const p of ppl) {
        if (p.roleId !== role) { role = p.roleId; h += '<tr class="grpr"><td colspan="7">' + esc(X.roleOf(p).name) + '</td></tr>'; }
        h += '<tr data-pid="' + esc(p.id) + '" data-person="' + esc(p.id) + '"><td class="pn"><button class="link" data-a="payperson" data-id="' + esc(p.id) + '" title="Maaş geçmişi">' + esc(p.name) + '</button></td>' +
          '<td class="psc" data-l="Puanım"><div>' + inp('s', p.name + ' puanı') + '<span class="pgr"></span></div><small></small></td>' +
          '<td data-l="' + esc(y) + ' maaşı (₺)">' + inp('a', p.name + ' maaşı') + '<small class="pc"></small></td>' +
          '<td data-l="Zam (%)">' + inp('p', p.name + ' zam yüzdesi') + '<small class="pm"></small></td><td class="num pz" data-l="Zam (₺)"></td>' +
          '<td data-l="' + y1 + ' maaşı (₺)">' + inp('b', p.name + ' yeni maaşı') + '</td><td class="pd" data-l="Firma oranına göre"></td></tr>';
      }
      if (!ppl.length) h += '<tr><td colspan="7">' + (some ? 'Herkes gizli. “Görünüm”den kimlerin görüneceğini seçin.' : 'Henüz personel yok. Yönetim › Personel’den ekleyin.') + '</td></tr>';
      h += '</tbody></table></div><div class="payfin" id="payFin"></div>';
      h += '<div class="paycard"><h3>Senaryoların karşılaştırması</h3><div class="tblw"><table class="t" id="payCmp"></table></div></div>';
      h += '<p class="foot">Maaşların hepsini aynı türde (net ya da brüt) girin. Yıllık fark 12 eşit ay varsayar; vergi ve işveren maliyeti hesaplanmaz.<br>' +
        (env().MODE === 'gh' ? 'Bu veriler yalnızca sizin anahtarınızla şifrelenir; başka hiç kimse açamaz.' : 'Deneme kullanımı: veriler yalnızca bu tarayıcıda durur.') + ' İndirdiğiniz CSV, PDF ve yedek dosyaları şifresizdir.</p>';
      return h + '</div>';
    }

    const set = (el, v) => { if (el && el !== document.activeElement) el.value = v; };
    const nf2 = n => (+n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const bandText = (k, b, t) => k === 'bz' ? nf2(t * b[1] / 100) + '%' : nf2(b[0]);

    /* “ZAM ORANLARI” tablosu: solda zam oranı, sağda o oran için gereken en düşük puan */
    function paintBands(R, partial) {
      const box = $('#payBands'); if (!box) return;
      const T = R.table, base = baseIx(T), auto = follows(tableOf(P), R.mean);
      // Biri gizliyken toplam ve kişi sayısı yazılmaz: görünenlerden gizlenenin puanı çıkarılabilirdi
      $('#payMean').textContent = !auto ? 'Henüz puan yok; siyah satırın puanını elle yazabilirsiniz.'
        : partial ? 'Siyah satırdaki puan, ekibin puan ortalamasıdır.' : 'Siyah satırdaki puan = ortalama: toplam ' + nf2(R.sum) + ' ÷ ' + R.count + ' kişi = ' + nf2(R.mean);
      if (box.querySelectorAll('tbody tr').length !== T.length)
        box.innerHTML = '<table class="zamt"><thead><tr><th colspan="2">ZAM ORANLARI</th></tr><tr class="sub"><th>Zam oranı</th><th>Puan (en az)</th></tr></thead><tbody>' +
          T.map((b, i) => '<tr><td>' + inp('bz', 'Zam oranı, ' + (i + 1) + '. satır', ' data-i="' + i + '"') + '</td><td>' + inp('bmin', 'Puan alt sınırı, ' + (i + 1) + '. satır', ' data-i="' + i + '"') + '</td></tr>').join('') + '</tbody></table>';
      box.querySelectorAll('tbody tr').forEach((tr, i) => {
        tr.classList.toggle('base', i === base);
        tr.querySelectorAll('input').forEach(el => { el.readOnly = auto && i === base && el.dataset.pay === 'bmin'; set(el, bandText(el.dataset.pay, T[i], R.cfg.t)); });
      });
    }

    function paint() {
      if (env().V.name !== 'maas' || !$('#payKpi')) return;
      const y = yr(), t = tab(), y1 = +y + 1, { m, R } = compute(y, t), c = R.cfg, all = !!c.all[t], cur = y === String(X.year());
      // Değerlendirmeyle aynı kalan elle giriş kayıttan da silinir: puan bundan sonra yine değerlendirmeyi izler
      let tidy = false;
      for (const x of R.rows) if (x.r.s != null && !x.manual) { delete x.r.s; x.r.at = Date.now(); tidy = true; }
      if (tidy) save();
      set($('[data-pay="t"]'), nf(c.t)); $('[data-pay="m"]').value = c.m ? '1' : '0';
      $('[data-pay="all"]').checked = all; $('[data-pay="fit"]').checked = !!c.fit; $('#payFitL').hidden = t !== 'perf' || all;
      let missing = 0;
      for (const x of R.rows) {
        const tr = document.querySelector('tr[data-pid="' + x.id + '"]'); if (!tr) continue;
        const q = s => tr.querySelector(s), f = k => q('[data-pay="' + k + '"]'), mn = m[x.id];
        set(f('s'), x.score != null ? nf(x.score) : ''); f('s').classList.toggle('man', x.manual); f('s').placeholder = '—';
        q('.pgr').innerHTML = x.score != null ? X.grade(x.score) : '';
        q('.psc small').innerHTML = x.manual ? 'elle yazdınız' + (x.auto != null ? ' · değerlendirmeniz ' + nf(x.auto) : '')
          : x.auto != null ? 'değerlendirmenizden'
            : (mn.part ? 'sürüyor ' + mn.part.answered + '/' + mn.part.total : 'değerlendirmediniz') + (cur ? ' · <button class="link" data-a="payeval" data-id="' + esc(x.id) + '">Aç ›</button>' : '');
        set(f('a'), x.a ? nf(x.a) : ''); q('.pc').textContent = x.carried ? 'geçen yıldan' : '';
        set(f('p'), x.a ? nf(x.pct) : ''); set(f('b'), x.a ? nf(x.n) : '');
        f('p').disabled = !x.a || all || t !== 'oran'; f('b').disabled = !x.a || all || t !== 'yeni';
        q('.pm').textContent = t === 'perf' && !all ? (x.m != null ? '× ' + (x.m / 100).toFixed(2).replace('.', ',') : x.score != null ? 'inceleme' : 'puan bekliyor') : '';
        q('.pz').textContent = x.a ? nf(x.z) : '—';
        const d = round(x.pct - c.t), wait = t === 'perf' && !all && x.m == null;     // puanı bekleyenle oran karşılaştırılmaz
        q('.pd').innerHTML = !x.a || wait ? '—' : '<span class="pill' + (d > 0 ? ' wip' : d === 0 ? ' done' : '') + '">' + (!d ? 'Aynı' : (d > 0 ? '+%' : '−%') + nf(Math.abs(d))) + '</span>';
        if (t === 'perf' && !all && x.a && x.m == null) missing++;
      }
      const T = R.tot, diff = round(T.b - T.a), cap = round(T.a * c.t / 100), left = round(cap - diff), v = c.m ? T.avg : T.pct, over = v > c.t + 1e-7;
      $('#payKpi').innerHTML = [[y + ' aylık toplam', tl(T.a), T.k + ' kişinin maaşı'], [y1 + ' aylık toplam', tl(T.b), 'Aylık fark ' + tl(diff)], ['Yıllık fark', tl(round(diff * 12)), '12 aylık'], ['Bütçe artışı', pc(T.pct), 'Kişi ortalaması ' + pc(T.avg)]]
        .map(([l, a, b]) => '<div><small>' + esc(l) + '</small><b>' + a + '</b><small>' + b + '</small></div>').join('');
      $('#payBud').innerHTML = [['Aylık zam bütçesi (' + pc(c.t) + ')', cap, ''], ['Kullanılan', diff, ''], [left < 0 ? 'Bütçe aşımı' : 'Kalan bütçe', Math.abs(left), left < 0 ? 'over' : 'ok']]
        .map(([l, n, k]) => '<div class="' + k + '"><small>' + l + '</small><b>' + tl(n) + '</b></div>').join('');
      const bar = $('#payBar'); bar.style.width = (!T.k ? 0 : c.t ? Math.min(100, Math.max(0, 100 * v / c.t)) : 0) + '%'; bar.style.background = over ? 'var(--brand)' : 'var(--ok)';
      $('#payNote').textContent = !T.k ? 'Hesap için tablodaki ' + y + ' maaşlarını yazın.'
        : (missing ? missing + ' kişinin puanı yok ya da en düşük sınırın altında; toplamlarda maaşı değişmeden duruyor. ' : '') +
        (c.fit && t === 'perf' && !all ? 'Bütçeye sığdırma açık: siyah satırın oranı ' + pc(round(R.rate)) + ' olarak uygulanıyor, diğerleri de aynı oranda.' : '') +
        (c.m ? ' Hedef, kişi başı ortalama zamdır: şu an ' + pc(T.avg) + '.' : '');
      const fin = P.years[y] && P.years[y].final;
      let changed = false;
      if (fin) changed = compute(y, fin.tab).R.rows.some(x => x.a && (!fin.rows[x.id] || fin.rows[x.id].n !== x.n || fin.rows[x.id].a !== x.a));
      $('#payFin').innerHTML = '<button class="btn red" data-a="payfinal"' + (T.k ? '' : ' disabled') + '>' + (fin ? 'Yeniden kesinleştir' : 'Bu senaryoyu kesinleştir') + '</button><span>' +
        (fin ? 'Kesinleşti: ' + new Date(fin.at).toLocaleDateString('tr-TR') + ' · ' + tabName(fin.tab) + (changed ? ' · <b>sonradan değişiklik var</b>' : '')
          : 'Kesinleştirince ' + y1 + ' maaşları kayda geçer ve gelecek yılın başlangıç maaşı olur.') + '</span>';
      paintBands(R, !!X.hidden && people().some(p => X.hidden(p.id)));
      $('#payCmp').innerHTML = '<thead><tr><th>Senaryo</th><th>Yeni aylık toplam</th><th>Aylık fark</th><th>Bütçe artışı</th><th>Kişi ortalaması</th></tr></thead><tbody>' +
        TABS.map(([k, n]) => { const S = R.totals(k); return '<tr' + (k === t ? ' class="on"' : '') + '><td>' + n + '</td><td>' + tl(S.b) + '</td><td>' + tl(round(S.b - S.a)) + '</td><td>' + pc(S.pct) + '</td><td>' + pc(S.avg) + '</td></tr>'; }).join('') + '</tbody>';
    }

    /* Bir alan değişti */
    function change(el) {
      const k = el.dataset.pay, y = yr(), now = Date.now();
      const bad = msg => { X.toast(msg); el.blur(); paint(); };
      if (k === 't' || k === 'm' || k === 'all' || k === 'fit') {
        const c = Object.assign({}, cfgOf(P, y)); c.all = Object.assign({}, c.all);
        if (k === 't') { const v = parseNum(el.value); if (!(v >= 0 && v <= 1000)) return bad('0 ile 1000 arasında bir oran yazın.'); c.t = v; }
        else if (k === 'm') c.m = +el.value; else if (k === 'fit') c.fit = el.checked; else c.all[tab()] = el.checked;
        c.at = now; yearOf(y).cfg = c;
      } else if (k === 'bz' || k === 'bmin') {
        let T = tableOf(P).map(b => b.slice());
        const i = +el.dataset.i, base = i === baseIx(T), c = Object.assign({}, cfgOf(P, y)), v = parseNum(el.value, k === 'bmin' ? 4 : 2);
        if (k === 'bz') {
          if (!(v > 0 && v <= 1000) || !(base || c.t)) return bad('Geçerli bir oran yazın. Örnek: 17,50');
          if (base) { c.all = Object.assign({}, c.all); c.t = v; c.at = now; yearOf(y).cfg = c; }
          else {                                                          // yalnız oran değişir, satırın puanı aynı kalır
            if (baseIx(T) >= 0 && T[baseIx(T)][0] > 0) T[i][0] = T[baseIx(T)][0] * ratio(T, i);
            T[i][1] = v * 100 / c.t; P.bands = T; P.bandsAt = now;
          }
        } else {
          if (!(v >= 0 && v <= 100)) return bad('Puan 0 ile 100 arasında olmalı. Örnek: 60,50');
          const mean = compute(y, tab()).R.mean;
          if (!follows(T, mean)) { if (base) T = rebase(T, v); else T[i][0] = round(v); }
          else if (base) return paint();                                  // taban puanı ortalamadır, yazılmaz
          else T[i][0] = v * T[baseIx(T)][0] / mean;                      // ortalama değişince de aynı oranda kalsın
          P.bands = T; P.bandsAt = now;
        }
        el.value = k === 'bz' ? bandText(k, T[i], cfgOf(P, y).t) : nf2(round(v));
      } else {
        const id = el.closest('tr').dataset.pid, Y = yearOf(y), r = Object.assign({}, Y.rows[id]);
        const v = el.value.trim() === '' ? null : parseNum(el.value);
        if (v !== null && !(v >= 0 && v <= (k === 's' ? 100 : k === 'p' ? 1000 : 1e10))) return bad(k === 's' ? 'Puan 0 ile 100 arasında olmalı.' : 'Geçerli bir sayı yazın. Örnek: 45.000 ya da 45.000,50');
        if (v === null || (k === 's' && round(v) === mine(id, y).score)) delete r[k]; else r[k] = v;
        r.at = now; Y.rows[id] = r;
      }
      save(); paint();
    }

    function historyBox(pid) {
      const p = X.person(pid), y = yr(), t = tab();
      const years = Object.keys(P.years).filter(k => P.years[k].rows[pid] || finalOf(P, k, pid));
      if (!years.includes(y)) years.push(y);
      years.sort((a, b) => b - a);
      const rows = years.map(k => {
        const fin = finalOf(P, k, pid), x = compute(k, fin ? P.years[k].final.tab : t).R.rows.find(z => z.id === pid);
        if (!x) return '';
        const a = fin ? fin.a : x.a, n = fin ? fin.n : x.n, s = fin && fin.score != null ? fin.score : x.score;
        return '<tr><td>' + esc(k) + ' → ' + (+k + 1) + '</td><td class="num">' + (a ? nf(a) : '—') + '</td><td class="num">' + (s == null ? '—' : nf(s, 1)) + '</td><td class="num">' + (a ? pc((n - a) * 100 / a) : '—') +
          '</td><td class="num">' + (a ? nf(n) : '—') + (fin || !a ? '' : ' <small>plan</small>') + '</td></tr>';
      }).join('');
      const note = ((P.years[y] && P.years[y].rows[pid]) || {}).note || '';
      X.modal('<h3>' + esc(p.name) + '</h3><p>' + esc(p.title || X.roleOf(p).name) + '</p><div class="tblw"><table class="t payh"><thead><tr><th>Yıl</th><th>Maaş</th><th>Puan</th><th>Zam</th><th>Yeni maaş</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="fld" style="margin-top:12px"><label for="paynotetxt">' + esc(y) + ' notu (yalnız siz görürsünüz)</label><textarea id="paynotetxt" rows="3">' + esc(note) + '</textarea></div>' +
        '<div class="row"><button class="btn ghost" data-a="close">Kapat</button><span class="sp"></span><button class="btn red" data-a="paynote" data-id="' + esc(pid) + '">Notu kaydet</button></div>');
    }

    function exportCsv() {
      const y = yr(), t = tab(), { ppl, R } = compute(y, t);
      const num = v => v == null ? '' : String(round(v)).replace('.', ',');
      const safe = s => '"' + String(s).replace(/^\s*[=+@-]/, "'$&").replace(/"/g, '""') + '"';
      const head = ['Personel', 'Görev', y + ' maaşı', 'Zam (%)', 'Zam (TL)', (+y + 1) + ' maaşı', 'Puan', 'Not'];
      const lines = R.rows.map((x, i) => [safe(ppl[i].name), safe(X.roleOf(ppl[i]).name), x.a ? num(x.a) : '', x.a ? num(x.pct) : '', x.a ? num(x.z) : '', x.a ? num(x.n) : '', num(x.score), safe(x.r.note || '')]);
      X.download('maas-' + y + '-' + (+y + 1) + '.csv', '\uFEFF' + [head].concat(lines).map(l => l.join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    }

    /* "Yedek al" dosyası ya da DO_Maaş planı (adı eşleşen kişilerin maaşı alınır) */
    async function restore(text) {
      let j = null; try { j = JSON.parse(text); } catch (e) { }
      const now = Date.now();
      if (j && j.app === 'pd-maas' && j.data) {
        if (!(await X.ask('Dosyadaki maaş kayıtları şimdikilerin üzerine yazılsın mı?', 'Evet, yükle'))) return;
        const d = norm(j.data);
        if (d.bands) d.bandsAt = now;
        for (const Y of Object.values(d.years)) { if (Y.cfg) Y.cfg = Object.assign({}, Y.cfg, { at: now }); if (Y.final) Y.final = Object.assign({}, Y.final, { at: now }); for (const id of Object.keys(Y.rows)) Y.rows[id] = Object.assign({}, Y.rows[id], { at: now }); }
        P = merge(P, d);
      } else if (j && Array.isArray(j.people) && Number.isInteger(j.year)) {
        const nm = s => String(s || '').toLocaleLowerCase('tr').replace(/\s+/g, ' ').trim(), byName = {}, hit = [], miss = [];
        people().forEach(p => { byName[nm(p.name)] = p.id; });
        for (const r of j.people) if (r && +r.a > 0) { if (byName[nm(r.n)]) hit.push([byName[nm(r.n)], +r.a]); else miss.push(String(r.n)); }
        if (!hit.length) return X.toast('Dosyadaki adların hiçbiri personel listenizle eşleşmedi.');
        if (!(await X.ask(hit.length + ' kişinin ' + j.year + ' maaşı alınsın mı?' + (miss.length ? '\n\nEşleşmeyen adlar: ' + miss.slice(0, 8).join(', ') + (miss.length > 8 ? '…' : '') : ''), 'Evet, al'))) return;
        const Y = yearOf(String(j.year));
        for (const [id, a] of hit) Y.rows[id] = Object.assign({}, Y.rows[id], { a, at: now });
        env().V.y = String(j.year);
      } else return X.toast('Bu dosya bir maaş yedeği ya da DO_Maaş planı değil.');
      save(); X.render(true); X.toast('Yüklendi.');
    }

    const actions = {
      maas() { if (can()) X.go({ name: 'maas', y: String(X.year()), tab: 'perf' }); },
      paytab(el) { env().V.tab = el.dataset.k; X.render(true); },
      payyear(el) { env().V.y = String(+yr() + +el.dataset.d); X.render(true); },
      payeval(el) { X.closeModal(); X.go({ name: 'eval', type: 'down', about: el.dataset.id, by: '', from: env().V }); },
      async payfinal() {
        const y = yr(), t = tab(), n = compute(y, t).R.rows.filter(x => x.a).length;
        if (!(await X.ask('“' + tabName(t) + '” senaryosundaki ' + n + ' kişinin ' + (+y + 1) + ' maaşı kesinleşsin mi?', 'Evet, kesinleştir'))) return;
        const R = compute(y, t).R, rows = {};
        for (const x of R.rows) if (x.a) rows[x.id] = { a: x.a, n: x.n, score: x.score };
        yearOf(y).final = { at: Date.now(), tab: t, rows };
        save(); paint(); X.toast((+y + 1) + ' maaşları kaydedildi.');
      },
      payperson(el) { historyBox(el.dataset.id); },
      paynote(el) {
        const Y = yearOf(yr()), id = el.dataset.id;
        Y.rows[id] = Object.assign({}, Y.rows[id], { note: $('#paynotetxt').value.trim(), at: Date.now() });
        save(); X.closeModal(); X.toast('Not kaydedildi.');
      },
      paycsv() { exportCsv(); },
      payprint() { window.print(); },
      paybackup() { X.download('maas-yedek-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ app: 'pd-maas', v: 1, data: P })); },
      payrestore() { X.pickFile('.json,application/json', restore); },
    };

    /* Eşitleme bitti: depodan yeni veri geldiyse al; puanlar değiştiyse ekrana yansıt. */
    function refresh() {
      const e = env(); if (e.V.name !== 'maas') return;
      if (e.MODE === 'gh' && e.GHS && e.GHS.payVer() !== ver) load();
      paint();
    }

    return { can, view, paint, change, refresh, actions };
  }

  return { BANDS, TABS, parseNum, norm, merge, factor, cfgOf, calc, baseIx, rebase, ui };
});

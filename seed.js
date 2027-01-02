/* Yılmaz Makine – Performans Değerlendirme: başlangıç verisi (görevler, personel, formlar).
   Bu dosya yalnızca ilk kurulumda (ve Yönetim › Formlar › "Varsayılana döndür" ile) kullanılır;
   sonrasında her şey uygulamanın Yönetim ekranından değiştirilir.

   Formlar, İK'nın "Performans Değerlendirme Sonuç Formu"na (İK/FR/012) göre kuruludur:
     • Yetkinlik bölümleri (kind 'yet'): İK formundaki yetkinlikler ve ağırlıkları. Her yetkinlik A–E harfi alır.
     • Görev tanımı bölümleri (kind 'gor'): İK formundaki "Görev tanımına göre yetkinlik" grupları. Her görev 0–4 puan alır.
   Soru yapısı: her sorunun bir veya birkaç "maddesi" vardır; her madde için A'dan E'ye (görevlerde 4'ten 0'a) beş ifade yazılır.
   Değerlendiren her madde için ayrı bir ifade seçer; sorunun harfi / puanı maddelerinin ortalamasından çıkar.

   İfadelerin düzeyi (bütün formlarda aynı mantık):
     A / 4 puan : NEREDEYSE ULAŞILMAZ düzey. Yıl boyunca tek bir istisnası olmayan, kusursuz, başkalarına örnek ve öğreten kişi.
                  A'ları çok olan kişi terfi adayıdır; çok iyi bir çalışanın doğal karşılığı B'dir.
     B / 3 puan : çok iyi – işini tek başına, eksiksiz yapar; istisna yılda bir iki kezdir.
     C / 2 puan : başarılı / beklenen düzey – işini yapar ama belirgin bir sınırı veya ara sıra eksiği vardır.
     D / 1 puan : beklenenin altı – ancak tarifle, hatırlatmayla, uyarıyla yapar; eksik sık tekrarlar.
     E / 0 puan : yetersiz.

   Yetkinlik metinleri iki katmandır:
     • Ortak metinler (MESLEKI / KISISEL / YONETIMSEL): her görevde aynı anlama gelen yetkinlikler (inisiyatif, sorumluluk, ekip çalışması…).
     • Göreve özel metinler: işi görevden göreve değişen yetkinlikler (Bilgi Düzeyi, Çözümleme, İş Kalitesi, İletişim, Şirketi Temsil)
       her görev için ayrı yazılır ve ortak metnin yerine geçer (aşağıda MT, MI, OTO, YON). Teknisyen formunun tamamı sahaya özeldir.
     Başlıklar ve ağırlıklar her durumda İK formundakilerdir.

   Çalışma disiplini (mesai, izin, plana sadakat, işine odaklanma, ulaşılabilirlik) ayrı bir yetkinlik değildir; bütün formlarda
   Sorumluluk Bilinci, Organize Etme ve İletişim Kurma yetkinliklerinin altına madde olarak eklenir (aşağıda DIS_UZ, DIS_TEK, DIS_YON). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PDSeed = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // rows: her satır bir madde → [madde adı, A, B, C, D, E].  ids: madde kimlikleri; yanıtların anahtarıdır, değiştirmeyin.
  const Q = (id, t, q, w, rows, ids) => ({ id, t, q, w, m: rows.map((r, k) => ({ id: (ids || 'abcdefgh')[k], n: r[0], o: r.slice(1, 6) })) });
  // Görev tanımı sorusu: t = kısa başlık, q = İK formundaki görev cümlesi. Ağırlık kullanılmaz; ifadeler 4, 3, 2, 1, 0 puana karşılık gelir.
  const G = (id, t, q, rows, ids) => Q(id, t, q, 1, rows, ids);
  const GRP = (id, title, items) => ({ id, kind: 'gor', title, items });
  /* Formların madde kimlikleri p, q, r… ile başlar: ifadeler Aralık 2026'da baştan yazıldı; eski ifadelere (a, b, c kimlikli
     maddelere) verilmiş yanıtların yeni ifadelerle karışmaması için kimlikler yenilendi.
     Göreve özel yetkinlik maddeleri f, g, h…, disiplin maddeleri x, y, z kimliklerini kullanır. */
  const T = 'pqrstuvw';
  // Göreve özel yetkinlik: ortak bölümdeki sorunun yalnızca soru cümlesini ve maddelerini değiştirir (başlık ve ağırlık İK formundan gelir).
  // Madde kimlikleri f, g, h… dir: ortak metne verilmiş bir yanıt, aynı sorunun göreve özel maddesine taşınmasın.
  const R = 'fghijklm';
  const O = (q, rows) => ({ q, m: rows.map((r, k) => ({ id: R[k], n: r[0], o: r.slice(1, 6) })) });
  // (Her çağrıda maddelerin kopyası verilir; aynı metin nesnesi iki forma birden bağlanmasın.)
  const withOver = (sec, over) => {
    if (over) sec.items = sec.items.map(it => {
      const o = over[it.id];
      return o ? Object.assign({}, it, { q: o.q, m: o.m.map(x => ({ id: x.id, n: x.n, o: x.o.slice() })) }) : it;
    });
    return sec;
  };

  /* ---------- I - Mesleki değerlendirme yetkinlikleri: ortak metinler (w: İK formundaki ağırlıklar, sırasıyla) ---------- */
  const MESLEKI = (w, over) => withOver({
    id: 'mes', kind: 'yet', title: 'Mesleki Değerlendirme Yetkinlikleri', items: [
      Q('m1', 'Bilgi Düzeyi', 'Görevinin gerektirdiği bilgiye ve teknik yeterliliğe ne ölçüde sahip?', w[0], [
        ['Bilgi kapsamı', 'İşinin her konusunu en ince ayrıntısına kadar bilir; yıl boyunca bilgi eksiğinden doğan tek bir hatası olmadı, konusunda şirketin başvuru kaynağıdır', 'İşinin bütün konularını bilir; yalnızca çok ender karşılaşılan konuda bakması veya sorması gerekir', 'Günlük işlerini bilir; sık karşılaşmadığı konularda eksiği çıkar', 'İşinin yalnızca bir bölümünü bilir; gerisini başkası yapar veya tarif eder', 'Temel konularda bile bilgisi eksiktir'],
        ['Destek ihtiyacı', 'Yıl boyunca en karmaşık durumda bile kimseye danışması gerekmedi ve çözümlerinin hepsi doğru çıktı; başkalarının çözemediği iş ona verilir', 'Yalnızca çok karmaşık durumda danışır; danışması yılda birkaç kezi geçmez', 'Rutin işini tek başına yapar; alışılmadık durumda destek ister', 'Rutin işlerde de haftada birkaç kez destek ister', 'Yanında biri olmadan veya tarif edilmeden çalışamaz'],
        ['Ekibe katkı', 'Bilgisini yazılı kaynağa ve eğitime dönüştürmüştür; yetiştirdiği kişiler onun işini tek başına yapabilir', 'Ekipte danışılan kişilerden biridir; sorulduğunda öğretir', 'Bilgisi kendi işine yeter; sorulursa bildiğini söyler', 'Başkalarının bilgisine bağımlıdır; aynı şeyi tekrar tekrar sorar', 'Bilgi eksiği ekibin işini aksatır'],
      ], T),
      Q('m6', 'İnisiyatif Kullanma', 'Beklenmedik durumlarda talimat beklemeden doğru adımı atabiliyor mu?', w[1], [
        ['Harekete geçme', 'Sorunu ortaya çıkmadan görür, önlemini talimat beklemeden alır; yıl boyunca "bana söylenmedi" dediği veya beklettiği tek bir iş olmadı', 'Beklenmedik durumların çoğunda doğru adımı kendiliğinden atar; yalnızca yetkisini aşan konuda sorar', 'Rutin işlerde kendiliğinden hareket eder; beklenmedik durumda sorar ve söyleneni hemen yapar', 'Küçük konularda bile talimat bekler; iş o sırada durur', 'Söylenmeden hiçbir işe başlamaz'],
        ['Karar ve bilgilendirme', 'Yıl boyunca kendi başına verdiği her karar doğru çıktı ve hepsini anında bildirdi; hiçbir kararı sonradan düzeltilmek zorunda kalmadı', 'Kararları çoğunlukla doğrudur; aldığı kararı aynı gün kendiliğinden bildirir', 'Emin olmadığında sorar; aldığı kararı çoğunlukla sorulunca anlatır', 'Karar almaktan kaçınır; sorun ancak büyüdüğünde haber verir', 'Sorun büyüse de haber vermez'],
      ], T),
      Q('m2', 'Çözümleme Yeteneği', 'Karşılaştığı sorunları nasıl ele alıyor ve çözüme ulaştırıyor?', w[2], [
        ['Kök nedeni bulma', 'Yıl boyunca karşılaştığı her sorunda kök nedeni ilk seferde buldu; çözdüğü hiçbir sorun aynı nedenle tekrarlamadı', 'Sorunların çoğunda kök nedeni kendisi bulur; yanıldığı yılda 1–2 kezi geçmez', 'Daha önce karşılaştığı sorunlarda nedeni bulur; yenisinde yardım ister', 'Belirtiyi giderir, nedeni aramaz; aynı sorun tekrar eder', 'Sorunun nedenini araştırmaz'],
        ['Çözüm üretme', 'En kısıtlı imkânla bile kalıcı çözüm üretir; yıl boyunca çözümsüz bıraktığı sorun olmadı, bulduğu çözümler ekibin standart yöntemi olur', 'Sorunların çoğunu yardım almadan, kalıcı biçimde çözer', 'Kısa bir yönlendirmeyle çözer; çözümü çoğunlukla kalıcıdır', 'Her seferinde ne yapacağının söylenmesi gerekir; geçici çözümle bırakır', 'Sorunu başkasına bırakır veya bekletir'],
      ], T),
      Q('m7', 'Araştırma Yönü', 'İşini geliştirmek için araştırıyor, yenilikleri ve gelişmeleri takip ediyor mu?', w[3], [
        ['Araştırma isteği', 'Alanındaki her gelişmeyi sürekli izler, görevi dışındaki konuları da derinlemesine inceler; araştırmasıyla bu yıl bölümde somut bir uygulamayı değiştirdi', 'İşini geliştirmek için kendiliğinden, düzenli olarak araştırır; öğrendiğini işine uygular', 'İşi için gerekeni araştırır; ötesine geçmez', 'Ancak yöneticisi yönlendirdiğinde araştırır', 'Araştırmaz; gelişmeleri takip etmez'],
        ['Kaynak kullanımı', 'Her bilgiyi kaynağından kendisi bulur, eksik veya hatalı dokümanı düzeltir; öğrendiklerini yazıya döküp ekibin kullandığı bir kaynak oluşturmuştur', 'Gereken bilgi ve dokümanı kendisi bulur; birine sormadan önce kaynağa bakar', 'Elindeki doküman ve kayıtlardan yararlanır; bulamazsa sorar', 'Kaynağa bakmadan doğrudan birine sorar', 'Doküman ve kaynak kullanmaz'],
      ], T),
      Q('m3', 'Yaptığı İşin Kalitesi', 'Yaptığı iş ne kadar özenli, hatasız ve güvenilir?', w[4], [
        ['Hata sıklığı', 'Yıl boyunca işinde tek bir hata bile çıkmadı; başkalarının gözden kaçırdığı hatayı da o yakalar', 'Hatası yılda 1–2 kezi geçmez; küçüktür ve sonuç doğurmaz', 'Yılda birkaç kez düzeltme gerektiren hata yapar', 'Neredeyse her ay hata yapar; aynı hatalar tekrarlar', 'Hata ve özensizlik süreklidir'],
        ['Kontrol ihtiyacı', 'İşi hiç kontrol edilmeden kullanılır ve yıl boyunca bundan tek bir sorun çıkmadı; başkalarının işinin kontrolü ona verilir', 'İşini teslim etmeden kendisi kontrol eder; hatasını kendisi bulup düzeltir', 'Hatasını çoğunlukla başkası fark eder; uyarılınca hemen düzeltir', 'İşi her seferinde kontrol edilmelidir', 'İşi çoğu zaman yeniden yapılır'],
      ], T),
      Q('m4', 'Sorumluluk Bilinci', 'Üstlendiği işi sonuna kadar takip edip sonuçlandırıyor, kurallara uyuyor mu?', w[5], [
        ['İşi sonuçlandırma', 'Üstlendiği her işi sonuna kadar götürür, sonucunu kontrol edip bildirir; yıl boyunca yarım kalan, unutulan veya hatırlatılan tek bir işi olmadı', 'İşlerini hatırlatma gerekmeden bitirir ve sonucunu bildirir; hatırlatma yılda 1–2 kezi geçmez', 'İşlerini bitirir; ara sıra hatırlatmak veya sonucunu sormak gerekir', 'İşlerini ancak sık sık hatırlatılınca bitirir', 'İşleri yarım bırakır veya başkasına yükler'],
        ['Ek sorumluluk', 'Sahipsiz kalan her işi kendiliğinden üstlenip sonuçlandırır; yıl boyunca "benim işim değil" dediği duyulmadı, kendi işi de bundan hiç aksamadı', 'Ek işi kendisi ister; üstlendiğini sonuçlandırır', 'Verilen ek görevi kabul eder ve yapar', 'Ek görevden kaçınır; verilirse geciktirir', 'Kendi sorumluluğunu da üstlenmez'],
        ['Kurallara ve iş güvenliğine uyum', 'Yıl boyunca tek bir kural veya iş güvenliği ihlali, tek bir uyarısı olmadı; çevresindeki ihlali de düzeltir, kurallara uyumda örnek gösterilir', 'Kurallara uyar; yıl içinde uyarı almamıştır', 'Genelde uyar; yılda 1–2 kez hatırlatılır', 'Sık sık uyarılır (kıyafet, prosedür, iş güvenliği)', 'Kuralları bilerek çiğner, ihlalleri tekrarlar'],
      ], T),
      Q('m5', 'Organize Etme', 'İşlerini önceliklendirip planlayarak zamanında tamamlayabiliyor mu?', w[6], [
        ['Zamanında bitirme', 'En yoğun dönem dâhil yıl boyunca tek bir işi bile gecikmedi; işlerini çoğunlukla süresinden önce bitirir', 'İşleri zamanında biter; gecikme yılda 1–2 kezdir ve önceden haber verir', 'İşlerinin çoğu zamanında biter; yoğun dönemde gecikme olur', 'İşleri sık sık gecikir; gecikmeyi sorulunca söyler', 'Gecikme ve aksama süreklidir'],
        ['Önceliklendirme', 'Çok sayıda işi kimse söylemeden doğru sıraya koyar; yıl boyunca yanlış öncelik yüzünden aksayan tek bir işi olmadı, başkalarının planına da yardım eder', 'Önceliklerini kendisi doğru belirler; acil iş gelince planını kendisi yeniden kurar', 'Öncelik söylendiğinde planını ona göre yapar', 'Acil ile önemsizi ayıramaz; kolay işi öne alır', 'İşlerini plansız, geldiği gibi yapar'],
      ], T),
    ]
  }, over);

  /* ---------- II - Kişisel değerlendirme yetkinlikleri: ortak metinler ---------- */
  const KISISEL = (w, over) => withOver({
    id: 'kis', kind: 'yet', title: 'Kişisel Değerlendirme Yetkinlikleri', items: [
      Q('k1', 'İletişim Kurma', 'Müşteriler, çalışma arkadaşları ve yöneticileriyle iletişimi nasıl?', w[0], [
        ['Üslup', 'En gergin ortamı bile yatıştırır; yıl boyunca üslubundan kaynaklanan tek bir kırgınlık veya şikâyet olmadı, zor görüşmeler ona bırakılır', 'Gergin durumda da saygılı ve sakin konuşur; üslubundan şikâyet gelmez', 'Üslubu genelde uygundur; gergin anlarda sesi yükselir', 'Üslubu yüzünden yılda birkaç kez kırgınlık veya şikâyet olur', 'Üslubu yüzünden sık sık sorun çıkar'],
        ['Bilgi paylaşımı', 'Her bilgiyi istenmeden, anında ve eksiksiz paylaşır; yıl boyunca kimse ondan gelmesi gereken bir bilgiyi beklemek veya sormak zorunda kalmadı', 'Bilgiyi zamanında, doğru kişiye ve kendiliğinden aktarır; atladığı nadirdir', 'Gerekli bilgiyi verir; ara sıra geç veya eksik aktarır', 'Sorulmadıkça bilgi vermez', 'Bilgi saklar veya yanlış aktarır'],
      ], T),
      Q('k5', 'Yeniliklere Açıklık', 'Değişime, yeni uygulamalara ve yeni fikirlere yaklaşımı nasıl?', w[1], [
        ['Değişime uyum', 'Her yeni uygulamaya ilk gün geçer, eksiğini bulup geliştirir ve ekibe öğretir; eski alışkanlığa döndüğü hiç görülmedi', 'Yeni uygulamayı ilk hafta içinde, hatırlatma gerekmeden kullanmaya başlar', 'Kabul eder; alışması birkaç hafta sürer, arada eskiye döner', 'Eski alışkanlığını sürdürür; ancak ısrarla takip edilirse uygular', 'Yeni uygulamaya karşı çıkar, uygulamaz'],
        ['Yeni fikre yaklaşım', 'Yeni fikri kimden gelirse gelsin dener, işe yararsa yayılmasını sağlar; ekipteki değişimin öncüsüdür, bir yeniliğe karşı çıktığı görülmedi', 'Yeni fikir ve öneriyi istekle dener, sonucunu paylaşır', 'Kendisine getirilen öneriye açıktır; kendiliğinden denemez', 'Yeni fikre mesafelidir; "hep böyle yaptık" der, ikna edilmesi gerekir', 'Öneri ve yeni fikirlere karşı çıkar'],
      ], T),
      Q('k3', 'Şirketi Temsil Yeteneği', 'Müşteri karşısında ve iş ortamında Yılmaz Makine\'yi nasıl temsil ediyor?', w[2], [
        ['Görünüm', 'Kıyafeti, kişisel bakımı ve çalışma düzeni her gün kusursuzdur; yıl boyunca özensiz görüldüğü tek bir gün olmadı, örnek gösterilir', 'Temiz ve düzenlidir; özensiz görüldüğü çok nadirdir', 'İş ortamına uygundur; ara sıra özensiz olur', 'Sık sık özensizdir; bu konuda uyarılır', 'Uyarılara rağmen özensizdir'],
        ['Müşteriye karşı tavır', 'Müşteriler adıyla onu ister, hakkında yazılı teşekkür gelir; yıl boyunca tavrı nedeniyle tek bir şikâyet veya olumsuz yorum olmadı', 'Profesyonel ve saygılıdır; müşteriden olumlu geri bildirim gelir', 'Tavrı iş ortamıyla uyumludur; hakkında şikâyet gelmez', 'Tavrı zaman zaman uygunsuz kaçar; ara sıra şikâyet gelir', 'Tavırları şirket imajına zarar verir'],
      ], T),
      Q('k7', 'Yaratıcılık', 'İşini kolaylaştıracak, sorunları çözecek yeni fikir ve öneriler üretiyor mu?', w[3], [
        ['Öneri getirme', 'Bu yıl birden çok önerisi uygulamaya alındı ve ölçülebilir kazanç sağladı (süre, maliyet veya hata)', 'Yılda birkaç kez denenmeye değer öneri getirir; bu yıl en az biri uygulandı', 'Ara sıra öneri getirir; çoğu sözde kalır', 'Sorunu görür ama sorulmadıkça öneri getirmez', 'Hiç öneri getirmez'],
        ['Farklı çözüm yolu bulma', 'Kimsenin çözemediği durumda özgün ve işe yarar bir yol bulur; bulduğu yöntemler bölümün standart uygulaması olmuştur', 'Alışılmış yöntem tıkandığında çoğu zaman işe yarar başka bir yol bulur', 'Bilinen yöntemi duruma uyarlar; tıkanınca fikir alır', 'Yalnızca öğrendiği yöntemi uygular; işlemezse bekler', 'Yöntem işlemezse çözüm aramayı bırakır'],
      ], T),
      Q('k2', 'Ekip Çalışması', 'Ekip arkadaşlarıyla uyumu ve yardımlaşması ne düzeyde?', w[4], [
        ['Uyum', 'Yıl boyunca hiç kimseyle tek bir sürtüşmesi olmadı; ekipteki gerginliği o yatıştırır, herkes onunla çalışmak ister', 'Ekipteki herkesle sorunsuz çalışır; çıkan anlaşmazlığı kendisi konuşup kapatır', 'Çoğu kişiyle uyumludur; bazılarıyla mesafelidir ama sorun çıkarmaz', 'Bazı kişilerle tekrarlayan sürtüşme yaşar', 'Ekipte sık sık huzursuzluk yaratır'],
        ['Yardımlaşma', 'İhtiyacı istenmeden görüp yardıma koşar; yıl boyunca yardımı geri çevirdiği olmadı, kendi işi de bundan hiç aksamadı', 'Yardım istendiğinde hemen destek olur; yoğunken de geri çevirmez', 'Kendi işi uygunsa yardım eder', 'Yardım etmeye isteksizdir; "benim işim değil" der', 'Yalnızca kendi işine bakar; arkadaşının zorda kalmasını umursamaz'],
      ], T),
      Q('k4', 'Kendini Geliştirme', 'Bilgi ve becerisini geliştirmek için ne kadar çaba gösteriyor?', w[5], [
        ['Öğrenme isteği', 'Kendi gelişim planını yapar ve uygular; her yeni konuyu kendiliğinden öğrenip başkalarına öğretecek düzeye gelir', 'Eksiğini kendisi görür ve kendiliğinden kapatır; eğitimlere istekle katılır, öğrendiğini uygular', 'Sunulan eğitime katılır; öğrendiğini kısmen uygular', 'Yalnızca zorunlu kaldığında öğrenir; öğrendiğini uygulamaz', 'Öğrenmeye isteksizdir, eğitimden kaçınır'],
        ['Bu yılki gelişim', 'Bu yıl birden çok yeni konuda uzmanlaştı ve bunu işinde kanıtladı; o konularda artık başkalarını yetiştiriyor', 'Bu yıl en az bir yeni konuda tek başına iş yapar hâle geldi', 'Yeni bir konuda ilerledi ama o konuda hâlâ destekle çalışıyor', 'Geçen yıla göre belirgin bir ilerlemesi yok', 'Geriledi; bilgisi güncelliğini yitirdi'],
      ], T),
    ]
  }, over);

  /* ---------- III - Yönetimsel değerlendirme yetkinlikleri (yönetici ve bölüm müdürü formları) ---------- */
  const YONETIMSEL = (w, over) => withOver({
    id: 'yon', kind: 'yet', title: 'Yönetimsel Değerlendirme Yetkinlikleri', items: [
      Q('y2', 'Yetiştirme ve Eğitme Yeteneği', 'Ekibindeki kişilerin bilgi ve becerisini geliştiriyor mu?', w[0], [
        ['Gelişim takibi', 'Her çalışanı için yazılı gelişim planı vardır ve yıl içinde eksiksiz uygulandı; her birinin ilerlemesini ölçerek gösterebilir', 'Her çalışanın güçlü ve eksik yanını bilir; eksikler için yıl içinde somut adım atmıştır (eğitim, eşleştirme, yeni görev)', 'Eksikleri bilir; ancak ihtiyaç ortaya çıktığında ilgilenir', 'Ekibin eksiklerini genel olarak bilir ama üzerine gitmez', 'Ekibin gelişimiyle hiç ilgilenmez'],
        ['Bilgi aktarımı', 'Ekibini bizzat eğitir; bu yıl yetiştirdiği kişiler yeni uzmanlık kazandı ve yerine vekâlet edebilecek kişi hazırdır', 'Düzenli bilgi paylaşır, eğitim fırsatı yaratır; bu yıl en az bir kişi onun desteğiyle yeni bir işi tek başına yapar hâle geldi', 'Sorulduğunda bilgi verir, yol gösterir', 'Bilgiyi çoğunlukla kendinde tutar; öğretmek yerine işi kendisi yapar', 'Bilgi paylaşmaz'],
      ], T),
      Q('y6', 'Kontrol Etme', 'Yürüyen işleri ve çalışma düzenini etkili biçimde kontrol ediyor mu?', w[1], [
        ['İş takibi', 'Her işin durumunu her an bilir; yıl boyunca gözünden kaçan veya büyüdükten sonra öğrendiği tek bir sorun olmadı', 'Açık işleri her hafta gözden geçirir; geç fark ettiği sorun yılda 1–2 kezi geçmez', 'Önemli işleri takip eder; küçük işler gözünden kaçar', 'Sorunları çoğunlukla müşteri veya üst yönetim söyleyince öğrenir', 'İşleri takip etmez'],
        ['Çalışma düzeni', 'Kurduğu kontrol düzeni kendisi yokken de işler; yıl boyunca bölümünden üst yönetime taşınan tek bir sorun olmadı', 'Düzenli kontrol yapar (rapor, kayıt, saha); aksayan işi aynı hafta içinde düzeltir', 'İşlerin aksamaması için yeterli kontrolü yapar; kontrolleri düzensizdir', 'Kontrolü sorun çıkınca yapar; aynı aksaklıklar tekrarlar', 'Ekibini ve yürüyen işleri kontrol edemez'],
      ], T),
      Q('y3', 'Delege Etme', 'İşleri ve yetkiyi doğru kişilere paylaştırabiliyor mu?', w[2], [
        ['İş dağılımı', 'Her işi en uygun kişiye, yükü dengeleyerek verir; yıl boyunca iş dağılımından kaynaklanan tek bir şikâyet, yığılma veya sahipsiz iş olmadı', 'İşleri yetkinliğe ve iş yüküne göre dağıtır; dengesizlik nadirdir, fark edince düzeltir', 'İşleri dağıtır; zor işler hep aynı kişilere gider', 'Dağılım belirgin biçimde dengesizdir veya işin çoğunu kendisi yapar', 'Görev dağıtamaz, işler sahipsiz kalır'],
        ['Yetki devri', 'İşle birlikte yetkiyi de devreder ve sonucu izler; ekibi onsuz karar alabilir, kendisi yalnızca yöneticilik gerektiren işe zaman ayırır', 'İşi yetkisiyle birlikte devreder; araya yalnızca gerektiğinde girer', 'İşi devreder ama her adımı kendisi onaylar', 'Devretmekte zorlanır; ekibin yapabileceği işi de kendisi yapar', 'Hiçbir işi devretmez; kendisi yokken iş durur'],
      ], T),
      Q('y7', 'Sorunları Teşhis Etme', 'Sorunları büyümeden fark edip kaynağını doğru belirleyebiliyor mu?', w[3], [
        ['Erken fark etme', 'Olası sorunu ortaya çıkmadan görüp önler; yıl boyunca bölümünde "önceden görülebilirdi" denen tek bir sorun yaşanmadı', 'Sorunu ortaya çıkarken, müşteriye veya üst yönetime yansımadan fark eder', 'Sorunu büyümeden fark eder; ara sıra müşteri şikâyetiyle öğrenir', 'Sorunu çoğu zaman büyüdükten sonra fark eder', 'Sorunu ancak başkası söyleyince öğrenir'],
        ['Kaynağını belirleme', 'Her sorunun asıl kaynağını ilk seferde ve veriyle belirler; yıl boyunca teşhisi yanlış çıkan veya aynı nedenle tekrarlayan sorun olmadı', 'Sorunların çoğunda asıl kaynağı veriye bakarak bulur; yanıldığı nadirdir', 'Bilinen sorunlarda kaynağı bulur; yenisinde tahmin yürütür', 'Belirtiyle uğraşır veya kişiyi suçlar; kaynağı bulamaz', 'Sorunun kaynağını araştırmaz'],
      ], T),
      Q('y4', 'Karar Verme', 'Zamanında, tutarlı ve doğru karar verebiliyor mu?', w[4], [
        ['Karar hızı', 'En ağır baskı altında bile anında karar verir; yıl boyunca onun kararı beklendiği için duran tek bir iş olmadı', 'Kararlarını zamanında verir; onun kararını bekleyen iş yılda 1–2 kezi geçmez', 'Rutin konularda zamanında karar verir; zor konuda geciktirir', 'Kararı sık sık erteler; işler onun kararını bekler', 'Karar vermekten kaçınır'],
        ['İsabet ve sahiplenme', 'Yıl boyunca verdiği her önemli karar doğru çıktı; sonucunu her koşulda üstlenir, bir kararından geri dönmek zorunda kalmadı', 'Kararları çoğunlukla doğrudur; yanlış çıkanı kendisi düzeltir ve sonucunu üstlenir', 'Zor konularda üstüne danışarak karar verir; sonucunu üstlenir', 'Kararı ve sorumluluğu üstüne veya ekibine bırakır', 'Kararları çoğunlukla sorun yaratır; sorumluluğu başkasına atar'],
      ], T),
      Q('y1', 'Liderlik', 'Ekibini ortak hedefe yönlendirip motive edebiliyor, adil davranıyor mu?', w[5], [
        ['Yönlendirme', 'En zor dönemde bile ekibin tamamını hedefe kilitler; bölüm bu yıl bütün hedeflerine ulaştı ve ekipten kopan olmadı', 'Hedefi ve önceliği ekibine açıkça anlatır; ekip ne yapacağını ona sormadan bilir', 'Günlük işlerin yürümesi için yönlendirir; hedef ve öncelik pek konuşulmaz', 'Yönlendirmesi yetersizdir; ekip kendi başına kalır', 'Ekibini yönlendiremez'],
        ['Güven ve saygı', 'Ekibin istisnasız tamamı ona güvenir ve onu örnek alır; diğer bölümlerin çalışanları da onunla çalışmak ister', 'Ekibin çoğu ona güvenir; sorunlarını ona kendiliğinden getirir', 'Ekibiyle sorunsuz çalışır; sorunlar ona geç ulaşır', 'Ekipte sözü zor geçer; kararları arkasından tartışılır', 'Ekip sözünü dinlemez'],
        ['Adalet ve geri bildirim', 'Yıl boyunca kayırma veya haksızlık yönünde tek bir şikâyet olmadı; her başarıyı takdir eder, her hatayı kişiyi kırmadan ve zamanında konuşur', 'Kişiye göre fark gözetmez; başarıyı da hatayı da zamanında, yüz yüze konuşur', 'Genelde adildir; geri bildirimi yalnızca gerektiğinde verir', 'Bazı kişilere farklı davranır; geri bildirimi seyrek veya kırıcıdır', 'Kayırmacılık yapar; yalnızca eleştirir'],
      ], T),
    ]
  }, over);

  /* ---------- Teknik Servis Uzmanı (teknisyen): yetkinlikler sahaya özel yazılmıştır ----------
     Başlıklar ve ağırlıklar İK formuyla aynıdır; maddeler ve ifadeler teknisyenin işine göre keskin ayrımlarla yazılmıştır
     (makine gamı, mekanik / elektrik / elektronik / pnömatik, kurulum, eğitim, kıyafet, tıraş, servis aracı…).
     Bu formun madde kimlikleri p, q, r… ile başlar: form Aralık 2026'da baştan yazıldı; eski ifadelere verilmiş
     yanıtların yeni ifadelerle karışmaması için kimlikler yenilendi. */
  const MESLEKI_TEK = w => ({
    id: 'mes', kind: 'yet', title: 'Mesleki Değerlendirme Yetkinlikleri', items: [
      Q('m1', 'Bilgi Düzeyi', 'Makine gamını ve mekanik, elektrik, elektronik, pnömatik sistemleri ne ölçüde biliyor?', w[0], [
        ['Makine gamı (tek kafa, çift kafa, işleme merkezi)', 'En yeni modeller dâhil bütün makinelerde bilmediği yoktur; kimseye danışmaz, işleme merkezinde başkasının çözemediği iş ona verilir', 'Tek kafa, çift kafa ve işleme merkezlerinin hepsinde tek başına çalışır; yalnızca yeni çıkan modelde danışır', 'Tek kafa ve çift kafa makinelerde tek başınadır; işleme merkezinde telefonla destek alarak işi bitirir', 'Yalnızca tek kafa makinelerde tek başınadır; çift kafa ve işleme merkezine tek başına gönderilemez', 'Tek kafa makinede bile yanında biri olmadan çalışamaz'],
        ['Mekanik', 'Mekanikte çözemediği arıza, tutturamadığı ayar olmamıştır; hassas ayarda (açı, ölçü, terazi) ekibin ve fabrikanın danıştığı kişidir', 'Bütün mekanik arıza ve ayarları tek başına, ölçerek yapar; danışması çok nadirdir', 'Bilinen mekanik arızaları tek başına giderir; hassas ayarda ve ağır arızada destek alır', 'Parça söküp takar; ayar ve teşhis için tarif edilmesi gerekir', 'Mekanik işi tarifle bile tek başına tamamlayamaz'],
        ['Elektrik', 'Şemadan okuyarak bulamadığı elektrik arızası olmamıştır; pano, motor ve sensör devrelerinde ekibin danıştığı kişidir', 'Elektrik şemasını okur, ölçü aletiyle arızayı tek başına bulup giderir; danışması nadirdir', 'Bilinen arızaları (sigorta, kontaktör, sensör, kablo) tek başına giderir; şemadan arıza ararken telefonla destek alır', 'Elektrik arızasını ancak telefonla adım adım tarif edilirse yapar; kendi başına arıza arayamaz', 'Elektrik arızasına tarifle bile giremez; başka biri gönderilir'],
        ['Elektronik (sürücü, PLC, kart, parametre)', 'Sürücü, PLC ve kart arızalarını parametre ve program düzeyinde tek başına çözer; yıl boyunca uzak bağlantı desteğine hiç ihtiyaç duymadı', 'Alarm kodundan arızalı birimi bulur, sürücü veya kartı değiştirip parametresini tek başına yükler; uzak bağlantıya nadiren başvurur', 'Sürücü ve kart değişimini yapar; parametre ve program işini uzak bağlantı desteğiyle tamamlar', 'Elektronik arızada yalnızca tarif edileni yapar; hangi birimin arızalı olduğunu kendisi belirleyemez', 'Elektronik arızaya tarifle bile müdahale edemez'],
        ['Pnömatik', 'Pnömatik şemadan okuyarak bulamadığı arıza olmamıştır; valf, silindir ve şartlandırıcıda ekibin danıştığı kişidir', 'Pnömatik devreyi şemadan izler, arızayı tek başına bulup giderir; danışması nadirdir', 'Hava kaçağı, hortum, rakor ve silindir değişimini tek başına yapar; valf ve devre arızasında destek alır', 'Pnömatik arızayı ancak tarif edilirse yapar; kendi başına arıza arayamaz', 'Pnömatik arızaya tarifle bile müdahale edemez'],
      ], T),
      Q('m6', 'İnisiyatif Kullanma', 'Sahada beklenmedik bir durumda talimat beklemeden doğru adımı atabiliyor mu?', w[1], [
        ['Beklenmedik durumda karar', 'Sahadaki her beklenmedik durumda doğru adımı kendisi atar; yıl boyunca verdiği hiçbir karar sonradan düzeltilmedi, talimat beklediği için duran işi olmadı', 'Çoğu durumu kendisi çözer; yalnızca maliyet veya garanti kararı gerektiren konuda arar', 'Bilinen durumlarda kendisi karar verir; alışılmadık durumda arayıp talimat alır ve uygular', 'Küçük sorunlarda bile arar; talimat gelene kadar işi bekletir', 'Söylenmeyen hiçbir şeyi yapmaz; sorun çıkınca işi bırakıp döner'],
        ['İstenenin ötesini görme', 'Her serviste makinenin tamamını gözden geçirir; çıkmak üzere olan arızayı önceden görüp giderir veya raporlar — yıl boyunca istisnasız', 'Çağrıldığı arızanın yanında gördüğü diğer sorunları da çoğunlukla giderir veya raporlar', 'Çağrıldığı işi yapar; başka bir sorunla ancak müşteri gösterirse ilgilenir', 'Yalnızca söylenen işi yapar; gördüğü başka sorunu bildirmez', 'Söylenen işi bile eksik bırakır; kendiliğinden hiçbir şey yapmaz'],
      ], T),
      Q('m2', 'Çözümleme Yeteneği', 'Arızanın kök nedenini nasıl buluyor ve ne kadar sürede çözüme ulaşıyor?', w[2], [
        ['Arıza teşhisi', 'Her arızada kök nedeni ölçerek ve sırayla eleyerek ilk gidişte bulur; yıl boyunca yanlış teşhisle tek bir parça değiştirmedi', 'Arızaların çoğunda kök nedeni ölçerek bulur; yanlış teşhis yılda 1–2 kezi geçmez', 'Bilinen arızalarda nedeni bulur; alışılmadık arızada parça değiştirerek dener', 'Belirtiyi giderir, nedeni aramaz; teşhisi çoğunlukla telefondaki kişi koyar', 'Arızayı bulamaz; makine çalışmadan döner veya başka biri gönderilir'],
        ['Çözüm süresi', 'En karmaşık arızayı bile planlanan sürede çözer; yıl boyunca teşhis yüzünden uzayan veya ertesi güne kalan tek bir işi olmadı', 'Arızaların çoğunu planlanan sürede çözer; teşhis yüzünden uzayan iş nadirdir', 'Bilinen arızaları sürede çözer; alışılmadık arızada iş belirgin biçimde uzar', 'Basit arızalarda bile teşhisi uzun sürer; servisleri sık sık ertesi güne kalır', 'Arızayı makul sürede çözemez; iş çoğu zaman başkasına devredilir'],
      ], T),
      Q('m7', 'Araştırma Yönü', 'Bilmediği konuyu araştırıyor, şema ve dokümanları kullanıyor mu?', w[3], [
        ['Şema ve doküman kullanımı', 'Elektrik ve pnömatik şemayı, kılavuzu her işte kullanır; eksik veya hatalı dokümanı bulup düzelttirir, tuttuğu notlardan bütün ekip yararlanır', 'Şema ve kılavuzu kendisi bulur, okuyarak çalışır; birine sormadan önce dokümana bakar', 'Şemaya ancak işin içinden çıkamayınca bakar; okumakta zaman zaman zorlanır', 'Şema ve kılavuza bakmaz, doğrudan birini arar', 'Şema okuyamaz; doküman kullanmaz'],
        ['Bilmediği arızayı araştırma', 'Bilmediği arızada önce kendisi araştırır, çözümü bulur ve yazıya döküp ekiple paylaşır; aynı konuyu ikinci kez sorduğu görülmemiştir', 'Önce kendisi araştırır; çözemezse ne denediğini anlatarak danışır, öğrendiğini bir daha sormaz', 'Kısa bir denemeden sonra arar; öğrendiğinin çoğunu aklında tutar', 'Araştırmadan doğrudan arar; aynı konuyu tekrar tekrar sorar', 'Bilmediği işi bırakır; öğrenmek için çaba göstermez'],
      ], T),
      Q('m3', 'Yaptığı İşin Kalitesi', 'Kurulum ve servis işçiliği ne kadar özenli, hatasız ve güvenilir?', w[4], [
        ['İşçilik ve ayar hassasiyeti', 'Her ayarı ölçerek yapar, kablo ve hortumu düzenli toplar; yıl boyunca tek bir işçilik veya ayar hatası çıkmadı, kurulumları örnek gösterilir', 'İşçiliği temiz, ayarı ölçüsündedir; yılda 1–2 küçük ayar eksiği dışında hata çıkmaz', 'Makineyi çalışır bırakır; ince ayar, kablo ve hortum düzeni gibi küçük eksikler ara sıra kalır', 'Ayarı göz kararı yapar; sık sık işçilik eksiği bırakır, işinin kontrol edilmesi gerekir', 'Hatalı montaj, hasar ve özensizlik süreklidir; işi çoğu zaman yeniden yapılır'],
        ['Makineyi ve çalışma alanını temiz bırakma', 'Her işin sonunda makineyi siler, alanı toplar, sökülen parça ve ambalajı kaldırır; yıl boyunca dağınık bıraktığı tek bir iş yeri olmadı', 'İş sonunda makineyi ve alanı temiz bırakır; atladığı nadirdir', 'Kabaca toplar; talaş, yağ veya ambalajı ara sıra müşteriye bırakır', 'Alanı çoğunlukla dağınık bırakır; müşteri uyarınca toplar', 'Toplamadan ayrılır; sökülen parça, yağ ve çöp ortada kalır'],
      ], T),
      Q('m4', 'Sorumluluk Bilinci', 'İşini, kendisine emanet edilen araç ve takımı sahipleniyor; kurallara ve iş güvenliğine uyuyor mu?', w[5], [
        ['İşi sahiplenme', 'Aldığı her işi makine sorunsuz çalışana kadar kendi işi sayar; yıl boyunca yarım bıraktığı, başkasına attığı veya hatırlatılan tek bir işi olmadı', 'İşlerini hatırlatma gerekmeden sonuçlandırır; açık kalan işini kendisi takip eder', 'İşlerini bitirir; açık kalan konuları ara sıra hatırlatmak gerekir', 'Açık işlerini ancak sık sık hatırlatılınca kapatır; mazeret üretir', 'İşi yarım bırakır; sorumluluğu müşteriye, parçaya veya arkadaşına atar'],
        ['Araç ve takıma özen (bakım, hasar, kayıp)', 'Aracın bakımını ve takımın eksiğini gününde kendisi takip eder; yıl boyunca kusurlu hasar, kayıp takım veya trafik cezası olmadı', 'Araç bakımını ve takım eksiğini zamanında bildirir; kusurlu hasar veya kayıp çok nadirdir', 'Araca ve takıma genel olarak özen gösterir; bakım ve eksikleri ara sıra hatırlatmak gerekir', 'Bakımı geciktirir; kusurlu küçük hasar, kayıp takım veya ceza sık yaşanır', 'Aracı ve takımı hor kullanır; hasar ve kayıp süreklidir'],
        ['İş güvenliği ve kurallara uyum', 'Koruyucu donanımı her işte eksiksiz kullanır, enerjiyi ve havayı kesmeden makineye girmez; yıl boyunca tek bir ihlali veya uyarısı olmadı, güvensiz çalışanı da uyarır', 'İş güvenliği ve şirket kurallarına hatırlatma gerekmeden uyar', 'Genelde uyar; yılda birkaç kez hatırlatmak gerekir', 'Koruyucu donanımı çoğu zaman kullanmaz; sık sık uyarılır', 'Kuralları bilerek çiğner; kendisini ve çevresini tehlikeye atar'],
      ], T),
      Q('m5', 'Organize Etme', 'Servisini planlıyor; zamanını, işlerini ve evrakını düzenli yönetiyor mu?', w[6], [
        ['Randevuya ve süreye uyma', 'Müşteriye verilen saate her zaman uyar, işi söylediği sürede bitirir; yıl boyunca haber vermeden geciktiği tek bir servis olmadı', 'Randevularına uyar; gecikecekse müşteriyi ve ofisi önceden arar', 'Çoğunlukla zamanında gider; ara sıra haber vermeden gecikir veya işi tahmininden uzun sürer', 'Sık sık geç kalır; gün içindeki işleri sarkar, sonraki müşteri bekler', 'Randevu ve süre taahhütlerini tutmaz; plansız çalışır'],
        ['İşleri sıralama (güzergâh ve öncelik)', 'Aynı güne veya bölgeye düşen işleri kendisi en verimli sıraya koyar, acil işi aksatmadan araya alır; yıl boyunca plansızlıktan boşa giden tek bir günü olmadı', 'İşlerini önem ve güzergâha göre çoğunlukla doğru sıralar', 'Kendisine verilen sırayla çalışır; değişiklik olunca planı ofisin yeniden yapması gerekir', 'Sırayı karıştırır; gereksiz yol yapar, acil işi geciktirir', 'İşleri geldiği gibi yapar; hiçbir planı yoktur'],
        ['Masraf ve evrak düzeni', 'Masraf belgelerini ve görev evrakını her dönüşte aynı gün eksiksiz teslim eder; yıl boyunca eksik, kayıp veya hatalı tek bir belgesi olmadı', 'Belgelerini düzenli ve zamanında teslim eder; eksik nadirdir', 'Teslim eder; ara sıra geç veya eksik olur', 'Belgeleri biriktirir; sık sık kayıp veya eksik çıkar', 'Masraf ve evrak takibi yapmaz'],
      ], T),
    ]
  });

  const KISISEL_TEK = w => ({
    id: 'kis', kind: 'yet', title: 'Kişisel Değerlendirme Yetkinlikleri', items: [
      Q('k1', 'İletişim Kurma', 'Müşteriyle, ofisle ve çalışma arkadaşlarıyla iletişimi nasıl?', w[0], [
        ['Müşteriyle konuşma', 'Arızayı, yapılanı ve yapılacağı müşterinin anlayacağı dille açıklar, en öfkeli müşteriyi bile yatıştırır; yıl boyunca üslubu hakkında tek bir şikâyet gelmedi', 'Yapılanı müşteriye açık ve saygılı anlatır; gergin durumda sakin kalır', 'Saygılı konuşur; açıklaması kısadır, sorulmadıkça ayrıntı vermez', 'Müşteriyle tartışmaya girer veya soruları geçiştirir; ara sıra şikâyet gelir', 'Üslubu yüzünden sık sık şikâyet gelir; müşteri başka teknisyen ister'],
        ['Ofis ve ekiple bilgi paylaşımı', 'Sahadaki her gelişmeyi ofise ve ilgili arkadaşına anında, eksiksiz aktarır; yıl boyunca kimseye "haberim yoktu" dedirtmedi', 'Bilgiyi zamanında ve doğru kişiye kendiliğinden aktarır; atladığı nadirdir', 'Gerekli bilgiyi verir; ara sıra geç veya eksik aktarır', 'Sorulmadıkça bilgi vermez; telefona ve mesaja geç döner', 'Bilgi saklar, yanlış aktarır veya kendisine ulaşılamaz'],
      ], T),
      Q('k5', 'Yeniliklere Açıklık', 'Yeni makineye, yeni çalışma yöntemine ve yeni uygulamalara yaklaşımı nasıl?', w[1], [
        ['Yeni yöntem ve uygulamaya uyum', 'Yeni uygulamayı ilk gün eksiksiz kullanmaya başlar, eksiğini bulup geliştirilmesine katkı verir, arkadaşlarına öğretir; eskiye döndüğü hiç görülmedi', 'Yeni uygulamayı kısa sürede, hatırlatma gerekmeden benimser', 'Kabul eder; alışması zaman alır, bir süre eski yöntemle karıştırır', 'Eski alışkanlığını sürdürür; ancak ısrarla takip edilirse uygular', 'Yeni uygulamaya açıkça karşı çıkar, uygulamaz'],
        ['Yeni makine ve teknolojiye yaklaşım', 'Yeni makineye ilk gitmek isteyen odur; ilk kurulumlarını sorunsuz yapar ve deneyimini yazılı olarak ekibe aktarır', 'Yeni makineye gitmeye isteklidir; kısa sürede tek başına çalışır hâle gelir', 'Görevlendirilirse gider; yanında deneyimli biri olmasını ister', 'Yeni makineden kaçınır; bildiği makinelere gönderilmek ister', 'Yeni makine ve teknolojiyi öğrenmeyi reddeder'],
      ], T),
      Q('k3', 'Şirketi Temsil Yeteneği', 'Kıyafeti, kişisel bakımı, aracı ve tavrıyla müşteri karşısında Yılmaz Makine\'yi nasıl temsil ediyor?', w[2], [
        ['Kıyafet', 'Her müşteriye temiz, düzgün ve eksiksiz şirket kıyafetiyle, iş ayakkabısıyla gider; yıl boyunca kirli, yırtık veya kıyafet dışı görüldüğü tek bir gün olmadı', 'Şirket kıyafetini temiz ve tam giyer; yılda 1–2 küçük özensizlik dışında uyarı gerekmez', 'Şirket kıyafetini giyer; ara sıra lekeli, buruşuk veya eksik parçayla çıkar', 'Sık sık kirli, yıpranmış veya kıyafet dışı giysiyle müşteriye gider; bu konuda uyarılır', 'Şirket kıyafetini giymez; görünümü müşteri şikâyetine yol açar'],
        ['Tıraş ve kişisel bakım', 'Her gün tıraşlı veya düzgün kesilmiş sakalla, saçı ve elleri bakımlı gelir; yıl boyunca müşteri karşısına bakımsız çıktığı tek bir gün olmadı', 'Tıraşı ve kişisel bakımı düzenlidir; uyarı gerektiren durum yılda 1–2 kezi geçmez', 'Genelde bakımlıdır; yoğun veya uzun yol dönemlerinde tıraşsız, bakımsız müşteriye gittiği olur', 'Sık sık tıraşsız ve bakımsız müşteriye gider; bu konuda uyarılır', 'Kişisel bakımına özen göstermez; uyarılara rağmen düzeltmez'],
        ['Servis aracının temizliği ve düzeni', 'Aracın içi, dışı ve bagajı her gün temiz ve düzenlidir; yıl boyunca müşteriye kirli veya dağınık araçla gittiği tek bir gün olmadı', 'Aracını düzenli yıkatır, içini ve bagajını toplu tutar; uyarı gerekmez', 'Araç genelde temizdir; yoğun dönemde dışı kirli, içi veya bagajı dağınık kalır', 'Araç sık sık kirli ve dağınıktır; ancak uyarılınca temizler', 'Aracı sürekli kirli ve bakımsızdır; uyarılara rağmen düzeltmez'],
        ['Müşteri yanında tutum', 'Müşterinin iş yeri kurallarına eksiksiz uyar, şirket ve arkadaşları hakkında olumsuz tek söz etmez; müşteriler adıyla onu ister, yıl boyunca tek bir şikâyet gelmedi', 'Profesyonel ve saygılıdır; müşterilerden olumlu geri bildirim gelir', 'Tavrı iş ortamına uygundur; hakkında şikâyet gelmez', 'Zaman zaman uygunsuz davranır: müşteri yanında şirketi veya arkadaşını eleştirir, laubali konuşur, telefonuyla oyalanır', 'Tavırları şirket imajına zarar verir; müşteri onu bir daha istemez'],
      ], T),
      Q('k7', 'Yaratıcılık', 'İmkân kısıtlıyken çözüm bulabiliyor; makineyi ve işi iyileştirecek öneriler getiriyor mu?', w[3], [
        ['Sahada çözüm üretme', 'Parça veya imkân yokken bile güvenli ve doğru bir çözümle makineyi çalıştırır; bulduğu yöntemler ekibin standart uygulaması olmuştur', 'Alışılmış yöntem tıkandığında çoğu zaman işe yarar başka bir yol bulur', 'Bilinen yöntemi duruma uyarlar; tıkandığında arayıp fikir alır', 'Yalnızca öğrendiği yöntemi uygular; yöntem işlemezse bekler', 'Yöntem işlemezse işi bırakır; çözüm aramaz'],
        ['İyileştirme önerisi (makine, parça, yöntem)', 'Sahada gördüğü tekrarlayan sorunu veriyle belgeleyip yazılı öneriye çevirir; bu yıl birden çok önerisi Ar-Ge veya üretimde uygulamaya alındı', 'Düzenli olarak işe yarar öneri getirir; bu yıl en az bir önerisi uygulandı', 'Ara sıra öneri getirir; çoğu sözlü kalır', 'Sorunu fark eder ama sorulmadıkça söylemez', 'Hiç öneri getirmez; tekrarlayan sorunu bildirmez'],
      ], T),
      Q('k2', 'Ekip Çalışması', 'Ekip arkadaşlarıyla uyumu, yardımlaşması ve bilgi paylaşımı ne düzeyde?', w[4], [
        ['Birlikte çalışma uyumu', 'Kiminle servise çıkarsa çıksın uyum içinde çalışır; yıl boyunca hiçbir arkadaşıyla tek bir sürtüşmesi olmadı, herkes onunla çalışmak ister', 'Ekipteki herkesle sorunsuz çalışır; birlikte çıktığı serviste işi adil paylaşır', 'Çoğu kişiyle uyumludur; bazı arkadaşlarıyla çıkmak istemez ama sorun çıkarmaz', 'Bazı kişilerle tekrarlayan sürtüşme yaşar; birlikte çalışmayı zorlaştırır', 'Ekipte sık sık huzursuzluk çıkarır; kimse onunla çalışmak istemez'],
        ['Arkadaşına destek ve bilgi paylaşımı', 'Arkadaşı aradığında sorun çözülene kadar destek olur, istenmeden yardıma gider, bildiğini yazıp ekiple paylaşır; yıl boyunca yardımı geri çevirdiği olmadı', 'Yardım istendiğinde hemen destek olur; bilgisini saklamadan anlatır', 'Kendi işi uygunsa yardım eder; sorulanı kısaca yanıtlar', 'Yardım etmeye isteksizdir; bilgisini kendine saklar', 'Yardım etmez; arkadaşının zorda kalmasını umursamaz'],
      ], T),
      Q('k4', 'Kendini Geliştirme', 'Eksik olduğu makine ve alanlarda kendini geliştirmek için ne kadar çaba gösteriyor, bu yıl ne kadar ilerledi?', w[5], [
        ['Bu yıl kazandığı yeni yetkinlik', 'Bu yıl eksik olduğu birden çok alanı (makine tipi veya mekanik, elektrik, elektronik, pnömatik) kapattı; o alanlarda artık tek başınadır ve başkasını yetiştirir', 'Bu yıl en az bir yeni makine tipinde veya alanda tek başına çalışır hâle geldi', 'Yeni bir alanda ilerledi ama o alanda hâlâ destekle çalışıyor', 'Geçen yıla göre belirgin bir ilerlemesi yok; aynı eksikleri sürüyor', 'Geriledi; önceden tek başına yaptığı işlerde de desteğe ihtiyaç duyuyor'],
        ['Öğrenme çabası', 'Eksiğini kendisi belirler, eğitim ister, boş gününde fabrikada makine başında çalışır; sunulan hiçbir eğitimi kaçırmadı ve öğrendiğinin tamamını sahada uyguladı', 'Eksik gördüğü konuda kendiliğinden çalışır; eğitimlere istekle katılır ve uygular', 'Sunulan eğitime katılır; öğrendiğini kısmen uygular', 'Eğitime ancak zorunlu olunca katılır; öğrendiğini uygulamaz', 'Eğitimden kaçınır; öğrenmeye kapalıdır'],
      ], T),
    ]
  });

  /* ---------- Göreve özel yetkinlik maddeleri (teknisyen dışındaki görevler) ----------
     İşi görevden göreve değişen beş yetkinlik (Bilgi Düzeyi, Çözümleme Yeteneği, Yaptığı İşin Kalitesi, İletişim Kurma, Şirketi Temsil)
     her görev için o işin diliyle yazılır ve ortak metnin yerine geçer. Başlık ve ağırlık İK formundan gelir.
     Madde kimlikleri f, g, h… dir (ortak metinlerin p, q, r… kimlikleriyle karışmaz). Disiplin maddeleri (x, y, z) bunların ardına eklenir. */
  const GORUNUM_OFIS = ['Görünüm ve çalışma düzeni', 'Kıyafeti, masası ve dosyaları her gün düzenlidir; yıl boyunca özensiz görüldüğü tek bir gün olmadı, örnek gösterilir', 'Temiz ve düzenlidir; özensiz görüldüğü çok nadirdir', 'İş ortamına uygundur; masası ve dosyaları yoğun dönemde dağılır', 'Sık sık özensizdir; masasında evrak kaybolur, bu konuda uyarılır', 'Uyarılara rağmen özensizdir'];

  // Müşteri Temsilcisi
  const OVER_MT = {
    m1: O('Makineleri, yedek parçayı, servis sürecini ve kullandığı sistemleri ne ölçüde biliyor?', [
      ['Makine ve yedek parça bilgisi', 'Müşterinin tarifinden makineyi, arızanın türünü ve gereken parçayı kimseye sormadan belirler; yıl boyunca yanlış parçaya veya yanlış yönlendirmeye yol açan tek bir bilgi hatası olmadı', 'Makine modellerini ve sık giden parçaları bilir; yalnızca ender parçada veya yeni modelde teknisyene sorar', 'Sık karşılaşılan makine ve parçayı bilir; diğerlerinde her seferinde teknisyene veya depoya sorar', 'Makine ve parçayı ayırt edemez; müşterinin söylediğini olduğu gibi aktarır, yanlış parça talebi sık çıkar', 'Makine ve parça bilgisi yoktur; her talebi başkası çözer'],
      ['Sistem ve kayıt bilgisi (ERP, servis kaydı, fatura)', 'ERP\'de servis kaydı, stok, fatura ve rapor işlemlerinin tamamını tek başına yapar, takılan arkadaşına yol gösterir; yıl boyunca sistem bilgisizliğinden doğan tek bir hatası olmadı', 'Günlük bütün işlemleri sistemde tek başına yapar; yalnızca ender işlemde destek ister', 'Rutin kayıt ve fatura işlemini yapar; düzeltme, iade ve rapor almada destek ister', 'Sistemde rutin işlemde bile sık sık yardım ister; bazı kayıtları sistem dışında tutar', 'Sistemi kullanamaz; işlemlerini başkası girer'],
      ['Garanti, sözleşme ve fiyat kuralları', 'Garanti kapsamını, sözleşme koşullarını ve servis ücretlerini eksiksiz bilir; yıl boyunca müşteriye verdiği hiçbir bilgi sonradan düzeltilmedi', 'Kuralları bilir, müşteriye doğru aktarır; yalnızca istisnai durumda yöneticisine sorar', 'Genel kuralı bilir; garanti sınırındaki işlerde ve fiyatta her seferinde sorar', 'Garanti ve ücret konusunda müşteriye yanlış veya çelişkili bilgi verdiği olur', 'Garanti, sözleşme ve fiyat kurallarını bilmez'],
    ]),
    m2: O('Müşterinin talebini doğru anlayıp doğru yere yönlendiriyor, çıkan sorunu sonuçlandırıyor mu?', [
      ['Talebi anlama ve yönlendirme', 'Telefonda doğru soruları sorarak işin uzaktan, parçayla veya servisle çözüleceğini ilk görüşmede belirler; yıl boyunca yanlış yönlendirme yüzünden boşa giden tek bir servis veya parça olmadı', 'Taleplerin çoğunu ilk görüşmede doğru ayırır; yanlış yönlendirme yılda bir ikiyi geçmez', 'Açık talepleri doğru yönlendirir; belirsiz talepte teknisyene veya yöneticisine aktarır', 'Soru sormadan kayıt açar; yanlış yönlendirme yüzünden servis veya parça boşa gider', 'Talebi anlamadan aktarır; müşteri derdini ikinci bir kişiye baştan anlatır'],
      ['Sorunu sonuçlandırma (gecikme, yanlış parça, şikâyet)', 'Çıkan her sorunu kendisi sahiplenir ve müşteri memnun kalana kadar izler; yıl boyunca onun elinde çözümsüz kalan veya yeniden şikâyete dönen tek bir konu olmadı', 'Sorunların çoğunu kendisi çözer; yalnızca yetkisini aşan konuyu yöneticisine getirir ve sonucunu izler', 'Sorunu ilgili kişiye iletir; sonucunu ancak müşteri tekrar arayınca takip eder', 'Sorunu başkasına bırakır; müşteriye geri dönmez', 'Sorunu görmezden gelir veya müşteriyle tartışır'],
    ]),
    m3: O('Açtığı kayıt, kestiği fatura ve yürüttüğü takip ne kadar hatasız ve güvenilir?', [
      ['Kayıt ve belge doğruluğu', 'Yıl boyunca açtığı servis kaydında, faturasında veya sözleşmesinde tek bir hata çıkmadı; başkasının hatasını da o yakalar', 'Hatası yılda 1–2 kezi geçmez; müşteriye veya finansa yansımadan kendisi düzeltir', 'Yılda birkaç kez düzeltme gerektiren hata yapar (müşteri bilgisi, tutar, parça, tarih)', 'Neredeyse her ay hata yapar; aynı hatalar tekrarlar, kayıtlarının kontrol edilmesi gerekir', 'Hata ve özensizlik süreklidir; kayıtlarına güvenilmez'],
      ['Açık iş bırakmama (takip)', 'Açık servisi, bekleyen parçayı ve kesilecek faturayı her gün gözden geçirir; yıl boyunca takibinden kaçan, unutulan tek bir iş olmadı', 'Açık işlerini haftalık gözden geçirir; unutulan iş yılda 1–2 kezi geçmez', 'İşlerini takip eder; yoğun dönemde bazı işler ancak hatırlatılınca kapanır', 'Açık işleri sık sık unutur; müşteri veya teknisyen arayınca hatırlar', 'Takip yapmaz; işler kendiliğinden kapanmazsa açık kalır'],
    ]),
    k1: O('Müşteriyle, teknisyenlerle ve diğer bölümlerle iletişimi nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?', [
      ['Müşteriyle konuşma ve yazışma', 'Telefonda ve yazıda açık, nazik ve kurumsaldır; en öfkeli müşteriyi bile yatıştırır, yıl boyunca üslubu hakkında tek bir şikâyet gelmedi', 'Açık ve nazik konuşur; gergin müşteride sakin kalır, üslubundan şikâyet gelmez', 'Üslubu genelde uygundur; yoğun veya gergin anlarda kısa keser, e-postaları eksik veya özensiz olur', 'Müşteriyle tartışmaya girer veya soruyu geçiştirir; yılda birkaç kez şikâyet gelir', 'Üslubu yüzünden müşteri başkasıyla görüşmek ister'],
      ['Teknisyen ve bölümlerle bilgi akışı', 'Müşteriden aldığı her bilgiyi teknisyene, depoya ve finansa anında ve eksiksiz aktarır; yıl boyunca kimse "bana söylenmedi" demedi', 'Bilgiyi zamanında ve doğru kişiye kendiliğinden aktarır; atladığı nadirdir', 'Gerekli bilgiyi aktarır; ara sıra eksik (adres, saat, arıza tarifi) veya geç aktarır', 'Bilgiyi sorulmadıkça aktarmaz; teknisyen müşteriye eksik bilgiyle gider', 'Bilgiyi yanlış aktarır veya kendinde tutar'],
    ]),
    k3: O('Telefonda, yazışmada ve iş yerinde Yılmaz Makine\'yi nasıl temsil ediyor?', [
      ['Telefon ve yazışmada kurumsallık', 'Her aramayı kurumsal karşılar, her yazıyı imlası ve imzasıyla eksiksiz gönderir; yıl boyunca şirketi küçük düşüren tek bir konuşması veya yazısı olmadı', 'Telefonda ve yazıda kurumsaldır; özensiz bir yazışması çok nadirdir', 'Genelde kurumsaldır; yazılarında imla hatası, eksik bilgi veya günlük konuşma dili ara sıra görülür', 'Müşteriyle laubali veya özensiz yazışır; bu konuda uyarılmıştır', 'Konuşması ve yazıları şirket imajına zarar verir'],
      GORUNUM_OFIS,
      ['Zor müşteride tutum', 'Haksız veya öfkeli müşteride bile şirketi savunur ama müşteriyi kırmaz, şirket ve arkadaşları hakkında olumsuz tek söz etmez; müşteriler adıyla onu ister', 'Zor müşteride profesyonel kalır; müşteriden olumlu geri bildirim gelir', 'Zor müşteriyi idare eder; çoğu zaman yöneticisine devreder', 'Zor müşteride sabrını kaybeder veya müşteriye şirketi, teknisyeni eleştirir', 'Zor müşteriyle tartışır; müşteri kaybına yol açacak davranışları olur'],
    ]),
  };

  // Yedek Parça ve Mikro İhracat
  const OVER_MI = {
    m1: O('Yedek parçayı, ihracat ve gümrük kurallarını, yazıştığı dili ve kullandığı sistemleri ne ölçüde biliyor?', [
      ['Yedek parça ve makine bilgisi (parça kodu, uyumluluk)', 'Müşterinin tarifinden, fotoğrafından veya seri numarasından doğru parçayı kimseye sormadan belirler; yıl boyunca yanlış parça teklifine yol açan tek bir bilgi hatası olmadı', 'Parça kodlarını ve hangi makineye uyduğunu bilir; yalnızca ender parçada veya eski modelde sorar', 'Sık giden parçaları bilir; diğerlerinde her seferinde depoya veya teknisyene sorar', 'Parçayı ayırt edemez; müşterinin yazdığını olduğu gibi aktarır, yanlış parça teklifi sık çıkar', 'Parça bilgisi yoktur; her talebi başkası çözer'],
      ['İhracat ve gümrük mevzuatı (mikro ihracat evrakı)', 'Mikro ihracat, gümrük ve kargo kurallarını ülke ülke bilir, değişikliği kendisi takip eder; yıl boyunca mevzuat bilgisizliğinden doğan tek bir gecikme veya ceza olmadı', 'Evrak ve gümrük sürecini tek başına yürütür; yalnızca ilk kez gönderilen ülkede veya özel üründe danışır', 'Rutin gönderinin evrakını hazırlar; farklı ülke, yüksek tutar veya özel durumda destek ister', 'Kuralları eksik bilir; evrakının her seferinde kontrol edilmesi gerekir', 'Mevzuatı bilmez; ihracat işlemini tek başına yapamaz'],
      ['Yabancı dilde yazışma', 'Müşteriyle yabancı dilde yazılı ve sözlü, teknik konular dâhil akıcı iletişim kurar; yıl boyunca dil yüzünden yanlış anlaşılan tek bir talep olmadı', 'Yabancı dilde yazışmayı tek başına yürütür; yalnızca ayrıntılı teknik anlatımda destek alır', 'Kalıp yazışmaları yapar; kalıbın dışına çıkan talepte çeviri aracına veya arkadaşına başvurur, ara sıra yanlış anlaşılma olur', 'Yabancı dildeki talebi anlamakta zorlanır; yazışmaları sık sık yanlış anlaşılır', 'Yabancı dilde yazışamaz'],
      ['Sistem ve kayıt bilgisi (ERP, proforma, ödeme, kargo)', 'ERP\'de stok, proforma, fatura ve ödeme işlemlerinin tamamını, kargo sistemleriyle birlikte tek başına yapar; yıl boyunca sistem bilgisizliğinden doğan tek bir hatası olmadı', 'Günlük bütün işlemleri tek başına yapar; yalnızca ender işlemde destek ister', 'Rutin işlemleri yapar; düzeltme, iade ve rapor almada destek ister', 'Rutin işlemde bile sık sık yardım ister; bazı kayıtları sistem dışında tutar', 'Sistemi kullanamaz; işlemlerini başkası girer'],
    ]),
    m2: O('Doğru parçayı belirleyebiliyor; sevkiyat, gümrük ve ödeme sorunlarını çözüme ulaştırabiliyor mu?', [
      ['Doğru parçayı belirleme', 'Eksik veya yanlış tarif edilen talepte doğru soruyu sorup doğru parçayı ilk seferde bulur; yıl boyunca yanlış belirlenmiş tek bir parça gönderilmedi', 'Taleplerin çoğunda doğru parçayı kendisi belirler; yanlış belirleme yılda bir ikiyi geçmez', 'Kodu verilen veya sık giden parçayı bulur; tarifle gelen talepte teknisyene sorar', 'Sormadan, müşterinin yazdığına göre işlem yapar; yanlış parça gider, iade yaşanır', 'Parçayı belirleyemez; talep başkasına devredilir'],
      ['Sevkiyat, gümrük ve ödeme sorununu çözme', 'Gümrükte takılan, kaybolan veya ödemesi gecikmiş her işi kendisi çözer ve müşteriyi bilgilendirir; yıl boyunca onun elinde çözümsüz kalan tek bir gönderi olmadı', 'Sorunların çoğunu kargo, gümrük ve finansla kendisi çözer; yalnızca yetkisini aşan konuyu yöneticisine getirir', 'Bilinen sorunu çözer; yeni bir durumda ne yapılacağını sorar ve söyleneni yapar', 'Sorunu bildirir ama çözümü başkasına bırakır; gönderi günlerce bekler', 'Sorunu fark etmez veya bildirmez; müşteri şikâyet edince ortaya çıkar'],
    ]),
    m3: O('Hazırladığı evrak, proforma ve gönderi ne kadar hatasız ve güvenilir?', [
      ['Evrak ve kayıt doğruluğu (proforma, fatura, ihracat evrakı)', 'Yıl boyunca hazırladığı evrak ve kayıtlarda tek bir hata çıkmadı; başkasının hatasını da o yakalar', 'Hatası yılda 1–2 kezi geçmez; müşteriye veya gümrüğe yansımadan kendisi düzeltir', 'Yılda birkaç kez düzeltme gerektiren hata yapar (kod, adet, fiyat, adres)', 'Neredeyse her ay hata yapar; aynı hatalar tekrarlar, evrakının kontrol edilmesi gerekir', 'Hata ve özensizlik süreklidir; evrakına güvenilmez'],
      ['Gönderi doğruluğu (doğru parça, adet, adres, paket)', 'Her gönderiyi çıkmadan önce parça, adet, adres ve evrakıyla kendisi kontrol eder; yıl boyunca yanlış, eksik veya hasarlı giden tek bir gönderi olmadı', 'Gönderilerini kontrol ederek çıkarır; yanlış veya eksik gönderi yılda bir ikiyi geçmez', 'Gönderiyi hazırlayana güvenir, çoğunu kontrol etmez; yılda birkaç kez yanlış veya eksik parça gider', 'Gönderileri kontrol etmez; yanlış parça, eksik adet veya yanlış adres sık yaşanır', 'Gönderi hataları süreklidir; iade ve müşteri kaybına yol açar'],
    ]),
    k1: O('Müşteriyle yazışması; depo, finans ve kargoyla bilgi akışı nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?', [
      ['Müşteriyle yazışma', 'Her yanıtı açık, eksiksiz ve naziktir; müşteri aynı konuyu ikinci kez sormak zorunda kalmaz, yıl boyunca yazışması hakkında tek bir şikâyet gelmedi', 'Yanıtları açık ve naziktir; eksik kalan yanıt nadirdir', 'Yanıtları anlaşılırdır ama kısadır; fiyat, termin veya ödeme bilgisinden biri ara sıra eksik kalır', 'Yanıtları eksik veya özensizdir; müşteri aynı soruyu birkaç kez sorar, yılda birkaç kez şikâyet gelir', 'Yazışmaları yüzünden müşteri başkasıyla görüşmek ister'],
      ['Depo, finans ve kargo ile bilgi akışı', 'Siparişin her aşamasını depoya, finansa ve kargoya anında ve eksiksiz aktarır; yıl boyunca kimse "bana söylenmedi" demedi', 'Bilgiyi zamanında ve doğru kişiye kendiliğinden aktarır; atladığı nadirdir', 'Gerekli bilgiyi aktarır; ara sıra eksik veya geç aktarır, gönderi bir gün bekler', 'Bilgiyi sorulmadıkça aktarmaz; gönderiler bu yüzden bekler', 'Bilgiyi yanlış aktarır veya kendinde tutar'],
    ]),
    k3: O('Yazışmada, telefonda ve iş yerinde Yılmaz Makine\'yi nasıl temsil ediyor?', [
      ['Yazışmada kurumsallık', 'Her yazısı kurumsal dilde, imlası ve imzasıyla eksiksizdir; yıl boyunca şirketi küçük düşüren tek bir yazışması olmadı, yazıları örnek gösterilir', 'Yazışmaları kurumsaldır; özensiz bir yazısı çok nadirdir', 'Genelde kurumsaldır; yazılarında imla hatası, eksik bilgi veya günlük dil ara sıra görülür', 'Müşteriyle laubali veya özensiz yazışır; bu konuda uyarılmıştır', 'Yazıları şirket imajına zarar verir'],
      GORUNUM_OFIS,
      ['Zor durumda tutum (gecikme, hasar, iade)', 'Geciken, hasarlı veya iade edilen gönderide müşteriyi kendisi arar, çözümü sunar ve şirketi korur; yıl boyunca böyle bir durum müşteri kaybına veya üst yönetime taşınan şikâyete dönüşmedi', 'Zor durumda profesyonel kalır, çözümü takip eder; müşteriden olumlu geri bildirim gelir', 'Zor durumu idare eder; çoğu zaman yöneticisine devreder', 'Zor durumda müşteriye geç döner veya suçu kargoya, depoya atar', 'Müşteriyle tartışır; müşteri kaybına yol açacak davranışları olur'],
    ]),
  };

  // Elektrik ve Otomasyon Sorumlusu
  const OVER_OTO = {
    m1: O('PLC, sürücü ve yazılımı, elektriği, makine gamını ve uzak bağlantı araçlarını ne ölçüde biliyor?', [
      ['PLC, sürücü ve yazılım (program, parametre, yedek)', 'Bütün makinelerin PLC programını, sürücü parametrelerini ve yedeklerini bilir, programda değişiklik yapabilir; yıl boyunca Ar-Ge\'ye sormak zorunda kaldığı arıza olmadı', 'Program ve parametre düzeyindeki arızaları tek başına çözer; yalnızca yeni makinede veya program değişikliğinde Ar-Ge\'ye danışır', 'Alarm kodundan sorunu bulur, parametre ve yedek yükler; program içine girmesi gereken arızada Ar-Ge desteği alır', 'Yalnızca hazır yedeği yükler; parametre ve program sorununu ancak Ar-Ge tarif ederse çözer', 'Yazılım ve sürücü arızasına müdahale edemez'],
      ['Elektrik ve pano (şema, devre, sensör)', 'Şemadan okuyarak bulamadığı elektrik arızası olmamıştır; teknisyenlerin ve fabrikanın danıştığı kişidir', 'Şemayı okur, arızayı telefonda veya uzaktan tek başına buldurur; danışması nadirdir', 'Bilinen elektrik arızalarını çözer; şemadan arıza ararken zorlanır, zaman zaman destek alır', 'Elektrik arızasında yalnızca bilinen parçayı değiştirtir; devre üzerinde arıza arayamaz', 'Elektrik arızasında yol gösteremez'],
      ['Makine gamı (tek kafa, çift kafa, işleme merkezi)', 'En yeni modeller dâhil bütün makinelerin elektrik ve otomasyonunu bilir; işleme merkezinde başkasının çözemediği arıza ona gelir', 'Tek kafa, çift kafa ve işleme merkezlerinin hepsinde tek başına çözüm üretir; yalnızca yeni çıkan modelde danışır', 'Tek kafa ve çift kafada tek başınadır; işleme merkezinde Ar-Ge desteğiyle çözer', 'Yalnızca belirli makinelerde çözüm üretir; diğerlerinde talebi başkasına yönlendirir', 'Makineleri yeterince tanımaz'],
      ['Uzak bağlantı araçları ve ağ', 'Bütün uzak bağlantı araçlarını ve müşteri tarafındaki ağ sorunlarını tek başına çözer; yıl boyunca bağlantı kuramadığı için sonuçsuz kalan tek bir talep olmadı', 'Bağlantıyı tek başına kurar; müşterinin ağından kaynaklanan sorunların çoğunu kendisi aşar', 'Bağlantıyı kurar; müşteri tarafında ağ sorunu çıkınca çözemez, bilgi işlemi bekler', 'Bağlantı kurmakta sık sık zorlanır; bağlantılar bu yüzden ertelenir', 'Uzak bağlantı araçlarını kullanamaz'],
    ]),
    m2: O('Arızayı uzaktan teşhis edebiliyor, sahadaki teknisyeni doğru yönlendirebiliyor mu?', [
      ['Uzaktan arıza teşhisi', 'Her arızada kök nedeni veriye (alarm geçmişi, parametre, giriş-çıkış) bakarak ilk bağlantıda bulur; yıl boyunca yanlış teşhisle gönderilen tek bir parça veya teknisyen olmadı', 'Arızaların çoğunda kök nedeni ilk bağlantıda bulur; yanlış teşhis yılda bir ikiyi geçmez', 'Bilinen arızalarda nedeni bulur; alışılmadık arızada deneyerek ilerler, ikinci bağlantı gerekir', 'Belirtiyi giderir (yeniden başlatma, yedek yükleme), nedeni aramaz; aynı arıza tekrar eder', 'Arızayı bulamaz; bağlantıları sonuçsuz kapanır'],
      ['Teknisyeni telefonda yönlendirme', 'Sahadaki teknisyene adım adım, anlaşılır ve doğru tarif verir; yıl boyunca onun tarifiyle çözülemeyip ikinci gidiş gerektiren tek bir iş olmadı', 'Tarifleri açık ve doğrudur; teknisyen çoğu işi ilk tarifle çözer', 'Bilinen arızada doğru tarif verir; alışılmadık arızada tarif birkaç denemede oturur', 'Tarifleri eksik veya karışıktır; teknisyen tekrar tekrar aramak zorunda kalır', 'Teknisyene yol gösteremez; teknisyen sahada yalnız kalır'],
    ]),
    m3: O('Yazılım, parametre ve hazırlık işleri ne kadar hatasız ve güvenilir?', [
      ['Yazılım ve parametre işinin doğruluğu', 'Her müdahaleden önce yedek alır, sonra makineyi denetir; yıl boyunca yaptığı değişiklik yüzünden duran, bozulan veya eski sürüme dönülen tek bir makine olmadı', 'Yedek alarak çalışır; yaptığı değişiklikten doğan sorun yılda bir ikiyi geçmez ve kendisi düzeltir', 'Çoğunlukla yedek alır; yılda birkaç kez yanlış parametre veya sürüm yüzünden ikinci bağlantı gerekir', 'Yedek almadan değişiklik yaptığı olur; müdahalesinden sonra yeni arıza sık çıkar', 'Müdahaleleri makineyi daha kötü duruma getirir'],
      ['Hazırlık işçiliği (kablo, program kurulumu, yedekler)', 'Hazırladığı her kablo test edilmiş, her kurulum denenmiş, yedekler etiketli ve günceldir; yıl boyunca sahada arızalı çıkan tek bir hazırlığı olmadı', 'Hazırlıkları düzenli ve test edilmiştir; sahada sorun çıkaran hazırlık yılda bir ikiyi geçmez', 'Hazırlığı yapar; test etmeden verdiği olur, yılda birkaç kez sahada sorun çıkar', 'Hazırlıkları sık sık eksik veya hatalıdır; teknisyen sahada düzeltmek zorunda kalır', 'Hazırlıklarına güvenilmez'],
    ]),
    k1: O('Müşteriye ve teknisyene anlatımı nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?', [
      ['Müşteriye anlatım (uzak bağlantıda)', 'Arızayı, yaptığını ve müşterinin yapması gerekeni teknik olmayan dille açıklar; en öfkeli müşteriyi bile yatıştırır, yıl boyunca üslubu hakkında tek bir şikâyet gelmedi', 'Yapılanı müşteriye açık ve saygılı anlatır; gergin durumda sakin kalır', 'Saygılı konuşur; açıklaması kısa ve tekniktir, müşteri ne yapıldığını tam anlamaz', 'Müşteriyle tartışmaya girer veya soruyu geçiştirir; ara sıra şikâyet gelir', 'Üslubu yüzünden müşteri başkasıyla görüşmek ister'],
      ['Teknisyen, ofis ve Ar-Ge ile bilgi paylaşımı', 'Bulduğu her çözümü yazıya döker ve teknisyenlerle paylaşır; aynı soruya ikinci kez yanıt vermek zorunda kalmaz, yıl boyunca kimse "haberim yoktu" demedi', 'Bilgiyi zamanında ve doğru kişiye kendiliğinden aktarır; önemli çözümleri yazılı paylaşır', 'Sorulduğunda anlatır; bilgi çoğunlukla sözlü kalır', 'Bilgisini sorulmadıkça paylaşmaz; aynı arıza için herkes onu aramak zorunda kalır', 'Bilgi saklar veya yanlış aktarır'],
    ]),
    k3: O('Müşteri karşısında ve iş yerinde Yılmaz Makine\'yi nasıl temsil ediyor?', [
      ['Müşteriyle bağlantıda tavır', 'Her bağlantıda sabırlı ve profesyoneldir, şirket ve arkadaşları hakkında olumsuz tek söz etmez; müşteriler adıyla onu ister, yıl boyunca tek bir şikâyet gelmedi', 'Profesyonel ve saygılıdır; müşterilerden olumlu geri bildirim gelir', 'Tavrı iş ortamına uygundur; hakkında şikâyet gelmez', 'Zaman zaman uygunsuz davranır: müşteriyi suçlar, makineyi veya teknisyeni müşteriye eleştirir', 'Tavırları şirket imajına zarar verir'],
      ['Görünüm ve çalışma düzeni (atölye, bilgisayar, yedekler)', 'Kıyafeti, çalışma alanı, bilgisayarı ve yedek arşivi her gün düzenlidir; yıl boyunca özensiz görüldüğü tek bir gün olmadı, aradığını herkes bulur', 'Temiz ve düzenlidir; özensiz görüldüğü çok nadirdir', 'İş ortamına uygundur; çalışma alanı ve arşivi yoğun dönemde dağılır', 'Sık sık özensizdir; kablo, program veya yedek arandığında bulunamaz', 'Uyarılara rağmen özensizdir'],
    ]),
  };

  // Teknik Servis Yöneticisi
  const OVER_YON = {
    m1: O('Makineleri, servis süreçlerini, sistemi, ekibini ve müşterilerini ne ölçüde biliyor?', [
      ['Teknik bilgi (teknisyene yol gösterebilme)', 'Bütün makine gamında teknisyene telefonda doğru yolu gösterir; yıl boyunca teknik bilgisi yetmediği için yanlış planlanan veya yanlış yönlendirilen tek bir servis olmadı', 'Makineleri ve sık arızaları bilir; işin süresini ve gereken parçayı doğru öngörür, yalnızca yeni modelde danışır', 'Genel teknik bilgisi yeterlidir; işin süresi ve gereken parça için çoğunlukla teknisyene veya sorumluya sorar', 'Teknik konuda teknisyenin söylediğine bağlıdır; işin zorluğunu ve süresini değerlendiremez', 'Teknik bilgisi planlama yapmaya yetmez'],
      ['Süreç ve sistem bilgisi (ERP, garanti, sözleşme, fiyat)', 'ERP\'yi, garanti ve sözleşme koşullarını, servis fiyatlarını eksiksiz bilir; yıl boyunca müşteriye veya ekibe verdiği hiçbir bilgi sonradan düzeltilmedi', 'Süreçleri ve sistemi bilir; yalnızca istisnai durumda müdürüne danışır', 'Rutin süreci bilir; garanti sınırındaki işte, fiyatta ve ERP raporlarında destek ister', 'Süreç ve sistem bilgisindeki eksik yüzünden yanlış bilgi verdiği veya işlemi başkasına yaptırdığı sık olur', 'Süreçleri ve sistemi yürütecek kadar bilmez'],
      ['Ekibini ve müşterilerini tanıma', 'Her teknisyenin hangi makinede ne kadar yetkin olduğunu, her önemli müşterinin makine parkını ve geçmişini bilir; yıl boyunca yanlış kişiyi yanlış işe gönderdiği olmadı', 'Ekibinin güçlü ve zayıf yanlarını, büyük müşterilerin geçmişini bilir; yanlış eşleştirme yılda bir ikiyi geçmez', 'Ekibini genel hatlarıyla tanır; müşteri geçmişine ancak sorun çıkınca bakar', 'Kimin hangi işi yapabildiğini bilmeden görevlendirir; iş teknisyenin boyunu aşar, ikinci kişi gönderilir', 'Ekibini ve müşterilerini tanımaz'],
    ]),
    m2: O('Sahada ve müşteride çıkan sorunları nasıl çözüyor, tekrarlayan sorunların kök nedenine iniyor mu?', [
      ['Sahadaki sorunu çözme', 'Teknisyen tıkandığında (parça, bilgi, müşteri) aynı saat içinde çözüm üretir; yıl boyunca çözüm üretemediği için yarım kalan tek bir servis olmadı', 'Sahadan gelen sorunların çoğunu aynı gün çözer; çözümsüz kalan iş yılda bir ikiyi geçmez', 'Bilinen sorunları çözer; yeni bir durumda müdüre veya sorumluya aktarır, teknisyen o sırada bekler', 'Sorun geldiğinde çözümü teknisyene bırakır veya erteler; servisler yarım kalır', 'Sahadaki sorunlara çözüm üretemez'],
      ['Tekrarlayan sorunun kök nedeni (tekrar servis, şikâyet, parça gecikmesi)', 'Tekrar servisleri, şikâyetleri ve gecikmeleri kayıtlardan izler, nedenini bulup kalıcı önlem alır; bu yıl aynı nedenle tekrarlayan sorun sayısı ölçülebilir biçimde azaldı', 'Tekrarlayan sorunların çoğunda nedeni bulur ve önlem alır; aynı sorun ikinciden sonra tekrarlamaz', 'Sorunu tek tek çözer; aralarındaki ortak nedeni ancak biri gösterince görür', 'Aynı sorun defalarca tekrarlar; her seferinde yalnızca o günü kurtarır', 'Sorunların nedenini araştırmaz'],
    ]),
    m3: O('Yaptığı plan, verdiği bilgi ve hazırladığı belge ne kadar hatasız ve güvenilir?', [
      ['Plan ve verdiği bilginin doğruluğu', 'Teknisyene verdiği adres, saat, arıza tarifi ve parça bilgisi her zaman eksiksiz ve doğrudur; yıl boyunca yanlış veya eksik bilgi yüzünden boşa giden tek bir yol olmadı', 'İş emirleri eksiksizdir; yanlış veya eksik bilgi yüzünden aksayan iş yılda bir ikiyi geçmez', 'Bilgiyi verir; ayda bir kadar eksik bilgi yüzünden teknisyen sahadan arayıp sormak zorunda kalır', 'İş emirleri sık sık eksik veya yanlıştır; teknisyen müşteriye hazırlıksız gider', 'Verdiği bilgiye güvenilmez; teknisyenler işi müşteriden öğrenir'],
      ['Kendi işini kontrol (belge, kayıt, rapor)', 'Hazırladığı her belge ve raporu teslim etmeden kontrol eder; yıl boyunca geri dönen veya düzeltilen tek bir işi olmadı', 'İşini kontrol ederek teslim eder; düzeltme gereken iş yılda bir ikiyi geçmez', 'Hatasını çoğunlukla müdürü veya finans fark eder; uyarılınca hemen düzeltir', 'Belge ve raporlarının her seferinde kontrol edilmesi gerekir', 'İşi çoğu zaman yeniden yapılır'],
    ]),
    k1: O('Ekibi, müşteriler ve üst yönetimle iletişimi nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?', [
      ['Ekibiyle iletişim', 'Talimatı açık, tam ve zamanında verir, herkesi dinler; yıl boyunca ekipten "bana söylenmedi" veya "yanlış anladım" diyen, üslubundan kırılan tek kişi olmadı', 'Talimatları açıktır, ekibini dinler; yanlış anlaşılma veya kırgınlık yılda bir ikiyi geçmez', 'Talimat verir; ara sıra eksik veya son anda verir, ekip ayrıntıyı sormak zorunda kalır', 'Talimatları belirsiz veya çelişkilidir; üslubu yüzünden ekipte tekrarlayan kırgınlık olur', 'Ekibiyle iletişim kuramaz; bilgi ekipte kulaktan kulağa dolaşır'],
      ['Müşteri ve üst yönetimle iletişim', 'Müşteriye ve üst yönetime kötü haberi de zamanında, açık ve çözümüyle verir; yıl boyunca sonradan "neden haberimiz olmadı" denen tek bir konu olmadı', 'Gelişmeleri zamanında ve doğru aktarır; geç haber verdiği konu yılda bir ikiyi geçmez', 'İyi haberi hemen, kötü haberi gecikmeli veya sorulunca verir', 'Sorunu büyüyene kadar söylemez; müdür ve müşteri durumu başkasından öğrenir', 'Bilgiyi saklar veya olduğundan farklı aktarır'],
    ]),
    k3: O('Müşteri karşısında, şirket içinde ve görünümüyle Yılmaz Makine\'yi ve bölümünü nasıl temsil ediyor?', [
      ['Müşteri karşısında temsil (şikâyet, pazarlık, zor müşteri)', 'En zor müşteride bile hem şirketin çıkarını korur hem müşteriyi kazanır; yıl boyunca onun görüşmesinden sonra üst yönetime taşınan tek bir şikâyet veya kaybedilen tek bir müşteri olmadı', 'Zor görüşmeleri profesyonelce yürütür; müşteriden olumlu geri bildirim gelir, üst yönetime taşınan konu nadirdir', 'Rutin görüşmeleri yürütür; zor müşteriyi veya ücret pazarlığını müdüre devreder', 'Müşteri karşısında fazla taviz verir veya gerilimi tırmandırır; şirketi ya da teknisyenini müşteriye eleştirdiği olur', 'Tavrı müşteri kaybına ve şirket imajının zedelenmesine yol açar'],
      ['Görünüm ve çalışma düzeni', 'Kıyafeti, kişisel bakımı ve çalışma düzeniyle ekibinden istediğinin üzerindedir; yıl boyunca özensiz görüldüğü tek bir gün olmadı', 'Temiz ve düzenlidir; özensiz görüldüğü çok nadirdir', 'İş ortamına uygundur; ekibinden istediği özeni kendisi her zaman göstermez', 'Sık sık özensizdir; teknisyenin kıyafeti ve tıraşı konusunda söz söyleyecek durumda değildir', 'Görünümü ve düzeniyle ekibe kötü örnek olur'],
      ['Şirket içinde bölümü temsil', 'Toplantılarda ve diğer bölümlerle ilişkide bölümünü veriyle, hazırlıklı ve yapıcı temsil eder; yıl boyunca bölümü zor durumda bırakan tek bir sözü veya davranışı olmadı', 'Bölümünü hazırlıklı ve yapıcı temsil eder; diğer bölümlerle ilişkisi iyidir', 'Toplantıya katılır; hazırlıksız geldiği veya bölümün görüşünü savunamadığı olur', 'Diğer bölümlerle sürtüşür veya sorunu ekibine, başka bölüme yükler', 'Bölümünü şirket içinde zor durumda bırakır'],
    ]),
  };

  /* ---------- Görev tanımına göre yetkinlik (göreve özel; İK formundaki gruplar ve görev cümleleri) ----------
     İfadeler sırasıyla 4, 3, 2, 1, 0 puandır. 4 puan "yıl boyunca tek bir istisna yok" düzeyidir. */
  const G_TEKNISYEN = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('t1', 'Tek Seferde Kurulum ve Servis', 'Makinelerin kurulum ve servis işlemlerini tek seferde gerçekleştirmek', [
        ['Kurulum', 'Yıl boyunca kurduğu hiçbir makineye kurulum eksiği yüzünden ikinci kez gidilmedi; her kurulumu bir daha gidilmeyecek şekilde bitirdi', 'Kurulumlarına tekrar gidiş yılda 1–2 kezi geçmedi; nedeni kendi eksiği değildi (eksik sevkiyat, müşteri altyapısı)', 'Yılda birkaç kurulumda kendi bıraktığı eksik (ayar, bağlantı, unutulan iş) için tekrar gidildi', 'Kurulumlarının arkasından sık sık tamamlamaya gidilir; aynı eksikler tekrarlar', 'Kurulumlarının çoğu ilk seferde bitmez; arkasından başka teknisyen gönderilir'],
        ['Servis (arıza)', 'Yıl boyunca giderdiği hiçbir arıza için aynı müşteriye ikinci kez gidilmedi', 'Aynı arıza için tekrar gidiş yılda 1–2 kezi geçmedi; nedeni parça veya müşteri kaynaklıydı', 'Yılda birkaç kez yanlış teşhis veya eksik iş yüzünden aynı arızaya tekrar gidildi', 'Sık sık aynı müşteriye aynı arıza için tekrar gidilir', 'Arızaların çoğunu ilk gidişte çözemez'],
      ], T),
      G('t4', 'Müşteri Eğitimi', 'Makinelerin eğitimini müşterilere eksiksiz vermek', [
        ['Eğitimin kapsamı', 'Makinenin bütün özelliklerini, programlarını, bakımını ve güvenliğini eksiksiz anlatır; yıl boyunca hiçbir kurulumda atladığı konu olmadı', 'Kullanım, bakım ve güvenliği eksiksiz anlatır; yalnızca nadir kullanılan özellikleri kısa geçer', 'Günlük kullanımı anlatır; bütün özellikleri anlatamaz, bakım ve ileri özellikler eksik kalır', 'Eğitimi eksik verir: yalnızca çalıştırıp durdurmayı gösterir, gerisini müşteriye bırakır', 'Eğitim vermeden ayrılır'],
        ['Uygulatma ve sonuç', 'Her operatöre tek tek uygulatır, kendi başına üretim yaptığını görmeden ayrılmaz; yıl boyunca eğitim verdiği hiçbir müşteri kullanım sorusuyla aramadı', 'Operatöre uygulatır, sorularını yanıtlar; eğitim sonrası kullanım sorusuyla arayan müşteri nadirdir', 'Anlatır ama operatöre uygulatmaz; müşteri ara sıra basit kullanım konuları için arar', 'Hızlıca anlatıp geçer; müşteri basit konular için sık sık arar veya yeniden eğitim ister', 'Müşteri makineyi kullanamaz; eğitim için yeniden gidilir'],
      ], T),
      G('t3', 'Çalışır Durumda Teslim', 'Servis sonrası makineleri çalışır durumda müşteriye teslim etmek', [
        ['', 'Her makineyi bütün fonksiyonlarını tek tek deneyip müşterinin kendi malzemesiyle ölçüsünde deneme üretimi yaparak teslim eder; yıl boyunca tek bir istisnası olmadı', 'Makineyi ayarlı ve çalışır teslim eder, müşteriye çalıştırıp gösterir; deneme üretimini atladığı nadirdir', 'Çalışır durumda teslim eder; deneme üretimi yapmaz, ince ayar için sonradan aranır', 'Ayar eksiğiyle teslim eder; müşteri kısa süre içinde tekrar arar', 'Makineyi çalışır durumda teslim edemez'],
      ], T),
      G('t8', 'Servis Sonrası Bilgilendirme ve Müşteri Onayı', 'Servis sonrası firmayı arayıp yöneticisine bilgi vermek, müşteri onayının alınmasını sağlamak', [
        ['Yöneticiye bilgi verme', 'Her servisin sonunda müşteriden ayrılmadan arar; yapılanı, kalan işi ve gereken parçayı eksiksiz bildirir — yıl boyunca aramadan ayrıldığı tek bir servis olmadı', 'Her servisten sonra aynı gün kendiliğinden bilgi verir; atladığı yılda 1–2 kezi geçmez', 'Çoğu servisten sonra bilgi verir; ara sıra ertesi güne kalır veya eksik anlatır', 'Ancak arandığında veya sorulduğunda bilgi verir', 'Servis sonrası bilgi vermez; sonuç müşteriden öğrenilir'],
        ['Müşteri onayı', 'Her servisi, yapılan işi müşteri yetkilisine gösterip imzalı onayını alarak kapatır; yıl boyunca onaysız kapanan tek bir servisi olmadı', 'Servislerini müşteri onayıyla kapatır; onaysız kalan yılda 1–2 kezi geçmez', 'Çoğu serviste onay alır; yetkili yoksa onaysız ayrılır ve sonradan tamamlamaz', 'Onay almayı sık sık atlar; raporları imzasız kalır', 'Müşteri onayı almaz'],
      ], T),
    ]),
    GRP('g2', 'Parça Takibi', [
      G('tp1', 'Parça ve Donanımın Eksiksiz Olması', 'Servise giderken gerekli tüm parça ve donanımları eksiksiz bulundurmak', [
        ['', 'Yıl boyunca eksik parça, takım veya ölçü aleti yüzünden uzayan ya da yarım kalan tek bir servisi olmadı; çantası ve araç stoğu her çıkışta tamdır', 'Parça ve takımını çıkmadan önce hazırlar; eksik yüzünden aksayan servis yılda 1–2 kezi geçmez', 'Ara sıra parça veya takım eksiği çıkar; işi uzatır ama çoğunlukla aynı gün tamamlar', 'Eksik parça veya takım yüzünden servisleri sık sık uzar ya da ikinci gidiş gerekir', 'Takım çantası ve parçaları sürekli eksiktir; hazırlıksız çıkar'],
      ], T),
      G('tp2', 'Parça İhtiyacını Önceden Belirleme', 'Servise gitmeden önce ihtiyaç duyulan parçaları belirlemek', [
        ['', 'Her servisten önce müşteriyi arar, makineyi ve arızayı netleştirip gereken parçayı koduyla belirler; yıl boyunca yanlış veya eksik parçayla gittiği tek bir servis olmadı', 'Servislerin çoğunda müşteriyi önceden arayıp gereken parçayı belirler; yanlış parça nadirdir', 'Kendisine verilen bilgiyle yetinir, müşteriyi aramaz; parça ara sıra yanlış veya eksik çıkar', 'Çoğu zaman parça ihtiyacını belirlemeden çıkar; parça için ikinci gidiş gerekir', 'Ne gerektiğini bilmeden yola çıkar'],
      ], T),
      G('tp3', 'Parça İhtiyacını Bildirme', 'Servis esnasında veya sonrasında gereken parçaları müşteri temsilcisine bildirmek', [
        ['', 'Gereken parçayı daha servisteyken kodu, adedi ve makine bilgisiyle yazılı bildirir; yıl boyunca geç, eksik veya yanlış kodla bildirdiği tek bir parça olmadı', 'Parça ihtiyacını aynı gün, kodu ve adediyle bildirir; eksik bilgi nadirdir', 'Bildirir; ara sıra ertesi güne kalır veya kod ve adet eksik olduğu için geri sorulur', 'Bildirimi sık sık geciktirir, sözlü veya eksik yapar; parça yanlış gider', 'Parça bildirimi yapmaz; müşteri parçayı kendisi ister'],
      ], T),
      G('tp4', 'Parçanın Müşteriye Ulaşması', 'Gerekli parçaların müşteriye ulaştığından emin olmak', [
        ['', 'Bildirdiği her parçayı müşteriye ulaşıp takılana ve makine çalışana kadar kendisi izler; yıl boyunca takipsiz kalan tek bir parçası olmadı', 'Parçanın gönderildiğini ve ulaştığını kendiliğinden kontrol eder; atladığı nadirdir', 'Sorulduğunda veya müşteri arayınca takip eder', 'Takibi müşteri temsilcisine bırakır; sonucunu bilmez', 'Bildirdikten sonra hiç ilgilenmez'],
      ], T),
    ]),
    GRP('g3', 'Raporlama', [
      G('tr1', 'Servis Raporunun Doldurulması', 'Servis raporlarındaki tüm alanları eksiksiz ve anlaşılır biçimde doldurmak', [
        ['', 'Her raporunda bütün alanlar dolu ve okunaklıdır; arıza, nedeni, yapılan iş, kullanılan parça ve süre o kadar açıktır ki yıl boyunca raporu için geri sorulan tek bir soru olmadı', 'Bütün alanları eksiksiz ve anlaşılır doldurur; düzeltme veya ek soru yılda 1–2 kezi geçmez', 'Zorunlu alanları doldurur; açıklaması kısadır ("arıza giderildi" gibi), ara sıra eksik alan kalır', 'Raporları sık sık eksik, okunaksız veya anlaşılmazdır; geri sorulması gerekir', 'Rapor doldurmaz veya raporu iş görmez'],
      ], T),
      G('tr2', 'Servis Sonrası Bilgilendirme Raporu', 'Gidilen servisler sonrası bilgilendirme raporu yayınlamak', [
        ['', 'Her servisten sonra aynı gün, ayrıntılı bilgilendirme raporu yayınlar; yıl boyunca atladığı veya ertesi güne bıraktığı tek bir servis olmadı', 'Her servisten sonra yayınlar; ertesi güne kalan yılda birkaç kezi geçmez', 'Servislerin çoğundan sonra yayınlar; ara sıra atlar veya kısa geçer', 'Ancak hatırlatılınca yayınlar', 'Bilgilendirme raporu yayınlamaz'],
      ], T),
      G('tr3', 'Depo ve Çanta Parçalarının Raporlanması', 'Depodan alınan ve çantadaki parçaları düzenli raporlamak', [
        ['', 'Aldığı ve kullandığı her parçayı aynı gün kaydeder; yıl boyunca yapılan sayımlarda çantası ile kayıtlar arasında tek bir fark çıkmadı', 'Parça hareketlerini düzenli raporlar; sayım farkı çok nadir ve küçüktür', 'Raporlar; ara sıra geç veya eksik kalır, sayımda küçük farklar çıkar', 'Parça kayıtları sık sık eksiktir; çantasında ne olduğu kayıttan anlaşılamaz', 'Aldığı ve kullandığı parçaları raporlamaz'],
      ], T),
      G('tr4', 'Raporun WhatsApp Grubunda Paylaşılması', 'Servis bitiminde raporu doğrudan WhatsApp grubunda paylaşmak', [
        ['', 'Her raporu servis biter bitmez, müşteriden ayrılmadan paylaşır; yıl boyunca geç kalan veya paylaşılmayan tek bir raporu olmadı', 'Raporu aynı gün içinde paylaşır; ertesi güne kalan nadirdir', 'Çoğunlukla ertesi gün paylaşır', 'Ancak hatırlatılınca paylaşır', 'Raporu grupta paylaşmaz'],
      ], T),
    ]),
  ];

  /* Diğer görevlerin görev tanımı ifadeleri: her düzey sayılabilir bir eşikle ayrılır
     (4: yıl boyunca tek bir istisna yok · 3: yılda bir iki kez · 2: ayda bir kadar / yılda birkaç kez · 1: sık sık · 0: yapmaz). */
  const G_MUSTERI = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('c1', 'Müşteriye Yanıt', 'Firma ile iletişime geçen müşterilere telefon veya e-posta yoluyla firmaya yakışır şekilde cevap vermek', [
        ['Yanıt süresi', 'Yıl boyunca tek bir talep bile yanıtsız veya ertesi güne kalmadı; her talebe aynı gün, çoğuna ilk saat içinde döndü', 'Talepleri aynı gün yanıtlar; ertesi güne kalan talep yılda 1–2 kezi geçmez', 'Çoğu talebi aynı gün, kalanını ertesi iş günü yanıtlar; yoğun günlerde müşteri ikinci kez arar', 'Talepler sık sık 2–3 gün bekler; müşteri tekrar aramak veya başkasına ulaşmak zorunda kalır', 'Talepler yanıtsız kalır; müşteri şikâyeti bu yüzden gelir'],
        ['Üslup', 'Her görüşmede güler yüzlü, çözüm odaklı ve kurumsaldır; yıl boyunca üslubu hakkında tek bir şikâyet gelmedi, müşteriler adıyla onu arar', 'Kurumsal ve nazik konuşur; öfkeli müşteride de sakin kalır, üslubundan şikâyet gelmez', 'Üslubu genelde uygundur; yoğun veya gergin anlarda kısa ve soğuk konuşur', 'Müşteriyle tartışmaya girer veya geçiştirir; yılda birkaç kez üslubundan şikâyet gelir', 'Üslubu yüzünden müşteri onunla görüşmek istemez, başkasını arar'],
      ], T),
      G('c2', 'Servis Sözleşmesi', 'Teknik servis taleplerinde müşteriye servis sözleşmesi göndererek işlemi başlatmak', [
        ['', 'Yıl boyunca sözleşmesi gönderilmeden ve onayı alınmadan başlayan tek bir servis olmadı', 'Her serviste sözleşmeyi gönderir ve onayını takip eder; onaysız başlayan servis yılda 1–2 kezi geçmez', 'Sözleşmeyi gönderir ama onayını her zaman takip etmez; ayda bir kadar onaysız servis başlar', 'Sözleşmeyi sık sık unutur veya servisten sonra gönderir; bu yüzden ücret anlaşmazlığı çıkar', 'Sözleşme sürecini işletmez; servisler sözleşmesiz başlar'],
      ], T),
      G('c3', 'Faturalama', 'Servis raporunda belirtilen ücretlendirmeleri müşteriye zamanında fatura etmek', [
        ['Zamanlama', 'Her raporu geldiği gün fatura eder; yıl boyunca ertesi güne kalan veya unutulan tek bir fatura olmadı', 'Faturayı en geç üç iş günü içinde keser; sonraki aya sarkan fatura yılda 1–2 kezi geçmez', 'Faturayı aynı ay içinde keser; ay sonunda birkaç fatura sonraki aya kalır', 'Faturalar sık sık sonraki aya kalır; hatırlatılınca keser', 'Faturalanmamış işler birikir; unutulan faturalar gelir kaybına yol açar'],
        ['Doğruluk', 'Yıl boyunca kestiği hiçbir faturada hata, iade veya düzeltme olmadı', 'Hatalı fatura yılda 1–2 kezi geçmez; hatayı müşteri fark etmeden kendisi bulup düzeltir', 'Yılda birkaç kez düzeltme veya iade faturası gerekir; hatayı çoğunlukla müşteri ya da finans fark eder', 'Neredeyse her ay hatalı fatura keser (tutar, saat, parça, garanti ayrımı)', 'Hatalı faturalar süreklidir; gelir kaybına ve müşteri şikâyetine yol açar'],
      ], T),
      G('c4', 'Yedek Parça Taleplerinin İletilmesi', 'Müşterilerden gelen yedek parça taleplerini zamanında iletmek', [
        ['İşleme alma', 'Her talebi geldiği gün işleme alır; yıl boyunca bekleyen, unutulan veya müşterinin ikinci kez sormak zorunda kaldığı tek bir talep olmadı', 'Talebi aynı gün veya ertesi iş günü işleme alır; unutulan talep yılda 1–2 kezi geçmez', 'Talebi birkaç gün içinde işleme alır; yoğun dönemde müşteri ikinci kez sorar', 'Talepler sık sık bir haftadan uzun bekler; müşteri tekrar tekrar arar', 'Talepler unutulur; parça müşteri şikâyet edince hatırlanır'],
        ['Müşteriyi bilgilendirme', 'Müşteriyi her aşamada kendiliğinden bilgilendirir; yıl boyunca hiçbir müşteri parçasının durumunu sormak için aramak zorunda kalmadı', 'Fiyat, termin ve sevk bilgisini kendiliğinden iletir; müşterinin sormak zorunda kalması nadirdir', 'Sevk bilgisini verir; termini ve gecikmeyi ancak müşteri sorunca söyler', 'Müşteri bilgi almak için tekrar tekrar arar; gecikmeyi haber vermez', 'Müşteriye bilgi vermez; müşteri parçasının akıbetini başkasından öğrenir'],
      ], T),
      G('c8', 'Servis Kaydının Açılması', 'Servis ve kurulum taleplerini, gidilmeden önce açık servis olarak sisteme girmek', [
        ['', 'Her talebi geldiği anda sisteme açar; yıl boyunca kaydı açılmadan gidilen tek bir servis veya kurulum olmadı', 'Talepleri aynı gün sisteme açar; kaydı açılmadan gidilen servis yılda 1–2 kezi geçmez', 'Kaydı çoğunlukla servisten önce açar; ayda bir kadar kayıt servisten sonra girilir', 'Kayıtları sık sık servisten sonra, hatırlatılınca girer; açık servis listesi güvenilmez', 'Kayıt açmaz; servisler sistemde görünmez'],
      ], T),
    ]),
    GRP('g2', 'Parça Takibi', [
      G('c5', 'Teknisyen Parçalarının Tedariki', 'Servise giden teknisyenlerin talep ettiği parçaları gününde tedarik etmek', [
        ['', 'Yıl boyunca hiçbir teknisyen, parçası hazır olmadığı için bekleyerek veya eksikle çıkmadı', 'Parçalar servis çıkışından önce hazırdır; eksik veya geç kalan parça yılda 1–2 kezi geçmez', 'Parçaların çoğu hazırdır; ayda bir kadar teknisyen parçayı bekler veya eksikle çıkar', 'Parça gecikmesi sık yaşanır; teknisyen sabah parça bekler, servis geç başlar', 'Servisler parça yüzünden ertelenir; istenen parçayı takip etmez'],
      ], T),
      G('c9', 'Arızalı Parçaların Takibi', 'Teknisyenlerin arızalı olarak getirdiği parçaların takibi', [
        ['', 'Her arızalı parçayı geldiği gün kaydeder ve sonuçlanana kadar izler; yıl sonunda kayıtsız, kayıp veya akıbeti bilinmeyen tek bir parça yoktur', 'Arızalı parçaları geldiği hafta kaydeder ve sonucunu takip eder; akıbeti belirsiz parça yılda bir ikiyi geçmez', 'Parçaları kaydeder; tamir ve iade takibi gecikir, bazı parçalar aylarca bekler', 'Arızalı parçalar sık sık kayıtsız kalır; hangi parçanın kimden geldiği sonradan bulunamaz', 'Arızalı parça takibi yapmaz; parçalar kaybolur'],
      ], T),
      G('c10', 'Servis Deposunun Takibi', 'Servis deposundaki parçaların takibi ve eksiklerin tedarik edilmesi', [
        ['', 'Stok kayıtları her an günceldir, sayımda tek bir fark çıkmaz; yıl boyunca depoda biten parça yüzünden bekleyen servis olmadı', 'Kayıtları düzenli tutar, eksiği bitmeden sipariş eder; sayım farkı ve biten parça nadirdir', 'Kayıtlar genel olarak doğrudur; sık kullanılan parça yılda birkaç kez biter, sayımda küçük farklar çıkar', 'Kayıtlar eksik ve dağınıktır; parça sık sık biter, eksik ancak teknisyen isteyince fark edilir', 'Depo takibi yapmaz; stokta ne olduğu bilinmez'],
      ], T),
      G('c11', 'Parçaların Müşteriye Gönderilmesi', 'Teknisyenlerin raporlarında belirttiği parçaların müşteriye gönderilmesi', [
        ['', 'Rapordaki her parçayı aynı gün işleme alır ve teslim edilene kadar izler; yıl boyunca geciken, yanlış veya eksik giden tek bir parça olmadı', 'Parçaları en geç üç iş günü içinde gönderir, sevk bilgisini iletir; yanlış veya eksik gönderi yılda 1–2 kezi geçmez', 'Parçaları gönderir; ayda bir kadar gönderi gecikir veya hatırlatma gerekir', 'Gönderimler sık sık gecikir; yanlış veya eksik parça gider, müşteri tekrar arar', 'Rapordaki parçalar gönderilmeden kalır; müşteri şikâyet edince hatırlanır'],
      ], T),
    ]),
    GRP('g3', 'Raporlama', [
      G('c6', 'Servis Raporlarının Sisteme Girişi', 'Servis raporlarının sisteme zamanında girilmesi', [
        ['Zamanlama', 'Her raporu geldiği gün girer; yıl boyunca bekleyen veya biriken tek bir rapor olmadı', 'Raporu en geç üç iş günü içinde girer; bir haftayı geçen rapor yılda 1–2 kezi geçmez', 'Raporları çoğunlukla aynı hafta girer; yoğun dönemde bir iki haftalık rapor birikir', 'Raporlar sürekli birikir; ay sonunda toplu ve hatırlatmayla girilir', 'Rapor girişi yapmaz; sistemde servis geçmişi görünmez'],
        ['Doğruluk', 'Yıl boyunca girdiği kayıtlarda tek bir hata çıkmadı; eksik veya tutarsız raporu teknisyene tamamlatmadan sisteme almaz', 'Giriş hatası yılda 1–2 kezi geçmez; eksik raporu çoğunlukla teknisyene tamamlatır', 'Yılda birkaç kez giriş hatası çıkar (saat, parça, müşteri); eksik raporu olduğu gibi girer', 'Neredeyse her ay hatalı giriş yapar; kayıtlar faturayla veya raporla tutmaz', 'Girişleri yüzünden sistem verisi güvenilmez hâle gelir'],
      ], T),
      G('c7', 'Memnuniyet Anketi', 'Gerçekleştirilen servis ve kurulum sonrası anket formlarının zamanında müşterilere gönderilmesi', [
        ['Anket gönderimi', 'Yıl boyunca istisnasız her servis ve kurulumdan sonra anketi zamanında gönderdi; atlanan tek bir müşteri yoktur', 'Anketi servislerin neredeyse tamamından sonra, aynı hafta gönderir; atlanan müşteri yılda birkaçı geçmez', 'Servislerin çoğuna gönderir; yoğun dönemde anketler atlanır veya haftalarca gecikir', 'Anketi servislerin yarısından azına, ancak hatırlatılınca gönderir', 'Anket göndermez'],
        ['Sonuç takibi', 'Her dönüşü izler, olumsuzu aynı gün yöneticisine bildirir, sonuçları düzenli raporlar; dönüş alamadığı müşteriyi arayıp yanıtını alır', 'Dönüşleri kaydeder, olumsuz dönüşü aynı hafta bildirir ve sonuçları aylık raporlar', 'Dönüşleri kaydeder; olumsuz dönüşü ancak sorulunca veya rapor zamanı bildirir', 'Dönüşlere bakmaz; olumsuz dönüş fark edilmeden kalır', 'Anket sonuçlarını hiç takip etmez'],
      ], T),
    ]),
  ];

  const G_MIKRO = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('x1', 'Yedek Parça Taleplerine Yanıt', 'Firma ile iletişime geçen ve yedek parça talebinde bulunan müşterilere firmaya yakışır şekilde cevap vermek', [
        ['Yanıt süresi', 'Yıl boyunca her talebe aynı gün döndü; yanıtsız veya ertesi güne kalan tek bir talep olmadı', 'Talepleri aynı gün yanıtlar; ertesi güne kalan talep yılda 1–2 kezi geçmez', 'Çoğu talebi ertesi iş günü yanıtlar; yoğun dönemde müşteri ikinci kez yazar', 'Talepler sık sık 2–3 gün veya daha uzun bekler; müşteri tekrar yazmak zorunda kalır', 'Talepler yanıtsız kalır; müşteri başka kanaldan şikâyet eder'],
        ['Bilgi doğruluğu', 'Yıl boyunca verdiği hiçbir parça kodu, fiyat veya teslim süresi yanlış çıkmadı; her yanıtı ilk seferde eksiksizdi', 'Parça kodu, fiyat ve termini doğru verir; yanlış veya eksik bilgi yılda 1–2 kezi geçmez', 'Bilgiyi her seferinde birine teyit ettirdikten sonra verir; yılda birkaç kez yanlış kod veya termin çıkar', 'Eksik yanıt verir; müşteri aynı konuyu birkaç kez sormak zorunda kalır, yanlış parça teklifi sık olur', 'Yanlış bilgi verir; yanlış parça veya fiyat yüzünden iade ve şikâyet yaşanır'],
      ], T),
      G('x8', 'Taleplerin Planlanması ve Gerçekleştirilmesi', 'Müşterilerden gelen yedek parça taleplerini planlamak ve gerçekleştirmek', [
        ['', 'Bütün talepleri önceliğine göre planlar; yıl boyunca bekleyen, karışan veya unutulan tek bir talep olmadı', 'Talepleri öncelik ve termine göre planlı yürütür; geciken veya unutulan talep yılda 1–2 kezi geçmez', 'Talepleri geliş sırasıyla karşılar; acil talebi ayıramaz, yoğun dönemde talepler birikir', 'Talepler sık sık bekler veya birbirine karışır; hangi talebin hangi aşamada olduğunu söyleyemez', 'Talepleri takip etmez; talepler müşteri şikâyet edince ele alınır'],
      ], T),
      G('x5', 'Parçaların Müşteriye Gönderilmesi', 'Teknisyenlerin raporlarında belirttiği parçaların müşteriye gönderilmesi', [
        ['Sevkiyat', 'Yıl boyunca gönderdiği her parça zamanında ve doğru gitti; yanlış, eksik veya geç giden tek bir gönderi olmadı', 'Gönderileri söz verilen günde çıkarır; yanlış, eksik veya geç gönderi yılda 1–2 kezi geçmez', 'Gönderileri çıkarır; ayda bir kadar gönderi söz verilen tarihten geç çıkar', 'Gönderiler sık sık gecikir; yılda birkaç kez yanlış veya eksik parça gider', 'Yanlış ve kayıp gönderiler süreklidir; müşteri şikâyeti ve iade yaşanır'],
        ['Teslimat takibi', 'Her gönderiyi teslim edilene kadar izler ve müşteriye bildirir; yıl boyunca hiçbir müşteri gönderisinin nerede olduğunu sormak zorunda kalmadı', 'Takip numarasını aynı gün iletir, teslimatı kendisi izler; müşterinin sormak zorunda kalması nadirdir', 'Takip numarasını iletir; teslimatı ancak müşteri sorunca kontrol eder', 'Takip numarasını çoğu zaman iletmez; gümrükte veya kargoda bekleyen gönderiyi müşteri haber verince öğrenir', 'Gönderinin nerede olduğunu bilmez; takip etmez'],
      ], T),
      G('x9', 'Taleplerin Zamanında İletilmesi', 'Müşterilerden gelen yedek parça taleplerini zamanında iletmek', [
        ['', 'Her talebi aynı gün ilgili birime iletir ve sonucunu müşteriye bildirir; yıl boyunca iletilmeyen veya geciken tek bir talep olmadı', 'Talebi aynı gün veya ertesi iş günü iletir ve sonucunu takip eder; unutulan talep yılda 1–2 kezi geçmez', 'Talebi birkaç gün içinde iletir; sonucunu ancak müşteri sorunca takip eder', 'Talepler sık sık bir haftadan uzun bekler; müşteri tekrar yazar', 'Talepler iletilmeden kalır'],
      ], T),
    ]),
    GRP('g2', 'Ödemeler ve Faturalar', [
      G('x3', 'Mikro İhracat Evrakları', 'Mikro ihracat evraklarını tam ve eksiksiz hazırlamak', [
        ['Evrak doğruluğu', 'Yıl boyunca hazırladığı her evrak ilk seferde hatasız ve mevzuata uygundu; tek bir düzeltme gerekmedi', 'Evrakı tek başına, eksiksiz hazırlar; düzeltme gereken evrak yılda bir ikiyi geçmez', 'Evrakı hazırlar; yılda birkaç kez eksik veya hata çıkar, düzeltme başkası fark edince yapılır', 'Neredeyse her ay eksik veya hatalı evrak çıkar; evrakının kontrol edilmesi gerekir', 'Evrakı tek başına hazırlayamaz'],
        ['Gümrük sonucu', 'Yıl boyunca evrak yüzünden gümrükte takılan, geciken veya geri dönen tek bir gönderi olmadı', 'Evrak yüzünden gümrükte takılan gönderi yılda bir ikiyi geçmez; aynı gün çözer', 'Yılda birkaç gönderi evrak yüzünden gümrükte gecikir', 'Gönderiler sık sık evrak yüzünden gümrükte bekler; müşteri gecikmeden şikâyet eder', 'Gönderiler evrak yüzünden geri döner veya cezaya girer'],
      ], T),
      G('x4', 'Ödeme Talebi ve Takibi', 'Müşterilerden ödeme talep etmek ve ödemeyi takip etmek', [
        ['', 'Her ödemeyi vadesinde izler; yıl sonunda takipsiz kalan veya vadesi geçmiş tek bir açık alacak yoktur', 'Ödemeleri haftalık izler, geciken müşteriyi kendiliğinden arar; vadesi geçmiş açık alacak nadirdir', 'Ödemeleri takip eder; gecikeni ancak finans veya yöneticisi sorunca arar', 'Ödeme takibini sık sık aksatır; vadesi geçmiş alacaklar birikir', 'Ödemeleri takip etmez; ödemesi alınmadan parça gönderildiği olur'],
      ], T),
      G('x2', 'Proforma ve Müşteri Onayı', 'Gelen yedek parça taleplerinde müşterilere proforma göndermek ve onay almak', [
        ['Doğruluk', 'Yıl boyunca hazırladığı hiçbir proformada hata veya düzeltme olmadı', 'Hatalı proforma yılda bir ikiyi geçmez; hatayı müşteriye gitmeden kendisi bulur', 'Yılda birkaç kez proformayı yeniden düzenlemek gerekir (fiyat, parça kodu, adet)', 'Neredeyse her ay hatalı proforma çıkar; hatayı müşteri fark eder', 'Proformayı tek başına hazırlayamaz'],
        ['Hız ve onay takibi', 'Her proformayı aynı gün hazırlar ve onayını sonuçlandırır; yıl boyunca onayı takipsiz kalan tek bir proforma olmadı', 'Proformayı en geç ertesi iş günü gönderir; onay gelmeyen müşteriyi kendiliğinden arar', 'Proformayı birkaç gün içinde gönderir; onay takibi için hatırlatmak gerekir', 'Proformalar sık sık gecikir; onayı takip etmez, talepler kendiliğinden düşer', 'Proforma süreci aksar; onaysız işlem yapıldığı olur'],
      ], T),
      G('x10', 'Finans Onayı', 'Parça gönderiminden önce finans departmanından onay almak', [
        ['', 'Yıl boyunca yazılı finans onayı alınmadan çıkan tek bir gönderi olmadı; bütün onayların kaydı eksiksizdir', 'Her gönderide onayı önceden alır; onayı sonradan tamamlanan gönderi yılda bir ikiyi geçmez', 'Onayı çoğunlukla alır; yılda birkaç gönderide onay sonradan tamamlanır', 'Ayda bir kadar onaysız gönderi çıkar; onayı sözlü alır, kaydı yoktur', 'Onay almadan gönderim yapar'],
      ], T),
    ]),
    GRP('g3', 'Raporlama', [
      G('x6', 'Aylık Mikro İhracat Raporu', 'Yapılan mikro ihracatları aylık olarak raporlamak ve yöneticisini bilgilendirmek', [
        ['Zamanlama', 'On iki ayın tamamında raporu istenmeden, ayın ilk haftasında sundu; tek bir ay bile gecikmedi', 'Raporu her ay istenmeden sunar; ilk haftayı geçtiği ay yılda bir ikiyi geçmez', 'Raporu çoğu ay hatırlatılınca sunar', 'Raporlar sık sık haftalarca gecikir veya iki ay birleştirilir', 'Rapor hazırlamaz'],
        ['İçerik', 'Rakamlarında yıl boyunca tek bir hata çıkmadı; rapor eğilimi, nedenini ve öneriyi içerir, yönetim kararlarında kullanılır', 'Rakamlar doğru ve eksiksizdir; önceki ayla karşılaştırma ve kısa yorum içerir', 'Temel rakamları içerir; yorum ve karşılaştırma yoktur, ara sıra rakam düzeltilir', 'Rapor eksik veya hatalıdır; rakamlar finans kayıtlarıyla tutmaz', 'Raporlanacak veriyi tutmaz'],
      ], T),
      G('x7', 'Finans ile Fatura Çalışması', 'Gelen faturaların detaylarını finans ile birlikte çalışmak', [
        ['', 'Fatura detaylarını önceden netleştirir; yıl boyunca finansla tek bir mutabakat farkı veya geri dönen fatura olmadı', 'Fatura detaylarını finansla düzenli çalışır; mutabakat farkı veya geri dönen fatura yılda bir ikiyi geçmez', 'Finans istediğinde bilgi verir; yılda birkaç fatura düzeltilmek üzere geri döner', 'Finansın sorularına geç döner; faturalar sık sık bekler veya geri döner', 'Finansla koordinasyon kurmaz; faturalar çözümsüz kalır'],
      ], T),
      G('x11', 'Aksaklıkların Bildirimi', 'Aksayan durumlarda yöneticisine rapor vererek durumu bildirmek', [
        ['', 'Her aksaklığı büyümeden, çözüm önerisiyle bildirir; yıl boyunca yöneticisinin başkasından öğrendiği tek bir aksaklık olmadı', 'Aksaklığı aynı gün bildirir; yöneticisinin başkasından öğrendiği durum yılda 1–2 kezi geçmez', 'Önemli aksaklığı bildirir; küçük gördüğünü ancak sorulunca söyler', 'Aksaklığı geç, sorun büyüdükten veya müşteri şikâyet ettikten sonra bildirir', 'Aksaklığı gizler veya bildirmez'],
      ], T),
    ]),
  ];

  const G_OTOMASYON = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('o1', 'Uzak Bağlantı Taleplerinin Yönetimi', 'Müşterilerden gelen uzak bağlantı isteklerini planlamak ve gerçekleştirmek', [
        ['Yanıt süresi', 'Yıl boyunca her talebe aynı gün bağlandı; ertesi güne kalan veya müşterinin ikinci kez aradığı tek bir talep olmadı', 'Taleplere aynı gün bağlanır; ertesi güne kalan talep yılda 1–2 kezi geçmez', 'Çoğu talebe ertesi iş günü bağlanır; yoğun dönemde müşteri birkaç gün bekler', 'Talepler sık sık günlerce bekler; müşteri tekrar arar, makine o süre durur', 'Talepler yanıtsız kalır; müşteriye teknisyen gönderilmek zorunda kalınır'],
        ['Uzaktan çözüm', 'Uzaktan çözülebilecek her arızayı uzaktan çözer; yıl boyunca uzaktan çözülebilecekken teknisyen gönderilen tek bir arıza olmadı', 'Yazılım, parametre ve ayar kaynaklı arızaların neredeyse tamamını uzaktan çözer; gereksiz teknisyen gönderimi yılda bir ikiyi geçmez', 'Bilinen arızaları uzaktan çözer; alışılmadık arızada teşhis koyamadan teknisyen gönderir', 'Uzaktan yalnızca basit işleri (parametre, yeniden başlatma) yapar; çoğu bağlantı serviste biter', 'Uzaktan çözüm üretemez; bağlantıları sonuçsuz kapanır'],
      ], T),
      G('o3', 'Garanti / Ücretli Tespiti', 'Uzak bağlantıların garanti kapsamında mı ücretli mi olduğunu tespit etmek', [
        ['', 'Her bağlantıda kapsamı bağlanmadan önce belirleyip müşteriye bildirir; yıl boyunca garanti / ücret konusunda sonradan çıkan tek bir anlaşmazlık olmadı', 'Kapsamı her bağlantıdan önce belirler; sonradan düzeltilen tespit yılda bir ikiyi geçmez', 'Kapsamı çoğunlukla bağlantıdan sonra belirler; yılda birkaç kez müşteriyle ücret anlaşmazlığı çıkar', 'Kapsam tespitini sık sık atlar; ücretli iş garanti gibi yapılır', 'Garanti / ücret ayrımı yapmaz'],
      ], T),
      G('o8', 'Garanti Dışı İşlerin Faturalanması', 'Garanti dışı uzak bağlantı işlemlerinde müşteriye fatura kesilmesini sağlamak', [
        ['', 'Her ücretli işi aynı gün bildirir; yıl sonunda faturasız kalan tek bir ücretli bağlantı yoktur', 'Ücretli işleri aynı hafta bildirir; faturasız kalan bağlantı yılda bir ikiyi geçmez', 'Ücretli işleri ay sonunda toplu bildirir; birkaç bağlantı unutulur', 'Ücretli işler sık sık faturasız kalır; ancak sorulunca bildirir', 'Ücretli işleri bildirmez'],
      ], T),
      G('o9', 'Bağlantı Sonrası Bilgilendirme', 'Uzak bağlantı sonrasında yöneticisine anlık veya günlük bilgi vermek', [
        ['', 'Her bağlantıdan hemen sonra sonucu ve yapılanı bildirir; yıl boyunca yöneticisinin haberi olmadan kapanan tek bir bağlantı olmadı', 'Gün sonunda bütün bağlantıları bildirir; atladığı bağlantı yılda bir ikiyi geçmez', 'Önemli bağlantıları bildirir; rutin olanları ancak sorulunca söyler', 'Ancak sorulunca bilgi verir; çözülemeyen bağlantıyı yöneticisi müşteriden öğrenir', 'Bağlantılar hakkında bilgi vermez'],
      ], T),
    ]),
    GRP('g2', 'Parça Takibi', [
      G('o10', 'Servis Öncesi Parça Bilgisi', 'Servise giden arkadaşlara, gitmeden önce yanlarında bulunması gereken parçalar hakkında bilgi vermek', [
        ['', 'Her servisten önce gereken parça listesini kendiliğinden hazırlayıp verir; yıl boyunca onun listesiyle çıkan hiçbir teknisyen eksik parçayla kalmadı', 'Parça listesini servis çıkışından önce verir; listesindeki eksik yüzünden ikinci gidiş yılda bir ikiyi geçmez', 'Sorulduğunda bilgi verir; yılda birkaç kez eksik veya yanlış parça yüzünden iş yarım kalır', 'Bilgi sık sık gecikir veya eksik kalır; teknisyen sahadan arayıp sormak zorunda kalır', 'Parça bilgisi desteği vermez'],
      ], T),
      G('o11', 'Kablo Tedariki', 'Servise giden personele gerekli kablo tedarikini sağlamak', [
        ['', 'Gereken her kablo servis çıkışından önce hazır ve test edilmiştir; yıl boyunca kablo yüzünden aksayan veya sahada arızalı çıkan tek bir iş olmadı', 'Kabloları bir gün önceden hazırlar ve test eder; eksik veya arızalı kablo yılda bir ikiyi geçmez', 'Kabloları hazırlar; ara sıra son sabaha kalır, test etmeden verir', 'Kablo eksiği veya hatalı kablo yüzünden servis sık sık aksar', 'Kablo tedarikini takip etmez'],
      ], T),
      G('o12', 'Program ve Yazılım Desteği', 'Servise giden personele gerekli program desteğini sağlamak (bilgisayarlara kurulum)', [
        ['', 'Bütün program ve yedekler güncel ve hazırdır, kurulumu önceden yapar; yıl boyunca program eksiği veya yanlış sürüm yüzünden aksayan tek bir servis olmadı', 'Gereken programı ve yedeği servis çıkışından önce kurar; program yüzünden aksayan servis yılda bir ikiyi geçmez', 'İstendiğinde kurar; ara sıra son ana kalır veya eski sürüm verilir', 'Program desteği sık sık gecikir; teknisyen sahada yanlış sürüm veya eksik yedekle kalır', 'Program desteği vermez; yedekler güncel değildir'],
      ], T),
    ]),
    GRP('g3', 'Raporlama', [
      G('o5', 'Bağlantıların Kayıt Altına Alınması', 'Yapılan uzak bağlantıları kayıt altına almak', [
        ['', 'Yıl boyunca yaptığı her bağlantıyı aynı gün, nedeni ve çözümüyle kaydetti; kayıtsız tek bir bağlantı yoktur', 'Bağlantıları aynı hafta, nedeni ve çözümüyle kaydeder; kayıtsız bağlantı yılda birkaçı geçmez', 'Bağlantıların çoğunu kaydeder; neden ve çözüm çoğu kayıtta eksiktir', 'Kayıtların çoğu eksiktir; ay sonunda hatırlayarak toplu girer', 'Kayıt tutmaz'],
      ], T),
      G('o13', 'Aylık Uzak Bağlantı Raporu', 'Yapılan uzak bağlantıların raporunu aylık olarak teknik servis yöneticisine sunmak', [
        ['', 'On iki ayın tamamında raporu istenmeden, arıza analizi ve önerisiyle sundu; tek bir ay bile gecikmedi', 'Raporu her ay istenmeden, arıza dağılımıyla sunar; geciken ay yılda bir ikiyi geçmez', 'Raporu çoğu ay hatırlatılınca sunar; yalnızca bağlantı sayılarını içerir', 'Rapor sık sık haftalarca gecikir veya eksiktir', 'Rapor vermez'],
      ], T),
      G('o6', 'Ar-Ge\'ye Geri Bildirim', 'Uzak bağlantılar sonrası oluşan gereksinimleri yöneticisiyle paylaşarak Ar-Ge\'ye iletilmesini sağlamak', [
        ['Paylaşım sıklığı', 'Tekrarlayan her sorunu ilk tekrarında kendiliğinden iletir; yıl boyunca Ar-Ge\'nin başka kaynaktan öğrendiği tek bir saha sorunu olmadı', 'Tekrarlayan sorunları kendiliğinden, aynı ay içinde iletir; atladığı konu nadirdir', 'Sorunları ancak sorulunca veya toplantıda iletir', 'Sorunları nadiren iletir; aynı arıza sahada defalarca tekrarlar', 'Geri bildirim vermez'],
        ['İçerik', 'Her sorunu veriyle belgeler, çözüm önerir ve sonuçlanana kadar izler; bu yıl ilettiği birden çok konu Ar-Ge tarafından uygulamaya alındı', 'Sorunu makine, sürüm ve tekrar sayısıyla yazılı aktarır; bu yıl en az bir konusu uygulamaya alındı', 'Sorunu sözlü aktarır; hangi makinede kaç kez olduğu belli değildir', 'Aktardığı bilgi yetersizdir; Ar-Ge aynı konuyu yeniden sormak zorunda kalır', 'Bilgi kendisinde kalır'],
      ], T),
    ]),
  ];

  const G_YONETICI = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('n9', 'Servis İstek Formu ve Sözleşme', 'Gelen servis talebine gidilmeden önce servis istek formu ve sözleşmenin gönderilmesini sağlamak', [
        ['', 'Yıl boyunca servis istek formu ve sözleşmesi tamamlanmadan çıkılan tek bir servis olmadı', 'Form ve sözleşme her servisten önce tamamlanır; sözleşmesiz çıkılan servis yılda bir ikiyi geçmez', 'Yılda birkaç servise sözleşmesiz çıkılır; eksik sonradan tamamlanır', 'Ayda bir veya daha sık sözleşmesiz servise çıkılır; bu yüzden ücret anlaşmazlığı yaşanır', 'Sözleşme süreci işlemez; servisler sözleşmesiz yapılır'],
      ], T),
      G('n2', 'Müşteri Taleplerinin Yanıtlanması', 'Firmayı arayan müşterilere yanıt vermek; gelen e-posta ve WhatsApp mesajlarını cevaplamak', [
        ['', 'Yıl boyunca telefon, e-posta ve WhatsApp\'tan gelen tek bir talep bile yanıtsız veya ertesi güne kalmadı', 'Talepler aynı gün yanıtlanır; ertesi güne kalan veya atlanan talep yılda bir ikiyi geçmez', 'Taleplerin çoğu aynı gün yanıtlanır; ayda bir kadar atlanan talep olur, müşteri tekrar arar', 'Talepler sık sık günlerce bekler; müşteri üst yönetimi veya satışı arar', 'Talepleri takip etmez; yanıtsız talepler şikâyete dönüşür'],
      ], T),
      G('n1', 'Servis Planlama ve Takip', 'Kurulum ve servis hizmetlerinin planlanması, yönlendirilmesi ve takibinin yapılması', [
        ['Plan düzeni', 'Planı her gün günceller, acil işi aksatmadan yerleştirir; yıl boyunca plan hatasından çakışan, unutulan veya geciken tek bir servis olmadı', 'Haftalık planı önceden yapar ve duyurur; plan hatasından çakışan veya unutulan servis yılda bir ikiyi geçmez', 'Planı yapar; yoğun dönemde plan günü gününe yapılır, ayda bir kadar çakışma veya unutulan iş olur', 'Plan sık sık son anda değişir; teknisyen işini sabah öğrenir, müşteri randevuları kayar', 'Plan yapmaz; işler arayan müşteriye göre kendiliğinden yürür'],
        ['Verimlilik', 'Yıl boyunca plan kaynaklı tek bir boş gün, boş bekleme veya gereksiz yol olmadı; her teknisyenin günü ve güzergâhı doludur', 'Güzergâh ve iş yükü dengelidir; plan kaynaklı boş gün veya gereksiz yol yılda bir ikiyi geçmez', 'Ayda bir kadar plan kaynaklı boş bekleme veya aynı bölgeye ikinci gidiş olur', 'Boş bekleme ve verimsiz güzergâh sık yaşanır; iş yükü teknisyenler arasında dengesizdir', 'Servisler sürekli gecikir; teknisyenlerin bir kısmı boş beklerken bir kısmı işe yetişemez'],
      ], T),
      G('n4', 'Arızalı Parça ve Tedarikçi Süreci', 'Müşterilerden arızalı gelen parçaların sisteme girişini yaparak tamir için tedarikçiye göndermek', [
        ['Kayıt', 'Her arızalı parçanın nerede olduğu her an sistemden görülür; yıl sonunda kayıtsız veya kayıp tek bir parça yoktur', 'Parçalar geldiği hafta sisteme girilir; kayıtsız veya yeri bilinmeyen parça yılda bir ikiyi geçmez', 'Kayıt vardır ama günü gününe değildir; bazı parçaların yeri sorulunca aranır', 'Kayıtların çoğu eksiktir; parçanın kimden geldiği ve nerede olduğu sık sık bulunamaz', 'Arızalı parça kaydı tutulmaz; parçalar kaybolur'],
        ['Tedarikçi takibi', 'Her tamir ve iade söz verilen sürede sonuçlanır; yıl boyunca tedarikçide unutulan veya süresi aşılan tek bir parça olmadı', 'Tedarikçiyi haftalık takip eder; süresi aşılan tamir yılda bir ikiyi geçmez', 'Tedarikçiyi müşteri sorunca arar; birkaç parça aylarca bekler', 'Parçaların çoğu tedarikçide aylarca bekler; müşteri defalarca arar', 'Takip yapılmaz; tedarikçideki parçalar unutulur'],
      ], T),
      G('n10', 'Harcama Belgelerinin Onayı', 'Servis hizmeti sonrası yapılan harcamaların belgelerini üst yönetime imzalatmak', [
        ['', 'Yıl boyunca bütün harcama belgeleri eksiksiz ve zamanında onaya sunuldu; geri dönen, eksik çıkan veya geciken tek bir belge olmadı', 'Belgeleri kontrol edip aynı hafta onaya sunar; geri dönen veya eksik belge yılda bir ikiyi geçmez', 'Belgeleri sunar; ayda bir kadar belge gecikir veya eksik çıkar', 'Belgeler sık sık kontrol edilmeden, geç veya eksik gelir; teknisyenin ödemesi gecikir', 'Belgeler takip edilmez'],
      ], T),
      G('n3', 'Servis Sonrası Müşteri Onayı', 'Servis uzmanlarının gerçekleştirdiği kurulum veya servis sonrası müşteriyi arayarak onay almak', [
        ['Müşteriyi arama', 'Yıl boyunca istisnasız her kurulum ve servisten sonra müşteriyi aradı; aranmayan tek bir müşteri yoktur', 'Kurulumların tamamından, servislerin neredeyse tamamından sonra aynı hafta arar; aranmayan müşteri yılda birkaçı geçmez', 'Kurulumlardan ve önemli servislerden sonra arar; rutin servislerin çoğu aranmaz', 'Müşteriyi ancak şikâyet gelince arar', 'Servis sonrası arama yapmaz'],
        ['Şikâyet yönetimi', 'Her şikâyeti aynı gün çözüme bağlar ve kaydeder; yıl boyunca tekrarlayan veya üst yönetime taşınan tek bir şikâyet olmadı', 'Şikâyeti aynı gün kaydeder ve sonuçlanana kadar izler; üst yönetime taşınan şikâyet yılda bir ikiyi geçmez', 'Şikâyeti ilgili kişiye iletir; sonucunu her zaman takip etmez, yılda birkaç şikâyet tekrarlar', 'Şikâyetler günlerce bekler; müşteri üst yönetimi arar', 'Şikâyetler sahipsiz kalır'],
      ], T),
      G('n8', 'Yönetime Destek ve Vekâlet', 'Yönetimsel planlama konusunda bölüm müdürüne destek olmak ve gerektiğinde vekâlet etmek', [
        ['Vekâlet', 'Müdürün yokluğunda bölüm hiçbir fark hissedilmeden yürür; yıl boyunca vekâlet döneminden kalan tek bir sorun veya bekleyen karar olmadı', 'Vekâleti tek başına yürütür; müdürü yalnızca yetkisini aşan konuda arar, bekleyen karar bırakmaz', 'Vekâlette rutin işleri yürütür; önemli kararlar müdürün dönüşünü bekler', 'Vekâlette sık sık müdürü arar; işler ve kararlar birikir', 'Vekâlet edemez; müdür izindeyken de bölümü kendisi yürütmek zorunda kalır'],
        ['Karar ve sorun çözme', 'Her sorunu büyümeden kendi kararıyla çözer; yıl boyunca müdüre taşımak zorunda kaldığı veya kararı düzeltilen tek bir konu olmadı', 'Sorunların çoğunu kendi kararıyla çözer; müdüre yalnızca maliyet ve yetki gerektiren konuyu getirir', 'Sorunu çözüm önerisiyle getirir ama kararı müdüre bırakır', 'Sorunu olduğu gibi müdüre getirir; öneri sunmaz, kararı erteler', 'Sorunları müdüre bırakır; planlamaya destek olmaz'],
      ], T),
      G('n5', 'Teknisyenlerin Parça Temini', 'Teknik servis uzmanlarının ihtiyaç duyduğu parçaların fabrikadan teminini sağlamak', [
        ['Temin zamanı', 'Yıl boyunca her parça servis çıkışından önce hazırdı; parçası gecikmiş tek bir servis olmadı', 'Parçalar servis çıkışından önce hazırdır; parçası geciken servis yılda bir ikiyi geçmez', 'Ayda bir kadar parça geç gelir; teknisyen parçayı bekler veya parça sonradan kargoyla gönderilir', 'Parça temini sık sık gecikir; teknisyen eksik parçayla yola çıkar', 'Parça teminini takip etmez; teknisyen parçasını kendisi arar'],
        ['Servise etkisi', 'Yıl boyunca parça yüzünden ertelenen veya ikinci kez gidilen tek bir servis olmadı', 'Parça yüzünden ertelenen veya ikinci kez gidilen servis yılda bir ikiyi geçmez', 'Yılda birkaç servis parça yüzünden ertelenir veya ikinci kez gidilir', 'Ayda bir veya daha sık servis parça yüzünden ertelenir; müşterinin makinesi bu yüzden bekler', 'Servisler parça yüzünden sürekli aksar'],
      ], T),
    ]),
    GRP('g2', 'Raporlama', [
      G('n11', 'Bölüm Müdürüne Raporlama', 'Sorumlu olduğu konularda bölüm müdürüne rapor vermek', [
        ['', 'Her raporu istenmeden, zamanında, yorumu ve önerisiyle sunar; yıl boyunca hatırlatılan, geciken veya rakamı düzeltilen tek bir raporu olmadı', 'Raporlarını istenmeden ve zamanında sunar; hatırlatılan veya düzeltilen rapor yılda bir ikiyi geçmez', 'Raporu istendiğinde hazırlar; rakamlar doğrudur ama yorum ve öneri içermez', 'Raporlar sık sık gecikir veya rakamları düzeltilmek zorunda kalır', 'Rapor vermez; müdür bilgiyi kendisi toplar'],
      ], T),
      G('n7', 'Servis Kayıtları ve ERP Girişi', 'Gerçekleştirilen servis hizmetlerini raporlamak ve ERP sistemine girişini zamanında yapmak', [
        ['', 'Sistem verisi her an günceldir; yıl boyunca ERP\'ye geç, eksik veya hatalı girilen tek bir servis kaydı olmadı', 'Kayıtlar aynı hafta içinde girilir; geç veya hatalı kayıt yılda birkaçı geçmez', 'Kayıtlar girilir; yoğun dönemde iki üç haftalık kayıt birikir', 'Kayıtlar sürekli gecikmeli veya eksiktir; ERP verisine güvenilerek rapor alınamaz', 'Kayıt tutulmaz'],
      ], T),
      G('n12', 'Kayıt ve Dosyalama', 'Faaliyetleriyle ilgili gerekli kayıtları tutmak ve herkesin ulaşabileceği şekilde dosyalamak', [
        ['', 'Bütün kayıtlar güncel ve düzenlidir, herkes aradığını ona sormadan bulur; yıl boyunca bulunamayan tek bir belge olmadı', 'Kayıtları ortak alanda düzenli dosyalar; bulunamayan belge yılda bir ikiyi geçmez', 'Kayıt tutar; dosyalama dağınıktır, belgeyi bulmak için ona sormak gerekir', 'Kayıtlar eksiktir veya yalnızca kendi bilgisayarındadır; o yokken belgeye ulaşılamaz', 'Kayıt tutmaz'],
      ], T),
    ]),
    GRP('g3', 'Diğer Görevler', [
      G('n13', 'Yurt Dışı Seyahat Formu ve Bilet Talebi', 'Yurt dışı servislerde seyahat formunu doldurmak ve ilgili sorumluya ileterek bilet talebinde bulunmak', [
        ['', 'Formu servis kesinleşir kesinleşmez eksiksiz doldurup iletir; yıl boyunca geç veya eksik iletilen tek bir form olmadı', 'Formu servis kesinleştiği hafta eksiksiz iletir; geç veya eksik form yılda bir ikiyi geçmez', 'Formu doldurur; ara sıra son güne kalır, bilet pahalıya alınır', 'Form sık sık geç veya eksik iletilir; bilet son anda alınır, seyahat tarihi kayar', 'Formu doldurmaz veya takip etmez'],
      ], T),
      G('n6', 'Yurt Dışı Seyahat Planlaması', 'Yurt dışı gidişlerinde seyahat işlemlerini (bilet, otel vb.) planlamak', [
        ['', 'Her seyahati önceden ve en uygun maliyetle planlar; yıl boyunca son dakikaya kalan, aksayan veya gereksiz masrafa yol açan tek bir seyahat olmadı', 'Seyahatleri en az bir hafta önceden planlar; son dakikaya kalan seyahat yılda bir ikiyi geçmez', 'Planlar; yılda birkaç seyahat son dakikaya kalır veya otel, vize, transfer gibi bir kalem unutulur', 'Planlama sık sık son dakikaya kalır; gereksiz masraf çıkar, teknisyen sahada sorun yaşar', 'Seyahat planlaması kontrolsüzdür; teknisyen işini kendisi ayarlar'],
      ], T),
      G('n14', 'Görev Belgeleri', 'Şehir dışı ve yurt dışı görevlerinde servis uzmanlarının görev belgelerinin doldurulmasını sağlamak', [
        ['', 'Yıl boyunca her görevde belge çıkıştan önce eksiksiz hazırdı; belgesiz veya sonradan tamamlanan tek bir görev olmadı', 'Belgeler çıkıştan önce doldurulur; sonradan tamamlanan belge yılda bir ikiyi geçmez', 'Belgeler doldurulur; ayda bir kadar belge sonradan tamamlanır', 'Belgeler sık sık eksik kalır veya görevden sonra toplu doldurulur', 'Görev belgeleri takip edilmez'],
      ], T),
    ]),
  ];

  const G_MUDUR = () => [
    GRP('g1', 'Ana Görev ve Sorumluluklar', [
      G('d1', 'Bölüm Hedefleri ve Sonuçlar', 'Bölümün hizmet, gelir ve maliyet hedeflerine ulaşılmasını sağlamak', [
        ['Hedefe ulaşma', 'Hizmet, gelir ve maliyet hedeflerinin tamamını aştı; tek bir hedefte bile geride kalmadı', 'Hedeflerin tamamına ulaştı; hiçbirinde geride kalmadı', 'Hedeflerin çoğuna ulaştı; bir hedefte belirgin biçimde geride kaldı', 'Hedeflerin yarısından azına ulaştı', 'Hedef belirlemez veya takip etmez'],
        ['Ölçme ve düzeltme', 'Her sonucu aylık ölçer ve paylaşır; yıl boyunca gördüğü her sapmayı aynı dönem içinde düzeltti, göstergelerin tamamı geçen yıla göre iyileşti', 'Sonuçları aylık ölçer; sapmayı aynı çeyrek içinde düzeltir, göstergelerin çoğu geçen yıla göre iyileşti', 'Sonuçları çeyrek veya dönem sonunda değerlendirir; sapmayı geç fark eder', 'Sonuçları yıl sonunda görür; düzeltici adımlar gecikir', 'Sonuçları ölçmez'],
      ], T),
      G('d2', 'Müşteri Memnuniyeti ve Şikâyet Yönetimi', 'Müşteri memnuniyetini izlemek ve şikâyetleri kalıcı biçimde çözmek', [
        ['Memnuniyet takibi', 'Memnuniyeti her servis sonrası ölçer; her olumsuz dönüş için aksiyon alınmıştır ve memnuniyet geçen yıla göre yükselmiştir', 'Anket sonuçlarını her ay inceler; olumsuz dönüşlerin çoğu için aksiyon alınmıştır', 'Anket sonuçlarına ara sıra bakar; yalnızca şikâyet geldikçe ilgilenir', 'Memnuniyeti izlemez; durumu şikâyetlerden öğrenir', 'Şikâyetlerle ilgilenmez'],
        ['Şikâyet çözümü', 'Her şikâyetin kök nedenini ortadan kaldırır; yıl boyunca aynı nedenle tekrarlayan veya üst yönetime taşınan tek bir şikâyet olmadı', 'Şikâyeti hızlı ve müşteriyi tatmin ederek çözer; aynı nedenle tekrarlayan şikâyet yılda bir ikiyi geçmez', 'Şikâyeti çözer; kök nedene inmez, benzeri yılda birkaç kez tekrarlar', 'Çözüm gecikir; şikâyetler tekrarlar ve üst yönetime taşınır', 'Şikâyetler çözümsüz kalır'],
      ], T),
      G('d3', 'Süreç Geliştirme', 'Bölümün süreçlerini, araçlarını ve yöntemlerini geliştirmek', [
        ['İyileştirme sıklığı', 'Bu yıl birden çok iyileştirmeyi hayata geçirdi ve hepsi kalıcı oldu; bölümün çalışma biçimi başka bölümlere örnek gösteriliyor', 'Bu yıl en az bir belirgin iyileştirmeyi hayata geçirdi ve kalıcı oldu', 'Yalnızca sorun çıktıkça süreçleri günceller', 'Mevcut düzeni sürdürür; bu yıl hayata geçen bir iyileştirme yok', 'İyileştirme yapmaz; aksayan süreçler olduğu gibi kalır'],
        ['Etki', 'Yaptığı her iyileştirmenin kazancı rakamla gösterilebilir (süre, maliyet, tekrar servis); kazanç bölüm hedeflerinin üzerindedir', 'İyileştirmelerin kazancı ölçülmüştür ve ekibin işini belirgin biçimde kolaylaştırmıştır', 'İyileştirme işe yarar ama etkisi ölçülmemiştir veya sınırlıdır', 'Yapılanlar kalıcı olmaz; kısa sürede eski düzene dönülür', 'Yapılan değişiklikler işleri zorlaştırır veya hiç değişiklik yoktur'],
      ], T),
      G('d4', 'Bölümler Arası Koordinasyon', 'Satış, üretim, Ar-Ge, finans ve diğer bölümlerle iş birliğini etkin yürütmek', [
        ['İş birliği', 'Bütün bölümlerle düzenli ve güçlü iş birliği kurar; yıl boyunca başka bir bölümle üst yönetime taşınan tek bir anlaşmazlık olmadı', 'Bölümlerle uyumlu çalışır; üst yönetime taşınan anlaşmazlık yılda bir ikiyi geçmez', 'Gerektiğinde koordinasyon sağlar; düzenli bir iletişim yoktur, yılda birkaç kez kopukluk yaşanır', 'Koordinasyonda sık sık kopukluk olur; işler bölümler arasında bekler', 'Diğer bölümlerle iş birliği kuramaz'],
        ['Ortak sorunlar', 'Her ortak sorunda çözümün sahibi olur ve sonuçlandırır; yıl boyunca bölümler arasında sahipsiz kalan tek bir konu bırakmadı', 'Ortak sorunların çoğunda çözümü kendisi başlatır ve sonuçlandırır', 'Kendi payına düşeni yapar; ortak kısmı diğer bölümden bekler', 'Sorunu diğer bölüme bırakır; sonucu takip etmez', 'Bölümler arasında sorun çıkarır'],
      ], T),
    ]),
    GRP('g2', 'Raporlama', [
      G('d5', 'Üst Yönetime Raporlama', 'Bölümün durumunu üst yönetime düzenli, doğru ve şeffaf biçimde raporlamak', [
        ['Zamanlama', 'Her raporu istenmeden, belirlenen günde sunar; yıl boyunca geciken veya hatırlatılan tek bir rapor olmadı', 'Raporlarını belirlenen günde sunar; geciken veya hatırlatılan rapor yılda bir ikiyi geçmez', 'Raporu çoğunlukla hatırlatılınca sunar', 'Raporlar sık sık haftalarca gecikir', 'Rapor vermez'],
        ['İçerik', 'Raporları eksiksiz veriye dayalı ve tam şeffaftır, olumsuzu da açıkça yazar, öneri içerir; yıl boyunca rakamı düzeltilen tek bir rapor olmadı', 'Rakamlar doğru ve eksiksizdir, olumsuzu da yazar; rakamı düzeltilen rapor yılda bir ikiyi geçmez', 'Temel rakamları içerir; yorum, neden ve öneri eksiktir', 'Eksik veya hatalıdır; rakamlar sık sık düzeltilir', 'Durumu olduğundan farklı gösterir'],
      ], T),
    ]),
  ];

  /* ---------- "Yöneticimi Değerlendir" formu (İK formu değildir; düz ortalama ile puanlanır) ----------
     Çalışanın gözünden yazılmıştır. A: yıl boyunca tek bir istisna yaşamadım · B: yılda bir iki kez · C: ara sıra / ayda bir kadar · D: sık sık · E: sürekli. */
  const FORM_UP = () => ({
    id: 'up', name: 'Yöneticimi Değerlendir', kind: 'up', kanaatMax: 0, sections: [{
      id: 'up', title: 'Yönetici Değerlendirmesi', weight: 100, items: [
        Q('u1', 'Adil Davranma', 'Yöneticiniz ekipteki herkese adil ve eşit davranıyor mu?', 1, [
          ['İş ve imkân dağılımı', 'İş, izin ve imkânı herkese tam eşit dağıtır; yıl boyunca bu konuda tek bir haksızlık görmedim, duymadım', 'Dağılım dengelidir; yılda bir iki kez haksızlık olduğunu düşündüm, konuşunca düzeltti', 'Dağılım genelde dengelidir; zor iş, şehir dışı veya izin konusunda ara sıra aynı kişiler öne geçer', 'Bazı kişilere belirgin ayrıcalık tanır; iyi işler ve izinler çoğunlukla aynı kişilere gider', 'Açıkça kayırmacılık yapar; bunu konuşmak da sonuç vermez'],
          ['Hata karşısında tutum', 'Hata kimden gelirse gelsin aynı tepkiyi verir; yıl boyunca kimseye farklı davrandığına bir kez bile tanık olmadım', 'Kişiye göre fark gözetmez; tepkisinin kişiye göre değiştiğini yılda bir iki kez gördüm', 'Çoğunlukla adildir; ara sıra aynı hataya kimine sert, kimine yumuşak tepki verir', 'Tepkisi kişiye göre sık sık değişir; yakın olduğu kişilerin hatasını görmez', 'Aynı hatada kimini cezalandırır, kimini görmezden gelir'],
        ], T),
        Q('u2', 'İletişim ve Ulaşılabilirlik', 'İhtiyaç duyduğunuzda yöneticinize ulaşabiliyor, sizi dinlediğini hissediyor musunuz?', 1, [
          ['Ulaşılabilirlik', 'Aradığım her seferde ulaştım veya kısa sürede geri döndü; yıl boyunca yanıtsız kalan tek bir aramam veya mesajım olmadı', 'Aynı gün içinde mutlaka döner; ulaşamadığım durum yılda bir ikiyi geçmez', 'Çoğunlukla aynı gün döner; ara sıra ikinci kez aramam veya ertesi günü beklemem gerekir', 'Ulaşmak çoğu zaman zordur; sahada beklerken birkaç kez aramam gerekir', 'Ulaşamam, geri dönmez; işimi kendi başıma çözmek zorunda kalırım'],
          ['Dinleme', 'Her zaman sözümü kesmeden dinler, görüşümü dikkate alır ve sonucunu bana bildirir; dinlenmediğimi hissettiğim tek bir an olmadı', 'Dinler ve görüşümü dikkate alır; sonucunu bildirmediği durum nadirdir', 'Dinler; ama görüşümün dikkate alınıp alınmadığını çoğu zaman öğrenemem', 'Sözümü keser veya dinlemeden karar verir', 'Görüşümü hiç sormaz; söylediğimde tepki gösterir'],
        ], T),
        Q('u3', 'Destek ve Sorun Çözme', 'Sahada veya işinizde sorun yaşadığınızda yöneticiniz destek oluyor mu?', 1, [
          ['Destek', 'Yıl boyunca yaşadığım her sorunda, müşteri ve üst yönetim karşısında bile, arkamda durdu; yalnız kaldığım tek bir an olmadı', 'Sorunlarımda arkamda durur; yalnız kaldığımı hissettiğim durum yılda bir ikiyi geçmez', 'İstediğimde destek olur; ben söylemeden fark etmez', 'Desteği geç gelir veya yetersiz kalır; müşteri karşısında beni yalnız bıraktığı olur', 'Sorunlarımla yalnız bırakır; sorun çıkınca suçu bana yükler'],
          ['Çözüm', 'İlettiğim her sorunu hızlı ve kalıcı çözdü; yıl boyunca çözümsüz kalan veya yeniden gündeme gelen tek bir konum olmadı', 'İlettiğim sorunların neredeyse hepsini çözer; çözümsüz kalan konu yılda bir ikiyi geçmez', 'Sorunu çözer veya yol gösterir; bazı konuları birkaç kez hatırlatmam gerekir', 'Sorunu erteler; aynı konuyu defalarca iletirim', 'Sorunu görmezden gelir; iletmenin bir yararı olmaz'],
        ], T),
        Q('u4', 'İş Dağılımı ve Planlama', 'İşleri dengeli dağıtıp planı zamanında ve açık biçimde paylaşıyor mu?', 1, [
          ['İş dağılımı', 'İş yükünü herkese tam dengeli dağıtır; yıl boyunca kimsenin sürekli fazla veya az yüklendiğini görmedim', 'İş yükü dengelidir; dengesizlik olduğunda (yılda bir iki kez) söyleyince düzeltir', 'Genelde dengelidir; yoğun dönemde yük birkaç kişide toplanır', 'İş yükü belirgin biçimde dengesizdir; bazıları sürekli yoldayken bazıları boştadır', 'Zor ve uzak işler hep aynı kişilere yüklenir'],
          ['Planın paylaşımı', 'Planı her zaman önceden ve net bildirir; yıl boyunca işimi son anda öğrendiğim tek bir gün olmadı', 'Planı en az bir gün önceden bildirir; işimi son anda öğrendiğim gün yılda bir ikiyi geçmez', 'Planı bildirir; ayda bir kadar işimi sabah öğrenirim veya plan son anda değişir', 'Plan sık sık değişir veya geç bildirilir; işimi çoğu zaman sabah öğrenirim', 'Plan yoktur; nereye gideceğimi yola çıkarken öğrenirim'],
        ], T),
        Q('u5', 'Geri Bildirim ve Takdir', 'Yaptığınız iş hakkında yapıcı geri bildirim veriyor, başarınızı takdir ediyor mu?', 1, [
          ['Geri bildirim', 'Her işimden sonra açık ve yapıcı geri bildirim verir; kırıcı olduğu veya beni geri bildirimsiz bıraktığı tek bir durum olmadı', 'Önemli işlerimden sonra açık ve yapıcı geri bildirim verir; kırıcı olduğunu görmedim', 'Ara sıra geri bildirim verir; çoğu işimin nasıl bulunduğunu bilmem', 'Yalnızca hata olduğunda konuşur; iyi yaptığım iş hakkında bir şey duymam', 'Geri bildirim vermez veya başkalarının önünde kırıcı konuşur'],
          ['Takdir', 'İyi yapılan her işi mutlaka ve herkesin önünde takdir eder; emeğimin görülmediğini hissettiğim tek bir an olmadı', 'İyi işi çoğunlukla takdir eder; ekibin veya üst yönetimin önünde adımı anar', 'Ara sıra, baş başayken takdir eder', 'Nadiren takdir eder; iyi iş olağan sayılır', 'Emeği görmezden gelir veya başarıyı kendine mal eder'],
        ], T),
        Q('u6', 'Gelişimime Katkı', 'Yöneticiniz kendinizi geliştirmeniz için bilgi, eğitim ve fırsat sağlıyor mu?', 1, [
          ['Bilgi paylaşımı', 'Bildiği her şeyi kendiliğinden, sabırla öğretir; yıl boyunca sorduğum hiçbir soruyu yanıtsız bırakmadı, ondan öğrendiklerimle belirgin biçimde geliştim', 'Sorduğumda zaman ayırıp ayrıntılı anlatır; ara sıra kendiliğinden de öğretir', 'Sorduğumda kısaca yanıtlar; ayrıntı için ısrar etmem gerekir', 'Bilgi paylaşmaya isteksizdir; "sonra bakarız" der, konu kapanır', 'Bilgiyi saklar; sorduğumda tersler'],
          ['Eğitim ve fırsat', 'Gelişimim için kendiliğinden eğitim ve yeni görev fırsatı yaratır; bu yıl onun sayesinde yeni bir yetkinlik kazandım', 'Eğitim talebimi destekler; bu yıl en az bir eğitim veya yeni bir işte çalışma fırsatı verdi', 'İstediğimde yardımcı olur; kendiliğinden bir fırsat sunmaz', 'Gelişimimle ilgilenmez; hep aynı işi yaparım', 'Gelişimimi engeller; eğitim ve yeni görev taleplerimi geri çevirir'],
        ], T),
        Q('u7', 'Karar Verme ve Tutarlılık', 'Kararlarını zamanında veriyor ve söyledikleriyle tutarlı davranıyor mu?', 1, [
          ['Karar hızı', 'Her kararını hızlı ve net verir; yıl boyunca kararını beklediğim için duran tek bir işim olmadı', 'Kararını aynı gün verir; kararını beklediğim için duran işim yılda bir ikiyi geçmez', 'Çoğunlukla zamanında karar verir; ara sıra kararı günlerce beklerim', 'Sık sık kararsız kalır; müşteri karşısında yanıt veremeden beklerim', 'Karar vermez, işi bekletir; kararı ben vermek zorunda kalırım'],
          ['Tutarlılık', 'Sözü ile yaptığı her zaman aynıdır; yıl boyunca tutmadığı tek bir sözüne veya sebepsiz değişen tek bir kararına tanık olmadım', 'Sözünde durur; tutamadığı söz yılda bir ikiyi geçmez ve nedenini açıklar', 'Çoğunlukla tutarlıdır; ara sıra verdiği sözü unutur veya kararını değiştirir', 'Sık sık fikir değiştirir; bugün söylediği yarın geçerli olmaz', 'Söylediği ile yaptığı çelişir; sözüne güvenilmez'],
        ], T),
        Q('u8', 'Güven ve Örnek Olma', 'Yöneticinize güveniyor ve onu çalışma biçimiyle örnek alıyor musunuz?', 1, [
          ['Güven', 'Her konuyu, hatamı bile, çekinmeden kendisiyle paylaşırım; söylediğim hiçbir şey bana karşı kullanılmadı', 'Çoğu konuyu, hatalarım dâhil, rahatça paylaşırım', 'Yalnızca işle ilgili konuları paylaşırım; hatamı söylemeden önce düşünürüm', 'Sorun yaşadığımda veya hata yaptığımda söylemeye çekinirim', 'Kendisine güvenmiyorum; söylediklerim bana karşı kullanıldı'],
          ['Örnek olma', 'Bilgisi, disiplini ve davranışıyla her yönden örnek aldığım kişidir; "böyle yapmamalıydı" dediğim tek bir davranışını görmedim', 'Çoğu yönüyle örnektir; ekibinden istediğini kendisi de yapar', 'Bazı yönleriyle örnektir; bazı konularda ekibinden istediğini kendisi yapmaz', 'Örnek alınacak yönü azdır; kendi uymadığı kuralı bizden ister', 'Örnek alınacak bir tutumu yoktur'],
        ], T),
        // Çalışanın gözünden yöneticinin çalışma disiplini
        Q('u9', 'Çalışma Disiplini', 'Yöneticiniz mesaiye, yaptığı plana ve işinin başında olmaya ne kadar özen gösteriyor?', 1, [
          ['Mesaiye uyum', 'İşe her gün zamanında gelir, mesai bitmeden çıkmaz; yıl boyunca geç geldiğine veya erken çıktığına bir kez bile tanık olmadım', 'Geç gelmesi veya erken çıkması çok nadirdir (yılda 1–2 kez)', 'Ara sıra geç gelir veya erken çıkar (ayda bir kadar)', 'Sık sık geç gelir veya erken çıkar (ayda birkaç kez)', 'Mesai saatlerine uymaz; çoğu gün geç gelir veya erken çıkar'],
          ['İşinin başında olma', 'Mesai içinde her zaman işinin başındadır; ihtiyaç duyduğumda yerinde bulamadığım veya özel işiyle meşgul gördüğüm tek bir an olmadı', 'Çoğunlukla işinin başındadır; yerinde bulamadığım çok nadirdir', 'Ara sıra yerinde bulamam veya özel işiyle meşguldür', 'Sık sık yerinde yoktur veya iş dışı konularla ilgilenir', 'Çoğu zaman nerede olduğunu bilmeyiz'],
          ['Plana sadakat (anlık işler)', 'Yaptığı plana kendisi de uyar; yıl boyunca kendi anlık işi veya son dakika kararı yüzünden planımın değiştiği tek bir gün olmadı', 'Planımı kendi anlık işi yüzünden değiştirmesi çok nadirdir (yılda 1–2 kez)', 'Ara sıra kendi anlık işi yüzünden planım değişir (ayda bir kadar)', 'Kendi anlık işleri yüzünden planım sık sık değişir (ayda birkaç kez)', 'Plan onun günlük işlerine göre sürekli değişir; ertesi gün ne yapacağımı bilemem'],
        ], T),
      ]
    }]
  });

  /* ---------- "Otomasyon Sorumlusunu Değerlendir" formu (kısa; teknisyen, müşteri temsilcisi ve yedek parça / mikro ihracat doldurur) ----------
     Otomasyon sorumlusu sahaya uzak bağlantıyla destek verir, servisteki makineye program yükler, yedek parça stok kodunu verir ve
     parçanın garantiye girip girmediğini yöneticiyle görüşerek belirler. Sorular bu hizmetleri alan kişinin gözünden yazılmıştır;
     ifadeler ofisteki kişinin de (sonucu müşteriden / sahadan duyan) yanıtlayabileceği biçimdedir.
     Düzeyler "Yöneticimi Değerlendir" formundaki gibidir. Soru kimlikleri (o1…) ve madde kimlikleri sabittir.
     intro: formun başında görünen açıklama.  notes: formun sonundaki yazılı görüş kutuları [anahtar, başlık, ipucu, satır]. */
  const FORM_UP_OTO = () => ({
    id: 'upoto', name: 'Otomasyon Sorumlusunu Değerlendir', kind: 'up', kanaatMax: 0,
    intro: 'Otomasyon sorumlusundan aldığınız desteği değerlendirin: uzak bağlantı, program yükleme, yedek parça stok kodu ve garanti kararı. Doğrudan yaşamadığınız bir konuda, işinize yansıyan sonuca göre seçin.',
    notes: [['guclu', 'En çok işime yarayan yönü', '', 3], ['oneri', 'Değiştirmesini istediğim şey', 'Mümkünse yaşadığınız bir örnekle yazın.', 3]],
    sections: [{
      id: 'upoto', title: 'Otomasyon Sorumlusu Değerlendirmesi', weight: 100, items: [
        Q('o1', 'Ulaşılabilirlik ve Söz Tutma', 'Aradığınızda ulaşabiliyor, verdiği saate uyuyor mu?', 1, [
          ['Telefona ve mesaja dönüş', 'Aradığım her seferde açtı veya dakikalar içinde geri döndü; yıl boyunca yanıtsız kalan tek bir aramam veya mesajım olmadı', 'Açamazsa aynı saat içinde geri döner; ulaşamadığım durum yılda bir ikiyi geçmez', 'Çoğunlukla aynı gün döner; ara sıra ikinci kez aramam veya beklemem gerekir', 'Ulaşmak çoğu zaman zordur; aynı iş için birkaç kez ararım, müşteri bekler', 'Ulaşamam, geri dönmez; işi onsuz çözmek veya ertesi güne bırakmak zorunda kalırım'],
          ['Verdiği saate (randevuya) uyma', 'Bağlantı veya geri dönüş için verdiği saate her seferinde uydu; yıl boyunca onu beklediğim tek bir randevu olmadı', 'Verdiği saate uyar; gecikeceği zaman (yılda bir iki kez) önceden haber verir', 'Çoğunlukla uyar; ara sıra gecikir, geciktiğini ancak ben arayınca öğrenirim', 'Verdiği saat sık sık kayar; müşteri de ben de boşuna bekleriz', 'Verdiği saate güvenilmez; söz verir, unutur'],
        ], T),
        Q('o2', 'Uzak Bağlantı ve Program Desteği', 'Uzaktan verdiği destek ve yüklediği program işi ilk seferde çözüyor mu?', 1, [
          ['Uzak bağlantıyla sorun çözme', 'Bağlandığı her arızayı aynı bağlantıda ve kalıcı olarak çözdü; yıl boyunca aynı arıza için ikinci kez bağlanması gereken tek bir iş görmedim', 'Bağlandığı arızaların neredeyse hepsini aynı gün çözer; çözemediğinde (yılda bir iki kez) nedenini ve sıradaki adımı söyler', 'Çoğu arızayı çözer; ara sıra ikinci bağlantı gerekir veya iş ertesi güne kalır', 'Bağlantı çoğu zaman sonuç vermez; aynı arıza için tekrar tekrar aranır', 'Bağlanmaz veya bağlansa da çözmez; arıza onun desteği olmadan çözülmek zorunda kalır'],
          ['Program yükleme', 'Yüklediği her program ilk seferde, doğru sürüm ve ayarlarla çalıştı; yıl boyunca yanlış veya eksik program yüzünden uzayan tek bir iş görmedim', 'Yüklediği program doğru çalışır; düzeltme gereken durum yılda bir ikiyi geçmez ve hemen düzeltir', 'Program çoğunlukla çalışır; ara sıra yanlış sürüm veya eksik ayar yüzünden yeniden yükleme gerekir', 'Yüklediği program sık sık sorun çıkarır; aynı makineye defalarca yükleme yapılır', 'Yanlış program yüzünden makinenin durduğu, işin günlerce uzadığı çok olur'],
        ], T),
        Q('o3', 'Stok Kodu ve Garanti Kararı', 'Verdiği yedek parça kodu doğru, garanti kararı zamanında ve tutarlı mı?', 1, [
          ['Doğru stok kodu', 'Verdiği her stok kodu doğru çıktı; yıl boyunca onun kodu yüzünden yanlış parça gelen veya giden tek bir iş olmadı', 'Kodları doğrudur; yanlış çıkan kod yılda bir ikiyi geçmez, fark edince kendisi düzeltir', 'Çoğunlukla doğrudur; ara sıra yanlış veya eksik kod yüzünden parça yeniden istenir', 'Yanlış kod sık sık çıkar; verdiği kodu ayrıca kontrol etmek zorunda kalırım', 'Verdiği koda güvenilmez; yanlış parça yüzünden işin tekrarlanması olağandır'],
          ['Garanti kararı', 'Parçanın garantiye girip girmediğini her seferinde aynı gün ve gerekçesiyle bildirdi; yıl boyunca müşteriye yanıt veremeden beklediğim veya sonradan değişen tek bir karar olmadı', 'Kararı aynı gün, gerekçesiyle bildirir; geciken veya değişen karar yılda bir ikiyi geçmez', 'Kararı bildirir; ara sıra günlerce beklerim veya gerekçesini öğrenemem', 'Karar sık sık gecikir veya benzer durumda farklı karar çıkar; müşteriye ne diyeceğimi bilemem', 'Karar için defalarca aramam gerekir; verilen karar sonradan değişir, müşteri karşısında zor durumda kalırım'],
        ], T),
        Q('o4', 'Adil ve Yardımsever Tutum', 'Kim ararsa arasın aynı özenle ve yardım etme isteğiyle yaklaşıyor mu?', 1, [
          ['Adil davranma', 'Kim ararsa arasın aynı hız ve özenle ilgilenir; yıl boyunca birine öncelik tanıdığını veya birini beklettiğini ne gördüm ne duydum', 'Herkese eşit davranır; kişiye göre fark gördüğüm durum yılda bir ikiyi geçmez', 'Genelde eşittir; yoğun günlerde bazı kişilerin işi öne geçer', 'Yakın olduğu kişilerin işine belirgin biçimde öncelik verir; diğerleri bekler', 'Açıkça ayrım yapar; kimine hemen döner, kimini günlerce bekletir'],
          ['Yardımseverlik ve üslup', 'Her soruma sabırla ve küçümsemeden yardım eder; yıl boyunca onu aramaya çekindiğim tek bir an olmadı', 'Yardım etmeye isteklidir; sabırsız veya kırıcı olduğu durum yılda bir ikiyi geçmez', 'Yardım eder; yoğun olduğunda kısa keser veya sabırsızlanır', 'Yardım isterken çekinirim; sık sık azarlar veya “bunu da mı bilmiyorsun” der gibi davranır', 'Yardım etmek istemez; onu aramamak için işi kendi başıma çözmeye çalışırım'],
        ], T),
        Q('o5', 'Bilgi Paylaşımı', 'Sorunu çözerken nedenini ve çözümünü size de öğretiyor mu?', 1, [
          ['', 'Her destekte sorunun nedenini ve çözümünü anlatır; bu yıl ondan öğrendiklerimle artık kendi başıma çözdüğüm işler var', 'Sorduğumda ayrıntısıyla anlatır; çoğu zaman kendiliğinden de açıklar', 'Sorunu çözer; nedenini ancak sorarsam kısaca söyler', 'Anlatmaya isteksizdir; “ben hallettim” der, ne yaptığını öğrenemem', 'Bilgiyi saklar; aynı konuda her seferinde onu aramak zorunda kalırım'],
        ], T),
      ]
    }]
  });

  /* ---------- "Bölüm Müdürünü Değerlendir" formu (kısa; bölümdeki herkes doldurur) ----------
     Az soru, her biri bir yönetim zaafını yakalamak için: kayırma, dinlememe, sözünü tutmama, kararsızlık, ekibini yalnız bırakma,
     işten kopukluk, emeği görmeme, ihtiyaçlarla ilgilenmeme. Sahadaki, ofisteki ve yöneticilik yapan herkesin yanıtlayabileceği
     biçimde yazılmıştır. Her soru tek maddelidir (sekiz seçim). Yanıtları bölüm müdürü görür; soru kimlikleri (b1…) sabittir. */
  const FORM_UP_MUD = () => ({
    id: 'upmud', name: 'Bölüm Müdürünü Değerlendir', kind: 'up', kanaatMax: 0,
    intro: 'Bu kısa form, bölüm müdürünün çalışanların gözünden nasıl göründüğünü anlamak içindir. Yanıtlarınızı bölüm müdürü adınızla birlikte görür; amaç eksik kalan yönü bulmaktır, bu yüzden çekinmeden, olduğu gibi yanıtlayın.',
    notes: [['guclu', 'Bölüm müdürünün en güçlü bulduğum yönü', '', 3], ['oneri', 'Değiştirmesini en çok istediğim şey', 'Tek bir şey yazacak olsanız ne olurdu? Mümkünse yaşadığınız bir örnekle yazın.', 4]],
    sections: [{
      id: 'upmud', title: 'Bölüm Müdürü Değerlendirmesi', weight: 100, items: [
        Q('b1', 'Adalet', 'İş, izin, imkân, takdir ve uyarıda herkese eşit davranıyor mu?', 1, [
          ['', 'Herkese tam eşit davranır; yıl boyunca tek bir haksızlık ne yaşadım ne duydum', 'Adildir; haksızlık olduğunu düşündüğüm durum yılda bir ikiyi geçmez, konuşunca düzeltti', 'Genelde adildir; bazı kararlarda belirli kişilerin öne geçtiğini düşünürüm', 'Bazı kişilere belirgin ayrıcalık tanır; iyi imkânlar çoğunlukla aynı kişilere gider', 'Açıkça kayırır; bunu konuşmak da sonuç vermez'],
        ], T),
        Q('b2', 'Ulaşılabilirlik ve Dinleme', 'Bir derdiniz veya öneriniz olduğunda kendisine ulaşıp dinlendiğinizi hissediyor musunuz?', 1, [
          ['', 'Her seferinde ulaştım; sözümü kesmeden dinledi ve sonucunu bana bildirdi. Dinlenmeden döndüğüm tek bir an olmadı', 'Ulaşırım ve dinler; sonucunu bildirmediği durum yılda bir ikiyi geçmez', 'Dinler; ama söylediğimin dikkate alınıp alınmadığını çoğu zaman öğrenemem', 'Ulaşmak zordur veya dinlemeden karar verir; derdimi iletmek için aracı ararım', 'Derdimi kendisine anlatamam; söylediğimde tepki görürüm'],
        ], T),
        Q('b3', 'Sözünü Tutma ve Takip', 'Söz verdiği veya “ilgileneceğim” dediği konuları sonuçlandırıyor mu?', 1, [
          ['', 'Söz verdiği her konuyu ben hatırlatmadan sonuçlandırdı; yıl boyunca havada kalan tek bir sözü olmadı', 'Sözünü tutar; tutamadığında (yılda bir iki kez) nedenini kendisi açıklar', 'Çoğu sözünü tutar; bazı konuları birkaç kez hatırlatmam gerekir', 'Söz verir, konu sürüncemede kalır; aynı talebi defalarca iletirim', 'Verdiği söze güvenilmez; “bakarız” dediği konu kapanır'],
        ], T),
        Q('b4', 'Karar Verme ve Açıklık', 'Kararlarını zamanında ve net veriyor, nedenini açıklıyor mu?', 1, [
          ['', 'Kararlarını zamanında, net ve nedeniyle bildirir; yıl boyunca kararını beklediği için duran, son anda öğrendiğim veya sebepsiz değişen tek bir iş olmadı', 'Zamanında ve net karar verir; geciken, son anda duyurulan veya değişen karar yılda bir ikiyi geçmez', 'Çoğunlukla zamanında karar verir; ara sıra karar günlerce bekler ya da nedenini öğrenemem', 'Sık sık kararsız kalır veya kararını değiştirir; kararları çoğu zaman başkasından ya da son anda öğrenirim', 'Karar vermez veya bugün söylediği yarın geçerli olmaz; ne olacağını sormak da sonuç vermez'],
        ], T),
        Q('b5', 'Ekibini Sahiplenme', 'Müşteri, üst yönetim ve diğer bölümler karşısında ekibinin arkasında duruyor mu?', 1, [
          ['', 'Ekibini her zaman sahiplendi; haklı olduğum hâlde yalnız bırakıldığım tek bir durum yaşamadım, hatamda da önce beni dinledi', 'Ekibinin arkasında durur; yalnız kaldığımı hissettiğim durum yılda bir ikiyi geçmez', 'İstendiğinde destek olur; şikâyet geldiğinde bazen önce karşı tarafı haklı bulur', 'Şikâyet gelince çoğu zaman bizi dinlemeden karşı tarafı haklı bulur; desteği geç gelir', 'Sorun çıkınca suçu ekibine yükler; arkamızda durmaz'],
        ], T),
        Q('b6', 'İşi ve Sahayı Bilme', 'Kararlarını ve hedeflerini işin gerçek koşullarını bilerek mi veriyor?', 1, [
          ['', 'Sahadaki ve ofisteki gerçek koşulları (yol, süre, müşteri, makine, iş yükü) çok iyi bilir; yıl boyunca koşulları bilmeden verilmiş tek bir kararını veya hedefini görmedim', 'Koşulları bilir ve dikkate alır; gerçekle uyuşmayan karar yılda bir ikiyi geçmez', 'Genel resmi bilir; süre, yol ve iş yükü gibi ayrıntıları bazen hesaba katmaz', 'Kararları çoğu zaman masa başından verilir; işte karşılığı olmaz', 'İşin nasıl yapıldığından habersizdir; istenenle gerçek arasında uçurum vardır'],
        ], T),
        Q('b7', 'Takdir ve Eleştiri', 'İyi yapılan işi görüyor, eleştirisini yapıcı biçimde iletiyor mu?', 1, [
          ['', 'İyi işi mutlaka görür ve söyler; eleştirisini baş başa, kırmadan yapar. Yıl boyunca emeğimin görülmediğini veya başkalarının önünde küçük düştüğümü hissettiğim tek bir an olmadı', 'İyi işi çoğunlukla takdir eder; eleştirisi yapıcıdır, kırıcı olduğu durum yılda bir ikiyi geçmez', 'Ara sıra takdir eder; çoğu işimin nasıl bulunduğunu bilmem', 'Yalnızca hata olduğunda konuşur; iyi iş olağan sayılır veya eleştiri başkalarının önünde yapılır', 'Emeği görmez; eleştirisi kırıcıdır veya başarıyı kendine mal eder'],
        ], T),
        Q('b8', 'Gelişim ve İmkân', 'Eğitim, ekipman, araç ve gelişim konusundaki ihtiyaçlarınızla ilgileniyor mu?', 1, [
          ['', 'İhtiyaçlarımı ben söylemeden gördü ve karşıladı; bu yıl onun sağladığı bir eğitim veya imkânla belirgin biçimde geliştim', 'İlettiğim ihtiyaçları karşılar; bu yıl en az bir eğitim veya iyileştirme sağladı', 'İstediğimde ilgilenir; sonuç almak zaman alır, kendiliğinden bir şey sunmaz', 'İhtiyaçlarımızla pek ilgilenmez; talepler çoğunlukla karşılıksız kalır', 'Eğitim ve ihtiyaç talepleri geri çevrilir; yerimde saydığımı düşünürüm'],
        ], T),
      ]
    }]
  });

  /* ---------- Çalışma disiplini maddeleri (bütün formlarda) ----------
     Mesai (geç gelme, erken çıkma), izin (sıklık, zamanında haber verme), plana sadakat, işine odaklanma, ulaşılabilirlik.
     Ayrı bir yetkinlik DEĞİLDİR: İK formundaki başlıklar ve ağırlıklar değişmesin diye ilgili yetkinliğin altına madde olarak eklenir
     (Sorumluluk Bilinci, Organize Etme, İletişim Kurma; yönetici formlarında ayrıca Liderlik ve Kontrol Etme).
     Üç ayrı metin vardır: DIS_UZ (ofis / atölye), DIS_TEK (saha), DIS_YON (yönetici ve müdür: eşikler bir kademe daha sıkıdır).
     Satır: [madde kimliği, madde adı, A, B, C, D, E].  q: o yetkinliğin soru cümlesi.  Kimlikler sabittir (x, y, z).
     "Ek izin": yıllık izin, yasal izinler (evlilik, doğum, ölüm…) ve sağlık raporu DIŞINDAKİ izinlerdir; bunlar yasal haktır, puanı etkilemez. */
  const IZIN = 'Ek izin sıklığı (yıllık izin, yasal izin ve sağlık raporu sayılmaz)';
  const HABER = 'İzni ve gecikmeyi zamanında haber verme';
  const DIS_UZ = {
    q: {
      m4: 'Üstlendiği işi sonuçlandırıyor; mesaiye, izin düzenine ve kurallara uyuyor mu?',
      m5: 'İşlerini planlayıp zamanında tamamlıyor; planına sadık kalıyor, mesaide işine odaklanıyor mu?',
      k1: 'Müşteriler, çalışma arkadaşları ve yöneticileriyle iletişimi nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?',
    },
    m4: [
      ['x', 'İşe zamanında gelme', 'Yıl boyunca tek bir gün bile geç kalmadı; mesai başladığında işinin başındadır', 'Geç kaldığı gün yılda 1–2\'yi geçmez; o gün de önceden haber verir', 'Ayda bir kadar geç kalır; haber verir', 'Ayda 2–3 kez geç kalır; bu konuda uyarılmıştır', 'Neredeyse her hafta geç kalır; uyarılara rağmen düzelmez'],
      ['y', 'Erken çıkma ve mesai içinde habersiz ayrılma', 'Yıl boyunca mesai bitmeden çıktığı veya iş yerinden habersiz ayrıldığı tek bir gün olmadı; günün işi bitmeden çıkmaz', 'Erken çıkması yılda 1–2 kezi geçmez; izin alır ve işini devrederek çıkar', 'Ayda bir kadar erken çıkar veya mesai içinde ayrılır; izin alır ama işi ertesi güne kalır', 'Ayda 2–3 kez erken çıkar veya mesai içinde ortadan kaybolur; çoğu zaman sonradan haber verir', 'Haber vermeden erken çıkması ve ortadan kaybolması olağandır; uyarılara rağmen sürer'],
      ['z', IZIN, 'Yıl boyunca tek bir gün veya saat ek izin (mazeret, saatlik, ücretsiz) kullanmadı; yıllık iznini de işlerin en sakin dönemine göre planladı', 'Ek izni yılda 1–2 günü geçmez; yoğun döneme denk getirmez', 'Yılda 3–5 gün ek izin veya saatlik izin kullanır; işi çoğunlukla aksamaz', 'Neredeyse her ay ek izin veya saatlik izin ister; yokluğunda işi başkasına kalır', 'Sık sık ve yoğun dönemde izin ister, izinsiz gelmediği olur; işini sürekli başkası yapar'],
    ],
    m5: [
      ['x', 'Plana sadakat (anlık işler yüzünden planın şaşması)', 'Yıl boyunca kendi anlık işi (özel iş, son dakika değişikliği) yüzünden tek bir planı, toplantısı veya teslim tarihi kaymadı; araya giren acil işi de planını bozmadan yerleştirdi', 'Planına uyar; kendi anlık işi yüzünden plan değişikliği yılda 1–2 kezi geçmez ve önceden haber verir', 'Planını çoğunlukla tutar; ayda bir kadar anlık işi çıkar, o günün işleri kayar', 'Ayda 2–3 kez anlık işi çıkar; planı kayar, işini bekleyenler bundan etkilenir', 'Planı kendi anlık işleri yüzünden sürekli bozulur; ona güvenerek plan yapılamaz'],
      ['y', 'İşine odaklanma (mesai içinde özel iş, telefon, oyalanma)', 'Mesai boyunca yalnızca işiyle ilgilenir; yıl boyunca özel işi, telefonu veya sohbeti yüzünden işin beklediği tek bir an görülmedi', 'İşine odaklıdır; özel işini ve telefonunu molaya bırakır, dikkatinin dağıldığı çok nadirdir', 'Genelde işine odaklıdır; ara sıra telefon, sohbet veya özel iş yüzünden iş bekler', 'Sık sık telefonla, sohbetle veya özel işiyle oyalanır; işi uzar, bu konuda uyarılmıştır', 'Mesainin önemli bölümünü iş dışı uğraşla geçirir; uyarılara rağmen düzelmez'],
    ],
    k1: [
      ['x', HABER, 'Her iznini en az iki hafta önce yazılı ister, işini devrederek çıkar; yıl boyunca son anda izin istediği veya habersiz geciktiği tek bir gün olmadı','İznini en az bir hafta önce ister, gecikeceğini önceden bildirir; son anda izin istemesi yılda 1–2 kezi geçmez', 'İznini çoğunlukla birkaç gün önce ister; yılda birkaç kez bir gün önce veya aynı sabah haber verir', 'İznini sık sık son anda (bir gün önce veya aynı sabah) ister; gecikmesini çoğunlukla sonradan söyler', 'Haber vermeden gelmediği veya izne çıktığı olur; gecikmesini bildirmez'],
      ['y', 'Ulaşılabilirlik (telefon ve mesaja dönüş)', 'Mesai içinde aranınca hemen açar veya en geç bir saat içinde döner; yıl boyunca yanıtsız kalan tek bir arama, mesaj veya e-posta olmadı', 'Aynı gün içinde mutlaka döner; ulaşılamadığı durum yılda 1–2 kezi geçmez', 'Çoğunlukla aynı gün döner; ara sıra ertesi güne kalır veya ikinci kez aramak gerekir', 'Sık sık ulaşılamaz; dönüş yapması için birkaç kez aramak gerekir', 'Mesai içinde çoğu zaman ulaşılamaz; arama ve mesajlara dönmez'],
    ],
  };
  const DIS_TEK = {
    q: {
      m4: 'İşini, aracını ve takımını sahipleniyor; mesaiye, izin düzenine, kurallara ve iş güvenliğine uyuyor mu?',
      m5: 'Servisini planlıyor ve plana sadık kalıyor; zamanını, işlerini ve evrakını düzenli yönetiyor, işine odaklanıyor mu?',
      k1: 'Müşteriyle, ofisle ve arkadaşlarıyla iletişimi nasıl; izin ve gecikmesini zamanında haber veriyor, sahadayken kendisine ulaşılabiliyor mu?',
    },
    m4: [
      ['x', 'İşe zamanında başlama (sabah işbaşı)', 'Yıl boyunca tek bir sabah bile geç kalmadı; mesai başladığında aracı ve takımıyla yola çıkmaya hazırdır', 'Sabah geç kaldığı gün yılda 1–2\'yi geçmez; o gün de önceden haber verir', 'Ayda bir kadar geç kalır; haber verir, günün planı kaymaz', 'Ayda 2–3 kez geç kalır; günün ilk servisi onun yüzünden gecikir, uyarılmıştır', 'Neredeyse her hafta geç kalır; uyarılara rağmen düzelmez'],
      ['y', 'Günü erken bitirme ve habersiz ayrılma', 'Yıl boyunca günü erken bitirdiği, işi bitmeden müşteriden ayrıldığı veya mesai içinde habersiz ortadan kaybolduğu tek bir gün olmadı; iş erken biterse ofisi arayıp yeni iş ister', 'İş erken bitince haber verir, verilen işi alır; izinsiz erken bıraktığı gün yılda 1–2\'yi geçmez', 'Ayda bir kadar işi erken bitirip haber vermeden günü kapatır; sorulunca söyler', 'Ayda 2–3 kez günü erken bitirir veya mesai içinde nerede olduğu bilinmez; uyarılmıştır', 'Günü habersiz erken bitirmesi olağandır; mesai içinde nerede olduğu çoğu zaman bilinmez'],
      ['z', IZIN, 'Yıl boyunca tek bir gün veya saat ek izin (mazeret, saatlik, ücretsiz) kullanmadı; yıllık iznini de servisin en sakin dönemine göre planladı', 'Ek izni yılda 1–2 günü geçmez; yoğun döneme ve planlı kuruluma denk getirmez', 'Yılda 3–5 gün ek izin veya saatlik izin kullanır; servis planı çoğunlukla aksamaz', 'Neredeyse her ay ek izin ister; yokluğunda servisleri başka teknisyene kalır', 'Sık sık ve yoğun dönemde izin ister, izinsiz gelmediği olur; servis planı onun yüzünden sürekli değişir'],
    ],
    m5: [
      ['x', 'Plana sadakat (anlık işler yüzünden servis planının şaşması)', 'Yıl boyunca kendi anlık işi (özel iş, son dakika değişikliği) yüzünden tek bir servis, kurulum veya randevu kaymadı; ona verilen plan olduğu gibi yürür', 'Planına uyar; kendi anlık işi yüzünden plan değişikliği yılda 1–2 kezi geçmez ve günler öncesinden haber verir', 'Planı çoğunlukla tutar; ayda bir kadar anlık işi çıkar, o günün servisi başka güne veya başka teknisyene kayar', 'Ayda 2–3 kez anlık işi çıkar; servis planı yeniden yapılır, müşteri randevusu ertelenir', 'Anlık işleri yüzünden servis planı sürekli bozulur; uzun kuruluma ve şehir dışına güvenle planlanamaz'],
      ['y', 'İşine odaklanma (müşteride telefon, sohbet, özel iş)', 'Müşteride yalnızca işiyle ilgilenir; yıl boyunca telefonu, sohbeti veya özel işi yüzünden uzayan tek bir servisi olmadı', 'İşine odaklıdır; özel görüşmesini molaya bırakır, oyalandığı çok nadirdir', 'Genelde işine odaklıdır; ara sıra telefon görüşmesi veya sohbet yüzünden iş uzar', 'Müşteride sık sık telefonla, sohbetle veya özel işiyle oyalanır; servis uzar, müşteri fark eder', 'Mesainin önemli bölümünü iş dışı uğraşla geçirir; bu yüzden müşteri şikâyeti gelir'],
    ],
    k1: [
      ['x', HABER, 'Her iznini servis planı yapılmadan, en az iki hafta önce yazılı ister; yıl boyunca son anda izin istediği veya habersiz geciktiği tek bir gün olmadı','İznini en az bir hafta önce ister, gecikeceğini yola çıkmadan bildirir; son anda izin istemesi yılda 1–2 kezi geçmez', 'İznini çoğunlukla birkaç gün önce ister; yılda birkaç kez bir gün önce veya aynı sabah haber verir, servis planı yeniden yapılır', 'İznini sık sık son anda (bir gün önce veya aynı sabah) ister; gecikmesi çoğu zaman müşteri arayınca öğrenilir', 'Haber vermeden gelmediği veya izne çıktığı olur; müşteri randevusu sahipsiz kalır'],
      ['y', 'Sahada ulaşılabilirlik (telefon ve mesaja dönüş)', 'Sahadayken aranınca açar veya işi elverdiği ilk anda döner; yıl boyunca ofisin veya müşterinin ona ulaşamadığı tek bir gün olmadı', 'En geç bir iki saat içinde döner; ulaşılamadığı durum yılda 1–2 kezi geçmez', 'Çoğunlukla aynı gün döner; ara sıra ikinci kez aramak gerekir', 'Sık sık ulaşılamaz; nerede olduğu ve işin durumu ancak ısrarla aranınca öğrenilir', 'Sahadayken çoğu zaman ulaşılamaz; arama ve mesajlara dönmez'],
    ],
  };
  // Yönetici ve bölüm müdürü: aynı konular, en sıkı eşiklerle (çalışanın C'si burada D'dir) + örnek olma ve ekibin düzenini yönetme
  const DIS_YON = {
    q: {
      m4: 'Üstlendiği işi sonuçlandırıyor; mesaiye, izin düzenine ve kurallara ekibinden önce kendisi uyuyor mu?',
      m5: 'İşlerini planlayıp zamanında tamamlıyor; yaptığı plana kendisi sadık kalıyor, mesaide işine odaklanıyor mu?',
      k1: 'Ekibi, müşteriler ve üst yönetimle iletişimi nasıl; izin ve gecikmesini zamanında haber veriyor, kendisine ulaşılabiliyor mu?',
      y6: 'Yürüyen işleri, ekibin mesai, izin ve çalışma düzenini etkili biçimde kontrol ediyor mu?',
      y1: 'Ekibini ortak hedefe yönlendirip motive edebiliyor, adil davranıyor; mesai, izin ve plan disiplininde örnek oluyor mu?',
    },
    m4: [
      ['x', 'İşe zamanında gelme', 'Yıl boyunca tek bir gün bile geç kalmadı; her sabah ekibinden önce işinin başındadır ve günün planı mesai başlarken hazırdır', 'Geç kaldığı gün yılda 1–2\'yi geçmez; önceden haber verir, sabah planı aksamaz', 'Yılda 3–5 kez geç kalır; haber verir ama o sabah işler onu bekler', 'Ayda bir kadar geç kalır; ekibi ondan önce işbaşı yapar, sabah planı gecikir', 'Ayda birkaç kez veya daha sık geç kalır; ekibine kötü örnek olur, uyarılara rağmen düzelmez'],
      ['y', 'Erken çıkma ve mesai içinde habersiz ayrılma', 'Yıl boyunca mesai bitmeden çıktığı veya habersiz ayrıldığı tek bir gün olmadı; günün açık işlerini ve sahadaki ekibi sahipsiz bırakarak çıktığı görülmedi', 'Erken çıkması yılda 1–2 kezi geçmez; önceden bildirir, yerine bakacak kişiyi belirler', 'Yılda 3–5 kez erken çıkar veya mesai içinde ayrılır; haber verir ama o saatlerde ekip karar için bekler', 'Ayda bir kadar erken çıkar ya da mesai içinde nerede olduğu bilinmez; ekip ve müşteri onu arar', 'Erken çıkması ve habersiz ortadan kaybolması olağandır; ekip çoğu zaman yöneticisiz kalır'],
      ['z', IZIN, 'Yıl boyunca tek bir gün veya saat ek izin (mazeret, saatlik, ücretsiz) kullanmadı; yıllık iznini bölümün en sakin dönemine göre planladı ve yokluğunda hiçbir iş aksamadı', 'Ek izni yılda 1–2 günü geçmez; yokluğunda yerine bakan kişi bellidir ve işler yürür', 'Yılda 3–5 gün ek izin veya saatlik izin kullanır; yokluğunda bazı kararlar onu bekler', 'Neredeyse her ay ek izin kullanır veya yoğun dönemde izne çıkar; yokluğunda ekip sahipsiz kalır', 'Sık sık izinlidir, izinsiz gelmediği olur; bölüm çoğu zaman onsuz yürütülür'],
    ],
    m5: [
      ['x', 'Plana sadakat (anlık işler ve son dakika kararları yüzünden planın şaşması)', 'Yıl boyunca kendi anlık işi veya son dakika kararı yüzünden ekibin tek bir servis planı, randevusu veya toplantısı kaymadı; araya giren acil işi de planı bozmadan yerleştirdi', 'Yaptığı plana kendisi de uyar; kendi anlık işi veya son dakika değişikliği yüzünden plan kayması yılda 1–2 kezi geçmez', 'Planı çoğunlukla tutar; yılda 3–5 kez kendi anlık işi veya son dakika kararı yüzünden ekibin planı değişir', 'Ayda bir kadar kendi anlık işi ya da son dakika kararıyla planı bozar; ekibin ve müşterinin randevuları kayar', 'Plan kendi anlık işleri ve günlük kararları yüzünden sürekli değişir; ekip ertesi gün ne yapacağını bilemez'],
      ['y', 'İşine odaklanma (mesai içinde özel iş, telefon, iş dışı uğraş)', 'Mesaisinin tamamını bölümün işine verir; yıl boyunca özel işi veya iş dışı bir uğraşı yüzünden ekibin ya da müşterinin onu beklediği tek bir an olmadı', 'İşine odaklıdır; özel işini mesai dışına bırakır, dikkatinin dağıldığı çok nadirdir', 'Genelde işine odaklıdır; yılda birkaç kez özel işi veya iş dışı uğraşı yüzünden ekibin işi bekler', 'Sık sık özel işiyle, telefonla veya iş dışı konularla uğraşır; ekibin soruları ve kararlar bekler', 'Mesainin önemli bölümünü iş dışı uğraşla geçirir; bölümün işini ekibi yürütür'],
    ],
    k1: [
      ['x', HABER, 'Her iznini en az iki hafta önce üstüne ve ekibine yazılı bildirir, vekilini ve devir notunu hazırlar; yıl boyunca son anda izin istediği veya habersiz geciktiği tek bir gün olmadı','İznini en az bir hafta önce ister, vekilini belirler; son anda izin istemesi yılda 1–2 kezi geçmez', 'İznini çoğunlukla birkaç gün önce ister; yılda 3–5 kez bir gün önce veya aynı sabah haber verir, vekili belli olmaz', 'İznini sık sık son anda ister; ekibi onun izinli olduğunu o gün öğrenir', 'Haber vermeden gelmediği veya izne çıktığı olur; üstü ve ekibi nerede olduğunu bilmez'],
      ['y', 'Ulaşılabilirlik (telefon ve mesaja dönüş)', 'Mesai içinde ekibinin, müşterinin ve üst yönetimin her aramasına hemen veya en geç bir saat içinde döner; yıl boyunca yanıtsız kalan tek bir arama veya mesaj olmadı', 'Aynı gün içinde mutlaka döner; ulaşılamadığı durum yılda 1–2 kezi geçmez', 'Çoğunlukla aynı gün döner; sahadaki teknisyen ara sıra ona ulaşamadığı için bekler', 'Sık sık ulaşılamaz; teknisyen ve müşteri birkaç kez aramak veya başkasına gitmek zorunda kalır', 'Çoğu zaman ulaşılamaz; ekip kararları onsuz verir, müşteri üst yönetimi arar'],
    ],
    y6: [
      ['x', 'Ekibin mesai, izin ve plan düzeni', 'Ekibin yıllık izin planı yılın başında yazılıdır ve servis planıyla çakışmaz; yıl boyunca izin veya devamsızlık yüzünden tek bir servis aksamadı, geç geleni ve erken çıkanı aynı gün konuştu', 'İzin planını önceden yapar, mesaiye uyumu izler; izin çakışması veya plansız yokluk yüzünden aksayan iş yılda 1–2 kezi geçmez', 'İzinleri geldikçe onaylar; yoğun dönemde çakışma olur, mesai aksaklığını ancak tekrarlayınca konuşur', 'İzin ve mesai takibi düzensizdir; kimin izinli olduğu son anda anlaşılır, geç gelme ve erken çıkma konuşulmaz', 'Ekibin mesai ve izin düzenini takip etmez; servis planı devamsızlık yüzünden sık sık bozulur'],
    ],
    y1: [
      ['x', 'Örnek olma (mesai, izin ve plan disiplini)', 'Ekibinden istediği her kuralı önce kendisi eksiksiz uygular; yıl boyunca mesai, izin veya plan konusunda "kendisi yapmıyor" dedirten tek bir davranışı olmadı', 'Kurallara kendisi de uyar; ekibinden istediğiyle kendi yaptığı arasındaki fark yılda 1–2 küçük istisnayı geçmez', 'Genelde örnek olur; mesai veya plan konusunda kendine ara sıra esneklik tanır', 'Ekibinden istediği mesai, izin ve plan disiplinine kendisi sık sık uymaz; ekip bunu konuşur', 'Kendi uymadığı kuralı ekibinden ister; disiplin konusunda sözü ekipte karşılık bulmaz'],
    ],
  };
  // Disiplin maddelerini ilgili yetkinliğin sonuna ekler (göreve özel maddelerden sonra gelir).
  // Soru cümlesi: yetkinlik göreve özel yazılmışsa (over) o cümle kalır, yoksa disiplin setindeki cümle kullanılır.
  const withDis = (sec, dis, over) => {
    sec.items = sec.items.map(it => {
      const rows = dis[it.id];
      if (!Array.isArray(rows)) return it;
      const q = (over && over[it.id]) ? it.q : (dis.q[it.id] || it.q);
      return Object.assign({}, it, { q, m: it.m.concat(rows.map(r => ({ id: r[0], n: r[1], o: r.slice(2, 7) }))) });
    });
    return sec;
  };

  /* İK formundaki ağırlıklar (toplam 100).
     Uzman formları:   mesleki 9+6+7+9+9+7+7 = 54,  kişisel 7+7+7+9+7+9 = 46.
     Yönetici formları: mesleki 1+4+5+4+1+4+2 = 21, kişisel 6+7+7+4+4+5 = 33, yönetimsel 8+6+7+8+8+9 = 46. */
  const W = { mes: [9, 6, 7, 9, 9, 7, 7], kis: [7, 7, 7, 9, 7, 9] };
  const WY = { mes: [1, 4, 5, 4, 1, 4, 2], kis: [6, 7, 7, 4, 4, 5], yon: [8, 6, 7, 8, 8, 9] };
  // o.mes / o.kis: baştan sona göreve özel yazılmış yetkinlik bölümleri (teknisyen; verilmezse ortak metinler);
  // o.over: ortak bölümde göreve özel yazılan sorular (OVER_…);  o.dis: disiplin maddeleri (verilmezse DIS_UZ)
  const uzman = (id, name, gorev, o) => {
    o = o || {}; const d = o.dis || DIS_UZ;
    return { id, name, kind: 'role', kanaatMax: 10, sections: [withDis((o.mes || MESLEKI)(W.mes, o.over), d, o.over), withDis((o.kis || KISISEL)(W.kis, o.over), d, o.over)].concat(gorev()) };
  };
  const yonetici = (id, name, gorev, o) => {
    o = o || {};
    return { id, name, kind: 'role', kanaatMax: 10, sections: [withDis(MESLEKI(WY.mes, o.over), DIS_YON, o.over), withDis(KISISEL(WY.kis, o.over), DIS_YON, o.over), withDis(YONETIMSEL(WY.yon, o.over), DIS_YON, o.over)].concat(gorev()) };
  };
  /* ---------- Aynı şeyi soran soruların birleştirilmesi (Ocak 2027) ----------
     Her satır bir birleştirme: f = form, k = kalan madde ('soru.madde'), x = kalkanlar ('soru.madde' ya da bütün soru),
     n / o = kalan maddenin yeni adı ve beş ifadesi (verilmezse olduğu gibi kalır), s = soru başlığı (t) / soru cümlesi (q) değişiklikleri.
     Kalkanlar SİLİNMEZ (off): eski yanıtlar kayıtlarda durur, kalan madde onları da karşılar (from; core.js › letter).
     x boş olan satırlar yalnızca cümle düzeltmesidir. Uygulamadaki canlı formlara "Soruları birleştir" düğmesi de bunu uygular. */
  const BIRLESIM = [
    // Teknik Servis Uzmanı
    { f: 'tek', k: 'm4.q', x: ['k3.r'], n: 'Servis aracı ve takım (temizlik, bakım, hasar, kayıp)',
      o: ['Aracın içi, dışı ve bagajı her gün temiz ve düzenlidir; bakımını ve takım eksiğini gününde kendisi takip eder; yıl boyunca müşteriye kirli araçla gittiği, kusurlu hasar, kayıp takım veya trafik cezası yaşadığı tek bir gün olmadı', 'Aracını temiz ve toplu tutar, bakımını ve takım eksiğini zamanında bildirir; uyarı gerekmez, kusurlu hasar veya kayıp çok nadirdir', 'Araca ve takıma genel olarak özen gösterir; yoğun dönemde araç kirli veya dağınık kalır, bakım ve eksikleri ara sıra hatırlatmak gerekir', 'Araç sık sık kirli ve dağınıktır, bakımı geciktirir; kusurlu küçük hasar, kayıp takım veya ceza sık yaşanır', 'Aracı ve takımı hor kullanır; kirlilik, hasar ve kayıp uyarılara rağmen süreklidir'],
      s: { k3: { q: 'Kıyafeti ve kişisel bakımıyla müşteri karşısında Yılmaz Makine\'yi nasıl temsil ediyor?' } } },
    { f: 'tek', k: 'tr2.p', x: ['tr4'],
      o: ['Her servisin raporunu müşteriden ayrılmadan, ayrıntılı olarak WhatsApp grubunda paylaşır; yıl boyunca geç kalan veya paylaşılmayan tek bir raporu olmadı', 'Her servisin raporunu aynı gün paylaşır; ertesi güne kalan yılda birkaç kezi geçmez', 'Çoğunlukla ertesi gün paylaşır; ara sıra atlar veya kısa geçer', 'Ancak hatırlatılınca paylaşır', 'Raporu paylaşmaz'],
      s: { tr2: { t: 'Servis Sonrası Raporun Paylaşılması', q: 'Gidilen servisler sonrası bilgilendirme raporunu yayınlamak ve servis bitiminde WhatsApp grubunda paylaşmak' } } },
    { f: 'tek', k: 'tp1.p', x: ['tp2'],
      o: ['Her servisten önce müşteriyi arayıp arızayı netleştirir, gereken parçayı koduyla belirler; çantası ve araç stoğu her çıkışta tamdır; yıl boyunca eksik veya yanlış parça, takım ya da ölçü aleti yüzünden uzayan tek bir servisi olmadı', 'Servislerin çoğunda gereken parçayı önceden belirler, parça ve takımını çıkmadan hazırlar; eksik yüzünden aksayan servis yılda 1–2 kezi geçmez', 'Kendisine verilen bilgiyle hazırlanır, müşteriyi aramaz; ara sıra parça veya takım eksik ya da yanlış çıkar ve iş uzar', 'Parça ihtiyacını belirlemeden çıkar; eksik parça veya takım yüzünden servisleri sık sık uzar ya da ikinci gidiş gerekir', 'Ne gerektiğini bilmeden yola çıkar; takım çantası ve parçaları sürekli eksiktir'],
      s: { tp1: { t: 'Servise Hazırlıklı Gitme (Parça ve Takım)', q: 'Servise gitmeden önce gereken parçaları belirlemek ve tüm parça ve donanımları eksiksiz bulundurmak' } } },
    { f: 'tek', k: 'k1.p', x: ['k3.s'], n: 'Müşteriyle konuşma ve davranış',
      o: ['Arızayı, yapılanı ve yapılacağı müşterinin anlayacağı dille açıklar, iş yeri kurallarına uyar, şirket ve arkadaşları hakkında olumsuz tek söz etmez, en öfkeli müşteriyi bile yatıştırır; yıl boyunca tek bir şikâyet gelmedi, müşteriler adıyla onu ister', 'Yapılanı müşteriye açık ve saygılı anlatır, gergin durumda sakin kalır; müşterilerden olumlu geri bildirim gelir', 'Saygılı konuşur; açıklaması kısadır, sorulmadıkça ayrıntı vermez; hakkında şikâyet gelmez', 'Zaman zaman müşteriyle tartışır, şirketi veya arkadaşını eleştirir, laubali konuşur ya da telefonuyla oyalanır; ara sıra şikâyet gelir', 'Üslubu ve tavrı yüzünden sık sık şikâyet gelir; müşteri başka teknisyen ister'] },
    { f: 'tek', k: 'k2.q', x: [], n: 'Arkadaşına destek', s: { k2: { q: 'Ekip arkadaşlarıyla uyumu ve yardımlaşması ne düzeyde?' } } },
    // Müşteri Temsilcisi
    { f: 'mt', k: 'k1.f', x: ['k3.f', 'c1.q'], s: { k3: { q: 'İş yerinde ve zor müşteri karşısında Yılmaz Makine\'yi nasıl temsil ediyor?' } } },
    { f: 'mt', k: 'm4.p', x: ['m3.g'], s: { m3: { q: 'Açtığı kayıt, kestiği fatura ve hazırladığı belge ne kadar hatasız ve güvenilir?' } } },
    { f: 'mt', k: 'm3.f', x: ['c3.q', 'c6.q'], n: 'Kayıt, fatura ve rapor girişi doğruluğu',
      o: ['Yıl boyunca açtığı servis kaydında, girdiği raporda, faturasında veya sözleşmesinde tek bir hata çıkmadı; eksik raporu tamamlatmadan sisteme almaz, başkasının hatasını da yakalar', 'Hatası yılda 1–2 kezi geçmez; müşteriye veya finansa yansımadan kendisi düzeltir', 'Yılda birkaç kez düzeltme veya iade faturası gerektiren hata yapar (müşteri bilgisi, tutar, saat, parça, tarih)', 'Neredeyse her ay hata yapar; aynı hatalar tekrarlar, kayıtlarının kontrol edilmesi gerekir', 'Hata ve özensizlik süreklidir; gelir kaybına ve şikâyete yol açar, kayıtlarına güvenilmez'] },
    // Yedek Parça ve Mikro İhracat
    { f: 'mi', k: 'm3.f', x: ['x3.p', 'x2.p'] },
    { f: 'mi', k: 'x8.p', x: ['x9'],
      o: ['Her talebi aynı gün ilgili birime iletir, önceliğine göre planlar ve sonucunu müşteriye bildirir; yıl boyunca geciken, karışan veya unutulan tek bir talep olmadı', 'Talebi aynı gün veya ertesi iş günü iletir, öncelik ve termine göre planlı yürütür; geciken veya unutulan talep yılda 1–2 kezi geçmez', 'Talepleri geliş sırasıyla karşılar ve birkaç gün içinde iletir; acil talebi ayıramaz, yoğun dönemde talepler birikir', 'Talepler sık sık bir haftadan uzun bekler veya birbirine karışır; hangisinin hangi aşamada olduğunu söyleyemez', 'Talepleri iletmez ve takip etmez; ancak müşteri şikâyet edince ele alınır'],
      s: { x8: { t: 'Taleplerin Planlanması ve Zamanında İletilmesi', q: 'Müşterilerden gelen yedek parça taleplerini zamanında iletmek, planlamak ve gerçekleştirmek' } } },
    { f: 'mi', k: 'k1.f', x: ['k3.f'], n: 'Müşteriyle yazışma ve kurumsallık',
      o: ['Her yazısı açık, eksiksiz, nazik ve kurumsaldır; müşteri aynı konuyu ikinci kez sormak zorunda kalmaz, yıl boyunca yazışması hakkında tek bir şikâyet gelmedi', 'Yanıtları açık, nazik ve kurumsaldır; eksik veya özensiz yanıt çok nadirdir', 'Yanıtları anlaşılırdır ama kısadır; fiyat, termin veya ödeme bilgisinden biri ya da yazım ara sıra eksik kalır', 'Yanıtları eksik, özensiz veya laubalidir; müşteri aynı soruyu birkaç kez sorar, yılda birkaç kez şikâyet gelir', 'Yazışmaları şirket imajına zarar verir; müşteri başkasıyla görüşmek ister'],
      s: { k3: { q: 'İş yerinde ve zor durumlarda Yılmaz Makine\'yi nasıl temsil ediyor?' } } },
    { f: 'mi', k: 'x5.p', x: [], n: 'Zamanında sevkiyat',
      o: ['Yıl boyunca her parçayı söz verilen günde veya daha önce gönderdi; geç çıkan tek bir gönderi olmadı', 'Gönderileri söz verilen günde çıkarır; geciken gönderi yılda 1–2 kezi geçmez', 'Ayda bir kadar gönderi söz verilen tarihten geç çıkar', 'Gönderiler sık sık gecikir; müşteri tekrar tekrar sorar', 'Gönderiler sürekli gecikir veya unutulur'] },
    // Elektrik ve Otomasyon Sorumlusu
    { f: 'oto', k: 'o11.p', x: ['m3.g', 'o12'],
      o: ['Her kablo, program ve yedek servis çıkışından önce hazır, test edilmiş ve günceldir; yıl boyunca kablo veya program yüzünden aksayan ya da sahada arızalı çıkan tek bir iş olmadı', 'Kabloyu ve programı çıkıştan önce hazırlayıp test eder; bu yüzden aksayan servis yılda bir ikiyi geçmez', 'Hazırlığı yapar; ara sıra son sabaha kalır, test etmeden verir veya eski sürüm çıkar', 'Kablo ve program hazırlığı sık sık geç, eksik veya hatalıdır; teknisyen sahada düzeltmek zorunda kalır', 'Kablo ve program desteği vermez; yedekler güncel değildir'],
      s: { o11: { t: 'Servise Kablo ve Program Hazırlığı', q: 'Servise giden personele gerekli kablo ve program desteğini sağlamak (bilgisayarlara kurulum)' }, m3: { q: 'Yazılım ve parametre işleri ne kadar hatasız ve güvenilir?' } } },
    { f: 'oto', k: 'm2.f', x: ['o1.q'], n: 'Uzaktan teşhis ve çözüm',
      o: ['Uzaktan çözülebilecek her arızayı ilk bağlantıda, veriye (alarm geçmişi, parametre, giriş-çıkış) bakarak kök nedeniyle çözer; yıl boyunca yanlış teşhisle veya gereksiz yere gönderilen tek bir parça ya da teknisyen olmadı', 'Yazılım, parametre ve ayar arızalarının neredeyse tamamını uzaktan çözer; yanlış teşhis veya gereksiz teknisyen gönderimi yılda bir ikiyi geçmez', 'Bilinen arızaları uzaktan çözer; alışılmadık arızada deneyerek ilerler, ikinci bağlantı veya teknisyen gerekir', 'Belirtiyi giderir (yeniden başlatma, yedek yükleme), nedeni aramaz; aynı arıza tekrar eder, çoğu bağlantı serviste biter', 'Arızayı bulamaz; bağlantıları sonuçsuz kapanır'],
      s: { m2: { q: 'Arızayı uzaktan teşhis edip çözebiliyor, sahadaki teknisyeni doğru yönlendirebiliyor mu?' } } },
    { f: 'oto', k: 'k1.f', x: ['k3.f'], n: 'Müşteriye anlatım ve tavır (uzak bağlantıda)',
      o: ['Arızayı, yaptığını ve müşterinin yapması gerekeni teknik olmayan dille, sabırla açıklar; şirket ve arkadaşları hakkında olumsuz tek söz etmez, en öfkeli müşteriyi bile yatıştırır; yıl boyunca tek bir şikâyet gelmedi', 'Yapılanı müşteriye açık ve saygılı anlatır, gergin durumda sakin kalır; müşterilerden olumlu geri bildirim gelir', 'Saygılı konuşur; açıklaması kısa ve tekniktir, müşteri ne yapıldığını tam anlamaz', 'Zaman zaman müşteriyi suçlar, makineyi veya teknisyeni eleştirir, soruyu geçiştirir; ara sıra şikâyet gelir', 'Üslubu ve tavrı şirket imajına zarar verir; müşteri başkasıyla görüşmek ister'],
      s: { k3: { q: 'Görünümü ve çalışma düzeniyle Yılmaz Makine\'yi nasıl temsil ediyor?' } } },
    // Teknik Servis Yöneticisi
    { f: 'yon', k: 'n5.p', x: ['n5.q'], n: 'Parçanın zamanında temini',
      o: ['Yıl boyunca her parça servis çıkışından önce hazırdı; parça yüzünden ertelenen veya ikinci kez gidilen tek bir servis olmadı', 'Parçalar servis çıkışından önce hazırdır; parça yüzünden geciken veya ikinci kez gidilen servis yılda bir ikiyi geçmez', 'Ayda bir kadar parça geç gelir; teknisyen parçayı bekler, servis ertelenir veya parça sonradan kargoyla gönderilir', 'Parça temini sık sık gecikir; teknisyen eksik parçayla yola çıkar, müşterinin makinesi bu yüzden bekler', 'Parça teminini takip etmez; servisler parça yüzünden sürekli aksar'] },
    { f: 'yon', k: 'n6.p', x: ['n13'],
      o: ['Formu servis kesinleşir kesinleşmez eksiksiz iletir, her seyahati önceden ve en uygun maliyetle planlar; yıl boyunca geciken form, son dakikaya kalan, aksayan veya gereksiz masraf çıkaran tek bir seyahat olmadı', 'Formu kesinleştiği hafta eksiksiz iletir, seyahati en az bir hafta önceden planlar; geç form veya son dakikaya kalan seyahat yılda bir ikiyi geçmez', 'Formu doldurur ve planlar; yılda birkaç seyahat son dakikaya kalır, bilet pahalıya alınır veya otel, vize, transfer gibi bir kalem unutulur', 'Form ve planlama sık sık geç veya eksiktir; bilet son anda alınır, seyahat tarihi kayar, gereksiz masraf çıkar', 'Formu ve planlamayı takip etmez; teknisyen işini kendisi ayarlar'],
      s: { n6: { t: 'Yurt Dışı Seyahat Formu ve Planlaması', q: 'Yurt dışı servislerde seyahat formunu doldurup ilgili sorumluya iletmek ve seyahat işlemlerini (bilet, otel vb.) planlamak' } } },
    { f: 'yon', k: 'y7.q', x: ['m2.g'], n: 'Kaynağını bulma ve tekrarını önleme',
      o: ['Her sorunun asıl kaynağını ilk seferde ve veriyle (tekrar servis, şikâyet, parça gecikmesi kayıtları) belirleyip kalıcı önlem alır; yıl boyunca yanlış teşhis veya aynı nedenle tekrarlayan tek bir sorun olmadı', 'Sorunların çoğunda asıl kaynağı veriye bakarak bulur ve önlem alır; aynı sorun ikinciden sonra tekrarlamaz', 'Bilinen sorunlarda kaynağı bulur; yenisinde tahmin yürütür, ortak nedeni ancak biri gösterince görür', 'Belirtiyle uğraşır veya kişiyi suçlar; aynı sorun defalarca tekrarlar', 'Sorunun kaynağını araştırmaz'],
      s: { m2: { q: 'Sahada ve müşteride çıkan sorunları nasıl çözüyor?' } } },
    { f: 'yon', k: 'y4.q', x: ['n8.q'], n: 'İsabet, sahiplenme ve kendi kararıyla çözme',
      o: ['Her sorunu büyümeden kendi kararıyla çözer; yıl boyunca verdiği her karar doğru çıktı, sonucunu üstlendi ve müdüre taşımak zorunda kaldığı tek bir konu olmadı', 'Sorunların çoğunu kendi kararıyla çözer; yanlış çıkanı kendisi düzeltip sonucunu üstlenir, müdüre yalnızca maliyet ve yetki gerektiren konuyu getirir', 'Zor konuda çözüm önerisiyle müdüre danışır; kararın sonucunu üstlenir', 'Sorunu olduğu gibi müdüre veya ekibine bırakır; öneri sunmaz, sorumluluk almaz', 'Kararları çoğunlukla sorun yaratır; sorumluluğu başkasına atar'] },
    // Yöneticimi Değerlendir
    { f: 'up', k: 'u1.p', x: [], n: 'İzin ve imkân dağılımı',
      o: ['İzin ve imkânı (eğitim, şehir dışı, araç, mesai) herkese tam eşit dağıtır; yıl boyunca bu konuda tek bir haksızlık görmedim, duymadım', 'İzin ve imkân dağılımı dengelidir; yılda bir iki kez haksızlık olduğunu düşündüm, konuşunca düzeltti', 'Genelde dengelidir; izin veya imkân konusunda ara sıra aynı kişiler öne geçer', 'Bazı kişilere belirgin ayrıcalık tanır; izin ve imkânlar çoğunlukla aynı kişilere gider', 'Açıkça kayırmacılık yapar; bunu konuşmak da sonuç vermez'] },
  ];
  /* 2. tur (v: 2) – mesai, izin ve plan maddeleri: geç gelme ile erken çıkma tek maddede; izin sıklığı, izni haber verme ve anlık
     işlerle planın şaşması tek maddede. Yönetici formlarındaki "örnek olma" aynı şeyleri sorduğu için mesai maddesine bağlanır. */
  const MESAI_AD = 'Mesai saatlerine uyma (geç gelme, erken çıkma)';
  const IZIN_AD = 'Plansız izin ve anlık işler yüzünden planın şaşması (yasal izin ve sağlık raporu sayılmaz)';
  const B_MESAI = {
    tek: ['Yıl boyunca tek bir sabah bile geç kalmadı; günü erken bitirdiği veya mesai içinde habersiz kaybolduğu olmadı; iş erken biterse ofisi arayıp yeni iş ister', 'Geç kalması veya günü erken bırakması yılda 1–2 kezi geçmez ve önceden haber verir; iş erken bitince verilen işi alır', 'Ayda bir kadar geç kalır ya da işi erken bitirip haber vermeden günü kapatır', 'Ayda 2–3 kez geç kalır, günü erken bitirir veya nerede olduğu bilinmez; günün işleri sarkar, uyarılmıştır', 'Geç gelmesi ve habersiz erken bırakması olağandır; uyarılara rağmen düzelmez'],
    ofis: ['Yıl boyunca tek bir gün bile geç kalmadı; mesai bitmeden çıktığı veya iş yerinden habersiz ayrıldığı tek bir an olmadı', 'Geç kalması veya erken çıkması yılda 1–2 kezi geçmez; önceden haber verir, işini devrederek çıkar', 'Ayda bir kadar geç kalır veya erken çıkar; haber verir ama işi ertesi güne kalır', 'Ayda 2–3 kez geç kalır, erken çıkar veya mesai içinde ortadan kaybolur; uyarılmıştır', 'Geç gelmesi, erken çıkması ve habersiz kaybolması olağandır; uyarılara rağmen sürer'],
    yon: ['Yıl boyunca tek bir gün bile geç kalmadı, mesai bitmeden çıkmadı; her sabah ekibinden önce işinin başındadır', 'Geç kalması veya erken çıkması yılda 1–2 kezi geçmez; önceden bildirir, yerine bakacak kişiyi belirler', 'Yılda 3–5 kez geç kalır veya erken çıkar; haber verir ama o saatlerde ekip karar için bekler', 'Ayda bir kadar geç kalır, erken çıkar ya da nerede olduğu bilinmez; ekip ve müşteri onu arar', 'Geç gelmesi, erken çıkması ve habersiz kaybolması olağandır; ekibine kötü örnek olur'],
  };
  const B_IZIN = {
    tek: ['Yıl boyunca ek izin kullanmadı, yıllık iznini en az iki hafta önce ve sakin döneme göre istedi; kendi izni veya anlık işi yüzünden tek bir servis ya da randevu kaymadı', 'Ek izni yılda 1–2 günü geçmez ve en az bir hafta önce ister; kendi işi yüzünden plan değişmesi yılda 1–2 kezi geçmez', 'Yılda 3–5 gün ek veya saatlik izin kullanır; ara sıra son güne bırakır veya anlık işi çıkar, o günün servisi kaydırılır', 'Neredeyse her ay son anda izin ister veya anlık işi çıkar; servis planı yeniden yapılır, müşteri randevusu ertelenir', 'Habersiz gelmediği veya yoğun dönemde izne çıktığı olur; servis planı onun yüzünden sürekli bozulur'],
    ofis: ['Yıl boyunca ek izin kullanmadı, yıllık iznini en az iki hafta önce ve sakin döneme göre istedi; kendi izni veya anlık işi yüzünden tek bir iş ya da teslim tarihi kaymadı', 'Ek izni yılda 1–2 günü geçmez, en az bir hafta önce ister ve işini devreder; kendi işi yüzünden plan değişmesi yılda 1–2 kezi geçmez', 'Yılda 3–5 gün ek veya saatlik izin kullanır; ara sıra son güne bırakır veya anlık işi çıkar, o günün işleri kayar', 'Neredeyse her ay son anda izin ister veya anlık işi çıkar; işi başkasına kalır, bekleyenler etkilenir', 'Habersiz gelmediği veya yoğun dönemde izne çıktığı olur; planı sürekli bozulur, ona güvenerek plan yapılamaz'],
    yon: ['Yıl boyunca ek izin kullanmadı, yıllık iznini en az iki hafta önce ve vekilini belirleyerek istedi; kendi izni, anlık işi veya son dakika kararı yüzünden ekibin tek bir planı kaymadı', 'Ek izni yılda 1–2 günü geçmez, en az bir hafta önce bildirir ve vekil bırakır; kendisi yüzünden plan kayması yılda 1–2 kezi geçmez', 'Yılda 3–5 gün ek veya saatlik izin kullanır; ara sıra son gün haber verir veya anlık kararıyla ekibin planını değiştirir', 'Ayda bir kadar son anda izne çıkar ya da anlık işiyle planı bozar; ekip karar bekler, randevular kayar', 'Habersiz gelmediği olur; plan kendi anlık işleri yüzünden sürekli değişir, bölüm çoğu zaman onsuz yürür'],
  };
  const OFIS_M5 = 'İşlerini planlayıp zamanında tamamlıyor; izni veya anlık işleriyle planı bozmuyor, mesaide işine odaklanıyor mu?';
  const OFIS_M4 = 'Üstlendiği işi sonuçlandırıyor; mesai saatlerine ve kurallara uyuyor mu?';
  const YON = {
    m4: 'Üstlendiği işi sonuçlandırıyor; mesai saatlerine ve kurallara ekibinden önce kendisi uyuyor mu?', m5: OFIS_M5,
    k1: 'Ekibi, müşteriler ve üst yönetimle iletişimi nasıl; kendisine ulaşılabiliyor mu?',
    y1: 'Ekibini ortak hedefe yönlendirip motive edebiliyor, adil davranıp güven veriyor mu?',
  };
  const SORULAR = {
    tek: { m4: 'İşini, aracını ve takımını sahipleniyor; mesai saatlerine, kurallara ve iş güvenliğine uyuyor mu?', m5: 'Servisini planlıyor; izni veya anlık işleriyle planı bozmuyor; zamanını ve evrakını düzenli yönetip işine odaklanıyor mu?', k1: 'Müşteriyle, ofisle ve arkadaşlarıyla iletişimi nasıl; sahadayken kendisine ulaşılabiliyor mu?' },
    mt: { m4: OFIS_M4, m5: OFIS_M5, k1: 'Müşteriyle, teknisyenlerle ve diğer bölümlerle iletişimi nasıl; kendisine ulaşılabiliyor mu?' },
    mi: { m4: OFIS_M4, m5: OFIS_M5, k1: 'Müşteriyle yazışması; depo, finans ve kargoyla bilgi akışı nasıl; kendisine ulaşılabiliyor mu?' },
    oto: { m4: OFIS_M4, m5: OFIS_M5, k1: 'Müşteriye ve teknisyene anlatımı nasıl; kendisine ulaşılabiliyor mu?' },
    yon: YON, mud: YON,
  };
  for (const [f, s] of Object.entries(SORULAR)) {
    const t = f === 'tek' ? 'tek' : s.y1 ? 'yon' : 'ofis';
    BIRLESIM.push(
      { v: 2, f, k: 'm4.x', x: s.y1 ? ['m4.y', 'y1.x'] : ['m4.y'], n: MESAI_AD, o: B_MESAI[t], s: s.y1 ? { y1: { q: s.y1 } } : {} },
      { v: 2, f, k: 'm5.x', x: ['m4.z', 'k1.x'], n: IZIN_AD, o: B_IZIN[t], s: { m4: { q: s.m4 }, m5: { q: s.m5 }, k1: { q: s.k1 } } });
  }
  // Yöneticimi Değerlendir
  BIRLESIM.push(
    { v: 2, f: 'up', k: 'u9.p', x: ['u9.q'], n: 'Mesaiye uyum ve işinin başında olma',
      o: ['İşe her gün zamanında gelir, mesai bitmeden çıkmaz ve hep işinin başındadır; geç geldiğine, erken çıktığına veya özel işiyle meşgul olduğuna bir kez bile tanık olmadım', 'Geç gelmesi, erken çıkması veya yerinde bulamamam çok nadirdir (yılda 1–2 kez)', 'Ara sıra geç gelir, erken çıkar veya yerinde bulamam (ayda bir kadar)', 'Sık sık geç gelir, erken çıkar veya yerinde yoktur (ayda birkaç kez)', 'Mesai saatlerine uymaz; çoğu zaman nerede olduğunu bilmeyiz'] },
    { v: 2, f: 'up', k: 'u4.q', x: ['u9.r'], n: 'Planın önceden bildirilmesi ve son anda değişmemesi',
      o: ['Planı her zaman önceden ve net bildirir, kendi anlık işi yüzünden değiştirmez; yıl boyunca işimi son anda öğrendiğim veya planımın onun yüzünden bozulduğu tek bir gün olmadı', 'Planı en az bir gün önceden bildirir; son anda öğrendiğim veya onun yüzünden değişen gün yılda 1–2 kezi geçmez', 'Planı bildirir; ayda bir kadar işimi sabah öğrenirim veya onun anlık işi yüzünden planım değişir', 'Plan sık sık değişir veya geç bildirilir; işimi çoğu zaman sabah öğrenirim', 'Plan yoktur, onun günlük işlerine göre sürekli değişir; ertesi gün ne yapacağımı bilemem'],
      s: { u4: { q: 'İşleri dengeli dağıtıp planı zamanında bildiriyor ve son anda değiştirmiyor mu?' }, u9: { q: 'Yöneticiniz mesai saatlerine ve işinin başında olmaya ne kadar özen gösteriyor?' } } });

  birlestir.tur = 2;   // BIRLESIM'in son turu
  /* Birleştirmeleri verilen formlara uygular; değişen satır sayısını döndürür. Kullanıcının sildiği soru ve maddeler atlanır.
     done: veride daha önce uygulanmış tur (settings.birlesim). O turlardaki satırlarda yalnız off / from işaretleri konur,
     cümlelere dokunulmaz: güncellenmemiş bir cihazdan ayar kaydedilirse madde işaretleri silinir, böylece geri konabilir. */
  function birlestir(forms, done) {
    let n = 0;
    for (const u of BIRLESIM) {
      const yalnizIz = (u.v || 1) <= (+done || 0);
      const f = forms && forms[u.f]; if (!f || !Array.isArray(f.sections)) continue;
      const Q = {};
      for (const s of f.sections) for (const it of (s.items || [])) Q[it.id] = it;
      const M = key => { const [q, m] = key.split('.'); return Q[q] && (Q[q].m || []).find(x => x.id === m); };
      const keep = M(u.k); if (!keep || keep.off || Q[u.k.split('.')[0]].off) continue;
      const drops = u.x.map(k => [k, k.includes('.') ? M(k) : Q[k]]).filter(d => d[1]);
      if (u.x.length && !drops.length) continue;
      let changed = false;
      const set = (o, key, v) => { if (v != null && JSON.stringify(o[key]) !== JSON.stringify(v)) { o[key] = v; changed = true; } };
      const from = (keep.from || []).slice();
      for (const [k, d] of drops) {
        set(d, 'off', 1);
        for (const id of (k.includes('.') ? [k] : (d.m || []).map(m => k + '.' + m.id))) if (!from.includes(id)) from.push(id);
        const q = Q[k.split('.')[0]]; if ((q.m || []).every(m => m.off)) set(q, 'off', 1);   // maddesiz soru kalmasın
      }
      if (from.length) set(keep, 'from', from);
      if (!yalnizIz) {
        set(keep, 'n', u.n); set(keep, 'o', u.o && u.o.slice());
        for (const [q, v] of Object.entries(u.s || {})) if (Q[q]) { set(Q[q], 't', v.t); set(Q[q], 'q', v.q); }
      }
      if (changed) n++;
    }
    return n;
  }

  const forms = () => ({
    tek: uzman('tek', 'Teknik Servis Uzmanı (Teknisyen)', G_TEKNISYEN, { mes: MESLEKI_TEK, kis: KISISEL_TEK, dis: DIS_TEK }),
    mt: uzman('mt', 'Müşteri Temsilcisi', G_MUSTERI, { over: OVER_MT }),
    mi: uzman('mi', 'Yedek Parça ve Mikro İhracat', G_MIKRO, { over: OVER_MI }),
    oto: uzman('oto', 'Elektrik ve Otomasyon Sorumlusu', G_OTOMASYON, { over: OVER_OTO }),
    yon: yonetici('yon', 'Teknik Servis Yöneticisi', G_YONETICI, { over: OVER_YON }),
    mud: yonetici('mud', 'Bölüm Müdürü', G_MUDUR),
    up: FORM_UP(),
    upoto: FORM_UP_OTO(),
    upmud: FORM_UP_MUD(),
  });

  function seed() {
    const year = new Date().getFullYear();
    const P = (id, name, roleId, title, managerId) => ({ id, name, roleId, title, sicil: '', managerId: managerId || '', active: true });
    const F = forms(); birlestir(F);
    return {
      v: 1,
      settings: {
        company: 'YILMAZ MAKİNE A.Ş.', appTitle: 'Yıllık Performans Değerlendirme', year: year,
        formNo: 'İK/FR/012', logo: '', upFormId: 'up',
        birlesim: birlestir.tur, // tekrar eden sorular birleştirilmiş (yukarıda BIRLESIM)
        scheme: 2,        // "kim kimi değerlendirir" düzeni (Aralık 2026): aşağıdaki görev tanımlarındaki noSelf / upBy / upFormId alanları
        // İK ölçeği: harf → değer.  hr: toplam puanda yetkinlik / görev tanımı ağırlığı (kanaat notu formdaki üst sınır kadar eklenir).
        scale: { A: 95, B: 82, C: 62, D: 37, E: 13 },
        hr: { yet: 80, gor: 10 },
        levels: { A: 'Üstün', B: 'Beklenenin Üstünde', C: 'Başarılı', D: 'Beklenenin Altında', E: 'Yetersiz' },
        bands: [['A', 90, 'Üstün Performans'], ['B', 75, 'Beklenenin Üstünde Performans'], ['C', 50, 'Başarılı'], ['D', 25, 'Beklenenden Az Performans'], ['E', 0, 'Düşük Performans']],
        actions: ['Mevcut pozisyonda geliştirilmesi uygundur', 'Rotasyon için uygundur', 'Kısa zamanda terfi edebilir', '5 yıl içinde bir üst pozisyona terfi edebilir'],
      },
      departments: [{ id: 'ssd', name: 'Satış Sonrası Destek (Teknik Servis)' }],
      /* Kim kimi değerlendirir:
           evaluates = bu görevin İK formuyla değerlendirdiği görevler (yukarıdan aşağı)
           upBy      = bu görevdeki kişiyi kısa formla değerlendiren görevler (aşağıdan yukarı: "değerlendireni değerlendir"),  upFormId = o kısa form
           noSelf    = bu görev öz değerlendirme yapmaz (bölüm müdürü)
           seesSelf  = öz değerlendirmesini görebildiği görevler */
      roles: [
        { id: 'mud', deptId: 'ssd', name: 'Bölüm Müdürü', formId: 'mud', admin: true, noSelf: true, evaluates: ['yon', 'oto', 'tek', 'mt', 'mi'], seesSelf: ['yon', 'oto', 'tek', 'mt', 'mi'], upBy: ['yon', 'oto', 'tek', 'mt', 'mi'], upFormId: 'upmud' },
        { id: 'yon', deptId: 'ssd', name: 'Yönetici', formId: 'yon', admin: false, evaluates: ['oto', 'tek', 'mt', 'mi'], seesSelf: ['tek', 'mt', 'mi'], upBy: ['oto', 'tek', 'mt', 'mi'], upFormId: 'up' },
        { id: 'oto', deptId: 'ssd', name: 'Sorumlu (Elektrik ve Otomasyon)', formId: 'oto', admin: false, evaluates: ['tek', 'mt', 'mi'], seesSelf: [], upBy: ['tek', 'mt', 'mi'], upFormId: 'upoto' },
        { id: 'tek', deptId: 'ssd', name: 'Teknik Servis Uzmanı (Teknisyen)', formId: 'tek', admin: false, evaluates: [], seesSelf: [], upBy: [] },
        { id: 'mt', deptId: 'ssd', name: 'Müşteri Temsilcisi', formId: 'mt', admin: false, evaluates: [], seesSelf: [], upBy: [] },
        { id: 'mi', deptId: 'ssd', name: 'Yedek Parça ve Mikro İhracat', formId: 'mi', admin: false, evaluates: [], seesSelf: [], upBy: [] },
      ],
      // Örnek personel. Gerçek personel listesi koda YAZILMAZ: kurulumdan sonra Yönetim › Personel ekranından girilir
      // ve yalnızca veri dosyasında (veri.json) tutulur. Böylece kod, içinde kişisel veri olmadan paylaşılabilir.
      people: [
        P('p01', 'Örnek Müdür', 'mud', 'Satış Sonrası Destek Bölüm Müdürü', ''),
        P('p02', 'Örnek Yönetici', 'yon', 'Teknik Servis Yöneticisi', 'p01'),
        P('p03', 'Örnek Sorumlu', 'oto', 'Elektrik ve Otomasyon Sorumlusu', 'p02'),
        P('p04', 'Örnek Teknisyen 1', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p05', 'Örnek Teknisyen 2', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p06', 'Örnek Teknisyen 3', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p07', 'Örnek Teknisyen 4', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p08', 'Örnek Teknisyen 5', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p09', 'Örnek Teknisyen 6', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p10', 'Örnek Teknisyen 7', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p11', 'Örnek Teknisyen 8', 'tek', 'Teknik Servis Uzmanı', 'p02'),
        P('p12', 'Örnek Müşteri Temsilcisi', 'mt', 'Müşteri Temsilcisi', 'p02'),
        P('p13', 'Örnek Yedek Parça Sorumlusu', 'mi', 'Yedek Parça ve Mikro İhracat Sorumlusu', 'p02'),
        P('p14', 'Örnek Mikro İhracat Uzmanı', 'mi', 'Mikro İhracat Uzmanı', 'p02'),
      ],
      forms: F,
      recs: {},
      sessions: {},
    };
  }
  seed.birlestir = birlestir;
  seed.tur = birlestir.tur;
  return seed;
});

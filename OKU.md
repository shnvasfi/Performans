# Yılmaz Makine – Yıllık Performans Değerlendirme

## Nasıl çalışır

Uygulama **GitHub'da** durur; ayrıca sunucu gerekmez.

- **Uygulama sayfası** bir GitHub deposundan yayınlanır (GitHub Pages). Personel bu adrese telefonundan, tabletinden ya da bilgisayarından girer.
- **Veriler** (personel listesi, değerlendirmeler, imzalar) ayrı ve **özel** bir GitHub deposunda **şifreli** tutulur. Depoya bakan biri adları da puanları da okuyamaz; herkes yalnızca görmeye yetkili olduğu kayıtları açabilir.
- Herkes, bölüm müdürünün gönderdiği **kişisel bağlantı** ile girer ve ilk girişte o cihaz için kendi **PIN**'ini belirler. Personelin GitHub hesabı açması gerekmez.

## İlk kurulum (bölüm müdürü, bir kez)

GitHub'ın sayfaları İngilizcedir; düğme adları aşağıda aynen yazılıdır.

1. **GitHub hesabı açın:** github.com › *Sign up*. Ücretsiz hesap yeterlidir.
2. **Uygulama deposu:** sağ üstte **+ › New repository**. Ad: `performans`, görünürlük **Public**, **Add a README file** açık › *Create repository*.
3. **Dosyaları yükleyin:** deponun sayfasında **Add file › Upload files**. Şu dosyaları sürükleyip bırakın, sonra *Commit changes*:
   `index.html` · `app.js` · `app.css` · `core.js` · `maas.js` · `gh.js` · `seed.js` · `sw.js` · `manifest.webmanifest` · `icon.svg` · `.nojekyll` · `README.md` · `OKU.md`
   **`veri.json` dosyası ve `yedek` klasörü asla yüklenmez** (içlerinde gerçek personel ve değerlendirmeler vardır).
4. **Sayfayı yayınlayın:** deponun **Settings › Pages** bölümünde *Source: Deploy from a branch*, *Branch: main* ve */ (root)* seçip **Save**. Birkaç dakika sonra adresiniz hazırdır: `https://kullanici-adiniz.github.io/performans/`
5. **Veri deposu:** yine **+ › New repository**. Ad: `performans-veri`, görünürlük **Private**, **Add a README file** açık › *Create repository*.
6. **Erişim anahtarı:** profil resminiz › **Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token**.
   - *Token name:* Performans
   - *Expiration:* No expiration (bir süre seçerseniz, süre dolmadan anahtarı yenilemeniz gerekir)
   - *Repository access:* Only select repositories › `performans-veri`
   - *Permissions › Repository permissions › Contents:* Read and write
   - *Generate token*'a basıp `github_pat_` ile başlayan anahtarı kopyalayın (yalnızca bir kez gösterilir).
7. **Kurulum sihirbazı:** uygulama adresinizi açın › **Bölüm müdürüyüm – ilk kurulumu yap**. Sihirbaz veri deposunun adresini ve anahtarı sorar, sonra PIN'inizi belirlersiniz.
   Uygulamayı daha önce bilgisayarınızda kullandıysanız, oradaki *Yönetim › Ayarlar › Veri dosyasını indir* ile aldığınız dosyayı bu adımda yükleyin; personel, formlar ve yapılmış değerlendirmeler aktarılır.
8. **Kendi bağlantınızı saklayın** (kurulum bitince çıkan düğme; sonradan *Yönetim › Ayarlar*). PIN'inizi unutursanız ya da bilgisayarınız bozulursa verilere ancak bu bağlantıyla dönebilirsiniz. Kimseyle paylaşmayın.
9. **Personele bağlantılarını gönderin:** *Yönetim › Personel*'de listeyi düzenleyip kaydedin, **Eksik bağlantıları üret** ile herkesin kişisel bağlantısını oluşturun. Her bağlantıyı **yalnızca sahibine** gönderin (kişiye özel mesaj ya da e-posta; ortak gruba değil).

## Günlük kullanım

- Personel bağlantısına dokunur, PIN'ini belirler, formlarını doldurur ve imzalar. Sonraki girişlerde yalnızca PIN sorulur.
- **İnternet yokken de çalışılır** (uygulamanın o cihazda bir kez internetle açılmış olması yeterlidir). Yapılanlar cihazda bekler, bağlantı gelince kendiliğinden gönderilir. Üst çubuktaki gösterge durumu söyler: *Senkron* · *Kaydedildi · gönderilecek* · *Çevrimdışı*.
- Değişiklikler GitHub'a **toplu** gönderilir: form doldururken birkaç dakikada bir; imzalarken, çıkış yaparken ve menüdeki *Şimdi eşitle* ile hemen. Başkasının yaptığı değişikliğin sizde görünmesi birkaç dakika sürebilir.
- **PIN unutulursa** kişi kendi bağlantısını yeniden açar ve yeni PIN belirler. Telefon değişirse ya da tarayıcının verileri silinirse yine aynı bağlantı yeterlidir (iPhone, uzun süre açılmayan sayfaların verisini kendiliğinden silebilir).
- **Bağlantı başkasının eline geçerse:** *Yönetim › Personel › Bağlantıyı göster › bağlantıyı yenileyin.* Eski bağlantı geçersiz olur; kişinin gönderdiği değerlendirmeler korunur.
- **Biri ayrılırsa:** *Yönetim › Personel*'de "Aktif" işaretini kaldırıp kaydedin. Ardından GitHub'da yeni bir erişim anahtarı oluşturup *Yönetim › Ayarlar › Erişim anahtarını yenile* ile girin. Diğer herkesin cihazı sonraki girişinde yeni anahtara kendiliğinden geçer; herkes bir kez girdikten sonra (birkaç gün içinde) eski anahtarı GitHub'dan silin. Eski anahtar silindikten sonra giremeyen olursa *Bağlantıyı göster* ile bağlantısını yeniden gönderin.
- **İmzayı geri almak:** *Yönetim › Genel bakış*'ta kişinin adına dokunun › *İmzayı kaldır / formları yeniden aç.*
- **Değerlendirme silmek** (deneme kayıtları, yanlış kişi adına doldurulan form): *Yönetim › Genel bakış*'ta kişinin adına dokunun › silinecek değerlendirmenin yanındaki **Sil**. Yalnızca kurulumu yapan bölüm müdürü silebilir. Silinen değerlendirme **geri getirilemez**; değerlendirmeyi yapan kişi formu baştan doldurabilir. Kişi formlarını imzaladıysa imzası da kalkar. Kayıt, onu görebilen diğer cihazlardan bir sonraki eşitlemede kendiliğinden kalkar.
- **Yedek:** *Yönetim › Ayarlar › Veri dosyasını indir.* Düzenli indirip güvenli bir yerde saklayın; bu dosya herkesin değerlendirmesini açık olarak içerir, kimseyle paylaşmayın.
- **Logo:** firma logosu uygulamada hazır gelir. *Yönetim › Ayarlar*'dan başka bir logo yüklenebilir; "Firma logosuna dön" ile hazır logoya geri dönülür.
- **Uygulamayı güncellemek:** değişen dosyaları uygulama deposuna yeniden yükleyin (*Add file › Upload files*, aynı adlı dosyanın üzerine yazılır). Cihazlar yeni sürümü sonraki açılışta alır.
- **Sürüm numarası:** üst çubukta kurum adının yanında ve giriş ekranının altında yazar (ör. *v12*). Uygulama açıkken yeni bir sürüm yüklenirse ekranın üstünde "Uygulamanın yeni sürümü hazır" uyarısı çıkar; **Yenile**'ye basmak yeterlidir.

## Maaş ve zam planı (yalnızca kurulumu yapan bölüm müdürü)

Ana sayfadaki **Maaş ve zam planı** kartı yalnızca size görünür; kart, **👁 Görünüm** penceresinde işaretlediğinizde çıkar.

- **Puanlar kendiliğinden gelir:** o yıl kişi için *sizin* yaptığınız değerlendirme tamamlandıysa puanı satıra yazılır. İsterseniz elle başka bir puan yazabilirsiniz; kutuyu boşaltınca (ya da değerlendirmedeki puanı yazınca) sizin değerlendirmenize döner.
- Her kişinin o yılki maaşını yazın, **firma zam oranını** girin. Üç görünüm vardır: *Performansa göre* (**Zam oranları** tablosu: hangi puana yüzde kaç zam. Siyah satırın puanı, o yıl puanı olan herkesin **ortalamasıdır** ve kendiliğinden gelir; diğer sınırlar ona göre aynı oranda hesaplanır. Oranlar ve diğer puanlar ekrandan değiştirilebilir), *Oranla zam*, *Yeni maaşı gir*.
- **Kesinleştir** dediğinizde yeni maaşlar kayda geçer ve gelecek yılın başlangıç maaşı olur. Kişinin adına dokununca yıl yıl maaş geçmişi ve notunuz görünür.
- Maaş verileri veri deposunda `m/maas.json` dosyasındadır ve **yalnızca sizin anahtarınızla** şifrelenir; diğer yöneticiler dahil hiç kimse açamaz.
- İndirdiğiniz **CSV, PDF ve yedek dosyaları şifresizdir**; GitHub'a ya da ortak bir klasöre koymayın.

## Bilmeniz gerekenler

- Uygulamanın sayfası ve soru metinleri **herkese açıktır** (adresi bilen açabilir). Personel listesi, değerlendirmeler ve imzalar ise yalnızca veri deposunda, şifreli durur.
- Kişisel bağlantı o kişinin anahtarıdır: bağlantıyı ele geçiren biri PIN belirleyip o kişi adına girebilir. Bağlantılar bu yüzden kişiye özel gönderilir.
- Bağlantıların içinde veri deposuna yazabilen ortak bir erişim anahtarı vardır. Teknik bilgisi olan kötü niyetli bir çalışan başkalarının kayıtlarını **okuyamaz**, ama depodaki dosyaları silebilir ya da bozabilir. Buna karşı güvenceniz düzenli yedektir (*Veri dosyasını indir*).
- Ayarları (personel, görevler, formlar) yalnızca **kurulumu yapan bölüm müdürü** değiştirebilir.
- Veriler şifreli de olsa şirket dışındaki bir hizmette (GitHub) durur; Bilgi İşlem ve İK'ya bilgi verilmesi önerilir.
- GitHub'ın saatlik yazma sınırı vardır. Uygulama gönderimleri bu yüzden toplu yapar; sınır aşılırsa bekleyip kendiliğinden yeniden dener, veri kaybolmaz.

## Başka bir bölüm için kurulum

Uygulama sayfası ortaktır; her bölüm **kendi veri deposunu** kullanır. Böylece bir bölümün müdürü başka bölümün değerlendirmelerini göremez.

1. O bölümün müdürü kendi GitHub hesabında özel bir veri deposu ve erişim anahtarı oluşturur (yukarıdaki 5. ve 6. adım).
2. Aynı uygulama adresini açıp **Bölüm müdürüyüm – ilk kurulumu yap** der ve kendi PIN'ini belirler.
3. **Yönetim › Ayarlar**'dan bölüm adını, **Görevler**'den görevleri ve kimin kimi değerlendireceğini, **Personel**'den kişileri, **Formlar**'dan soru formlarını tanımlar. Hazır formlar "Formu çoğalt" ile kopyalanıp o bölümün işine göre değiştirilebilir.
4. Personeline kişisel bağlantılarını gönderir.

Tek kurulumda birden çok bölüm de tanımlanabilir (Yönetim › Ayarlar › Bölümler); ancak yönetim yetkisi olan kişi bütün bölümlerin kayıtlarını görür. Bu yol yalnızca hepsini tek bir kişi (örneğin İK) yönetecekse uygundur.

## Kendi bilgisayarınızda çalıştırma (isteğe bağlı)

GitHub yerine şirket içindeki bir bilgisayarda da çalıştırılabilir; uygulamanın ilk sürümü böyle kullanılıyordu.

- [Node.js](https://nodejs.org) kurulu bir bilgisayarda `BASLAT.bat` dosyasına çift tıklayın (veya `node server.js`) ve tarayıcıdan `http://<bilgisayar-adresi>:8080` adresini açın. Bu kullanımda kişisel bağlantı yoktur; bölüm müdürü *Yönetim › Personel › Eksik PIN'leri üret* ile herkese PIN verir.
- Tüm veriler klasördeki **`veri.json`** dosyasında tutulur; sunucu her açılışta `yedek/` klasörüne günlük kopya alır. Port `PORT`, veri dosyasının yeri `PD_DATA` ortam değişkeniyle değişir.
- **GitHub'a geçiş:** bu sürümde *Yönetim › Ayarlar › Veri dosyasını indir* ile alınan dosya, GitHub kurulum sihirbazının "Mevcut veri dosyamı yükle" adımında yüklenir.
- `index.html` doğrudan açılırsa ya da giriş ekranında *Yalnızca bu cihazda dene* seçilirse veriler yalnızca o tarayıcıda kalır; denemek içindir.

## Puanlama (İK standardı – Form İK/FR/012)

Hesap, İK'nın "Performans Değerlendirme Sonuç Formu" ile aynıdır; PDF çıktısı da o formun düzenindedir.

**1. Yetkinlikler** (I Mesleki, II Kişisel; yönetici formlarında ayrıca III Yönetimsel)
- Her yetkinlik bir harf alır: A 95 · B 82 · C 62 · D 37 · E 13 (formdaki **DEĞER**).
- Her yetkinliğin İK formundaki **ağırlığı (A)** vardır; ağırlıkların toplamı 100'dür. **P×A = DEĞER × A**.
- Bölüm puanı = bölümün ΣP×A / ΣA. **Yetkinlik Değerlendirme Puanı** = bütün P×A'ların toplamı / 100.
- Uygulamada bir yetkinliğin bir veya birkaç **maddesi** vardır ve her madde ayrı seçilir. Yetkinliğin harfi, maddelerin değer ortalamasının İK harf aralığına düşen harfidir (90+ A · 75+ B · 50+ C · 25+ D · altı E). Örn. B ve C → ortalama 72 → **C**; A, A ve B → 90,7 → **A**. Maddelerin hepsi aynı harfse sonuç o harftir.

**2. Görev Tanımına Göre Yetkinlik**
- Görevler gruplar hâlindedir (örn. Ana Görev ve Sorumluluklar, Parça Takibi, Raporlama). Her görev **0–4 puan** alır: ifadeler sırasıyla 4, 3, 2, 1, 0 puandır; iki ifadenin arasında kalınırsa **ara puan** (3,5 · 2,5 · 1,5 · 0,5) verilir.
- Grubun puanı görevlerinin ortalaması, görev tanımı puanı grupların ortalamasıdır.

**3. Toplam performans**

| Kategori | Hesap | En çok |
|---|---|---|
| Ana Değerlendirme Raporu | Yetkinlik Değerlendirme Puanı × %80 | 80 |
| Görev Tanımına Göre Yetkinlik | (ortalama × 100 / 4) × %10 | 10 |
| Kanaat Notu | değerlendirenin verdiği not | 10 |

Sonuç harfi: A 90–100 Üstün · B 75–89 Beklenenin Üstünde · C 50–74 Başarılı · D 25–49 Beklenenden Az · E 1–24 Düşük.

- **Öz değerlendirmede kanaat notu yoktur**; öz puan, ilk iki kategorinin 100 üzerinden karşılığıdır (yetkinlik × 80 + görev × 10, 90'a bölünür).
- Bir form, bütün maddeleri yanıtlandığında (yönetici değerlendirmesinde ayrıca kanaat notu verildiğinde) tamamlanmış sayılır. Maddeleri yarım kalan bir soru hesaba girmez; o ana kadarki puan "şimdilik" diye gösterilir.
- Harf değerleri ile %80 / %10 ağırlıkları **Yönetim › Ayarlar › Puanlama**'dan, kanaat notunun üst sınırı ve soru ağırlıkları **Yönetim › Formlar**'dan değiştirilir.
- Kısa formlar ("Yöneticimi Değerlendir", "Otomasyon Sorumlusunu Değerlendir", "Bölüm Müdürünü Değerlendir") İK formu değildir; puanı maddelerin düz ortalamasıdır.

## Soru formları

- Yetkinlik başlıkları ve ağırlıkları İK formundakilerle aynıdır (13 yetkinlik; yönetici formlarında 19). Görev tanımı grupları ve görev cümleleri de İK formundaki listedir.
- **A düzeyi (görevlerde 4 puan) bilerek neredeyse ulaşılmaz yazılmıştır:** kusursuz, yıl boyunca tek bir istisnası olmayan ve başkalarına örnek gösterilen kişi. A'ları çok olan kişi terfi adayıdır; çok iyi bir çalışanın doğal karşılığı **B**'dir. B = çok iyi (istisna yılda bir iki kez), C = başarılı / beklenen düzey, D = ancak tarifle ya da hatırlatmayla yapar, E = yetersiz.
- **Teknisyen formu sahaya özeldir.** Aynı İK başlıklarının altında teknisyenin işine göre keskin ayrımlar vardır: *Bilgi Düzeyi* → makine gamı (tek kafa, çift kafa, işleme merkezi), mekanik, elektrik, elektronik, pnömatik ayrı ayrı; *Şirketi Temsil* → kıyafet, tıraş ve kişisel bakım, servis aracının temizliği, müşteri yanında tutum; *Tek Seferde Kurulum ve Servis* → kurulum ve arıza için tekrar gidiş ayrı ayrı; *Müşteri Eğitimi* → eğitimin kapsamı ile uygulatma ve sonuç.
- **Diğer görevlerin formları da göreve özeldir.** İşi görevden göreve değişen beş yetkinlik (*Bilgi Düzeyi, Çözümleme Yeteneği, Yaptığı İşin Kalitesi, İletişim Kurma, Şirketi Temsil*) her görev için o işin diliyle yazılmıştır: müşteri temsilcisinde makine ve parça bilgisi, sistem (ERP, servis kaydı, fatura), garanti ve sözleşme kuralları; mikro ihracatta parça bilgisi, ihracat ve gümrük mevzuatı, yabancı dilde yazışma; otomasyon sorumlusunda PLC ve yazılım, elektrik ve pano, makine gamı, uzak bağlantı; yöneticide teknisyene yol gösterebilme, süreç bilgisi, ekibini ve müşterisini tanıma. Kalan yetkinlikler (inisiyatif, sorumluluk, ekip çalışması…) bütün görevlerde ortaktır; bölüm müdürü formu ortak metinleri kullanır.
- **Görev tanımı ifadeleri sayılabilir eşiklerle yazılmıştır:** 4 = yıl boyunca tek bir istisna yok · 3 = istisna yılda bir iki kez · 2 = ayda bir kadar veya yılda birkaç kez · 1 = sık sık, ancak hatırlatmayla · 0 = yapmaz. Görev cümleleri İK formundakilerle aynıdır.
- **Çalışma disiplini bütün formlarda puanlanır.** Ayrı bir yetkinlik değildir (İK başlıkları ve ağırlıkları değişmez); ilgili yetkinliğin altına madde olarak eklenmiştir: *Sorumluluk Bilinci* → mesai saatlerine uyma (geç gelme, erken çıkma, habersiz ayrılma); *Organize Etme* → plansız izin ve anlık işler yüzünden planın şaşması, işine odaklanma; *İletişim Kurma* → ulaşılabilirlik. Yönetici ve müdür formlarında eşikler bir kademe daha sıkıdır; ayrıca *Kontrol Etme* altında "ekibin mesai, izin ve plan düzeni" maddesi vardır. "Yöneticimi değerlendir" formunda *Çalışma Disiplini* altında mesai ve işinin başında olma, *İş Dağılımı ve Planlama* altında planın son anda değişmemesi sorulur. **Ek izin**; yıllık izin, yasal izinler ve sağlık raporu dışındaki izinlerdir. Bunlar yasal haktır ve puanı etkilemez.
- Sorular, maddeler, düzey ifadeleri ve ağırlıklar **Yönetim › Formlar** ekranından değiştirilir. Her bölümün türü seçilir: **Yetkinlik** (harf × ağırlık) veya **Görev tanımı** (0–4 puan).
- **Varsayılana döndür** düğmesi, seçili formu uygulamayla gelen soru setine geri alır.
- **Tekrar eden sorular birleştirildi (v25, v26).** Aynı şeyi soran maddeler tek maddede toplandı (v26'da mesai, izin ve plan maddeleri de). Var olan kurulumda bölüm müdürü ana sayfadaki **Soruları birleştir** düğmesine bir kez basar; daha önce basmış olsa da yeni bir birleştirme geldiğinde düğme yeniden çıkar. Kalkan maddeler silinmez, **gizlenir**: eski cevaplar kayıtlarda durur. Birleşik maddede, yeniden seçim yapılana kadar eski cevapların **en düşüğü** sayılır; bu yüzden toplam puanlar biraz değişebilir. Gizli maddeler Yönetim › Formlar'da görünmez. Bir bölümü ya da soruyu silerseniz içindeki gizli maddelerin eski cevapları da gider.
- PDF çıktısı: 1. sayfa İK sonuç formu (yetkinlik tablosu, görev tanımı tablosu, kategoriler, toplam), 2. sayfa görüşler ve imzalar. İstenirse "Ek: seçilen ifadeler" sayfası da basılır (PDF önizlemesindeki kutucuk).

## Kim kimi değerlendirir

| Görev | Kendini | Teknisyen, Müşteri Temsilcisi, Mikro İhracat | Otomasyon Sorumlusu | Yönetici | Bölüm Müdürü |
|---|---|---|---|---|---|
| Bölüm Müdürü | – | İK formu | İK formu | İK formu | – |
| Yönetici | öz | İK formu | İK formu | – | kısa form |
| Otomasyon Sorumlusu | öz | İK formu | – | kısa form | kısa form |
| Teknisyen, Müşteri Temsilcisi, Mikro İhracat | öz | – | kısa form | kısa form | kısa form |

- **Yukarıdan aşağı** değerlendirme İK formuyla yapılır (ana sayfada *Ekibimi değerlendir*).
- **Aşağıdan yukarı** değerlendirme kısa formlarla yapılır (ana sayfada *Değerlendireni değerlendir*): *Yöneticimi Değerlendir*, *Otomasyon Sorumlusunu Değerlendir* (uzak bağlantı, program yükleme, stok kodu, garanti kararı, ulaşılabilirlik, adil ve yardımsever tutum – 9 madde) ve *Bölüm Müdürünü Değerlendir* (8 soru). Her kısa formun sonunda iki yazılı görüş kutusu vardır.
- Kısa formları **yalnızca bölüm müdürü görür**; yönetici ve otomasyon sorumlusu kendileri hakkında yazılanı göremez. Bölüm müdürü, kendisi için doldurulan formları kimin doldurduğuyla birlikte görür (form bunu en başta söyler).
- Bölüm müdürü öz değerlendirme yapmaz.
- **Yönetim › Genel bakış** bu çizelgenin canlı hâlidir: her kişi için hangi değerlendirmeyi yapacağı (Evet/Hayır) ve sonucu. *Kim, kimden puan aldı* görünümü aynı tabloyu puanı alan kişiye göre kurar. **Tabloda ortalama yoktur:** bir hücrede birden çok kişi varsa (ör. yöneticinin ekibine verdikleri, ekibin bölüm müdürüne verdikleri) her kişinin net puanı adıyla alt alta yazılır.
- Kişinin satırına dokununca ayrıntı açılır: soru bazında karşılaştırma; kısa formların **açık dökümü** (her sütun bir değerlendiren, her hücre o kişinin o maddeye verdiği harf, en altta verdiği toplam puan; ortalama yalnızca son sütunda ek bilgidir), **en düşük puan alan yönler** ve kimin yazdığıyla birlikte yazılı görüşler.
- Bu düzen **Yönetim › Görevler**'den değiştirilir: *Değerlendirdiği görevler* (İK formu), *Bu görevdeki kişiyi kısa formla değerlendiren görevler*, *Kullanılan kısa form*, *Öz değerlendirme yapmaz*. Kısa formlar **Yönetim › Formlar**'dan düzenlenir veya çoğaltılır.
- **v13 ve öncesinden gelen kurulumlar:** bölüm müdürünün ana sayfasında ve Genel bakış'ta "Yeni değerlendirme düzeni hazır" notu çıkar; **Düzeni uygula** bu çizelgeyi tek seferde kurar. Mevcut değerlendirmeler silinmez. Formlarını imzalamış ve yeni formu doldurması gereken kişilerin imzası kaldırılır; eksik formu doldurup yeniden imzalarlar.

## Kim neyi görür

| Görev | Gördükleri |
|---|---|
| Teknisyen, Müşteri Temsilcisi, Mikro İhracat | Yalnızca kendi formları |
| Sorumlu | Kendi formları ve altındakiler (teknisyen, müşteri temsilcisi, mikro ihracat) için doldurduğu formlar. Onların öz değerlendirmesini görmez. |
| Yönetici | Kendi formları, ekibi için doldurduğu formlar ve teknisyen, müşteri temsilcisi, mikro ihracat çalışanlarının öz değerlendirmesi. Sorumlunun öz değerlendirmesini görmez. |
| Bölüm Müdürü | Her şey |

- Öz değerlendirme, görme yetkisi olanlara **çalışan doldururken de** görünür (imza beklenmez). Ana sayfadaki ekip tablosunda **Öz** sütununda puan olarak yazar; dokununca formun tamamı salt okunur açılır.
- **Tablo görünümü:** Ana sayfada her satır bir kişi, sütunlar **Öz · Sorumlu · Yönetici · Müdür**; mavi sütun sizin değerlendirmenizdir. Formun içinde de her maddede aynı sütunlar vardır ve her şıkta o harfi kimin verdiği görünür. Yalnız görme yetkiniz olan sütunlar çıkar: yönetici, çalışanın kendine verdiğini (**Öz**) görür; bölüm müdürü hepsini görür. Varsayılan ayarda sorumlu ve çalışanlar başkasının verdiğini görmez.
- Kısa formları ("değerlendireni değerlendir": yönetici, otomasyon sorumlusu ve bölüm müdürü için doldurulanlar) yalnızca bölüm müdürü görür.
- Bu yetkiler **Yönetim › Görevler** ekranından değiştirilir.
- **Müdür değerlendirmesini paylaşma:** kurulumu yapan bölüm müdürü, ana sayfadaki **Paylaş** sütunundan bir kişi için yaptığı değerlendirmeyi o kişiye açar. Kişi bunu ana sayfasındaki **Bölüm müdürünüzün değerlendirmesi** kartında salt okunur görür (puanlar, seçilen ifadeler, görüşler; müdürün imza görüntüsü yoktur). Paylaşılan o anki hâlidir; sonradan değiştirirseniz **Güncelle** çıkar. Paylaşım geri alınabilir; kişinin daha önce gördüğü ya da indirdiği kendisinde kalır. Yalnız o kişinin anahtarıyla açılır (`s/<yıl>/<kişi>.json`).
- **Sunum için gizleme:** **Öz · Sorumlu · Yönetici** başlıklarındaki tik kaldırılınca o puanlar ana sayfada, form içinde, kişi ayrıntısında ve Genel bakış'ta gösterilmez. Seçim yalnız o cihazdadır; veriler silinmez.
- **Kişileri gizleme:** ana sayfada kişiye **sağ tıklayın** (tablette uzun basın): *Gizle* ya da *Yalnız … görünsün*. Boş yere sağ tıklayınca *Gizlileri göster* ve *Kimler görünsün…* çıkar; aynı pencere **👁 Görünüm** düğmesiyle de açılır. Gizlenen kişi ana sayfada, Genel bakış'ta, kişi ayrıntısında ve maaş ekranında görünmez. Maaş ekranında biri gizliyken toplamlar ve ayarlar kapanır. **Zam oranları tablosunun ayrı bir seçimi vardır** (*Görünüm* penceresinde ya da tabloya sağ tıklayarak); siyah satırdaki ortalamaya gizlenen kişiler de dahildir. Excel (CSV) ve yedek dosyaları her zaman herkesi içerir.
- **Maaş ve zam planı kartı** ana sayfada yalnız *Görünüm* penceresinde işaretlenirse durur.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `index.html`, `app.js`, `app.css` | Uygulama |
| `core.js` | Yetki kuralları, puanlama |
| `maas.js` | Maaş ve zam planı ekranı (yalnızca kurucu müdür; içinde maaş bilgisi yoktur) |
| `gh.js` | GitHub ile eşitleme ve şifreleme |
| `seed.js` | İlk kurulum verisi: görevler, örnek personel, soru formları |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | Çevrimdışı çalışma / ana ekrana ekleme, uygulama simgesi |
| `.nojekyll` | GitHub'a dosyaları olduğu gibi yayınlamasını söyler (içi boştur) |
| `server.js`, `BASLAT.bat` | Yalnızca kendi bilgisayarınızda çalıştırmak için; GitHub'a yüklenmesi gerekmez |
| `veri.json`, `yedek/` | **GitHub'a yüklenmez.** Kendi bilgisayarınızda çalışan sürümün canlı verisi: personel, PIN özetleri, değerlendirmeler ve günlük yedekleri |

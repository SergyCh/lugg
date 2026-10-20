<?
$MESS["MAIN_OPTION_CACHE_BUTTON_OFF"] = "Önbelleklemeyi devredışı Bırak";
$MESS["MAIN_OPTION_CACHE_BUTTON_ON"] = "Önbelleğe almayı etkinleştir";
$MESS["MAIN_OPTION_CACHE_ERROR"] = "Bileşen önbellekleme türü zaten bu değere ayarlı";
$MESS["MAIN_OPTION_CACHE_OFF"] = "Bileşen Önbellekleme varsayılan olarak devredışı bırakıldı";
$MESS["MAIN_OPTION_CACHE_OK"] = "Önbellek Dosyaları temizlendi";
$MESS["MAIN_OPTION_CACHE_ON"] = "Bileşen Önbellekleme varsayılan olarak etkinleştirildi";
$MESS["MAIN_OPTION_CACHE_SUCCESS"] = "Bileşen önbellekleme türü başarıyla geçiş yaptı";
$MESS["MAIN_OPTION_CLEAR_CACHE"] = "Önbellek Dosyalarını Sil";
$MESS["MAIN_OPTION_CLEAR_CACHE_ALL"] = "Tüm";
$MESS["MAIN_OPTION_CLEAR_CACHE_CLEAR"] = "Temizle";
$MESS["MAIN_OPTION_CLEAR_CACHE_MANAGED"] = "Tüm yönetilen önbellek";
$MESS["MAIN_OPTION_CLEAR_CACHE_MENU"] = "Menü";
$MESS["MAIN_OPTION_CLEAR_CACHE_OLD"] = "Sadece güncel olmayanlar";
$MESS["MAIN_OPTION_CLEAR_CACHE_STATIC"] = "HTML önbelleğindeki tüm sayfalar";
$MESS["MAIN_OPTION_PUBL"] = "Bileşen Önbellekleme ayarları";
$MESS["MAIN_TAB_3"] = "Önbellek Dosyalarını Sil";
$MESS["MAIN_TAB_4"] = "Bileşen önbellekleme";
$MESS["MCACHE_TITLE"] = "Önbellek Ayarları";
$MESS["cache_admin_note1"] = "<p>Otomatik Önbellekleme modu sitenizi inanılmaz derecede hızlandırır!</p>
<p>Otomatik Önbellekleme modunda, bileşenler tarafından işlenen bilgiler o bileşenlerin ayarlarına bağlı olarak yenilenir.</p>
<p>Sayfada önbelleğe alınmış nesneleri yenilemek için yapabileceklerin:</p>
<p>1. İstenen sayfayı aç ve yönetici araç çubuğundaki özel veri güncelle butonuna tıklayarak sayfanın nesnelerini yenile.</p>
<img src=\"/bitrix/images/main/page_cache_en.png\" vspace=\"5\" />
<p>2. Site Düzenle modundayken ilgili bileşenin önbelleği temizle butonuna tıklayabilirsin.</p>
<img src=\"/bitrix/images/main/comp_cache_en.png\" vspace=\"5\" />
<p>3. Bileşen ayarlarını gidip istenen bileşenleri önbellekleme modundan çıkarabilirsin.</p>
<img src=\"/bitrix/images/main/spisok_en.png\" vspace=\"5\" />
<p>Önbellekleme modunu etkin hale getirdikten sonra varsayılan olarak, otomatik önbellekleme ayarı <i>\"Otomatik\"</i> olarak seçilmiş olan tüm bileşenler önbellekten çalışacak şekilde ayarlanır.</p>
<p>Önbellekleme ayarı <i>\"Önbellek\"</i> seçili olan ve önbellekleme süresi sıfırdan (0) büyük olan bileşenler daima önbellekleme modunda çalışır.</p>
<p>Önbellekleme ayarı <i>\"Önbellekleme yapma\"</i> seçili olan ya da önbellekleme süresi sıfıra (0) eşit olan bileşenler daima önbellekleme yapmadan çalışır.</p>";
$MESS["cache_admin_note2"] = "Önbellek dosyaları silindikten sonra tüm görüntülenen içerik yeni verilere göre güncellenir.
                Yeni önbellek dosyaları çağrılan sayfaların önbellek alanlarında kademeli olarak oluşturulacaktır.";
$MESS["cache_admin_note4"] = "<p>Nadiren değişen ve kayıtlı olmayan kullanıcıların en sık ziyaret ettikleri site bölümlerinde HTML önbellekleme önerilir. HTML önbellekleme etkinleştirildiğinde aşağıdaki süreçler gerçekleşir: </p>
<ul style=\"font-size:100%\">
<li>HTML önbellekleme, ekleme maskesinde listelenen ve çıkarma maskesinde listelenmeyen sayfalarda çalışır;</li>
<li>Yetkisiz ziyaretçiler için, sayfa kopyası sistem kontrolü HTML önbelleğinde tutulur. Eğer sayfa önbellekte bulunursa sistem modulleri olmaksızın görüntülenir. İstatistikler ziyaretçiyi izlemez. Tanıtım, Çekirdek ve diğer modüllerde yine yüklenmez;</li>
<li>Eğer Sıkıştıma modülü, sayfa önbellekleme yapılırken yüklü ise, sayfalar sıkıştırılmış olarak gönderilir;</li>
<li>Eğer sayfa için önbellekte kayıt bulunamazsa, olağan şekilde işlenir. Sayfa yüklenmesi tamamlandıktan sonra, sayfanın bir kopyası HTML önbelleğine kaydedilir;</li>
</ul>
<p>Önbellek temizleme:</p>
<ul style=\"font-size:100%\">
<li>Eğer kaydedilen veri disk limitini aşıyorsa, önbellek tümüyle silinir;</li>
<li>Eğer kontrol panelinden herhangi bir veri değiştirilirse de önbellek tümüyle silinir;</li>
<li>Eğer veri sitenin herkese açık sayfalarından gönderilmişse (eklenen yorumlar ya da oylar gibi), önbellekte sadece ilgili bölümler silinir;</li>
</ul>
<p>Unutma; yetkisiz kullanıcılar önbelleğe alınmamış site sayfalarını ziyaret ettiğinde bir oturum başlatılır ve HTML önbellekleme aktif olmaz.</p>
<p>Önemli notlar:</p>
<ul style=\"font-size:100%\">
<li>İstatistikler izlenmez;</li>
<li>Tanıtım modülü sadece HTML önbelleklemenin oluşturulduğu anda çalışacaktır. Not: bu durum harici reklam modüllerini (Google Ad Sense, vb.) etkilemez;</li>
<li>Yetkisiz kullanıcılar için öğe karşılaştırma sonuçları kayıt edilmez (bir oturum başlatılmalı);</li>
<li>Disk alanında DOS-ataklardan korunmak için disk limiti belirlenmeli;</li>
<li>HTML önbellekleme etkinleştirildikten sonra tüm site fonksiyonları kontrol edilmeli (ör: blog yorumları eski blog şablonları ile çalışmayacak, gibi);</li>
</ul>";
$MESS["cache_admin_note5"] = "HTML ön bellekleme bu sürümde her zaman etkindir.";
$MESS["main_cache_files_continue"] = "Devam et";
$MESS["main_cache_files_delete_errors"] = "Silme hataları: #value#";
$MESS["main_cache_files_deleted_count"] = "Silindi: #value#";
$MESS["main_cache_files_deleted_size"] = "Silinen dosyaların boyutu: #value#";
$MESS["main_cache_files_last_path"] = "Geçerli klasör: #value#";
$MESS["main_cache_files_scanned_count"] = "İşlendi: #value#";
$MESS["main_cache_files_scanned_size"] = "İşlenen dosyaların boyutu: #value#";
$MESS["main_cache_files_start"] = "Başlat";
$MESS["main_cache_files_stop"] = "Dur";
$MESS["main_cache_finished"] = "Önbellek dosyaları silindi.";
$MESS["main_cache_in_progress"] = "Önbellek dosyaları siliniyor.";
$MESS["main_cache_managed"] = "Yönetilen Önbellek";
$MESS["main_cache_managed_const"] = "BX_COMP_MANAGED_CACHE sabiti tanımlandı. Yönetilen ön bellek daima etkin.";
$MESS["main_cache_managed_note"] = "<b>Önbellek Bağımlılıkları</b> teknolojisi her değişiklik yapıldığında önbelleği günceller. Bu özellik açıksa, önbelleği ürünler ve haberler için el ile güncellemen gerekmez: site ziyaretçileri her zaman en güncel veriyi görür.

<br><br>Bitrix Önbellekleme Bağımlılığı teknolojisi hakkında daha fazla bilgi al.
<br><br><span style=\"color:grey\">Not: bazı bileşen bu özelliği desteklemeyebilir.</span>";
$MESS["main_cache_managed_off"] = "Yönetilmiş önbellek devredışı bırakıldı (önerilmez).";
$MESS["main_cache_managed_on"] = "Yönetilmiş önbellek etkinleştirildi.";
$MESS["main_cache_managed_saved"] = "Yönetilmiş önbellek ayarları kaydedildi.";
$MESS["main_cache_managed_sett"] = "Yönetilen Önbellek Parametreleri";
$MESS["main_cache_managed_turn_off"] = "Yönetilen önbelleği devredışı bırak (tavsiye edilmez)";
$MESS["main_cache_managed_turn_on"] = "Yönetilen önbelleği etkinleştir";
$MESS["main_cache_wrong_cache_path"] = "Geçersiz önbellek dosyası yolu.";
$MESS["main_cache_wrong_cache_type"] = "Geçersiz önbellek türü.";
?>
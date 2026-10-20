<?
$MESS["SERVICES_INFO"] = "<div> İçindekiler:
  <ul>
    <li><a href='&#35;introduction' title='Genel tanım'>İş Akışı ve İş Süreçleri</a></li>

    <li><a href='&#35;workflow' title=\"'iş akışı' ile kastedilen nedir?\">İş Akışı</a></li>

    <li><a href='&#35;bizproc' title='İş süreci nedir?'>İş Süreçleri</a></li>

    <li><a href='&#35;tipical' title='Tipik bir iş sürecine neler dahildir?'>Tipik Bir İş Süreci</a></li>

    <li><a href='&#35;work' title='Bir iş süreci nasıl oluşturulur'>Bir İş Süreci Oluşturmak</a></li>

    <li><a href='&#35;perfomance' title='Bir iş süreci nasıl yürütülür?'>Bir İş Sürecini Yürütmek</a></li>
   </ul>

  <br />

  <h1><a name='introduction'></a>İş Akışı ve İş Süreçleri</h1>

  <p><b>Bitrix İntranet</b> portal içerisinde takım çalışmasını mümkün kılacak aşağıdaki iki modüle sahiptir. </p>

  <ul>
    <li> <b>İş Akışı</b> modülü, statik ya da dinamik sayfaların ve bilgilerin adım adım işlenmesine imkan verir. Bu modül tüm sürümlerde mevcuttur.</li>

    <li><b>İş Süreci</b> modülü, değişken ya da durum-odaklı süreçleri desteklediği gibi basit, adım adım bilgi bloklarını işlemeye de (ayrı ayrı doğrusal zaman sınırlı süreç) imkan verir. Bu modül  <b>Tipik Süreçler</b> modülü olarak junior sürümlerde mevcuttur. Yeni süreçler oluşturmak için araçlar sağlayan tam sürüm <b>Bitrix İntranet:
      Enterprise Edition</b> sürümünde mevcuttur.</li>
   </ul>

  <p>Süreç yönetim araçlarını iş akışlarına uyarlamanın en ideal yolu kurum içinde dolaşan belgelere uygulanması ve bu uygulamanın iş süreç entegrasyonundan sorumlu kişi tarafından belirlenmesidir. Uyarlama bir portal yöneticisi tarafından gerçekleştirilebilir.
</p>

  <h1><a name='workflow'></a>İş Akışı</h1>

  <p><b>İş Akışı</b> modülü doğrusal belge işlemeye imkan verir. Bu modül, bir belge basitçe, son aşamasına gelene kadar (baskıya girme gibi), bir dizi ardışık adımı geçmesi gerektiğinde uygun bir araçtır.
</p>

  <p>Varsayılan olarak <b>İş Akışı</b> modülü, en basit iş akış şeması için yeterli, üç durum sağlar. Bununla birlikte, gerçek dünyadaki gerçek projeler özel durumlar eklenmesini gerektirir. Özel durumlar, portal yöneticisi ya da durum oluşturma yetkisi verilmiş kişiler tarafından oluşturulabilir.</p>
 <img border='1' title='Belgeler ve Durumlar' alt='Documents and statuses' src='#SITE#images/en/bp/1.png' />

  <p><b>İş Akışı</b> modülü, bir belgeyi bir durumdan diğerine taşımakla görevli kişileri atamayı desteklediği gibi verilen bir durumda bir belgeyi düzenleme yetkisi olan kişilerin listesini yapmaya da imkan verir. Modül, ayarlara bağlı olarak, değişiklikler kaydedilmeden önce geçmiş versiyonların kopyalarını saklayabilir. Yalnızca portal yöneticisi modül ayarlarını değiştirebilir.</p>

  <h1><a name='bizproc'></a>İş Süreçleri</h1>

  <p><b>İş Süreçleri</b> modülü bilgi akışlarını oluşturmak, yürütmek ve yönetmek için kullanılabilecek kapsamlı bir araçtır. Bu modül <b>iş akışı</b> ndan çok daha fazla bilgi yönetim kapasitesi sağlar.</p>

  <p><i>Bir <b>İş Süreci</b> bilgi (ya da belgenin) tanımlı güzergah ya da şema boyunca akışıdır. Bir iş süreci şeması şunları belirler:</i></p>

  <ul>
    <li><i>Bir ya da daha fazla giriş ve çıkış noktası;</i></li>
    <li><i>Belirlenen sırada ya da belirli koşullar altında yerine getirilecek eylemlerin dizilimi (adımlar, basamaklar, işlevler)</i></li>
   </ul>

  <p>Gerçek dünya, en basitinden en karmaşığına, pekçok farklı bilgi akışı gerektirir.
Bir belgenin basımı gibi basit bir süreç, çok çeşitli olası eylemler ve koşullu çatallanmalar içerebilir, çok çeşitli veri girişleri ve kullanıcı bildirimleri gerektirebilir. </p>

  <p><b>İş Süreçleri</b> modülü kullanıcılara iş süreci oluşturup düzenleyebilecekleri bir arayüz sağlar. Bu arayüz olabildiğince basittir ama çok da basit değildir. Bunun anlamı, sıradan bir kullanıcı kapsamlı fonksiyonlara erişebilir ancak iş süreçleri kavramı, bu modülün tüm özelliklerinden faydalanabilmek için, yüksek düzey analitik yetenekleri ve kurum içinde neler olup bittiğine dair derinlemesine bilgiyi harmanlamak gerektiğine işaret eder. </p>

  <p>İş süreci tasarım aracı özünde basit bir görsel <b>sürükle ve bırak</b> blok oluşturma aracıdır.  İş süreci şablonları, görsel editörün özel bir versiyonunda oluşturulmuştur. Bir iş süreci yetkilisi, basit görsel şemaları kullanarak, süreçteki adımları ve sıralarını belirleyebilir, sürece özel ayrıntıları vurgulayabilir.</p>

  <p>Özel bilgi akışı, bir dizi eylemden oluşan iş süreç şablonu tarafından tanımlanır. Bir eylem seçtiğiniz herhangi bir etkinlik olabilir: bir kreasyon yaratma, bir e-posta mesajı gönderme, bir veritabanı kaydı oluşturma, vb. </p>

  <p>Ürün dağıtım paketi, düzinelerce yerleşik eylem ve en yaygın aktivitelerde model olarak kullanılabilecek bazı tipik iş süreçleri içerir.</p>

  <p>İki genel iş süreci türü vardır ve <b>İş Süreçleri</b> modülü ikisini de desteklemektedir: </p>

  <ul>
    <li><b>ardışık iş süreci</b> - bir belgenin önceden tanımlanmış başlangıç ve bitiş noktaları arasındaki bir dizi ardışık eylemin yerine getirildiği iş süreci türüdür. </li>

    <li><b>duruma bağlı iş süreci</b> başlangıç ve bitiş noktasına sahip değildir; iş akışı sürecin durumunu değiştirir. Bazı iş süreçleri, teorik olarak, her hangi bir aşamada sonlanabilir. </li>
   </ul>

  <h2><b>Ardışık İş Süreci</b></h2>

  <p>Ardışık mod genellikle sınırlı ve önceden tanımlı yaşam döngüsü olan süreçler için kullanılır. Bu sürecin tipik bir örneği, bir metin belgesinin oluşturulması ve onaylanmasıdır. Her ardışık süreç genellikle başlangıç ve bitiş noktaları arasında çeşitli eylemler içerir. </p>

  <p><img border='1' alt='Example: simple linear process' title='Örnek: basit doğrusal süreç ' src='#SITE#images/en/bp/2.png' /></p>

  <h2>Duruma Bağlı İş Süreci</h2>

  <p>Bir duruma bağlı yaklaşım, kesin bir zaman aralığı olmayan ve doğası gereği kendini tekrar edebilecek ya da verilen bir duruma geri dönebilecek süreçler için kullanılır (örneğin: sürmekte olan ürün dökümantasyon güncellemeleri). Bu örnekteki durum sadece belgenin hazır olma derecesi ile ilgili bir işaretçiyi değil, aksine bir gerçek dünya süreç döngüsünü tarif eder. </p>

  <p>Duruma bağlı süreç şablonu oluşturmak ardışık süreç oluşturmak kadar basit değildir ancak bilgi işlemeyi otomatikleştirmek için çok geniş bir olasılıklar penceresi açar. Böyle süreçlerin tipik bir şeması, eylemler ve durum değiştirme koşullarını içinde barındıran çeşitli durumları içerir. </p>
 <img border='1' alt='Example: process with statuses' title='Örnek: durumlarla süreç' src='#SITE#images/en/bp/3.png' />
  <p>Bir durumdaki her eylem genellikle sonlu ardışık bir süreçtir. </p>

  <h1><a name='tipical'></a>Tipik İş Süreçleri</h1>

  <p>En yaygın iş süreçleri junior sürümlere (<b>Bitrix İntranet: Office Edition</b> and <b>Bitrix İntranet: Extranet Edition</b>) yalnızca okunabilir yapıda eklenmiştir. Gerekli belgeleri halletmek için onları yapılandırabilirsin ancak mantığını değiştiremezsin. 
<b>Bitrix İntranet:
      Enterprise Edition</b>, standart şablonları düzenleyebileceğin ve kendi iş süreçlerini oluşturabileceğin görsel bir editöre sahiptir. </p>

  <h2>'Basit Onay/Oy' Ardışık Süreci</h2>

  <p>Kararın basit oy çokluğuyla alınacağı durumlar için önerilir. </p>

  <h2>'İlk Onay' Ardışık Süreci</h2>

  <p>Tek bir onay ya da cevabın ('... için bir gönüllüye ihtiyacım var') yeterli olduğu durumlarda önerilir.</p>

  <h2>&quot;Durumlarında Belgeyi Onayla&quot; Duruma Bağlı Süreci</h2>

  <p>Bir belgeyi onaylamak için mutabakat gerektiği durumlar için önerilir. </p>

  <h2>&quot;İki Aşamalı Onay&quot; Ardışık Süreci</h2>

  <p>Bir belge onaylanmadan önce uzmanı tarafından ön değerlendirmeye alınacaksa önerilir. </p>

  <h2>&quot;Uzman Görüşü&quot; Ardışık Süreci</h2>

  <p>Bir belgeye onay ya da ret verecek kişinin o belge için uzman görüşüne ihtiyaç duyduğu durumlarda önerilir. </p>

  <h2>&quot;Belge Oku&quot; Ardışık Süreci</h2>

  <p>Çalışanların bir belgeye aşina olması istendiğinde önerilir. </p>
Belli bir belge türü ile ilgili iş süreçlerini (standart ve kullanıcı-tanımlı) görüntülemek için <img src='#SITE#images/en/bp/4.png' alt='Business processes button' title='İş süreçleri butonu' /> tıklarsan, var olanları düzenleyebileceğin ve yeni süreçler oluşturabileceğin <b>İş Süreç Şablonları</b> sayfası açılır.</p> <img border='1' src='#SITE#images/en/bp/11.png' alt='Business processes page' title='İş süreçleri sayfası' />
  <h1><a name='work'></a>Bir İş Süreci Oluşturma</h1>

  <p>İş süreçleri oluşturmak ve düzenlemek için, yalnızca <b>Bitrix İntranet:
      Enterprise Edition</b> sürümünde mevcut olan, özel görsel editöre ihtiyacın olacak.
</p>

  <p>Bir iş süreci oluşturmadan önce süreç türünü seçmen gerekir: 
   ardışık ya da duruma bağlı tür seçimin görsel editörün yerleşim düzenini belirleyecek. Tür seçimini <b>İş Süreç Şablonları</b> formundaki içerik araç çubuğu kontrollerini kullanarak yapabilirsin.</p>

  <p>Bir iş süreci oluşturmanın ilk adımı parametreleri belirlemektir. Süreç parametreleri bir komut, eylem ya da koşul ile erişilebilen verilerdir. Parametreleri tanımladıktan sonra devam edebilir ve süreci oluşturabilirsin. </p>
 <img border='1' title='Süreç parametrelerini ayarlamak' alt='Setting process parameters' src='#SITE#images/en/bp/6.png' />

  <h2>Duruma Bağlı Süreç Oluşturmak</h2>

  <p>İlk olarak, Durum Ekle butonunu kullanarak gerekli durumları oluştur ve yapılandır. Sonra, her durum için komutları oluştur. Her komut ayrı bir ardışık süreci temsil eder. </p>

   <img border='1' src='#SITE#images/en/bp/7.png' alt='Assigning actions in statuses' title='Durumlara eylemler atamak ' />

  <h2>Ardışık Süreç Oluşturmak</h2>

  <p>Bir ardışık süreç oluşturduğunda, görsel editör bir dizi özelleştirilebilir eylem gösterir. </p>

  <p>Görsel editör eylem eklemek için popüler sürükle-bırak tekniğini kullanır. Komutlar eklendikten sonra parametrelerini yapılandır. Her komutun parametreleri için kendi diyalog penceresi vardır. </p>

 <img border='1' title='Görsel editörde eylem eklemek ' alt='Adding actions in the visual editor' src='#SITE#images/en/bp/8.png' />
  <h1><a name='perfomance'></a>Bir İş Süreci Çalıştırmak</h1>

  <p>Oluşturulan (ya da mevcut) iş süreci, parametrelerine bağlı olarak elle ya da otomatik olarak çalıştırılabilir. Bu seçim sürecin çalışmasını etkilemez. Bir sürecin birden fazla örneği olabilir, herbiri bağımsız çalışır. </p>

  <p>Belirli bir belgede bir iş sürecini çalıştırmak için, belgenin eylem menüsünde bulunan <b>Yeni İş Süreci</b> komutunu seç ve listeden gerekli iş sürecini seç. </p>

 <img border='1' src='#SITE#images/en/bp/5.png' alt='Launching a business process for a document' title='Bir belge için bir iş süreci çalıştırmak' />

  <p>İş süreci parametreleri penceresi açıldığında, parametreleri belirle ve <b>Başlat</b> butonuna tıkla.</p>

 <img border='1' title='Bir iş süreci kurmak' alt='Setting up a business process' src='#SITE#images/en/bp/9.png' />
  <p>Eğer bir iş süreci bildirim seçeneği sunuyorsa, süreç ilgili kişiye ulaştığında kendisine bir bildirim gönderilir. O noktada kişinin bir eylemde bulunması gerekir. Atanan görevi görmek ve gereğini yerine getirmek için kişi, kişisel sayfasındaki <b>İş Süreçleri</b> sekmesini açabilir.
</p></div>
";
$MESS["SERVICES_TITLE"] = "İş Süreçleri";
?>
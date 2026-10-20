<?
$MESS["CONTENT"] = "<div> İçerikler:
  <ul>
    <li><a href=\"#bizproc\" title=\"İş süreci nedir?\">İş Süreçleri</a></li>

    <li><a href=\"#tipical\" title=\"en yaygın iş süreçleri nelerdir?\">Tipik İş Süreçleri</a></li>

    <li><a href=\"#work\" title=\"Bir iş süreci nasıl oluşturulur?\">Bir İş Süreci Oluşturma</a></li>

    <li><a href=\"#perfomance\" title=\"Bir iş sürecini nasıl çalıştırırım?\">Bir İş Sürecini Çalıştırma</a></li>
   </ul>
  <h1><a name=\"bizproc\"></a>İş Süreçleri</h1>

  <p><b>İş süreçleri</b> kavramı, bilgi akışları oluşturmak, sürdürmek ve yönetmek için kullanılacak bir aracı ifade eder.</p>

  <p><i>Bir <b>İş Süreci</b> bilginin (ya da belgenin) tanımlı rotada ya da şemada akmasıdır. Bir iş süreci şeması ile şunları belirtebilir:</i></p>
  <ul>
    <li>bir ya da daha fazla <i>giriş ve çıkış noktası</i> (süreç başlangıcı ve bitişi) </li>
    <li>iş süreci algoritması tarafından yerine getirilecek bir <i>eylem sırası (adımlar, aşamalar, fonksiyonlar)</i></li>
   </ul>
  <p>Gerçek hayatta farklı bilgi akışları için kapsamlı diziler, çok basitten çok karmaşığa şemalar olduğu varsayılır. Bir belgenin yayınlanması gibi basit bir süreç çok farklı eylemler gerektirebilir ve pek çok veri girişi ve kullanıcı bildirimleri gerekebilir.</p>

   <p><b>İş süreçleri</b> sıradan bir kullanıcının, hayal edilebilen her şekilde bilgi ve eylem akış şemaları oluşturabilmesine imkan verir. İş süreci editörü olabilecek en basit şekilde tasarlanmıştır, yani programcı olmayan herhangi bir çalışan, çok sayıda fonksiyona ve özelliğe erişebilir. Bununla birlikte, iş süreçlerinden tam bir fayda sağlayabilmek için, ortalamanın üzerinde bir analitik düşünme yeteneği ile şirkette gerçekte neler olup bittiğine dair derinlemesine bir bilginin birleşmesi gerekir.</p>
<p>İş süreci tasarlayıcı özünde basit bir blok <b>sürükle bırak</b> görsel editörüdür. İş süreci şablonları görsel editörün özel bir sürümünde oluşturulmuştur. Bir iş süreci geliştiricisi basit görsel şemalar kullanarak, süreç adımlarını ve sırasını belirleyebilir, sürece özel detaylara vurgu yapabilir.</p> 
<p>Çoklu eylemlerden oluşan belli bir bilgi akışı iş süreci tarafından tanımlanır. Bir eylem seçtiğiniz herhangi bir olay olabilir: bir belge oluşturmak, bir e-posta mesajı göndermek, bir veritabanı kaydı eklemek, vb. </p>
<p>Sistem halihazırda düzinelerce eylem ve bazı yaygın iş süreçlerini içerir. Bunlar en yaygın iş aktivitelerinin modelleri olarak kullanılabilir</p>
<p>İki yaygın iş süreci türü vardır: </p>
 <ul>
    <li>a <b>sıralı iş süreci</b> başlangıç ve bitiş noktaları önceden belirlenmiş, bir dizi ardışık eylemi ifade eder; </li>
    <li>a <b>duruma bağlı iş süreci</b> başlangıç ve bitiş noktası olmayan, süreç durumu iş akışı tarafından çalışma sırasında değiştirilen süreçtir. Bu tarz iş süreçleri teorik olarak herhangi bir aşamada sonlanabilir.</li>
   </ul>

  <h2>Sıralı İş Süreci</h2>

  <p>Sıralı mod genellikle yaşam döngüsü kısıtlı ve ön tanımlı süreçler için kullanılır. Bu sürecin tipik bir örneği, bir metin belgesinin üretilmesi ve onaylanmasıdır. Her sıralı süreç genellikle başlangıç ve bitiş noktaları arasında çeşitli eylemler içerir. </p>
  <p><img border=\"1\" alt=\"Example: simple linear process\" title=\"Örnek: basit lineer\" src=\"/images/bp/en/2.png\" /></p>

  <h2>Duruma Bağlı İş Süreci</h2>

  <p>Duruma bağlı yaklaşım, işin doğası gereği tanımlı bir son tarihi olmayan, koşullara göre tekrar edebilen ya da başa dönebilen süreçlerde kullanılır (örneğin: ürün dokümantasyonunun devam eden güncellemeleri). Burada durum, sadece belgenin ilerleme derecesini gösteren bir işaret değildir, gerçek hayat süreç döngüsünü tanımlar. </p>
  <p>Duruma bağlı süreç şablonu oluşturmak sıralı süreç oluşturmak kadar basit değildir ancak bilgi sürecini otomatikleştirmek için geniş olanaklar sunar. Bu tarz süreçlerin tipik bir şeması, eylemler ve durum değişiklik koşulları içeren çeşitli durumlardan oluşur. </p>
 <img border=\"1\" alt=\"Example: process with statuses\" title=\"Örnek: durumlara bağlı süreç\" src=\"/images/bp/en/3.png\" />
  <p>Bir durumdaki her eylem genellikle sonlu bir sıralı süreçtir.</p>

  <h1><a name=\"tipical\"></a>Tipik İş Süreçleri</h1>

<p>Sistem pek çok kullanıma hazır tipik iş süreçleri ile gelir. Görsel iş süreçleri editörünü kullanarak bu iş süreçlerini şirketinizin bilgi akışlarına uyacak şekilde yapılandırabilirsiniz.p>
  <h2>\"Basit Onay/Oylama\" Sıralı Süreci</h2>

  <p>Bir karar oyların basit çoğunluğu ile alınacağı zaman önerilir. </p>

  <h2>\"İlk Onay\" Sıralı Süreci</h2>

  <p>Tek bir onay ya da cevabın yeterli olduğu durumlarda (\"Bir gönüllüye ihtiyacım var!\") önerilir.</p>

  <h2>&quot; Koşullu Doküman Onayı&quot; Duruma Bağlı Süreci</h2>

  <p>Bir belgenin onaylanması için ortak karar gerektiğinde önerilir. </p>

  <h2>&quot;İki Aşamalı Onay&quot; Sıralı Süreci</h2>

<p>Bir belgenin onaylanması için öncelikle bir uzman değerlendirmesi gerektiğinde önerilir</p>

  <h2>&quot;Uzman Görüşü&quot; Sıralı Süreci</h2>

  <p>Bir belgeyi onaylayacak ya da reddecek kişi bir uzman yorumuna ihtiyaç duyduğunda önerilir.</p>

  <h2>&quot;Belge Okuma&quot; Sıralı Süreci</h2>

  <p>Çalışanların bir belge hakkında fikir sahibi olmaları istendiğinde önerilir. </p>
  <p>Belli bir belgeyle ilişkili iş süreçlerini (standart ya da kullanıcı tanımlı) menüden <b>Daha fazla</b> butonuna tıklayıp <b>İş süreçlerini</b> seçerek görüntüleyebilirsiniz: </p>
  <p><img border=\"1\" src=\"/images/bp/en/4.png\" alt=\"View business processes\" title=\"İş süreçlerini göster\" /></p>
<p>Bu işlem, var olan iş süreçlerini düzenleyip yenilerini oluşturabileceğiniz <b>İş Süreci Şablonları</b> sayfasını açacaktır. </p>
  <p><img border=\"1\" src=\"/images/bp/en/11.png\" alt=\"Business processes page\" title=\"İş süreçleri sayfası\" /></p>
  <h1><a name=\"work\"></a>Bir İş Süreci Oluşturmak</h1>

  <p>Bir iş süreci oluşturmak ve düzenlemek için görsel iş süreci editörünü kullanacaksınız.</p>

  <p>Bir iş süreci oluşturmadan önce, süreç tipini seçmelisiniz: sıralı ya da duruma bağlı seçiminiz görsel editörün yerleşimini belirleyecek. Tip <b>İş Süreci Şablonları</b> formunun içerik araç çubuğu kontrolleri kullanılarak seçilebilir. </p>

  <p>Bir iş süreci oluşturulurken atılacak ilk adım parametreleri tanımlamaktır. Süreç parametreleri herhangi bir komut, eylem ya da koşulla erişilebilen verilerdir. Parametreler tanımlandıktan sonra devam edebilir ve süreci oluşturabilirsiniz. </p>
 <img border=\"1\" title=\"Süreç parametrelerini ayarlamak\" alt=\"Setting process parameters\" src=\"/images/bp/en/6.png\" />

  <h2>Duruma Bağlı Süreç Oluşturmak</h2>

  <p>Öncelikle, Durum Ekle butonunu kullanarak gerekli durumları oluşturup yapılandırın. Ardından her durum için komutlar oluşturun. Her komut ayrı bir sıralı süreci ifade eder.</p>
   <img border=\"1\" src=\"/images/bp/en/7.png\" alt=\"Assigning actions in statuses\" title=\"Eylemlerin durumlara atanması\" />

  <h2>Sıralı Süreç Oluşturmak</h2>

  <p>Bir sıralı süreç oluşturduğunuzda, görsel editör özelleştirilebilir eylem setleri gösterir.</p>

  <p>Görsel editörde eylemleri eklemek için sürükle bırak tekniği kullanın. Eklenen komutun parametrelerini yapılandırın. Her komut özel parametreler penceresine sahiptir.</p>
 <img border=\"1\" title=\"Görsel editörde eylemler eklemek\" alt=\"Adding actions in the visual editor\" src=\"/images/bp/en/8.png\" /><br /><br />
  <h1><a name=\"perfomance\"></a>İş Süreci Çalıştırmak</h1>
<p>Bir iş süreci parametrelerine bağlı olarak manuel ya da otomatik olarak çalıştırılabilir. Başlatma modu çalıştırmayı etkilemez. Bir sürecin, her biri bağımsız çalışan, birden fazla kopyası olabilir</p>
  <p>Belli bir belge üzerinde bir iş sürecini çalıştırmak için, belge eylem menüsündeki <b>Yeni İş Süreci</b> komutuna tıklayın ve istediğiniz iş sürecini listeden seçin.</p>
 <img border=\"1\" src=\"/images/bp/en/5.png\" alt=\"Launching a business process for a document\" title=\"Bir iş sürecini bir belge için çalıştırmak\" />
<p>İş süreci parametreleri penceresi açıldıktan sonra, parametreleri girin ve <b>Başlat</b> butonuna tıklayın.</p>
 <img border=\"1\" title=\"Bir iş sürecini kurmak\" alt=\"Setting up a business process\" src=\"/images/bp/en/9.png\" />
  <p>Eğer bir iş süreci bildirim seçenekleri sunuyorsa, süreçle ilgili bir eylemi yerine getirmesi gerektiği noktaya gelindiğinde çalışana bir bildirim gönderilir. Çalışanın, bir iş süreci tarafından atanan görevlerini görüntülemek ve yerine getirmek için sol menüdeki <b>Çalışma Alanım</b> altında bulunan <b>İş süreçleri</b> linkine tıklaması gerekir.</p>
</div>";
$MESS["TITLE"] = "İş Süreçleri";
?>
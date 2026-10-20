<?
$MESS["DAV_HELP_NAME"] = "DAV Modülü";
$MESS["DAV_HELP_TEXT"] = "DAV modülü, iPhone ve iPad gibi CalDAV ve/veya CardDAV protokollerini destekleyen tüm yazılım ve donanımlarla portal arasında takvimlerin ve kişilerin senkronizasyonuna imkân sağlar. Yazılım desteği Mozilla Sunbird, eM Client ve bazı diğer yazılım uygulamalarınca sağlanır. <br><br>
<ul>
<li><b><a href=\"#caldav\">CalDAV kullanarak bağlan</a></b>
<ul>
<li><a href=\"#caldavipad\">iPhone’a bağlan</a></li>
<li><a href=\"#carddavsunbird\">Mozilla Sunbird’e bağlan</a></li>
</ul>
</li>
<li><b><a href=\"#carddav\">CardDav kullanarak bağlan</a></b></li>
</ul>

<br><br>

<h3><a name=\"caldav\"></a> CalDav kullanarak bağlan</h3>

<h4><a name=\"caldavipad\"></a> iPhone’a bağlan</h4>

Apple cihazını CalDAV’ı destekelemesi için ayarla: 
<ol>
<li><b>Ayarlar</b> a tıkla ve <b>Hesaplar ve Parolalar</b>ı seç.</li>
<li><b>Hesap Ekle</b> ye tıkla.</li>
<li><b>Diğer</b> e &gt; <b>CalDAV Hesabı Ekle</b> ye tıkla.</li>
<li>Bu website adresini sunucu olarak (#SERVER#) belirle. Kullanıcı adını ve şifreni kullan.</li>
<li>Basit Doğrulamayı kullan.</li>
<li>Port numarasını belirlemek için, hesabı kaydet ve düzenlemek için tekrar aç.</li>
</ol>

Takvimlerin \"Takvim\" uygulamasında görünecek.<br/>
Diğer kullanıcıların takvimlerine bağlanmak için aşağıdaki bağlantıları kullan: <br/>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/</i><br7>
ve<br/>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/</i><br/>

<br/><br/>

<h4><a name=\"carddavsunbird\"></a>Mozilla Sunbird’e Bağlan</h4>

Mozilla Sunbird’ü CalDAV ile kullanmak için yapılandır: 
<ol>
<li>Sunbird’ü çalıştır ve <b>Dosya &gt; Yeni Takvim</b> i seç.</li>
<li><b>Ağ Üzerinde</b> yi seç ve <b>Devam</b>ı tıkla.</li>
<li><b>CalDAV</b> biçimini seç.</li>
<li><b>Konum</b> alanına, şunu gir:<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/calendar_ID/</i><br>
ya da<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/calendar_ID/</i><br>
ve <b>Devam</b> a tıkla.</li>
<li>Takvimine bir isim ver ve bir renk seç.</li>
<li>Kullanıcı adını ve şifreni gir.</li>
</ol>

<br><br>

<h3><a name=\"carddav\"></a>CardDav kullanarak bağlan</h3>

Apple cihazını CardDAV’ı destekelemesi için ayarla: 
<ol>
<li><b>Ayarlar</b> a tıkla ve <b>Hesaplar ve Parolalar</b>ı seç.</li>
<li><b>Hesap Ekle</b> ye tıkla.</li>
<li><b>Diğer</b> e &gt; <b>CardDAV Hesabı Ekle</b> ye tıkla.</li>
<li>Bu website adresini sunucu olarak (#SERVER#) belirle. Kullanıcı adını ve şifreni kullan.</li>
<li>Basit Doğrulamayı kullan.</li>
<li>Port numarasını belirlemek için, hesabı kaydet ve düzenlemek için tekrar aç.</li>
</ol>

Takvimlerin \"Takvim\" uygulamasında görünecek.<br/>
";
?>
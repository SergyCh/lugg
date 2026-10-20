<?php
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_OFF"] = "Güvenlik Modülü Veritabanındaki Oturum Verilerini Depolama";
$MESS["SEC_SESSION_ADMIN_DB_BUTTON_ON"] = "Oturum Verisini Güvenlik Modülü Veritabanında Depola";
$MESS["SEC_SESSION_ADMIN_DB_NOTE"] = "<p>Çoğu web saldırısı yetkili kullanıcı oturum bilgisini çalar. <b>Oturum Koruma</b> özelliğini etkinleştirmek bu hırsızlığı anlamsız hale getirir.</p>
<p>Standart oturum koruma seçeneklerine ek olarak grup tercihlerini ayarlayabilirsiniz, <b>proaktif oturum koruma</b>:
<ul style='font-size:100%'>
<li>oturum kimliği periyodik olarak değiştirilir ve sıklık ayarlanabilir;</li>
<li>oturum bilgileri modül tablosunda depolanır.</li>
</ul>
<p>Oturum bilgilerini modül veritabanında depolamak verilerin diğer sanal sunucularda çalışan scriptler tarafından çalınmasını önler. Böylece sanal hosting yapılandırma hataları, hatalı geçici klasör izin ayarları ve işletim sistemiyle ilişkili diğer problemler ortadan kaldırılmış olur. Ayrıca veritabanı sunucusundaki boşaltma operasyonları ile dosya sistemi üzerindeki baskıyı azaltır.</p>
<p><i>Yüksek düzey güvenlik için önerilir.</i></p>";
$MESS["SEC_SESSION_ADMIN_DB_OFF"] = "Oturum verisi, Güvenlik modülü veritabanında kaydedilmedi.";
$MESS["SEC_SESSION_ADMIN_DB_ON"] = "Oturum verisi, Güvenlik modülü veritabanında kaydedildi.";
$MESS["SEC_SESSION_ADMIN_DB_WARNING"] = "Dikkat! Oturum modunu açıp kapatmak hali hazırda oturum açmış kullanıcıların oturumlarını kaybetmelerine sebep olabilir (oturum verisi yok edilecektir).";
$MESS["SEC_SESSION_ADMIN_SAVEDB_TAB"] = "Veritabanındaki oturumlar";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_OFF"] = "Kimlik Değişimini devredışı Bırak";
$MESS["SEC_SESSION_ADMIN_SESSID_BUTTON_ON"] = "Kimlik Değiştir etkinleştirme";
$MESS["SEC_SESSION_ADMIN_SESSID_NOTE"] = "<p>Eğer bu özellik etkinse, oturum kimliği belirtilen zaman aralıklarında değişecek. Bu işlem sunucunun yükünü arttıracaktır ancak bariz bir şekilde anlık kullanım için yapılmayan kimlik hırsızlığını anlamsız hale getirecektir. </p>
<p><i>Yüksek düzey güvenlik için önerilir.</i></p>";
$MESS["SEC_SESSION_ADMIN_SESSID_OFF"] = "Oturum Kimliği değişimi devredışı.";
$MESS["SEC_SESSION_ADMIN_SESSID_ON"] = "Oturum Kimliği değişimi etkin.";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB"] = "Kimlik Değişimi";
$MESS["SEC_SESSION_ADMIN_SESSID_TAB_TITLE"] = "Oturum kimliğinin periyodik değişimini yapılandır";
$MESS["SEC_SESSION_ADMIN_SESSID_TTL"] = "Oturum Kimliği Ömrü, sn.";
$MESS["SEC_SESSION_ADMIN_SESSID_WARNING"] = "Oturum kimliği Proaktif Koruma modülü ile uyumlu değil. session_id() fonksiyonu ile dönen belirteç 32 karakterden uzun olmamalı ve içinde sadece latin harfleri ve rakamlar olmalı.";
$MESS["SEC_SESSION_ADMIN_TITLE"] = "Oturum Koruması";

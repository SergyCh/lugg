<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "Kesalahan menjalankan permintaan";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "detik lalu";
$MESS["INTR_MAIL_CHECK_TEXT"] = "Terakhir diperiksa pada #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "Tidak ada data untuk status domain";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "Pemeriksaan surat berikutnya dalam #DATE#";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "Anda ingin memutus hubungan domain?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "Anda ingin melepaskan domain?<br>Semua kotak surat yang terlampir ke portal akan dilepaskan juga!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "nama tidak valid";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "Nama domain dapat termasuk karakter Latin, angka, dan tanda hubung; tidak dapat dimulai atau diakhiri dengan tanda hubung, atau mengulang tanda hubung di posisi 3 dan 4. Akhiri nama dengan <b>.ru</b>.";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "Verifikasi";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = "Pilih nama dalam domain .ru";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "Pilih Domain";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "masukkan nama";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "Saya menerima syarat-syarat <a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">Perjanjian Lisensi</a>";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "Jika Anda tidak memiliki domain yang dikonfigurasi untuk digunakan dengan Yandex Hosted E-Mail, lakukan sekarang.
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\">Buat akun Yandex Hosted E-Mail</a> atau gunakan kotak surat yang sudah ada jika Anda punya.
- <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">Lampirkan domain Anda</a> ke Yandex Hosted E-Mail<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup><br/>
- Verifikasi kepemilikan domain Anda <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup><br/>
- Konfigurasi rekaman MX <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup> atau limpahkan domain Anda ke Yandex <sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup>
<br/><br/>
Setelah akun Yandex Hosted E-Mail Anda dikonfigurasi, lampirkan domain Anda ke Bitrix24 Anda:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">Dapatkan token</a> (isi bidang formulir dan klik \"Dapatkan token&quot;. Setelah token muncul, salin ke Clipboard)<br/>
- Tambahkan domain dan token ke parameter.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "Langkah&nbsp;1.&nbsp;&nbsp;Konfirmasi kepemilikan domain";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "Unggah file bernama <b>#SECRET_N#.html</b> ke direktori akar situs web Anda. File harus berisi teks: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "Untuk mengonfigurasi rekaman CNAME, Anda perlu memiliki akses tertulis ke rekaman DNS dari domain Anda pada pencatat atau layanan hosting web yang dengannya Anda mendaftarkan domain. Anda akan menemukan pengaturan ini di dalam akun Anda atau panel kontrol.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "Nama rekaman: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail-#SECRET_N#</b> (atau <b>yamail-#SECRET_N#.#DOMAIN#.</b> yang bergantung pada antarmuka. Perhatikan titik di akhir.)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "Tentukan nilai-nilai ini:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "Tipe rekaman: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "Nilai: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (sekali lagi, perhatikan titik)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "Tetapkan alamat e-mail kontak di dalam info pendaftaran domain Anda ke <b>#SECRET_N#@yandex.ru</b>. Gunakan panel kontrol pencatat domain untuk menetapkan alamat e-mail.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "Ubah alamat ini ke e-mail asli Anda segera setelah domain dikonfirmasi.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_HINT"] = "Jika Anda memiliki pertanyaan tentang memverifikasi kepemilikan domain Anda, silakan menghubungi helpdesk di <a href=\"https://helpdesk.bitrix24.com/\" target=\"_blank\">helpdesk.bitrix24.com</a>.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "atau";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "Anda perlu mengonfirmasi bahwa Anda memiliki nama domain ditentukan menggunakan salah satu metode berikut ini:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "Langkah&nbsp;2&nbsp;&nbsp;Konfigurasi rekaman MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "Hapus semua rekaman MX dan TXT lainnya yang tidak terkait dengan Yandex. Perubahan yang dilakukan pada rekaman MX mungkin perlu waktu beberapa jam hingga tiga hari untuk memperbarui di seluruh internet.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "Buat rekaman MX baru dengan parameter berikut ini:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "Nama rekaman:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (atau <b>#DOMAIN#.</b> - jika diperlukan. Perhatikan titik di akhir)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "Prioritas: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "Setelah Anda mengonfirmasi kepemilikan domain, Anda akan harus mengubah rekaman MX yang berhubungan di hosting web Anda.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "Konfigurasi rekaman MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "Tipe rekaman:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "Nilai:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "Untuk menghubungkan domain Anda ke Bitrix24, ada beberapa langkah.";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = "maks. 63 karakter sebelum .ru";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "nama ini tersedia";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "nama ini tidak tersedia";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "Domain tidak dikonfirmasi";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "Rekaman MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "Setelah terhubung, Anda tidak akan dapat mengubah nama domain<br>atau mendapatkan yang lain karena Anda dapat mendaftarkan<br>hanya satu domain untuk Bitrix24 Anda.<br><br>Jika Anda melihat nama <b>#DOMAIN#</b> benar, konfirmasi domain baru Anda.";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "Silakan periksa apakan Anda sudah memasukkan nama domain dengan benar.";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "Lepaskan";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "Simpan";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "Lampirkan";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "Nama domain mungkin memerlukan waktu 1 ham hingga beberapa hari untuk dikonfirmasi.";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = "sedikitnya dua karakter sebelum .ru";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "Dikonfirmasi";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "Tidak dikonfirmasi";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "Rekaman MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "Status tautan domain";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "Domain dikonfirmasi";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "Tunjukkan opsi lainnya";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "Silakan datang dengan nama lain atau pilih satu";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "Mencari kemungkinan nama...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "Jika domain Anda dikonfigurasi untuk bekerja dalam Yandex.Mail untuk domain, cukup masukkan nama domain dan token di dalam formulir di bawah ini";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "Domain sekarang ditautkan ke portal Anda";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "Domain untuk email Anda";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "Menunggu konfirmasi";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "Rekaman MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "Periksa";
$MESS["INTR_MAIL_GET_TOKEN"] = "dapatkan";
$MESS["INTR_MAIL_INP_CANCEL"] = "Batal";
$MESS["INTR_MAIL_INP_DOMAIN"] = "Nama domain";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "Karyawan dapat mendaftarkan kotak surat di dalam domain ini";
$MESS["INTR_MAIL_INP_TOKEN"] = "Token";
$MESS["INTR_MAIL_MANAGE"] = "Konfigurasi kotak surat karyawan";
?>
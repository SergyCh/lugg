<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "Ralat dalam melaksanakan pertanyaan";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "beberapa saat lalu";
$MESS["INTR_MAIL_CHECK_TEXT"] = "Disemak terakhir pada #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "Tiada data untuk status domain";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "Semak mel seterusnya pada #DATE#";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "Adakah anda ingin memutuskan sambungan domain?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "Adakah anda hendak memisahkan domain?<br>Semua peti surat yang dilampirkan ke portal akan dipisahkan juga!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "nama tidak sah";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "Nama domain boleh termasuk aksara Latin, digit dan sempang; tidak boleh bermula atau berakhir dengan sempang, atau ulangi sempang pada kedudukan 3 dan 4. Tamatkan nama dengan <b>.ru</b>.";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "Sahkan";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = "Pilih nama dalam domain .ru";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "Pilih Domain";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "masukkan nama";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "Saya menerima terma <a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">Perjanjian Lesen</a>";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "Jika anda tidak mempunyai domain yang dikonfigurasikan untuk digunakan dengan Yandex Hosted E-Mail, lakukannya sekarang.
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\">Cipta akaunYandex Hosted E-Mail</a>atau gunakan peti surat yang ada jika anda mempunyai satu. 
- <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">Lampirkan domain anda</a>Yandex Hosted E-Mail<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"Bagaimana saya melakukannya?\">?</a>)</sup><br/>
- <sup>Sahkan pemilikan domain anda <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"Bagaimana saya melakukannya?\">?</a>)</sup><br/>
- Tetapkan rekod MX <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"Bagaimana saya melakukannya?\">?</a>)</sup> atau tugaskan domain anda ke Yandex<sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"Bagaimana saya melakukannya?\">?</a>)</sup>
<br/><br/>
Sebaik sahaja akaun Yandex Hosted E-Mail anda telah ditetapkan, lampirkan domain ke Bitrix24 anda:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">Dapatkan token</a> (isikan medan borang dan klik \"Dapatkan token&quot;.Setelah token muncul, salinkannya ke Papan Keratan)<br/>
- Tambah domain dan token kepada parameter.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "Langkah&nbsp;1.&nbsp;&nbsp;Sahkan pemilikan domain";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "Muat naik fail bernama <b>#SECRET_N#.html</b> ke direktori akar laman web anda. Fail ini mesti mengandungi teks: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "Untuk menetapkan rekod CNAME, anda perlu mempunyai akses bertulis untuk rekod DNS domain anda di perkhidmatan pendaftar atau pengehosan web yang anda telah mendaftarkan domain anda. Anda akan mendapati tetapan ini di akaun atau panel kawalan anda.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "Nama rekod: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail- #SECRET_N#</b> (atau <b>yamail- #SECRET_N#. #DOMAIN#.</b> yang bergantung pada antara muka. Perhatikan tempoh di akhir.)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "Tentukan nilai ini:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "Jenis rekod: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "Nilai: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (again, perhatikan tempoh)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "Tetapkan alamat e-mel kenalan dalam maklumat pendaftaran domain anda ke <b>#SECRET_N#@yandex.ru</b>. Gunakan panel kawalan pendaftar domain anda untuk menetapkan alamat e-mel.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "Ubah alamat ini kepada e-mel sebenar anda sebaik sahaja domain disahkan.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_HINT"] = "Sekiranya anda mempunyai pertanyaan mengesahkan pemilikan domain anda, sila hubungi meja bantuan di <a href=\"https://helpdesk.bitrix24.com/\" target=\"_blank\">helpdesk.bitrix24.com</a>.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "atau";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "Anda perlu mengesahkan bahawa anda memiliki nama domain tertentu menggunakan salah satu daripada kaedah berikut:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "Langkah&nbsp;2.&nbsp;&nbsp;Mengkonfigurasi rekod MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "Hapuskan semua rekod MX dan TXT lain yang tidak berkaitan dengan Yandex. Perubahan yang dibuat kepada rekod MX mungkin mengambil beberapa jam hingga tiga hari untuk dikemas kini di seluruh Internet.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "Cipta rekod MX baharu dengan parameter berikut:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "Nama rekod:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (atau <b>#DOMAIN#.</b> - jika diperlukan. Perhatikan tempoh di akhir)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "Keutamaan: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "Sebaik sahaja anda telah mengesahkan pemilikan domain anda, anda perlu mengubah rekod MX yang berkaitan di pengehosan web anda.";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "Tetapkan rekod MX";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "Jenis rekod:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "Nilai:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "Untuk menyambung domain anda ke Bitrix24, terdapat beberapa langkah.";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = "maks. 63 aksara sebelum .ru";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "nama ini tidak tersedia";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "nama ini tidak tersedia";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "Domain tidak disahkan";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "Rekod MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "Sebaik sahaja disambungkan, anda tidak akan dapat menukar nama domain<br>atau dapatkan yang lain kerana anda boleh mendaftarkan<br>hanya satu domain untuk Bitrix24 anda.<br><br>Jika anda mendapati nama <b>#DOMAIN#</b> adalah betul, sahkan domain baru anda.";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "Sila semak anda telah memasukkan nama domain dengan betul.";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "Pisahkan";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "Simpan";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "Lampirkan";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "Nama domain mungkin mengambil masa dari 1 jam hingga beberapa hari untuk disahkan.";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = "sekurang-kurangnya dua aksara sebelum .ru";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "Disahkan";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "Tidak disahkan";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "Rekod MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "Status pautan domain";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "Domain disahkan";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "Tunjukkan pilihan lain";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "Sila fikirkan nama lain atau pilih satu";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "Mencari nama yang mungkin...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "Jika domain anda dikonfigurasikan untuk bekerja di Yandex.Mail untuk domain, hanya masukkan nama domain dan token dalam borang di bawah";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "Domain kini dihubungkan kepada portal anda";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "Domain untuk e-mel anda";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "Menunggu pengesahan";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "Rekod MX tidak dikonfigurasi";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "Semak";
$MESS["INTR_MAIL_GET_TOKEN"] = "dapatkan";
$MESS["INTR_MAIL_INP_CANCEL"] = "Batal";
$MESS["INTR_MAIL_INP_DOMAIN"] = "Nama domain";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "Pekerja boleh mendaftarkan peti surat dalam domain ini";
$MESS["INTR_MAIL_INP_TOKEN"] = "Token";
$MESS["INTR_MAIL_MANAGE"] = "Konfigurasikan peti surat pekerja";
?>
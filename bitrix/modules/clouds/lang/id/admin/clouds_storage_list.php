<?php
$MESS["CLO_STORAGE_ESTIMATE_DUPLICATES"] = "Perkirakan ukuran dan jumlah duplikat";
$MESS["CLO_STORAGE_LIST_COPY"] = "Menyalin data ke modul kernel.";
$MESS["CLO_STORAGE_LIST_DUPLICATES_INFO"] = "
Jumlah duplikat: <b>#count</b><br>
Total ukuran:<b> #size#</b><br>
<a href=\"#list_link#\">Lihat file</a><br>
<b>Perhatian!</b><br>
1. Tidak semua duplikat aman untuk dihapus. Hanya duplikat yang terdaftar di basis data dan dikelola oleh modul sistem yang bisa dihapus dengan aman.<br>
Duplikat di folder sementara atau layanan (resize_cache, bizproc, dll.) tidak akan dihapus.<br>
2. Untuk mencari duplikat, sistem membandingkan checksum dan ukuran file. Tidak ada analisis konten file yang dilakukan.<br>
Keadaan memungkinkan dua file yang kontennya berbeda dengan checksum dan ukuran yang identik dianggap duplikat.
";
$MESS["CLO_STORAGE_LIST_DUPLICATES_RESULT"] = "Hasil pencarian duplikat";
$MESS["CLO_STORAGE_LIST_LISTING"] = "Mengambil daftar file penyimpanan cloud";

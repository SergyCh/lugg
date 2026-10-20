<?
$MESS["CONTENT"] = "<div> Konten:
  <ul>
    <li><a href=\"#bizproc\" title=\"What is a business process?\">Proses Bisnis</a></li>

    <li><a href=\"#tipical\" title=\"What are the most typical business processes?\">Proses Bisnis Khas</a></li>

    <li><a href=\"#work\" title=\"How to create a business process\">Membuat Proses Bisnis</a></li>

    <li><a href=\"#perfomance\" title=\"How do I run a business process fulfilled?\">Menjalankan Proses Bisnis</a></li>
   </ul>
  <h1><a name=\"bizproc\"></a>Proses Bisnis</h1>

  <p>Gagasan <b>proses bisnis</b> merujuk pada instrumen untuk membuat, menjaga, dan mengelola aliran informasi.</p>

  <p><i>Sebuah <b>Proses Bisnis</b> adalah aliran informasi (atau dokumen) menurut jalur atau skema yang ditentukan. Skema proses bisnis dapat menentukan:</i></p>
  <ul>
    <li>satu atau lebih <i>titik masuk dan keluar</i> (mulai dan selesai proses); </li>
    <li>sebuah <i>urutan tindakan (langkah, tahap, fungsi)</i> yang akan dilaksanakan oleh algoritme proses bisnis. </li>
   </ul>
  <p>Dunia nyata mengasumsikan susunan yang ekstensif dari aliran informasi yang berbeda, skema berkisar dari sangat sederhana hingga sangat rumit. Proses sederhana dari memublikasikan dokumen dapat berisi berbagai tindakan yang mungkin dan percabangan kondisi dan mungkin memerlukan berbagai data input dan notifikasi pengguna.</p>

  <p><b>Proses Bisnis</b> memungkinkan pengguna umum untuk membuat dan mengedit berbagai kombinasi yang terbayangkan dari skema aliran tindakan dan informasi. Editor proses bisnis telah dikembangkan sesederhana mungkin, yang berarti pengguna bisnis reguler, bukan programer, akan dapat mengakses jangkauan fungsi dan fitur yang luas. Namun demikian, gagasan utama proses bisnis menyiratkan bahwa level pemikiran analitis di atas rata-rata dan pengetahuan mendalam tentang yang sebenarnya terjadi di dalam perusahaan harus digabungkan bersam untuk mendapatkan manfaat penuh dari proses bisnis. </p>
<p>Perancang proses bisnis pada pokoknya adalah pencipta blok <b>tarik dan lepaskan</b> visual sederhana. Template proses bisnis dibuat dalam versi terspesialisasi dari editor visual. Pencipta proses bisnis dapat menentukan langkah proses dan urutannya; menyoroti detail yang spesifik pada proses menggunakan skema visual yang sederhana.</p>
<p>Aliran informasi spesifik ditentukan oleh template proses bisnis, yang terdiri dari banyak tindakan. Sebuah tindakan dapat event apa pun dari pilihan Anda: membuat dokumen; mengirim pesan e-mail; menambahkan rekaman basis data, dll. </p>
<p>Sistem sudah berisi puluhan tindakan built-in dan beberapa proses bisnis khas yang dapat digunakan sebagai model sebagian besar aktivitas bisnis yang umum. </p>
<p>Ada dua tipe proses bisnis paling umum: </p>
 <ul>
    <li>sebuah <b>proses bisnis berurutan</b> untuk melakukan serangkaian tindakan beruntun pada dokumen, dari titik mulai pra-tertentukan hingga titik akhir pra-tertentukan; </li>
    <li>sebuah <b>proses bisnis yang didorong status</b> yang tidak memiliki titik mulai atau akhir; status proses berubah pada runtime menurut alur kerja. Proses bisnis seperti ini secara teori dapat berakhir pada tahap apa pun.</li>
   </ul>

  <h2>Proses Bisnis Berurutan</h2>

  <p>Mode berurutan secara umum digunakan untuk proses-proses yang memiliki siklus pra-tertentukan dan terbatas. Contoh khasnya adalah penciptaan dan persetujuan dokumen teks. Proses yang berurutan biasanya termasuk beberapa tindakan di antara titik mulai dan akhir.</p>
  <p><img border=\"1\" alt=\"Example: simple linear process\" title=\"Example: simple linear process\" src=\"/images/bp/en/2.png\" /></p>

  <h2>Proses Bisnis Didorong Status</h2>

  <p>Pendekatan didorong status digunakan ketika proses tidak memiliki kerangka waktu yang pasti dan dapat berulang atau kembali ke status tertentukan karena sifat proses (contoh: pembaruan dokumen produk yang terus-menerus). Status di sini bukan hanya penanda untuk menunjukkan tingkat kemajuan dokumen; namun untuk menggambarkan siklus proses dunia nyata. </p>
  <p>Penciptaan template proses didorong status tidak semudah proses berurutan, tetapi membuka kemungkinan yang luas untuk mengautomasi pemrosesan informasi. Skema khas untuk proses seperti itu terdiri dari beberapa status yang pada gilirannya termasuk tindakan dan ketentuan perubahan status. </p>
 <img border=\"1\" alt=\"Example: process with statuses\" title=\"Example: process with statuses\" src=\"/images/bp/en/3.png\" />
  <p>Setiap tindakan dalam status biasanya proses berurutan terbatas.</p>

  <h1><a name=\"tipical\"></a>Proses Bisnis Khas</h1>

<p>Sistem disampaikan dengan beberapa kesiapan untuk menggunakan proses bisnis khas. Anda dapat menyesuaikannya agar sesuai dengan perusahaan Anda. Informasi mengalir dengan menggunakan perancang bisnis visual.</p>
  <h2>Proses Berurutan \"Pemungutan Suara/Persetujuan Sederhana\" </h2>

  <p>Direkomendasikan ketika keputusan dibuat dengan mayoritas suara yang sederhana. </p>

  <h2>Proses Berurutan \"Persetujuan Pertama\" </h2>

  <p>Direkomendasikan ketika respons atau persetujuan tunggal (\"Saya memerlukan sukarelawan?\") sudah cukup.</p>

  <h2>&quot;Setujui Dokumen dengan Pernyataan&quot; Proses Didorong Status</h2>

  <p>Direkomendasikan ketika perjanjian mutual diperlukan untuk menyetujui dokumen. </p>

  <h2>&quot;Persetujuan Dua Tahap&quot; Proses Berurutan</h2>

<p>Direkomendasikan ketika dokumen memerlukan evaluasi ahli pendahuluan sebelum disetujui. </p>

  <h2>&quot;Opini Ahli&quot; Proses Berurutan</h2>

  <p>Direkomendasikan untuk situasi ketika orang yang akan menyetujui atau menolak dokumen memerlukan komentar ahli.</p>

  <h2>&quot;Baca Dokumen&quot; Proses Berurutan</h2>

  <p>Direkomendasikan ketika karyawan harus membiasakan diri dengan dokumen. </p>
  <p>Anda dapat melihat proses bisnis (standar dan ditentukan pengguna) yang berhubungan dengan dokumen tertentu dengan mengklik tombol <b>Selengkapnya</b> dan memilih <b>Proses Bisnis</b> di dalam menu: </p>
  <p><img border=\"1\" src=\"/images/bp/en/4.png\" alt=\"View business processes\" title=\"View business processes\" /></p>
<p>Ini akan membuka halaman <b>Template Proses Bisnis</b> yang di dalamnya Anda dapat mengedit proses yang ada dan membuat proses baru.</p>
  <p><img border=\"1\" src=\"/images/bp/en/11.png\" alt=\"Business processes page\" title=\"Business processes page\" /></p>
  <h1><a name=\"work\"></a>Membuat Proses Bisnis</h1>

  <p>Untuk membuat dan mengedit proses bisnis, Anda akan menggunakan editor proses bisnis visual.</p>

  <p>Sebelum Anda membuat proses bisnis, Anda harus memilih tipe proses: berurutan atau didorong status, yang akan menentukan tata letak editor visual. Tipe dapat dipilih menggunakan kontrol toolbar konteks formulir <b>Template Proses Bisnis</b>.</p>

  <p>Langkah pertama yang diambil ketika membuat proses bisnis adalah menentukan parameter. Parameter proses adalah data yang dapat diproses dalam perintah, tindakan, atau ketentuan apa pun. Dengan memiliki parameter yang ditentukan, Anda dapat melanjutkan dan membuat proses.</p>
 <img border=\"1\" title=\"Setting process parameters\" alt=\"Setting process parameters\" src=\"/images/bp/en/6.png\" />

  <h2>Membuat Proses Didorong Status</h2>

  <p>Pertama, buat dan konfigurasikan status yang diperlukan menggunakan tombol Tambahkan Status. Lalu buat perintah untuk setiap status. Setiap perintah mewakili proses berurutan yang terpisah.</p>
   <img border=\"1\" src=\"/images/bp/en/7.png\" alt=\"Assigning actions in statuses\" title=\"Assigning actions in statuses\" />

  <h2>Membuat Proses Berurutan</h2>

  <p>Ketika Anda membuat proses berurutan, editor visual menunjukkan set tindakan yang dapat disesuaikan.</p>

  <p>Editor visual menggunakan teknik tarik dan lepas yang populer untuk menambahkan tindakan. Dengan menambahkan perintah akan mengonfigurasikan parameter perintah. Setiap perintah memiliki dialog parameter yang unik.</p>
 <img border=\"1\" title=\"Adding actions in the visual editor\" alt=\"Adding actions in the visual editor\" src=\"/images/bp/en/8.png\" /><br /><br />
  <h1><a name=\"perfomance\"></a>Menjalankan Proses Bisnis</h1>
<p>Proses bisnis dapat berjalan secara manual atau otomatis tergantung pada parameternya. Mode peluncuran tidak memengaruhi eksekusi. Proses dapat memiliki banyak kejadian, masing-masing berjalan secara independen. </p>
  <p>Untuk menjalankan proses bisnis pada dokumen yang spesifik, klik perintah <b>Proses Bisnis Baru</b> di dalam menu tindakan dokumen dan pilih proses bisnis yang diperlukan di dalam daftar.</p>
 <img border=\"1\" src=\"/images/bp/en/5.png\" alt=\"Launching a business process for a document\" title=\"Launching a business process for a document\" />
<p>Setelah jendela parameter proses bisnis terbuka, tentukan parameter dan klik <b>Mulai</b>.</p>
 <img border=\"1\" title=\"Setting up a business process\" alt=\"Setting up a business process\" src=\"/images/bp/en/9.png\" />
  <p>Jika proses bisnis memberikan pilihan notifikasi, notifikasi akan dikirimkan kepada karyawan ketika proses tiba di titik tempat karyawan harus melaksanakan tindakan. Untuk menampilkan dan melaksanakan tugas yang ditetapkan dengan menjalankan proses bisnis, pengguna dapat mengklik tautan <b>Proses Bisnis</b> di menu kiri di bawah grup <b>Ruang Kerja Saya</b>.</p>
</div>";
$MESS["TITLE"] = "Proses Bisnis";
?>
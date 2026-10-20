<?php
$MESS["CLO_STORAGE_ESTIMATE_DUPLICATES"] = "估計重複項的大小和數量";
$MESS["CLO_STORAGE_LIST_COPY"] = "將資料複製到核心模組。";
$MESS["CLO_STORAGE_LIST_DUPLICATES_INFO"] = "
重複項數量：<b>#count#</b><br>
總計大小：<b> #size#</b><br>
<a href=\"#list_link#\">檢視檔案</a><br>
<b>請注意！</b><br>
1. 並非所有重複項都能安全進行刪除。只有在資料庫中註冊並由系統模組管理的重複項，才能安全進行刪除。<br>
臨時資料夾或服務資料夾 (resize_cache、bizproc 等) 中的重複項，將不會進行刪除。<br>
2. 若要搜尋重複項，系統會比較檔案大小和總和檢查碼。不會執行檔案內容分析。<br>
可能存在這種情況：兩個內容不同但大小和總和檢查碼相同的檔案被視為重複項。
";
$MESS["CLO_STORAGE_LIST_DUPLICATES_RESULT"] = "複製項搜尋結果";
$MESS["CLO_STORAGE_LIST_LISTING"] = "取得雲端存儲檔案清單";

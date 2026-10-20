<?php
$MESS["CLO_STORAGE_ESTIMATE_DUPLICATES"] = "估计重复项的大小和数量";
$MESS["CLO_STORAGE_LIST_COPY"] = "将数据复制到内核模块。";
$MESS["CLO_STORAGE_LIST_DUPLICATES_INFO"] = "
重复项数：<b>#count#</b><br>
总计大小：<b> #size#</b><br>
<a href=\"#list_link#\">查看文件</a><br>
<b>注意！</b><br>
1. 并非所有重复项都可以安全删除。只有在数据库中注册并由系统模块管理的重复项才能安全删除。<br>
临时文件夹或服务文件夹（resize_cache、bizproc 等）中的重复项将不会被删除。<br>
2. 要搜索重复项，系统会比较文件大小和校验和。不会执行文件内容分析。<br>
可能存在这样一种情况，即两个内容不同但大小和校验和相同的文件被视为重复项。
";
$MESS["CLO_STORAGE_LIST_DUPLICATES_RESULT"] = "重复项搜索结果";
$MESS["CLO_STORAGE_LIST_LISTING"] = "获取云存储文件列表";

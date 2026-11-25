<?php
$status = opcache_get_status(false);
$mem = $status['memory_usage'];
$stat = $status['opcache_statistics'];
echo "Hit rate: " .round($stat['opcache_hit_rate'],2)."%\n";
echo "Used memory: " .round($mem['used_memory']/1048576,1)." MB\n";
echo "Free memory: " .round($mem['free_memory']/1048576,1)." MB\n";
echo "Cache full: " .(!empty($mem['cache_full'] )? "YES": "NO")." \n";
echo "OOM restarts: " . $stat['oom_restarts']  ."  \n";


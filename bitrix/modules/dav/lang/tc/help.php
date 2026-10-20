<?
$MESS["DAV_HELP_NAME"] = "DAV 模組";
$MESS["DAV_HELP_TEXT"] = "DAV 模組提供行事曆的同步處理，以及為 iPhone 和 iPad 這類裝置提供入口網站和支援 CalDAV 和/或 CardDAV 通訊協定的所有軟體與硬體之間連結。軟體支援由 Mozilla Sunbird、eM Client 和某些其他應用程式所提供。<br><br>
<ul>
	<li><b><a href=\"#caldav\">使用 CalDav 進行連線</a></b>
	<ul>
		<li><a href=\"#caldavipad\">連線 iPhone</a></li>
		<li><a href=\"#carddavsunbird\">連線 Mozilla Sunbird</a></li>
	</ul>
	</li>
	<li><b><a href=\"#carddav\">使用 CardDav 進行連線</a></b></li>
</ul>

<br><br>

<h3><a name=\"caldav\"></a>使用 CalDav 進行連線</h3>

<h4><a name=\"caldavipad\"></a>連線 iPhone</h4>

若要設定您的 Apple 裝置，以便支援 CalDAV：
<ol>
<li>按一下「<b>設定</b>」並選取「<b>帳號與密碼</b>」。</li>
<li>按一下「<b>新增帳戶</b>」。</li>
<li>選取「<b>其他</b> > <b>新增 CalDAV 帳戶</b>」。</li>
<li>將本網站位址指定為伺服器 (#SERVER#)。使用您的登入名稱和密碼。</li>
<li>使用基本授權。</li>
<li>若要指定連接埠號碼，請儲存帳戶並再次開啟它進行編輯。</li>
</ol>

在「行事曆」應用程式中，將出現您的行事曆。<br>
若要連接其他使用者的行事曆，請使用連結：<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/</i><br>
和<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/</i><br>

<br><br>

<h4><a name=\"carddavsunbird\"></a>連線 Mozilla Sunbird</h4>

若要設定 Mozilla Sunbird 用於 CalDAV：
<ol>
<li>執行 Sunbird 並選取 <b>檔案 > 新行事曆</b>。</li>
<li>選取「<b>在網路上</b>」，並按一下「<b>下一步</b>」。</li>
<li>選取 <b>CalDAV</b> 格式。</li>
<li>在<b>位置</b>欄位，輸入：<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/calendar_ID/</i><br>
或<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/calendar_ID/</i><br>
，並按一下「<b>下一步</b>」。</li>
<li>給予您的行事曆一個名字，並為其選取色彩。</li>
<li>輸入您的使用者名稱和密碼。</li>
</ol>

<br><br>

<h3><a name=\"carddav\"></a>使用 CardDav 進行連線</h3>

若要設定您的 Apple 裝置，以便支援 CardDAV：
<ol>
<li>按一下「<b>設定</b>」並選取<b>「帳號與密碼」</b>。</li>
<li>按一下「<b>新增帳戶</b>」。</li>
<li>選取「<b>其他</b> > <b>新增 CardDAV 帳戶</b>」。</li>
<li>將本網站位址指定為伺服器 (#SERVER#)。使用您的登入名稱和密碼。</li>
<li>使用基本授權。</li>
<li>若要指定連接埠號碼，請儲存帳戶並再次開啟它進行編輯。</li>
</ol>

在「連絡人行事曆」應用程式中，將出現您的行事曆。<br>";
?>
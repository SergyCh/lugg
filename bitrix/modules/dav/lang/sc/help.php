<?
$MESS["DAV_HELP_NAME"] = "DAV 模块";
$MESS["DAV_HELP_TEXT"] = "DAV 模块用来在门户网站与任何支持 CalDAV 和/或 CardDAV 协议的软件和硬件（比如，iPhone 和 iPad）之间同步日历和联系人。Mozilla Sunbird、eM Client 及其他一些软件应用程序可提供软件支持。<br><br>
<ul>
	<li><b><a href=\"#caldav\">使用 CalDav 连接</a></b>
	<ul>
		<li><a href=\"#caldavipad\">连接 iPhone</a></li>
		<li><a href=\"#carddavsunbird\">连接 Mozilla Sunbird</a></li>
	</ul>
	</li>
	<li><b><a href=\"#carddav\">使用 CardDav 连接</a></b></li>
</ul>

<br><br>

<h3><a name=\"caldav\"></a>使用 CalDav 连接</h3>

<h4><a name=\"caldavipad\"></a>连接 iPhone</h4>

若要设置苹果设备支持 CalDAV：
<ol>
<li>点击<b>设置</b>，选择<b>帐户与密码</b>。</li>
<li>点击<b>添加帐户</b>。</li>
<li>选择<b>其他</b> &gt; <b>添加 CalDAV 帐户</b>。</li>
<li>将此网址指定为服务器 (#SERVER#)。使用您的登录名和密码。</li>
<li>使用基本授权。</li>
<li>要指定端口号，请保存帐户，然后打开它再次编辑。</li>
</ol>

您的日历将出现在\"日历\"应用中。<br>
要连接到其他用户的日历，请使用链接：<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/</i><br>
和<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/</i><br>

<br><br>

<h4><a name=\"carddavsunbird\"></a>连接 Mozilla Sunbird</h4>

若要配置 Mozilla Sunbird 使用 CalDAV：
<ol>
<li>运行 Sunbird 并选择 <b>文件 &gt; 新日历</b>.</li>
<li>选择<b>保存在网络上</b>，并点击<b>下一步</b>.</li>
<li>选择 <b>CalDAV</b> 格式。</li>
<li>在<b>位置</b>字段输入：<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/user_name/calendar/calendar_ID/</i><br>
或<br>
<i>#SERVER#/bitrix/groupdav.php/site_ID/group_ID/calendar/calendar_ID/</i><br>
然后点击<b>下一步</b>。</li>
<li>给日历命名，并选择一种颜色。</li>
<li>输入用户名和密码。</li>
</ol>

<br><br>

<h3><a name=\"carddav\"></a>使用 CardDav 连接</h3>

若要设置苹果设备支持 CardDAV：
<ol>
<li>点击<b>设置</b>，选择<b>帐户与密码</b>。</li>
<li>点击<b>添加帐户</b>。</li>
<li>选择<b>其他</b> &gt; <b>添加 CardDAV 帐户</b>。</li>
<li>将此网址指定为服务器 (#SERVER#)。使用您的登录名和密码。</li>
<li>使用基本授权。</li>
<li>要指定端口号，请保存帐户，然后并打开它再次编辑。</li>
</ol>

您的日历将显示在 \"Contacts\" 应用程序中。<br>";
?>
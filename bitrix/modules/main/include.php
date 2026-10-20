<?php

/**
 * Bitrix Framework
 * @package bitrix
 * @subpackage main
 * @copyright 2001-2026 Bitrix
 */

use Bitrix\Main;
use Bitrix\Main\Session\Legacy\HealerEarlySessionStart;
use Bitrix\Main\Config\Option;
use Dev\Main\Migrator\ModuleUpdater;

require_once __DIR__ . '/start.php';

$application = Main\HttpApplication::getInstance();
$application->initialize([
	'get' => $_GET,
	'post' => $_POST,
	'files' => $_FILES,
	'cookie' => $_COOKIE,
	'server' => $_SERVER,
	'env' => $_ENV
]);

if (class_exists('\Dev\Main\Migrator\ModuleUpdater'))
{
	ModuleUpdater::checkUpdates('main', __DIR__);
}

if (!Main\ModuleManager::isModuleInstalled('bitrix24'))
{
	// wwall rules
	(new Main\Security\W\WWall)->handle();
}

if (defined('SITE_ID'))
{
	define('LANG', SITE_ID);
}

$context = $application->getContext();
$context->initializeCulture(defined('LANG') ? LANG : null, defined('LANGUAGE_ID') ? LANGUAGE_ID : null);

// needs to be after culture initialization
$application->start();

// constants for compatibility
$culture = $context->getCulture();
define('SITE_CHARSET', $culture->getCharset());
define('FORMAT_DATE', $culture->getFormatDate());
define('FORMAT_DATETIME', $culture->getFormatDatetime());
define('LANG_CHARSET', SITE_CHARSET);

$site = $context->getSiteObject();
if (!defined('LANG'))
{
	define('LANG', ($site ? $site->getLid() : $context->getLanguage()));
}
define('SITE_DIR', ($site ? $site->getDir() : ''));
if (!defined('SITE_SERVER_NAME'))
{
	define('SITE_SERVER_NAME', ($site ? $site->getServerName() : ''));
}
define('LANG_DIR', SITE_DIR);

if (!defined('LANGUAGE_ID'))
{
	define('LANGUAGE_ID', $context->getLanguage());
}
define('LANG_ADMIN_LID', LANGUAGE_ID);

if (!defined('SITE_ID'))
{
	define('SITE_ID', LANG);
}

/** @global $lang */
$lang = $context->getLanguage();

//define global application object
$GLOBALS["APPLICATION"] = new CMain;

if (!defined("POST_FORM_ACTION_URI"))
{
	define("POST_FORM_ACTION_URI", htmlspecialcharsbx(GetRequestUri()));
}

$GLOBALS["MESS"] = [];
$GLOBALS["ALL_LANG_FILES"] = [];
IncludeModuleLangFile(__DIR__."/tools.php");
IncludeModuleLangFile(__FILE__);

error_reporting((int)Option::get("main", "error_reporting", E_COMPILE_ERROR | E_ERROR | E_CORE_ERROR | E_PARSE) & ~E_DEPRECATED & ~E_WARNING & ~E_NOTICE);

if (!defined("BX_COMP_MANAGED_CACHE") && Option::get("main", "component_managed_cache_on", "Y") != "N")
{
	define("BX_COMP_MANAGED_CACHE", true);
}

// global functions
require_once __DIR__ . "/filter_tools.php";

/*ZDUyZmZZDQ4MzYzYzY4OWZmOWZmMTI0OGZhMDM4YjljYzk4ZjI=*/$GLOBALS['_____180126162']= array(base64_decode('R2V0TW9'.'kdWxlRXZlbnRz'),base64_decode(''.'RX'.'h'.'lY3V0'.'ZU1v'.'ZHVsZUV2ZW5'.'0'.'RXg='),base64_decode(''.'V3JpdGVGaW5hbE1'.'lc3NhZ2U='));$GLOBALS['____1774192403']= array(base64_decode('ZGVm'.'aW5l'),base64_decode('YmFzZT'.'Y0'.'X2RlY'.'29'.'kZQ='.'='),base64_decode('d'.'W'.'5zZXJpYWxpem'.'U='),base64_decode(''.'aXNfYXJy'.'YX'.'k='),base64_decode('aW5fYXJy'.'YXk='),base64_decode('c2V'.'yaWFsaXpl'),base64_decode('Y'.'mFz'.'ZT'.'Y0X2VuY'.'2'.'9'.'kZQ=='),base64_decode('bWt0aW1l'),base64_decode('Z'.'GF0'.'ZQ=='),base64_decode('ZGF'.'0ZQ=='),base64_decode('c3R'.'ybGVu'),base64_decode('bWt0aW'.'1l'),base64_decode('Z'.'GF0ZQ=='),base64_decode('ZGF0ZQ=='),base64_decode('bWV0a'.'G'.'9kX2V4aXN0cw'.'='.'='),base64_decode('Y2'.'Fsb'.'F91c'.'2'.'VyX2'.'Z1bmNfYX'.'JyYXk='),base64_decode(''.'c3Ryb'.'GVu'),base64_decode('c2Vya'.'WFsaXpl'),base64_decode('Y'.'mFzZ'.'TY0X2VuY2'.'9k'.'ZQ='.'='),base64_decode('c3RybGVu'),base64_decode('aXNfYXJyY'.'Xk='),base64_decode('c'.'2Vy'.'aWFs'.'aXpl'),base64_decode('YmFz'.'ZTY0X2Vu'.'Y29kZQ'.'=='),base64_decode('c2VyaWFsaXpl'),base64_decode('YmFzZTY0X'.'2'.'VuY29'.'kZQ=='),base64_decode('aXNfYXJ'.'y'.'YXk='),base64_decode('aXNfYXJyYXk='),base64_decode('a'.'W5f'.'YXJyYXk'.'='),base64_decode('a'.'W5f'.'YXJy'.'YXk'.'='),base64_decode(''.'b'.'Wt0aW'.'1l'),base64_decode(''.'ZGF'.'0'.'ZQ=='),base64_decode(''.'Z'.'GF0ZQ'.'=='),base64_decode('ZGF0ZQ=='),base64_decode('bW'.'t0aW1l'),base64_decode('ZGF0ZQ'.'=='),base64_decode('ZG'.'F0ZQ'.'=='),base64_decode('aW5fYXJyY'.'Xk'.'='),base64_decode('c2VyaW'.'Fsa'.'Xpl'),base64_decode('YmFzZTY0X2V'.'uY29kZQ=='),base64_decode('aW50dmF'.'s'),base64_decode('dGl'.'t'.'ZQ='.'='),base64_decode('Zml'.'sZ'.'V9l'.'e'.'Glzd'.'HM='),base64_decode(''.'c3R'.'yX3JlcGxh'.'Y'.'2U='),base64_decode('Y2xh'.'c3N'.'fZX'.'hpc3'.'Rz'),base64_decode('Z'.'GVmaW5l'),base64_decode('c3RycmV2'),base64_decode('c3'.'RydG91c'.'HBlcg=='),base64_decode('c3B'.'y'.'aW50Zg=='),base64_decode(''.'c3B'.'yaW50Zg'.'='.'='),base64_decode(''.'c3Vic3Ry'),base64_decode('c3RycmV2'),base64_decode('Ym'.'FzZT'.'Y0X2RlY29kZQ=='),base64_decode('c3V'.'ic3Ry'),base64_decode('c3R'.'ybGVu'),base64_decode('c3Ry'.'bGV'.'u'),base64_decode('Y2h'.'y'),base64_decode('b3Jk'),base64_decode(''.'b3Jk'),base64_decode('bW'.'t0aW1l'),base64_decode(''.'aW50'.'dmFs'),base64_decode('a'.'W5'.'0dmFs'),base64_decode('a'.'W50dmFs'),base64_decode('a'.'3NvcnQ='),base64_decode('c3'.'V'.'ic3Ry'),base64_decode('aW1w'.'bG9k'.'ZQ=='),base64_decode(''.'ZGVmaW5lZA=='),base64_decode('YmFzZTY0X2RlY29'.'kZQ=='),base64_decode(''.'Y29uc3R'.'hb'.'nQ='),base64_decode('c3RycmV'.'2'),base64_decode('c'.'3Bya'.'W50Zg='.'='),base64_decode('c3RybGVu'),base64_decode(''.'c3R'.'yb'.'GVu'),base64_decode('Y2h'.'y'),base64_decode('b3J'.'k'),base64_decode('b'.'3Jk'),base64_decode('bWt0aW1l'),base64_decode('aW'.'50dmFs'),base64_decode(''.'aW50dmFs'),base64_decode('aW50'.'dmF'.'s'),base64_decode('c3'.'Vic3R'.'y'),base64_decode(''.'c'.'3Vi'.'c3'.'Ry'),base64_decode('ZGVmaW'.'5'.'lZA=='),base64_decode('c3R'.'y'.'cmV2'),base64_decode('c3R'.'ydG'.'91cHBlcg=='),base64_decode('d'.'GltZ'.'Q=='),base64_decode('bWt0a'.'W'.'1l'),base64_decode('bWt'.'0aW1l'),base64_decode('ZGF0'.'ZQ=='),base64_decode(''.'ZGF0ZQ=='),base64_decode('ZGV'.'maW5l'),base64_decode('Z'.'GVmaW'.'5l'));if(!function_exists(__NAMESPACE__.'\\___1828071069')){function ___1828071069($_583719896){static $_2107222261= false; if($_2107222261 == false) $_2107222261=array('SU5UUkFORV'.'RfRURJ'.'VElPT'.'g'.'==','WQ'.'='.'=','bW'.'Fpbg='.'=','fmNwZl9tY'.'XBfdmFsdWU'.'=','','','Y'.'Wxsb3dl'.'Z'.'F9jbGFz'.'c2V'.'z',''.'ZQ==','Z'.'g==',''.'ZQ'.'==','R'.'g==','W'.'A'.'='.'=','Zg='.'=',''.'bWFpbg='.'=','fm'.'NwZ'.'l9tYXB'.'f'.'dmFsd'.'WU'.'=','UG9'.'ydGFs','Rg'.'==','Z'.'Q==','Z'.'Q'.'='.'=',''.'WA==',''.'R'.'g='.'=','RA==','RA==','bQ==','ZA='.'=','WQ==',''.'Zg==','Z'.'g==','Zg='.'=','Zg='.'=','UG9y'.'dGF'.'s','R'.'g==','ZQ==','ZQ==','WA==','Rg'.'==','RA==','RA==','bQ==','ZA'.'==','WQ==','bWFpbg'.'==','T'.'2'.'4'.'=','U2'.'V'.'0dG'.'luZ'.'3ND'.'aGFuZ2U=','Z'.'g='.'=','Zg==','Z'.'g==','Zg==','bW'.'Fpbg='.'=','fm'.'NwZl9tYXBfd'.'mFsdWU'.'=','Z'.'Q==','ZQ'.'='.'=','RA==','ZQ==','ZQ==','Z'.'g='.'=','Zg==','Zg==',''.'ZQ'.'==',''.'bW'.'F'.'p'.'bg==','fmNwZ'.'l'.'9'.'tYXB'.'fd'.'mF'.'sdW'.'U=','ZQ='.'=','Zg==','Zg'.'='.'=','Zg==','Z'.'g==','bWF'.'pbg='.'=',''.'fm'.'NwZl9tYXBfdmFs'.'d'.'WU=','ZQ==','Zg==','UG9ydGFs','U'.'G9'.'ydGFs','ZQ==','ZQ='.'=','UG9ydG'.'Fs','Rg==','W'.'A==','R'.'g==','RA='.'=','Z'.'Q==','ZQ='.'=','RA='.'=','b'.'Q'.'='.'=','ZA'.'==','WQ='.'=',''.'ZQ'.'==','WA'.'==','ZQ'.'==',''.'Rg'.'==',''.'ZQ==','RA='.'=','Zg==',''.'ZQ==','RA==','Z'.'Q==','bQ==','ZA==','WQ==','Z'.'g'.'==','Zg==','Z'.'g==','Zg'.'==',''.'Z'.'g'.'==','Zg'.'='.'=','Z'.'g'.'='.'=','Zg==','bW'.'F'.'p'.'bg='.'=','fmNw'.'Zl9tYX'.'BfdmFsdW'.'U=','ZQ'.'==','ZQ==','UG9ydGF'.'s',''.'Rg==','WA='.'=','VFlQR'.'Q==','REFURQ==','RkVB'.'VFVSRV'.'M=',''.'RVhQSV'.'JFRA='.'=',''.'V'.'F'.'lQRQ'.'='.'=','R'.'A'.'==','V'.'F'.'JZX'.'0RBWVNfQ09VTl'.'Q=','REFUR'.'Q==','VF'.'JZX0RBWVNfQ09VTlQ=','R'.'VhQSVJFRA'.'==','R'.'kVBVFVSRVM=','Zg'.'==',''.'Zg='.'=','RE9'.'DVU1F'.'TlRfUk9PV'.'A'.'==','L'.'2JpdHJpe'.'C9tb2R1b'.'GVzLw==','L2luc3RhbGwvaW5'.'kZX'.'gu'.'cGhw',''.'Lg==','Xw='.'=','c2Vhc'.'mN'.'o','Tg='.'=','','','Q'.'U'.'NUSV'.'ZF','WQ==','c29jaWFsb'.'mV0d29y'.'aw='.'=','YW'.'xs'.'b'.'3'.'df'.'ZnJpZWxkcw'.'==','WQ'.'='.'=','S'.'UQ=','c2'.'9j'.'aW'.'Fs'.'bmV'.'0d2'.'9yaw==','YWx'.'sb'.'3dfZ'.'nJpZWxkcw==','SU'.'Q=','c29'.'jaWF'.'sbmV0'.'d29ya'.'w='.'=','YWxsb3dfZn'.'JpZWxkcw'.'==',''.'Tg==','','','QUN'.'USVZF','W'.'Q='.'=','c29j'.'aWFsbmV0d2'.'9'.'yaw==',''.'Y'.'Wxsb'.'3df'.'b'.'Wlj'.'cm9'.'ibG9n'.'X'.'3'.'V'.'zZXI'.'=','W'.'Q==','SUQ'.'=',''.'c29j'.'aWF'.'sbmV0d29yaw='.'=','YWxsb3dfbWljcm'.'9ibG9n'.'X3VzZXI'.'=','SUQ=','c29jaW'.'Fsbm'.'V'.'0'.'d29y'.'aw==','YWx'.'sb3dfbW'.'l'.'jcm9i'.'bG9n'.'X'.'3VzZXI=',''.'c'.'29jaWFsbmV0d29yaw==','YWxsb3dfbWljcm9ibG9nX2dyb3Vw','WQ'.'==','SUQ=','c29'.'ja'.'WF'.'s'.'b'.'mV0d29yaw'.'==','YWxsb3dfbWljcm'.'9ib'.'G9nX'.'2'.'dyb3Vw','SU'.'Q=','c2'.'9'.'jaWF'.'sb'.'mV0d29ya'.'w==','YWxsb3d'.'fbWljcm9ib'.'G9nX2dyb3Vw','Tg'.'='.'=','','','QUNUSVZF','WQ==','c2'.'9'.'j'.'aWFsbm'.'V0d29yaw'.'==','YWxs'.'b3'.'dfZml'.'sZXNf'.'dXN'.'lc'.'g'.'==','WQ==','SU'.'Q'.'=','c'.'2'.'9jaWFsbmV0d29y'.'aw==',''.'Y'.'Wxs'.'b3dfZmls'.'ZXNfdXNl'.'cg==','S'.'UQ=','c29ja'.'W'.'Fs'.'bmV0'.'d'.'2'.'9yaw==','YWxsb3dfZmls'.'ZXNfdXNlcg==','Tg==','','','Q'.'UNU'.'S'.'VZ'.'F','WQ==','c'.'29'.'jaWFsbm'.'V0d'.'29y'.'aw==','YWxsb'.'3dfYmx'.'vZ191c2Vy','W'.'Q='.'=',''.'SUQ'.'=','c'.'29jaW'.'Fsb'.'mV0d29yaw==','YW'.'x'.'s'.'b3'.'d'.'fYmxvZ19'.'1'.'c2Vy','SUQ=','c2'.'9'.'jaWFsb'.'mV0d29'.'yaw==',''.'YWxsb'.'3dfYmxv'.'Z'.'191'.'c2Vy','Tg='.'=','','','Q'.'U'.'N'.'USVZF','WQ==','c2'.'9jaWFsbmV0'.'d'.'29'.'yaw='.'=','YWx'.'sb3dfcGhvd'.'G'.'9'.'fdXNl'.'c'.'g'.'==','W'.'Q'.'==','SU'.'Q=','c29jaWF'.'sb'.'mV0d29yaw==','YWxsb3d'.'fc'.'Gh'.'vdG9'.'fdX'.'Nlcg==','SU'.'Q=',''.'c29jaWFsbmV0'.'d29y'.'a'.'w==',''.'YWxsb3'.'dfc'.'Ghvd'.'G9'.'fdXNlcg='.'=','Tg==','','','QUN'.'USVZF','WQ'.'==','c29jaWF'.'s'.'bmV0d29yaw='.'=','Y'.'W'.'xs'.'b3dfZm'.'9ydW1f'.'d'.'X'.'Nlc'.'g==',''.'WQ==',''.'SUQ=','c29j'.'a'.'WFsbmV0d29yaw'.'==','YWxsb3dfZm'.'9y'.'dW'.'1fd'.'XN'.'lcg==','SUQ=','c2'.'9'.'jaWFsbmV0'.'d2'.'9'.'ya'.'w==','YWxsb3dfZm9ydW1'.'fdXN'.'lcg==','Tg==','','','Q'.'U'.'NUSVZF',''.'WQ==',''.'c29ja'.'WFs'.'bmV0d29'.'y'.'aw'.'==','YW'.'xs'.'b3df'.'d'.'GFza3NfdX'.'Nl'.'cg='.'=','WQ='.'=','S'.'UQ=','c29'.'jaWFsbmV0d29y'.'aw==','Y'.'Wxsb3dfd'.'GFza'.'3NfdXNlcg==','SUQ=',''.'c29j'.'aWFsb'.'mV'.'0'.'d2'.'9yaw'.'==','Y'.'Wxsb3dfdGF'.'za3NfdXNlcg==','c29ja'.'WF'.'s'.'bm'.'V0d'.'29yaw==','YW'.'xsb'.'3'.'dfdGFza'.'3NfZ3Jvd'.'XA=','WQ==','S'.'UQ=','c2'.'9jaWFs'.'bmV0d29yaw==','YWx'.'sb'.'3'.'dfdGFz'.'a'.'3NfZ3Jvd'.'XA=','S'.'UQ=','c'.'29jaWF'.'sbmV0d29yaw='.'=','YWxsb3dfdGFza3NfZ3'.'J'.'vdXA=','dGFza3M'.'=','Tg'.'==','','','QU'.'N'.'U'.'S'.'VZF','WQ==','c'.'29jaWFsb'.'mV0d29yaw==','YWxsb3dfY'.'2FsZW'.'5kYXJfdXNlcg'.'==','WQ==','SU'.'Q=',''.'c29jaWFsbmV'.'0d29yaw='.'=','YWxsb3dfY2'.'FsZ'.'W5kYX'.'JfdXNlcg='.'=','SUQ=',''.'c29j'.'a'.'WFs'.'bmV0d29yaw==',''.'YWxsb3'.'df'.'Y2FsZW5'.'kY'.'XJfdXNlcg==',''.'c29jaWFs'.'bm'.'V'.'0'.'d29yaw==','Y'.'Wxsb3dfY2FsZW'.'5kYXJ'.'fZ3JvdXA'.'=',''.'W'.'Q='.'=','SUQ=',''.'c29j'.'aWFsbmV0'.'d29y'.'aw==',''.'YW'.'xsb3df'.'Y2FsZW'.'5'.'kYXJfZ3Jv'.'dX'.'A=','SUQ=','c29jaW'.'Fs'.'bmV'.'0d29yaw='.'=','YWxs'.'b3df'.'Y2'.'FsZ'.'W5kYX'.'Jf'.'Z3J'.'vd'.'XA=',''.'Q'.'UNUSVZF','WQ'.'==','Tg==',''.'ZXh0c'.'mFuZ'.'XQ'.'=','aWJsb2Nr',''.'T25BZ'.'nR'.'lcklCbG9ja0'.'VsZW1'.'l'.'bnRVcGRhdGU=','aW'.'50cmFuZXQ'.'=','Q0ludHJhbmV0RXZlbnRIYW5kbGVycw==','U1BSZ'.'Wd'.'pc3'.'Rlc'.'lVwZGF0'.'ZWR'.'JdGVt',''.'Q0ludH'.'J'.'hb'.'mV0'.'U2hhcm'.'V'.'w'.'b2ludD'.'o6'.'Q'.'Wd'.'l'.'bnRMaX'.'N0c'.'y'.'gpOw'.'==','aW50cm'.'FuZXQ=',''.'Tg==',''.'Q0'.'ludHJhbmV'.'0U2h'.'hcm'.'Vwb2l'.'udDo6QWd'.'lbnR'.'R'.'dWV1Z'.'Sgp'.'Ow==','a'.'W50'.'cm'.'FuZX'.'Q=','Tg'.'==',''.'Q0ludHJh'.'bmV0U2h'.'hcmVw'.'b'.'2ludDo6'.'QW'.'dlbnRVcGRhdGUoKTs=','aW50cmFuZXQ=','Tg==','aWJsb'.'2N'.'r','T25'.'BZ'.'nRl'.'cklC'.'bG9ja0'.'VsZW1lbnRBZGQ=',''.'aW50cmFuZX'.'Q=',''.'Q0ludHJhbmV0RXZlbn'.'R'.'IYW5k'.'bGVyc'.'w==','U1BS'.'ZW'.'d'.'pc3'.'Rlc'.'lV'.'wZGF0ZWR'.'J'.'dGVt','aWJsb2Nr',''.'T25BZnRlcklC'.'bG9ja0VsZ'.'W1lb'.'nR'.'V'.'cG'.'RhdGU=','aW'.'50'.'cmF'.'uZX'.'Q=','Q'.'0lu'.'d'.'HJhbmV0'.'RXZ'.'lbn'.'RIYW5kbG'.'Vyc'.'w==','U1BS'.'ZW'.'d'.'p'.'c'.'3Rlcl'.'VwZG'.'F0ZWRJ'.'dGV'.'t','Q0l'.'udHJhbmV0'.'U2h'.'h'.'cmV'.'wb2l'.'ud'.'Do6QWdlbnRM'.'aX'.'N0c'.'ygp'.'Ow==','aW50'.'cmFuZXQ=','Q0lu'.'dHJhb'.'m'.'V0U'.'2hhcmVwb2ludDo6'.'QWdl'.'b'.'nRRdWV1ZSgp'.'Ow'.'==','aW50cm'.'F'.'uZ'.'XQ=','Q0ludH'.'Jhbm'.'V0U2hhc'.'mVwb'.'2ludDo6QWdlbnRV'.'cGRh'.'d'.'GU'.'oKTs=','aW50cmFuZXQ'.'=','Y3Jt','bWFpbg==','T25CZ'.'WZvcmV'.'Qcm9sb2c'.'=','bWFpbg==','Q'.'1'.'dpemFy'.'ZFNvbFBhbmVsSW'.'50cmF'.'uZ'.'X'.'Q=','U2hvd1B'.'hbm'.'V'.'s',''.'L21vZHVsZXMvaW50cmFu'.'ZX'.'QvcGFuZWxfYn'.'V0dG9uLnBocA'.'==','ZXhwaXJ'.'lX21lc3My','bm9pdGlkZV'.'90aW1pbGV'.'ta'.'XQ=',''.'WQ==','ZHJpb'.'l9wZXJnb2'.'tj','JTA'.'xMH'.'MK','RUVYUE'.'lS','b'.'WFpbg'.'==','JXM'.'lcw'.'==','Y'.'WRt','a'.'GRyb3dz'.'c2E=','YWRtaW4=','bW9kdWxlcw'.'='.'=',''.'Z'.'GVmaW'.'5'.'lL'.'n'.'Bo'.'cA==','b'.'WFpbg==','Yml'.'0cml4','Uk'.'h'.'TSV'.'RF'.'RV'.'g=','SDR1NjdmaHc4N1ZoeXRvcw='.'=','',''.'dGhS',''.'N0h'.'5'.'cjEySHd5MHJGcg==','VF'.'9T'.'V'.'EVBT'.'A==',''.'aH'.'R'.'0cHM6'.'Ly'.'9iaXRyaX'.'hzb2Z0LmNvb'.'S9'.'i'.'aXRyaX'.'gv'.'Yn'.'MucGhw','T0xE',''.'UElSRURBVEV'.'T','R'.'E'.'9DV'.'U1F'.'TlRf'.'U'.'k9P'.'VA==',''.'Lw='.'=',''.'Lw==','VEV'.'NUE9SQVJZ'.'X0NBQ0hF',''.'VEVNU'.'E9SQV'.'JZ'.'X0NBQ0hF','','T05fT'.'0Q=','JXMl'.'cw==','X'.'0'.'9VUl9CVVM=','U'.'0'.'l'.'U','R'.'URB'.'VEVN'.'QVBF'.'Ug==','bm9p'.'d'.'GlkZ'.'V9'.'0a'.'W1pbGVt'.'aXQ'.'=','bQ==','ZA==',''.'WQ'.'==','U0'.'N'.'SSV'.'B'.'UX05BTUU=','L2'.'Jp'.'dHJpeC9jb3V'.'wb25fYWN0aXZhdGlv'.'bi5waHA=',''.'U0NSSVBUX05BTUU=','L2JpdHJpeC9z'.'ZX'.'J2aWNl'.'c'.'y9tYWl'.'uL2FqY'.'XgucG'.'hw','L2J'.'pdHJ'.'p'.'e'.'C'.'9j'.'b3V'.'wb25f'.'YWN0aXZhdGlv'.'bi5w'.'aHA=','U2'.'l0Z'.'UV4cGlyZU'.'RhdGU=');return base64_decode($_2107222261[$_583719896]);}};$GLOBALS['____1774192403'][0](___1828071069(0), ___1828071069(1));class CBXFeatures{ private static $_1530577682= 30; private static $_625699304= array( "Portal" => array( "CompanyCalendar", "CompanyPhoto", "CompanyVideo", "CompanyCareer", "StaffChanges", "StaffAbsence", "CommonDocuments", "MeetingRoomBookingSystem", "Wiki", "Learning", "Vote", "WebLink", "Subscribe", "Friends", "PersonalFiles", "PersonalBlog", "PersonalPhoto", "PersonalForum", "Blog", "Forum", "Gallery", "Board", "MicroBlog", "WebMessenger",), "Communications" => array( "Tasks", "Calendar", "Workgroups", "Jabber", "VideoConference", "Extranet", "SMTP", "Requests", "DAV", "intranet_sharepoint", "timeman", "Idea", "Meeting", "EventList", "Salary", "XDImport",), "Enterprise" => array( "BizProc", "Lists", "Support", "Analytics", "crm", "Controller", "LdapUnlimitedUsers",), "Holding" => array( "Cluster", "MultiSites",),); private static $_444792011= null; private static $_1466037276= null; private static function __2103494432(){ if(self::$_444792011 === null){ self::$_444792011= array(); foreach(self::$_625699304 as $_932956566 => $_767064346){ foreach($_767064346 as $_926250619) self::$_444792011[$_926250619]= $_932956566;}} if(self::$_1466037276 === null){ self::$_1466037276= array(); $_1928173953= COption::GetOptionString(___1828071069(2), ___1828071069(3), ___1828071069(4)); if($_1928173953 != ___1828071069(5)){ $_1928173953= $GLOBALS['____1774192403'][1]($_1928173953); $_1928173953= $GLOBALS['____1774192403'][2]($_1928173953,[___1828071069(6) => false]); if($GLOBALS['____1774192403'][3]($_1928173953)){ self::$_1466037276= $_1928173953;}} if(empty(self::$_1466037276)){ self::$_1466037276= array(___1828071069(7) => array(), ___1828071069(8) => array());}}} public static function InitiateEditionsSettings($_1455640753){ self::__2103494432(); $_1118011585= array(); foreach(self::$_625699304 as $_932956566 => $_767064346){ $_843085488= $GLOBALS['____1774192403'][4]($_932956566, $_1455640753); self::$_1466037276[___1828071069(9)][$_932956566]=($_843085488? array(___1828071069(10)): array(___1828071069(11))); foreach($_767064346 as $_926250619){ self::$_1466037276[___1828071069(12)][$_926250619]= $_843085488; if(!$_843085488) $_1118011585[]= array($_926250619, false);}} $_685913482= $GLOBALS['____1774192403'][5](self::$_1466037276); $_685913482= $GLOBALS['____1774192403'][6]($_685913482); COption::SetOptionString(___1828071069(13), ___1828071069(14), $_685913482); foreach($_1118011585 as $_558106557) self::__1541373507($_558106557[(1084/2-542)], $_558106557[round(0+1)]);} public static function IsFeatureEnabled($_926250619){ if($_926250619 == '') return true; self::__2103494432(); if(!isset(self::$_444792011[$_926250619])) return true; if(self::$_444792011[$_926250619] == ___1828071069(15)) $_397116219= array(___1828071069(16)); elseif(isset(self::$_1466037276[___1828071069(17)][self::$_444792011[$_926250619]])) $_397116219= self::$_1466037276[___1828071069(18)][self::$_444792011[$_926250619]]; else $_397116219= array(___1828071069(19)); if($_397116219[(209*2-418)] != ___1828071069(20) && $_397116219[(132*2-264)] != ___1828071069(21)){ return false;} elseif($_397116219[(1432/2-716)] == ___1828071069(22)){ if($_397116219[round(0+0.25+0.25+0.25+0.25)]< $GLOBALS['____1774192403'][7]((1484/2-742),(1232/2-616),(940-2*470), Date(___1828071069(23)), $GLOBALS['____1774192403'][8](___1828071069(24))- self::$_1530577682, $GLOBALS['____1774192403'][9](___1828071069(25)))){ if(!isset($_397116219[round(0+0.5+0.5+0.5+0.5)]) ||!$_397116219[round(0+1+1)]) self::__1071335290(self::$_444792011[$_926250619]); return false;}} return!isset(self::$_1466037276[___1828071069(26)][$_926250619]) || self::$_1466037276[___1828071069(27)][$_926250619];} public static function IsFeatureInstalled($_926250619){ if($GLOBALS['____1774192403'][10]($_926250619) <= 0) return true; self::__2103494432(); return(isset(self::$_1466037276[___1828071069(28)][$_926250619]) && self::$_1466037276[___1828071069(29)][$_926250619]);} public static function IsFeatureEditable($_926250619){ if($_926250619 == '') return true; self::__2103494432(); if(!isset(self::$_444792011[$_926250619])) return true; if(self::$_444792011[$_926250619] == ___1828071069(30)) $_397116219= array(___1828071069(31)); elseif(isset(self::$_1466037276[___1828071069(32)][self::$_444792011[$_926250619]])) $_397116219= self::$_1466037276[___1828071069(33)][self::$_444792011[$_926250619]]; else $_397116219= array(___1828071069(34)); if($_397116219[(1440/2-720)] != ___1828071069(35) && $_397116219[(1352/2-676)] != ___1828071069(36)){ return false;} elseif($_397116219[(884-2*442)] == ___1828071069(37)){ if($_397116219[round(0+0.2+0.2+0.2+0.2+0.2)]< $GLOBALS['____1774192403'][11]((1076/2-538),(1284/2-642),(132*2-264), Date(___1828071069(38)), $GLOBALS['____1774192403'][12](___1828071069(39))- self::$_1530577682, $GLOBALS['____1774192403'][13](___1828071069(40)))){ if(!isset($_397116219[round(0+0.66666666666667+0.66666666666667+0.66666666666667)]) ||!$_397116219[round(0+0.66666666666667+0.66666666666667+0.66666666666667)]) self::__1071335290(self::$_444792011[$_926250619]); return false;}} return true;} private static function __1541373507($_926250619, $_1425724691){ if($GLOBALS['____1774192403'][14]("CBXFeatures", "On".$_926250619."SettingsChange")) $GLOBALS['____1774192403'][15](array("CBXFeatures", "On".$_926250619."SettingsChange"), array($_926250619, $_1425724691)); $_292719= $GLOBALS['_____180126162'][0](___1828071069(41), ___1828071069(42).$_926250619.___1828071069(43)); while($_444727662= $_292719->Fetch()) $GLOBALS['_____180126162'][1]($_444727662, array($_926250619, $_1425724691));} public static function SetFeatureEnabled($_926250619, $_1425724691= true, $_1871362250= true){ if($GLOBALS['____1774192403'][16]($_926250619) <= 0) return; if(!self::IsFeatureEditable($_926250619)) $_1425724691= false; $_1425724691= (bool)$_1425724691; self::__2103494432(); $_1561497223=(!isset(self::$_1466037276[___1828071069(44)][$_926250619]) && $_1425724691 || isset(self::$_1466037276[___1828071069(45)][$_926250619]) && $_1425724691 != self::$_1466037276[___1828071069(46)][$_926250619]); self::$_1466037276[___1828071069(47)][$_926250619]= $_1425724691; $_685913482= $GLOBALS['____1774192403'][17](self::$_1466037276); $_685913482= $GLOBALS['____1774192403'][18]($_685913482); COption::SetOptionString(___1828071069(48), ___1828071069(49), $_685913482); if($_1561497223 && $_1871362250) self::__1541373507($_926250619, $_1425724691);} private static function __1071335290($_932956566){ if($GLOBALS['____1774192403'][19]($_932956566) <= 0 || $_932956566 == "Portal") return; self::__2103494432(); if(!isset(self::$_1466037276[___1828071069(50)][$_932956566]) || self::$_1466037276[___1828071069(51)][$_932956566][(126*2-252)] != ___1828071069(52)) return; if(isset(self::$_1466037276[___1828071069(53)][$_932956566][round(0+2)]) && self::$_1466037276[___1828071069(54)][$_932956566][round(0+0.5+0.5+0.5+0.5)]) return; $_1118011585= array(); if(isset(self::$_625699304[$_932956566]) && $GLOBALS['____1774192403'][20](self::$_625699304[$_932956566])){ foreach(self::$_625699304[$_932956566] as $_926250619){ if(isset(self::$_1466037276[___1828071069(55)][$_926250619]) && self::$_1466037276[___1828071069(56)][$_926250619]){ self::$_1466037276[___1828071069(57)][$_926250619]= false; $_1118011585[]= array($_926250619, false);}} self::$_1466037276[___1828071069(58)][$_932956566][round(0+0.5+0.5+0.5+0.5)]= true;} $_685913482= $GLOBALS['____1774192403'][21](self::$_1466037276); $_685913482= $GLOBALS['____1774192403'][22]($_685913482); COption::SetOptionString(___1828071069(59), ___1828071069(60), $_685913482); foreach($_1118011585 as $_558106557) self::__1541373507($_558106557[min(96,0,32)], $_558106557[round(0+0.33333333333333+0.33333333333333+0.33333333333333)]);} public static function ModifyFeaturesSettings($_1455640753, $_767064346){ self::__2103494432(); foreach($_1455640753 as $_932956566 => $_1565055004) self::$_1466037276[___1828071069(61)][$_932956566]= $_1565055004; $_1118011585= array(); foreach($_767064346 as $_926250619 => $_1425724691){ if(!isset(self::$_1466037276[___1828071069(62)][$_926250619]) && $_1425724691 || isset(self::$_1466037276[___1828071069(63)][$_926250619]) && $_1425724691 != self::$_1466037276[___1828071069(64)][$_926250619]) $_1118011585[]= array($_926250619, $_1425724691); self::$_1466037276[___1828071069(65)][$_926250619]= $_1425724691;} $_685913482= $GLOBALS['____1774192403'][23](self::$_1466037276); $_685913482= $GLOBALS['____1774192403'][24]($_685913482); COption::SetOptionString(___1828071069(66), ___1828071069(67), $_685913482); self::$_1466037276= null; foreach($_1118011585 as $_558106557) self::__1541373507($_558106557[(1436/2-718)], $_558106557[round(0+1)]);} public static function SaveFeaturesSettings($_1904721732, $_1692964924){ self::__2103494432(); $_1147720114= array(___1828071069(68) => array(), ___1828071069(69) => array()); if(!$GLOBALS['____1774192403'][25]($_1904721732)) $_1904721732= array(); if(!$GLOBALS['____1774192403'][26]($_1692964924)) $_1692964924= array(); if(!$GLOBALS['____1774192403'][27](___1828071069(70), $_1904721732)) $_1904721732[]= ___1828071069(71); foreach(self::$_625699304 as $_932956566 => $_767064346){ if(isset(self::$_1466037276[___1828071069(72)][$_932956566])){ $_1442032823= self::$_1466037276[___1828071069(73)][$_932956566];} else{ $_1442032823=($_932956566 == ___1828071069(74)? array(___1828071069(75)): array(___1828071069(76)));} if($_1442032823[(818-2*409)] == ___1828071069(77) || $_1442032823[(1480/2-740)] == ___1828071069(78)){ $_1147720114[___1828071069(79)][$_932956566]= $_1442032823;} else{ if($GLOBALS['____1774192403'][28]($_932956566, $_1904721732)) $_1147720114[___1828071069(80)][$_932956566]= array(___1828071069(81), $GLOBALS['____1774192403'][29]((1352/2-676),(1204/2-602), min(88,0,29.333333333333), $GLOBALS['____1774192403'][30](___1828071069(82)), $GLOBALS['____1774192403'][31](___1828071069(83)), $GLOBALS['____1774192403'][32](___1828071069(84)))); else $_1147720114[___1828071069(85)][$_932956566]= array(___1828071069(86));}} $_1118011585= array(); foreach(self::$_444792011 as $_926250619 => $_932956566){ if($_1147720114[___1828071069(87)][$_932956566][(241*2-482)] != ___1828071069(88) && $_1147720114[___1828071069(89)][$_932956566][(143*2-286)] != ___1828071069(90)){ $_1147720114[___1828071069(91)][$_926250619]= false;} else{ if($_1147720114[___1828071069(92)][$_932956566][min(52,0,17.333333333333)] == ___1828071069(93) && $_1147720114[___1828071069(94)][$_932956566][round(0+0.25+0.25+0.25+0.25)]< $GLOBALS['____1774192403'][33]((1108/2-554),(784-2*392),(1380/2-690), Date(___1828071069(95)), $GLOBALS['____1774192403'][34](___1828071069(96))- self::$_1530577682, $GLOBALS['____1774192403'][35](___1828071069(97)))) $_1147720114[___1828071069(98)][$_926250619]= false; else $_1147720114[___1828071069(99)][$_926250619]= $GLOBALS['____1774192403'][36]($_926250619, $_1692964924); if(!isset(self::$_1466037276[___1828071069(100)][$_926250619]) && $_1147720114[___1828071069(101)][$_926250619] || isset(self::$_1466037276[___1828071069(102)][$_926250619]) && $_1147720114[___1828071069(103)][$_926250619] != self::$_1466037276[___1828071069(104)][$_926250619]) $_1118011585[]= array($_926250619, $_1147720114[___1828071069(105)][$_926250619]);}} $_685913482= $GLOBALS['____1774192403'][37]($_1147720114); $_685913482= $GLOBALS['____1774192403'][38]($_685913482); COption::SetOptionString(___1828071069(106), ___1828071069(107), $_685913482); self::$_1466037276= null; foreach($_1118011585 as $_558106557) self::__1541373507($_558106557[(1300/2-650)], $_558106557[round(0+0.25+0.25+0.25+0.25)]);} public static function GetFeaturesList(){ self::__2103494432(); $_729548008= array(); foreach(self::$_625699304 as $_932956566 => $_767064346){ if(isset(self::$_1466037276[___1828071069(108)][$_932956566])){ $_1442032823= self::$_1466037276[___1828071069(109)][$_932956566];} else{ $_1442032823=($_932956566 == ___1828071069(110)? array(___1828071069(111)): array(___1828071069(112)));} $_729548008[$_932956566]= array( ___1828071069(113) => $_1442032823[(1208/2-604)], ___1828071069(114) => $_1442032823[round(0+0.5+0.5)], ___1828071069(115) => array(),); $_729548008[$_932956566][___1828071069(116)]= false; if($_729548008[$_932956566][___1828071069(117)] == ___1828071069(118)){ $_729548008[$_932956566][___1828071069(119)]= $GLOBALS['____1774192403'][39](($GLOBALS['____1774192403'][40]()- $_729548008[$_932956566][___1828071069(120)])/ round(0+86400)); if($_729548008[$_932956566][___1828071069(121)]> self::$_1530577682) $_729548008[$_932956566][___1828071069(122)]= true;} foreach($_767064346 as $_926250619) $_729548008[$_932956566][___1828071069(123)][$_926250619]=(!isset(self::$_1466037276[___1828071069(124)][$_926250619]) || self::$_1466037276[___1828071069(125)][$_926250619]);} return $_729548008;} private static function __1726732132($_1214321526, $_1213258159){ if(IsModuleInstalled($_1214321526) == $_1213258159) return true; $_664190099= $_SERVER[___1828071069(126)].___1828071069(127).$_1214321526.___1828071069(128); if(!$GLOBALS['____1774192403'][41]($_664190099)) return false; include_once($_664190099); $_1725073108= $GLOBALS['____1774192403'][42](___1828071069(129), ___1828071069(130), $_1214321526); if(!$GLOBALS['____1774192403'][43]($_1725073108)) return false; $_2054126239= new $_1725073108; if($_1213258159){ if(!$_2054126239->InstallDB()) return false; $_2054126239->InstallEvents(); if(!$_2054126239->InstallFiles()) return false;} else{ if(CModule::IncludeModule(___1828071069(131))) CSearch::DeleteIndex($_1214321526); UnRegisterModule($_1214321526);} return true;} protected static function OnRequestsSettingsChange($_926250619, $_1425724691){ self::__1726732132("form", $_1425724691);} protected static function OnLearningSettingsChange($_926250619, $_1425724691){ self::__1726732132("learning", $_1425724691);} protected static function OnJabberSettingsChange($_926250619, $_1425724691){ self::__1726732132("xmpp", $_1425724691);} protected static function OnVideoConferenceSettingsChange($_926250619, $_1425724691){} protected static function OnBizProcSettingsChange($_926250619, $_1425724691){ self::__1726732132("bizprocdesigner", $_1425724691);} protected static function OnListsSettingsChange($_926250619, $_1425724691){ self::__1726732132("lists", $_1425724691);} protected static function OnWikiSettingsChange($_926250619, $_1425724691){ self::__1726732132("wiki", $_1425724691);} protected static function OnSupportSettingsChange($_926250619, $_1425724691){ self::__1726732132("support", $_1425724691);} protected static function OnControllerSettingsChange($_926250619, $_1425724691){ self::__1726732132("controller", $_1425724691);} protected static function OnAnalyticsSettingsChange($_926250619, $_1425724691){ self::__1726732132("statistic", $_1425724691);} protected static function OnVoteSettingsChange($_926250619, $_1425724691){ self::__1726732132("vote", $_1425724691);} protected static function OnFriendsSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(132); $_1599308948= CSite::GetList(___1828071069(133), ___1828071069(134), array(___1828071069(135) => ___1828071069(136))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(137), ___1828071069(138), ___1828071069(139), $_556601028[___1828071069(140)]) != $_1659256747){ COption::SetOptionString(___1828071069(141), ___1828071069(142), $_1659256747, false, $_556601028[___1828071069(143)]); COption::SetOptionString(___1828071069(144), ___1828071069(145), $_1659256747);}}} protected static function OnMicroBlogSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(146); $_1599308948= CSite::GetList(___1828071069(147), ___1828071069(148), array(___1828071069(149) => ___1828071069(150))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(151), ___1828071069(152), ___1828071069(153), $_556601028[___1828071069(154)]) != $_1659256747){ COption::SetOptionString(___1828071069(155), ___1828071069(156), $_1659256747, false, $_556601028[___1828071069(157)]); COption::SetOptionString(___1828071069(158), ___1828071069(159), $_1659256747);} if(COption::GetOptionString(___1828071069(160), ___1828071069(161), ___1828071069(162), $_556601028[___1828071069(163)]) != $_1659256747){ COption::SetOptionString(___1828071069(164), ___1828071069(165), $_1659256747, false, $_556601028[___1828071069(166)]); COption::SetOptionString(___1828071069(167), ___1828071069(168), $_1659256747);}}} protected static function OnPersonalFilesSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(169); $_1599308948= CSite::GetList(___1828071069(170), ___1828071069(171), array(___1828071069(172) => ___1828071069(173))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(174), ___1828071069(175), ___1828071069(176), $_556601028[___1828071069(177)]) != $_1659256747){ COption::SetOptionString(___1828071069(178), ___1828071069(179), $_1659256747, false, $_556601028[___1828071069(180)]); COption::SetOptionString(___1828071069(181), ___1828071069(182), $_1659256747);}}} protected static function OnPersonalBlogSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(183); $_1599308948= CSite::GetList(___1828071069(184), ___1828071069(185), array(___1828071069(186) => ___1828071069(187))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(188), ___1828071069(189), ___1828071069(190), $_556601028[___1828071069(191)]) != $_1659256747){ COption::SetOptionString(___1828071069(192), ___1828071069(193), $_1659256747, false, $_556601028[___1828071069(194)]); COption::SetOptionString(___1828071069(195), ___1828071069(196), $_1659256747);}}} protected static function OnPersonalPhotoSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(197); $_1599308948= CSite::GetList(___1828071069(198), ___1828071069(199), array(___1828071069(200) => ___1828071069(201))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(202), ___1828071069(203), ___1828071069(204), $_556601028[___1828071069(205)]) != $_1659256747){ COption::SetOptionString(___1828071069(206), ___1828071069(207), $_1659256747, false, $_556601028[___1828071069(208)]); COption::SetOptionString(___1828071069(209), ___1828071069(210), $_1659256747);}}} protected static function OnPersonalForumSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(211); $_1599308948= CSite::GetList(___1828071069(212), ___1828071069(213), array(___1828071069(214) => ___1828071069(215))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(216), ___1828071069(217), ___1828071069(218), $_556601028[___1828071069(219)]) != $_1659256747){ COption::SetOptionString(___1828071069(220), ___1828071069(221), $_1659256747, false, $_556601028[___1828071069(222)]); COption::SetOptionString(___1828071069(223), ___1828071069(224), $_1659256747);}}} protected static function OnTasksSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(225); $_1599308948= CSite::GetList(___1828071069(226), ___1828071069(227), array(___1828071069(228) => ___1828071069(229))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(230), ___1828071069(231), ___1828071069(232), $_556601028[___1828071069(233)]) != $_1659256747){ COption::SetOptionString(___1828071069(234), ___1828071069(235), $_1659256747, false, $_556601028[___1828071069(236)]); COption::SetOptionString(___1828071069(237), ___1828071069(238), $_1659256747);} if(COption::GetOptionString(___1828071069(239), ___1828071069(240), ___1828071069(241), $_556601028[___1828071069(242)]) != $_1659256747){ COption::SetOptionString(___1828071069(243), ___1828071069(244), $_1659256747, false, $_556601028[___1828071069(245)]); COption::SetOptionString(___1828071069(246), ___1828071069(247), $_1659256747);}} self::__1726732132(___1828071069(248), $_1425724691);} protected static function OnCalendarSettingsChange($_926250619, $_1425724691){ if($_1425724691) $_1659256747= "Y"; else $_1659256747= ___1828071069(249); $_1599308948= CSite::GetList(___1828071069(250), ___1828071069(251), array(___1828071069(252) => ___1828071069(253))); while($_556601028= $_1599308948->Fetch()){ if(COption::GetOptionString(___1828071069(254), ___1828071069(255), ___1828071069(256), $_556601028[___1828071069(257)]) != $_1659256747){ COption::SetOptionString(___1828071069(258), ___1828071069(259), $_1659256747, false, $_556601028[___1828071069(260)]); COption::SetOptionString(___1828071069(261), ___1828071069(262), $_1659256747);} if(COption::GetOptionString(___1828071069(263), ___1828071069(264), ___1828071069(265), $_556601028[___1828071069(266)]) != $_1659256747){ COption::SetOptionString(___1828071069(267), ___1828071069(268), $_1659256747, false, $_556601028[___1828071069(269)]); COption::SetOptionString(___1828071069(270), ___1828071069(271), $_1659256747);}}} protected static function OnSMTPSettingsChange($_926250619, $_1425724691){ self::__1726732132("mail", $_1425724691);} protected static function OnExtranetSettingsChange($_926250619, $_1425724691){ $_1359036912= COption::GetOptionString("extranet", "extranet_site", ""); if($_1359036912){ $_2070724627= new CSite; $_2070724627->Update($_1359036912, array(___1828071069(272) =>($_1425724691? ___1828071069(273): ___1828071069(274))));} self::__1726732132(___1828071069(275), $_1425724691);} protected static function OnDAVSettingsChange($_926250619, $_1425724691){ self::__1726732132("dav", $_1425724691);} protected static function OntimemanSettingsChange($_926250619, $_1425724691){ self::__1726732132("timeman", $_1425724691);} protected static function Onintranet_sharepointSettingsChange($_926250619, $_1425724691){ if($_1425724691){ RegisterModuleDependences("iblock", "OnAfterIBlockElementAdd", "intranet", "CIntranetEventHandlers", "SPRegisterUpdatedItem"); RegisterModuleDependences(___1828071069(276), ___1828071069(277), ___1828071069(278), ___1828071069(279), ___1828071069(280)); CAgent::AddAgent(___1828071069(281), ___1828071069(282), ___1828071069(283), round(0+166.66666666667+166.66666666667+166.66666666667)); CAgent::AddAgent(___1828071069(284), ___1828071069(285), ___1828071069(286), round(0+100+100+100)); CAgent::AddAgent(___1828071069(287), ___1828071069(288), ___1828071069(289), round(0+900+900+900+900));} else{ UnRegisterModuleDependences(___1828071069(290), ___1828071069(291), ___1828071069(292), ___1828071069(293), ___1828071069(294)); UnRegisterModuleDependences(___1828071069(295), ___1828071069(296), ___1828071069(297), ___1828071069(298), ___1828071069(299)); CAgent::RemoveAgent(___1828071069(300), ___1828071069(301)); CAgent::RemoveAgent(___1828071069(302), ___1828071069(303)); CAgent::RemoveAgent(___1828071069(304), ___1828071069(305));}} protected static function OncrmSettingsChange($_926250619, $_1425724691){ if($_1425724691) COption::SetOptionString("crm", "form_features", "Y"); self::__1726732132(___1828071069(306), $_1425724691);} protected static function OnClusterSettingsChange($_926250619, $_1425724691){ self::__1726732132("cluster", $_1425724691);} protected static function OnMultiSitesSettingsChange($_926250619, $_1425724691){ if($_1425724691) RegisterModuleDependences("main", "OnBeforeProlog", "main", "CWizardSolPanelIntranet", "ShowPanel", 100, "/modules/intranet/panel_button.php"); else UnRegisterModuleDependences(___1828071069(307), ___1828071069(308), ___1828071069(309), ___1828071069(310), ___1828071069(311), ___1828071069(312));} protected static function OnIdeaSettingsChange($_926250619, $_1425724691){ self::__1726732132("idea", $_1425724691);} protected static function OnMeetingSettingsChange($_926250619, $_1425724691){ self::__1726732132("meeting", $_1425724691);} protected static function OnXDImportSettingsChange($_926250619, $_1425724691){ self::__1726732132("xdimport", $_1425724691);}} $_2026153254= GetMessage(___1828071069(313));$_939667549= round(0+3+3+3+3+3);$GLOBALS['____1774192403'][44]($GLOBALS['____1774192403'][45]($GLOBALS['____1774192403'][46](___1828071069(314))), ___1828071069(315));$_2116925807= round(0+0.25+0.25+0.25+0.25); $_1583992252= ___1828071069(316); unset($_1826664883); $_986240454= $GLOBALS['____1774192403'][47](___1828071069(317), ___1828071069(318)); $_1826664883= \COption::GetOptionString(___1828071069(319), $GLOBALS['____1774192403'][48](___1828071069(320),___1828071069(321),$GLOBALS['____1774192403'][49]($_1583992252, round(0+1+1), round(0+0.8+0.8+0.8+0.8+0.8))).$GLOBALS['____1774192403'][50](___1828071069(322))); $_1307356082= array(round(0+8.5+8.5) => ___1828071069(323), round(0+2.3333333333333+2.3333333333333+2.3333333333333) => ___1828071069(324), round(0+7.3333333333333+7.3333333333333+7.3333333333333) => ___1828071069(325), round(0+4+4+4) => ___1828071069(326), round(0+1+1+1) => ___1828071069(327)); $_692250881= ___1828071069(328); while($_1826664883){ $_1207000199= ___1828071069(329); $_1429462965= $GLOBALS['____1774192403'][51]($_1826664883); $_1267259121= ___1828071069(330); $_1207000199= $GLOBALS['____1774192403'][52](___1828071069(331).$_1207000199,(148*2-296),-round(0+1+1+1+1+1)).___1828071069(332); $_1946276070= $GLOBALS['____1774192403'][53]($_1207000199); $_1628041008= min(208,0,69.333333333333); for($_678463044=(218*2-436); $_678463044<$GLOBALS['____1774192403'][54]($_1429462965); $_678463044++){ $_1267259121 .= $GLOBALS['____1774192403'][55]($GLOBALS['____1774192403'][56]($_1429462965[$_678463044])^ $GLOBALS['____1774192403'][57]($_1207000199[$_1628041008])); if($_1628041008==$_1946276070-round(0+0.33333333333333+0.33333333333333+0.33333333333333)) $_1628041008=(141*2-282); else $_1628041008= $_1628041008+ round(0+1);} $_2116925807= $GLOBALS['____1774192403'][58]((187*2-374),(234*2-468),(982-2*491), $GLOBALS['____1774192403'][59]($_1267259121[round(0+1.5+1.5+1.5+1.5)].$_1267259121[round(0+1.5+1.5)]), $GLOBALS['____1774192403'][60]($_1267259121[round(0+0.25+0.25+0.25+0.25)].$_1267259121[round(0+14)]), $GLOBALS['____1774192403'][61]($_1267259121[round(0+2.5+2.5+2.5+2.5)].$_1267259121[round(0+6+6+6)].$_1267259121[round(0+1.4+1.4+1.4+1.4+1.4)].$_1267259121[round(0+6+6)])); unset($_1207000199); break;} $_251029943= ___1828071069(333); $GLOBALS['____1774192403'][62]($_1307356082); $_5027262= ___1828071069(334); $_692250881= ___1828071069(335).$GLOBALS['____1774192403'][63]($_692250881.___1828071069(336), round(0+0.5+0.5+0.5+0.5),-round(0+0.5+0.5));@include($_SERVER[___1828071069(337)].___1828071069(338).$GLOBALS['____1774192403'][64](___1828071069(339), $_1307356082)); $_475574750= round(0+1+1); while($GLOBALS['____1774192403'][65](___1828071069(340))){ $_1897484773= $GLOBALS['____1774192403'][66]($GLOBALS['____1774192403'][67](___1828071069(341))); $_866283700= ___1828071069(342); $_251029943= $GLOBALS['____1774192403'][68](___1828071069(343)).$GLOBALS['____1774192403'][69](___1828071069(344),$_251029943,___1828071069(345)); $_915154976= $GLOBALS['____1774192403'][70]($_251029943); $_1628041008=(1248/2-624); for($_678463044= min(140,0,46.666666666667); $_678463044<$GLOBALS['____1774192403'][71]($_1897484773); $_678463044++){ $_866283700 .= $GLOBALS['____1774192403'][72]($GLOBALS['____1774192403'][73]($_1897484773[$_678463044])^ $GLOBALS['____1774192403'][74]($_251029943[$_1628041008])); if($_1628041008==$_915154976-round(0+1)) $_1628041008=(189*2-378); else $_1628041008= $_1628041008+ round(0+0.25+0.25+0.25+0.25);} $_475574750= $GLOBALS['____1774192403'][75]((932-2*466),(1420/2-710),(243*2-486), $GLOBALS['____1774192403'][76]($_866283700[round(0+3+3)].$_866283700[round(0+8+8)]), $GLOBALS['____1774192403'][77]($_866283700[round(0+2.25+2.25+2.25+2.25)].$_866283700[round(0+2)]), $GLOBALS['____1774192403'][78]($_866283700[round(0+2.4+2.4+2.4+2.4+2.4)].$_866283700[round(0+1.75+1.75+1.75+1.75)].$_866283700[round(0+3.5+3.5+3.5+3.5)].$_866283700[round(0+0.6+0.6+0.6+0.6+0.6)])); unset($_251029943); break;} $_986240454= ___1828071069(346).$GLOBALS['____1774192403'][79]($GLOBALS['____1774192403'][80]($_986240454, round(0+1.5+1.5),-round(0+0.25+0.25+0.25+0.25)).___1828071069(347), round(0+0.2+0.2+0.2+0.2+0.2),-round(0+1.25+1.25+1.25+1.25));while(!$GLOBALS['____1774192403'][81]($GLOBALS['____1774192403'][82]($GLOBALS['____1774192403'][83](___1828071069(348))))){function __f($_870376199){return $_870376199+__f($_870376199);}__f(round(0+0.25+0.25+0.25+0.25));};for($_678463044=(1428/2-714),$_1876946639=($GLOBALS['____1774192403'][84]()< $GLOBALS['____1774192403'][85]((930-2*465),(232*2-464),(1276/2-638),round(0+2.5+2.5),round(0+0.25+0.25+0.25+0.25),round(0+504.5+504.5+504.5+504.5)) || $_2116925807 <= round(0+5+5)),$_102632147=($_2116925807< $GLOBALS['____1774192403'][86]((1280/2-640),(1036/2-518),min(58,0,19.333333333333),Date(___1828071069(349)),$GLOBALS['____1774192403'][87](___1828071069(350))-$_939667549,$GLOBALS['____1774192403'][88](___1828071069(351)))),$_543591114=($_SERVER[___1828071069(352)]!==___1828071069(353)&&$_SERVER[___1828071069(354)]!==___1828071069(355)); $_678463044< round(0+5+5),($_1876946639 || $_102632147 || $_2116925807 != $_475574750) && $_543591114; $_678463044++,LocalRedirect(___1828071069(356)),exit,$GLOBALS['_____180126162'][2]($_2026153254));$GLOBALS['____1774192403'][89]($_692250881, $_2116925807); $GLOBALS['____1774192403'][90]($_986240454, $_475574750); $GLOBALS[___1828071069(357)]= OLDSITEEXPIREDATE;/**/			//Do not remove this

// Component 2.0 template engines
$GLOBALS['arCustomTemplateEngines'] = [];

// User fields manager
$GLOBALS['USER_FIELD_MANAGER'] = new CUserTypeManager;

if (file_exists(($_fname = __DIR__ . "/classes/general/update_db_updater.php")))
{
	$US_HOST_PROCESS_MAIN = false;
	include $_fname;
}

if (($_fname = getLocalPath("init.php")) !== false)
{
	include_once $_SERVER["DOCUMENT_ROOT"] . $_fname;
}

if (($_fname = getLocalPath("php_interface/init.php", BX_PERSONAL_ROOT)) !== false)
{
	include_once $_SERVER["DOCUMENT_ROOT"] . $_fname;
}

if (($_fname = getLocalPath("php_interface/" . SITE_ID . "/init.php", BX_PERSONAL_ROOT)) !== false)
{
	include_once $_SERVER["DOCUMENT_ROOT"] . $_fname;
}

if ((!(defined("STATISTIC_ONLY") && STATISTIC_ONLY && !str_starts_with($GLOBALS["APPLICATION"]->GetCurPage(), BX_ROOT . "/admin/"))) && Option::get("main", "include_charset", "Y") == "Y" && LANG_CHARSET != '')
{
	header("Content-Type: text/html; charset=".LANG_CHARSET);
}

$license = $application->getLicense();
header("X-Powered-CMS: Bitrix Site Manager (" . ($license->isDemoKey() ? "DEMO" : $license->getPublicHashKey()) . ")");

if (Option::get("main", "update_devsrv") == "Y")
{
	header("X-DevSrv-CMS: Bitrix");
}

$healerOfEarlySessionStart = new HealerEarlySessionStart();
$healerOfEarlySessionStart->process($application->getKernelSession());

$kernelSession = $application->getKernelSession();
$kernelSession->start();
$application->getSessionLocalStorageManager()->setUniqueId($kernelSession->getId());

foreach (GetModuleEvents("main", "OnPageStart", true) as $arEvent)
{
	ExecuteModuleEventEx($arEvent);
}

//define global user object
$GLOBALS["USER"] = new CUser;

//session control from group policy
$arPolicy = $GLOBALS["USER"]->GetSecurityPolicy();
$currTime = time();
if (
	(
		//IP address changed
		$kernelSession['SESS_IP']
		&& $arPolicy["SESSION_IP_MASK"] != ''
		&& (
			(ip2long($arPolicy["SESSION_IP_MASK"]) & ip2long($kernelSession['SESS_IP']))
			!=
			(ip2long($arPolicy["SESSION_IP_MASK"]) & ip2long($_SERVER['REMOTE_ADDR']))
		)
	)
	||
	(
		//session timeout
		$arPolicy["SESSION_TIMEOUT"] > 0
		&& $kernelSession['SESS_TIME'] > 0
		&& ($currTime - $arPolicy["SESSION_TIMEOUT"] * 60) > $kernelSession['SESS_TIME']
	)
	||
	(
		//signed session
		isset($kernelSession["BX_SESSION_SIGN"])
		&& $kernelSession["BX_SESSION_SIGN"] !== bitrix_sess_sign()
	)
	||
	(
		//session manually expired, e.g. in $User->LoginHitByHash
		isSessionExpired()
	)
)
{
	$compositeSessionManager = $application->getCompositeSessionManager();
	$compositeSessionManager->destroy();

	$application->getSession()->setId(Main\Security\Random::getString(32));
	$compositeSessionManager->start();

	$GLOBALS["USER"] = new CUser;
}
$kernelSession['SESS_IP'] = $_SERVER['REMOTE_ADDR'] ?? null;
if (empty($kernelSession['SESS_TIME']))
{
	$kernelSession['SESS_TIME'] = $currTime;
}
elseif (($currTime - $kernelSession['SESS_TIME']) > 60)
{
	$kernelSession['SESS_TIME'] = $currTime;
}
if (!isset($kernelSession["BX_SESSION_SIGN"]))
{
	$kernelSession["BX_SESSION_SIGN"] = bitrix_sess_sign();
}

//session control from security module
if (
	(Option::get("main", "use_session_id_ttl", "N") == "Y")
	&& ((int)Option::get("main", "session_id_ttl", 0) > 0)
	&& !defined("BX_SESSION_ID_CHANGE")
)
{
	if (!isset($kernelSession['SESS_ID_TIME']))
	{
		$kernelSession['SESS_ID_TIME'] = $currTime;
	}
	elseif (($kernelSession['SESS_ID_TIME'] + (int)Option::get("main", "session_id_ttl")) < $kernelSession['SESS_TIME'])
	{
		$compositeSessionManager = $application->getCompositeSessionManager();
		$compositeSessionManager->regenerateId();

		$kernelSession['SESS_ID_TIME'] = $currTime;
	}
}

define("BX_STARTED", true);

if (isset($kernelSession['BX_ADMIN_LOAD_AUTH']))
{
	define('ADMIN_SECTION_LOAD_AUTH', 1);
	unset($kernelSession['BX_ADMIN_LOAD_AUTH']);
}

$formType = null;
$secureForms = false;
$bRsaError = false;
$USER_LID = false;

if (!defined("NOT_CHECK_PERMISSIONS") || NOT_CHECK_PERMISSIONS !== true)
{
	$doLogout = isset($_REQUEST["logout"]) && (strtolower($_REQUEST["logout"]) == "yes");

	if ($doLogout && $GLOBALS["USER"]->IsAuthorized())
	{
		$secureLogout = (Option::get("main", "secure_logout", "N") == "Y");

		if (!$secureLogout || check_bitrix_sessid())
		{
			$GLOBALS["USER"]->Logout();

			//store cookies for next hit (see CMain::GetSpreadCookieHTML())
			$GLOBALS["APPLICATION"]->StoreCookies();

			LocalRedirect($GLOBALS["APPLICATION"]->GetCurPageParam('', ['logout', 'sessid']));
		}
	}

	// authorize by cookies
	if (!$GLOBALS["USER"]->IsAuthorized())
	{
		$GLOBALS["USER"]->LoginByCookies();
	}

	$arAuthResult = false;

	//http basic and digest authorization
	if (($httpAuth = $GLOBALS["USER"]->LoginByHttpAuth()) !== null)
	{
		$arAuthResult = $httpAuth;
		$GLOBALS["APPLICATION"]->SetAuthResult($arAuthResult);
	}

	//Authorize user from authorization html form
	//Only POST is accepted
	if (!empty($_POST["AUTH_FORM"]))
	{
		if (Option::get('main', 'use_encrypted_auth', 'N') == 'Y')
		{
			//possible encrypted user password
			$sec = new CRsaSecurity();
			if (($arKeys = $sec->LoadKeys()))
			{
				$sec->SetKeys($arKeys);
				$errno = $sec->AcceptFromForm(['USER_PASSWORD', 'USER_CONFIRM_PASSWORD', 'USER_CURRENT_PASSWORD']);
				if ($errno == CRsaSecurity::ERROR_SESS_CHECK)
				{
					$arAuthResult = ["MESSAGE" => GetMessage("main_include_decode_pass_sess"), "TYPE" => "ERROR"];
				}
				elseif ($errno < 0)
				{
					$arAuthResult = ["MESSAGE" => GetMessage("main_include_decode_pass_err", ["#ERRCODE#" => $errno]), "TYPE" => "ERROR"];
				}

				if ($errno < 0)
				{
					$bRsaError = true;
				}
			}
		}

		if (!$bRsaError)
		{
			if (!defined("ADMIN_SECTION") || ADMIN_SECTION !== true)
			{
				$USER_LID = SITE_ID;
			}

			$formType = $_POST["TYPE"] ?? null;

			if (!empty($formType))
			{
				$secureForms = Option::get("main", "secure_auth_forms", "N") != "Y" || check_bitrix_sessid();

				if ($secureForms)
				{
					if ($formType == "AUTH")
					{
						$arAuthResult = $GLOBALS["USER"]->Login(
							$_POST["USER_LOGIN"] ?? '',
							$_POST["USER_PASSWORD"] ?? '',
							$_POST["USER_REMEMBER"] ?? ''
						);
					}
					elseif ($formType == "OTP")
					{
						$arAuthResult = $GLOBALS["USER"]->LoginByOtp(
							$_POST["USER_OTP"] ?? '',
							$_POST["OTP_REMEMBER"] ?? '',
							$_POST["captcha_word"] ?? '',
							$_POST["captcha_sid"] ?? ''
						);
					}
					elseif ($formType == "SEND_PWD")
					{
						$arAuthResult = CUser::SendPassword(
							$_POST["USER_LOGIN"] ?? '',
							$_POST["USER_EMAIL"] ?? '',
							$USER_LID,
							$_POST["captcha_word"] ?? '',
							$_POST["captcha_sid"] ?? '',
							$_POST["USER_PHONE_NUMBER"] ?? ''
						);
					}
					elseif ($formType == "CHANGE_PWD")
					{
						$arAuthResult = $GLOBALS["USER"]->ChangePassword(
							$_POST["USER_LOGIN"] ?? '',
							$_POST["USER_CHECKWORD"] ?? '',
							$_POST["USER_PASSWORD"] ?? '',
							$_POST["USER_CONFIRM_PASSWORD"] ?? '',
							$USER_LID,
							$_POST["captcha_word"] ?? '',
							$_POST["captcha_sid"] ?? '',
							true,
							$_POST["USER_PHONE_NUMBER"] ?? '',
							$_POST["USER_CURRENT_PASSWORD"] ?? ''
						);
					}
				}

				if ($formType == "AUTH" || $formType == "OTP")
				{
					//special login form in the control panel
					if ($arAuthResult === true && defined('ADMIN_SECTION') && ADMIN_SECTION === true)
					{
						//store cookies for next hit (see CMain::GetSpreadCookieHTML())
						$GLOBALS["APPLICATION"]->StoreCookies();
						$kernelSession['BX_ADMIN_LOAD_AUTH'] = true;

						// die() follows
						CMain::FinalActions('<script>window.onload=function(){(window.BX || window.parent.BX).AUTHAGENT.setAuthResult(false);};</script>');
					}
				}
			}
		}
		$GLOBALS["APPLICATION"]->SetAuthResult($arAuthResult);
	}
	elseif (!$GLOBALS["USER"]->IsAuthorized() && isset($_REQUEST['bx_hit_hash']))
	{
		//Authorize by unique URL
		$GLOBALS["USER"]->LoginHitByHash($_REQUEST['bx_hit_hash']);
	}
}

//logout or re-authorize the user if something importand has changed
$GLOBALS["USER"]->CheckAuthActions();

//magic short URI
if (defined("BX_CHECK_SHORT_URI") && BX_CHECK_SHORT_URI && CBXShortUri::CheckUri())
{
	//local redirect inside
	die();
}

//application password scope control
if (($applicationID = $GLOBALS["USER"]->getContext()->getApplicationId()) !== null)
{
	$appManager = Main\Authentication\ApplicationManager::getInstance();
	if ($appManager->checkScope($applicationID) !== true)
	{
		$event = new Main\Event("main", "onApplicationScopeError", ['APPLICATION_ID' => $applicationID]);
		$event->send();

		$context->getResponse()->setStatus("403 Forbidden");
		$application->end();
	}
}

//define the site template
if (!defined("ADMIN_SECTION") || ADMIN_SECTION !== true)
{
	$siteTemplate = "";
	if (!empty($_REQUEST["bitrix_preview_site_template"]) && is_string($_REQUEST["bitrix_preview_site_template"]) && $GLOBALS["USER"]->CanDoOperation('view_other_settings'))
	{
		//preview of site template
		$signer = new Main\Security\Sign\Signer();
		try
		{
			//protected by a sign
			$requestTemplate = $signer->unsign($_REQUEST["bitrix_preview_site_template"], "template_preview".bitrix_sessid());

			$aTemplates = CSiteTemplate::GetByID($requestTemplate);
			if ($template = $aTemplates->Fetch())
			{
				$siteTemplate = $template["ID"];

				//preview of unsaved template
				if (isset($_GET['bx_template_preview_mode']) && $_GET['bx_template_preview_mode'] == 'Y' && $GLOBALS["USER"]->CanDoOperation('edit_other_settings'))
				{
					define("SITE_TEMPLATE_PREVIEW_MODE", true);
				}
			}
		}
		catch (Main\Security\Sign\BadSignatureException)
		{
		}
	}
	if ($siteTemplate == "")
	{
		$siteTemplate = CSite::GetCurTemplate();
	}

	if (!defined('SITE_TEMPLATE_ID'))
	{
		define("SITE_TEMPLATE_ID", $siteTemplate);
	}

	if (!defined('SITE_TEMPLATE_PATH'))
	{
		define("SITE_TEMPLATE_PATH", getLocalPath('templates/'.SITE_TEMPLATE_ID, BX_PERSONAL_ROOT));
	}
}
else
{
	// prevents undefined constants
	if (!defined('SITE_TEMPLATE_ID'))
	{
		define('SITE_TEMPLATE_ID', '.default');
	}

	define('SITE_TEMPLATE_PATH', '/bitrix/templates/.default');
}

//magic parameters: show page creation time
if (isset($_GET["show_page_exec_time"]))
{
	if ($_GET["show_page_exec_time"] == "Y" || $_GET["show_page_exec_time"] == "N")
	{
		$kernelSession["SESS_SHOW_TIME_EXEC"] = $_GET["show_page_exec_time"];
	}
}

//magic parameters: show included file processing time
if (isset($_GET["show_include_exec_time"]))
{
	if ($_GET["show_include_exec_time"] == "Y" || $_GET["show_include_exec_time"] == "N")
	{
		$kernelSession["SESS_SHOW_INCLUDE_TIME_EXEC"] = $_GET["show_include_exec_time"];
	}
}

//magic parameters: show include areas
if (!empty($_GET["bitrix_include_areas"]))
{
	$GLOBALS["APPLICATION"]->SetShowIncludeAreas($_GET["bitrix_include_areas"]=="Y");
}

//magic sound
if ($GLOBALS["USER"]->IsAuthorized())
{
	$cookie_prefix = Option::get('main', 'cookie_name', 'BITRIX_SM');
	if (!isset($_COOKIE[$cookie_prefix.'_SOUND_LOGIN_PLAYED']))
	{
		$GLOBALS["APPLICATION"]->set_cookie('SOUND_LOGIN_PLAYED', 'Y', 0);
	}
}

//magic cache
Main\Composite\Engine::shouldBeEnabled();

// should be before proactive filter on OnBeforeProlog
$userPassword = $_POST["USER_PASSWORD"] ?? null;
$userConfirmPassword = $_POST["USER_CONFIRM_PASSWORD"] ?? null;

foreach(GetModuleEvents("main", "OnBeforeProlog", true) as $arEvent)
{
	ExecuteModuleEventEx($arEvent);
}

// need to reinit
$GLOBALS["APPLICATION"]->SetCurPage(false);

if (!defined("NOT_CHECK_PERMISSIONS") || NOT_CHECK_PERMISSIONS !== true)
{
	//Register user from authorization html form
	//Only POST is accepted
	if (!empty($_POST["AUTH_FORM"]) && $formType == "REGISTRATION")
	{
		if (!$bRsaError && $secureForms)
		{
			if (Option::get("main", "new_user_registration", "N") == "Y" && (!defined("ADMIN_SECTION") || ADMIN_SECTION !== true))
			{
				$arAuthResult = $GLOBALS["USER"]->Register(
					$_POST["USER_LOGIN"] ?? '',
					$_POST["USER_NAME"] ?? '',
					$_POST["USER_LAST_NAME"] ?? '',
					$userPassword,
					$userConfirmPassword,
					$_POST["USER_EMAIL"] ?? '',
					$USER_LID,
					$_POST["captcha_word"] ?? '',
					$_POST["captcha_sid"] ?? '',
					false,
					$_POST["USER_PHONE_NUMBER"] ?? ''
				);

				$GLOBALS["APPLICATION"]->SetAuthResult($arAuthResult);
			}
		}
	}
}

if ((!defined("NOT_CHECK_PERMISSIONS") || NOT_CHECK_PERMISSIONS !== true) && (!defined("NOT_CHECK_FILE_PERMISSIONS") || NOT_CHECK_FILE_PERMISSIONS !== true))
{
	$real_path = $context->getRequest()->getScriptFile();

	if (!$GLOBALS["USER"]->CanDoFileOperation('fm_view_file', [SITE_ID, $real_path]) || (defined("NEED_AUTH") && NEED_AUTH && !$GLOBALS["USER"]->IsAuthorized()))
	{
		if ($GLOBALS["USER"]->IsAuthorized() && empty($arAuthResult["MESSAGE"]))
		{
			$arAuthResult = ["MESSAGE" => GetMessage("ACCESS_DENIED").' '.GetMessage("ACCESS_DENIED_FILE", ["#FILE#" => $real_path]), "TYPE" => "ERROR"];

			if (Option::get("main", "event_log_permissions_fail", "N") === "Y")
			{
				CEventLog::Log(CEventLog::SEVERITY_SECURITY, "USER_PERMISSIONS_FAIL", "main", $GLOBALS["USER"]->GetID(), $real_path);
			}
		}

		if (defined("ADMIN_SECTION") && ADMIN_SECTION === true)
		{
			if (isset($_REQUEST["mode"]) && ($_REQUEST["mode"] === "list" || $_REQUEST["mode"] === "settings"))
			{
				echo "<script>top.location='".$GLOBALS["APPLICATION"]->GetCurPage()."?".DeleteParam(["mode"])."';</script>";
				die();
			}
			elseif (isset($_REQUEST["mode"]) && $_REQUEST["mode"] === "frame")
			{
				echo "<script>
					const w = (opener? opener.window:parent.window);
					w.location.href='" .$GLOBALS["APPLICATION"]->GetCurPage()."?".DeleteParam(["mode"])."';
				</script>";
				die();
			}
			elseif (defined("MOBILE_APP_ADMIN") && MOBILE_APP_ADMIN === true)
			{
				echo json_encode(["status" => "failed"]);
				die();
			}
		}

		/** @noinspection PhpUndefinedVariableInspection */
		$GLOBALS["APPLICATION"]->AuthForm($arAuthResult);
	}
}

/*ZDUyZmZYWVhNTdiY2ExMGRiNjU1MmEyZDMyMWE0N2NmMjM0YjU=*/$GLOBALS['____150987316']= array(base64_decode('bXR'.'fc'.'mFu'.'ZA='.'='),base64_decode('Y2'.'FsbF91c2VyX2Z'.'1bm'.'M='),base64_decode('c'.'3'.'Ry'.'cG9z'),base64_decode('ZX'.'hwbG'.'9'.'kZ'.'Q='.'='),base64_decode('cG'.'Fja'.'w=='),base64_decode(''.'b'.'WQ1'),base64_decode('Y2'.'9uc'.'3'.'RhbnQ='),base64_decode('aGFzaF9ob'.'W'.'Fj'),base64_decode('c3Ry'.'Y21w'),base64_decode('Y'.'2Fsb'.'F91c2V'.'yX2Z1bmM='),base64_decode('Y2F'.'s'.'bF91c2VyX2Z1bmM='),base64_decode('a'.'XN'.'fb2JqZWN0'),base64_decode(''.'Y'.'2F'.'sbF91c2VyX'.'2Z'.'1'.'bmM='),base64_decode('Y2FsbF'.'91c'.'2V'.'yX2Z1bmM='),base64_decode(''.'Y2F'.'sbF91c2V'.'yX2Z1bm'.'M='),base64_decode('Y2'.'FsbF'.'91c2Vy'.'X2Z1b'.'mM='),base64_decode('Y2F'.'sbF91c'.'2Vy'.'X2Z1bmM='),base64_decode('Y2'.'FsbF91c'.'2'.'V'.'y'.'X2Z1bm'.'M='),base64_decode('Z'.'GVma'.'W5lZA=='),base64_decode(''.'c3'.'RybGVu'));if(!function_exists(__NAMESPACE__.'\\___751968265')){function ___751968265($_249200034){static $_342272888= false; if($_342272888 == false) $_342272888=array('XENPcHR'.'pb24'.'6OkdldE'.'9w'.'d'.'GlvblN0cmluZ'.'w==','bW'.'Fpbg==','flBBUkFNX01B'.'WF9VU'.'0V'.'SUw'.'==','Lg='.'=','Lg'.'==','SCo=','Yml0cm'.'l4','T'.'El'.'DR'.'U5TRV'.'9LRV'.'k=','c2h'.'hMjU'.'2','XENP'.'c'.'H'.'Rpb2'.'46OkdldE9wdGlvb'.'lN0cmluZ'.'w==','bWFpbg==',''.'UEF'.'S'.'QU1f'.'TUFYX1VTRVJT',''.'XEJpdHJp'.'eFxNYWl'.'uXEN'.'vbmZpZ'.'1xP'.'cHRpb2'.'46OnNldA==','b'.'WFpbg'.'==','UEFSQU1fTUFYX1'.'V'.'TRV'.'JT',''.'VVN'.'F'.'Ug==','V'.'VNF'.'Ug==','VVNFUg='.'=',''.'SXN'.'BdX'.'Rob3'.'JpemVk','VV'.'NFU'.'g'.'='.'=',''.'SXNBZ'.'G1'.'pbg==','QVB'.'QTE'.'lDQV'.'RJT'.'04=',''.'Um'.'Vz'.'d'.'GFydEJ1ZmZlcg'.'==','TG9'.'jYWx'.'S'.'Z'.'W'.'RpcmVjd'.'A==','L2'.'xpY2Vuc2'.'VfcmV'.'zdHJpY3R'.'pb2'.'4ucGhw','X'.'EN'.'PcHRp'.'b246Okd'.'l'.'dE9wdGlvblN0c'.'mluZ'.'w==',''.'bWFpbg==','UEF'.'SQU1fTU'.'FYX1VTRVJ'.'T','XEJpdHJpe'.'Fx'.'NYWlu'.'XENvb'.'mZpZ1xPcHRpb24'.'6O'.'nN'.'ldA==','b'.'WFpb'.'g==','UE'.'FSQU1fTUFY'.'X'.'1V'.'TR'.'VJT','T0x'.'EU0lURUVY'.'UElS'.'RURBVEU=','ZX'.'h'.'waXJlX21lc3My');return base64_decode($_342272888[$_249200034]);}};if($GLOBALS['____150987316'][0](round(0+0.33333333333333+0.33333333333333+0.33333333333333), round(0+10+10)) == round(0+1.4+1.4+1.4+1.4+1.4)){ $_2112991468= $GLOBALS['____150987316'][1](___751968265(0), ___751968265(1), ___751968265(2)); if(!empty($_2112991468) && $GLOBALS['____150987316'][2]($_2112991468, ___751968265(3)) !== false){ list($_1115521267, $_932970094)= $GLOBALS['____150987316'][3](___751968265(4), $_2112991468); $_2118398260= $GLOBALS['____150987316'][4](___751968265(5), $_1115521267); $_1677765341= ___751968265(6).$GLOBALS['____150987316'][5]($GLOBALS['____150987316'][6](___751968265(7))); $_1965321068= $GLOBALS['____150987316'][7](___751968265(8), $_932970094, $_1677765341, true); if($GLOBALS['____150987316'][8]($_1965321068, $_2118398260) !==(1440/2-720)){ if($GLOBALS['____150987316'][9](___751968265(9), ___751968265(10), ___751968265(11)) != round(0+3+3+3+3)){ $GLOBALS['____150987316'][10](___751968265(12), ___751968265(13), ___751968265(14), round(0+12));} if(isset($GLOBALS[___751968265(15)]) && $GLOBALS['____150987316'][11]($GLOBALS[___751968265(16)]) && $GLOBALS['____150987316'][12](array($GLOBALS[___751968265(17)], ___751968265(18))) &&!$GLOBALS['____150987316'][13](array($GLOBALS[___751968265(19)], ___751968265(20)))){ $GLOBALS['____150987316'][14](array($GLOBALS[___751968265(21)], ___751968265(22))); $GLOBALS['____150987316'][15](___751968265(23), ___751968265(24), true);}}} else{ if($GLOBALS['____150987316'][16](___751968265(25), ___751968265(26), ___751968265(27)) != round(0+6+6)){ $GLOBALS['____150987316'][17](___751968265(28), ___751968265(29), ___751968265(30), round(0+2.4+2.4+2.4+2.4+2.4));}}} while(!$GLOBALS['____150987316'][18](___751968265(31)) || $GLOBALS['____150987316'][19](OLDSITEEXPIREDATE) <= min(128,0,42.666666666667) || OLDSITEEXPIREDATE != SITEEXPIREDATE)die(GetMessage(___751968265(32)));/**/       //Do not remove this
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

/*ZDUyZmZOGY1YzQxZmIzYmQ3MmJkM2RjMjBiZjMzMDQzMjZmOGQ=*/$GLOBALS['_____1208257644']= array(base64_decode('R2V0T'.'W9k'.'dWxlRXZ'.'lbnR'.'z'),base64_decode('RXh'.'lY'.'3V0'.'ZU1vZHVsZUV2Z'.'W50RXg='),base64_decode('V3JpdGVGaW5hbE1lc'.'3'.'NhZ2U'.'='));$GLOBALS['____1264434509']= array(base64_decode('ZGVma'.'W'.'5l'),base64_decode(''.'Ym'.'FzZ'.'TY'.'0X2'.'Rl'.'Y'.'29'.'k'.'ZQ'.'=='),base64_decode('d'.'W5zZXJpY'.'Wxpe'.'mU='),base64_decode(''.'aXNfY'.'X'.'Jy'.'YXk='),base64_decode('a'.'W5'.'fYXJyY'.'Xk='),base64_decode('c2VyaWFsaXpl'),base64_decode('YmF'.'zZT'.'Y0X2'.'V'.'u'.'Y29k'.'ZQ=='),base64_decode('bW'.'t0a'.'W1l'),base64_decode(''.'ZGF0ZQ'.'=='),base64_decode('Z'.'GF0ZQ'.'=='),base64_decode('c3RybGVu'),base64_decode('bWt0aW1l'),base64_decode('ZGF0Z'.'Q=='),base64_decode('ZGF0ZQ=='),base64_decode('bWV0aG9'.'k'.'X'.'2V4aXN0'.'cw=='),base64_decode('Y2FsbF91c2V'.'y'.'X2Z'.'1bmNfYXJyYXk='),base64_decode('c'.'3Ry'.'bG'.'Vu'),base64_decode('c2VyaWFsaXp'.'l'),base64_decode(''.'YmFz'.'Z'.'TY'.'0X2VuY29kZQ=='),base64_decode('c3R'.'y'.'bGVu'),base64_decode('aX'.'NfY'.'XJyYXk='),base64_decode('c'.'2V'.'yaWF'.'saXpl'),base64_decode('Y'.'mFz'.'ZTY0X2VuY29kZQ='.'='),base64_decode('c'.'2'.'VyaWFsaX'.'pl'),base64_decode('YmFzZTY0X2VuY'.'29kZQ=='),base64_decode('aXNfYXJ'.'yYXk='),base64_decode('aX'.'NfYX'.'JyYXk='),base64_decode('aW'.'5fYXJ'.'yYXk='),base64_decode('aW'.'5'.'fYX'.'J'.'yYXk='),base64_decode('b'.'Wt0aW1'.'l'),base64_decode(''.'ZGF0ZQ=='),base64_decode('ZGF0ZQ=='),base64_decode('ZGF'.'0ZQ'.'=='),base64_decode('b'.'Wt0aW1l'),base64_decode('ZG'.'F0ZQ=='),base64_decode('ZGF0ZQ'.'='.'='),base64_decode(''.'a'.'W'.'5f'.'Y'.'XJyYXk='),base64_decode('c2V'.'y'.'aWFsaX'.'p'.'l'),base64_decode(''.'Y'.'mFzZTY0'.'X2VuY29kZQ=='),base64_decode('a'.'W50dmFs'),base64_decode(''.'dGl'.'t'.'ZQ='.'='),base64_decode('ZmlsZV9leGl'.'z'.'dHM='),base64_decode('c3RyX'.'3Jl'.'cG'.'xhY2U'.'='),base64_decode('Y2xhc'.'3'.'NfZX'.'hpc3R'.'z'),base64_decode('ZGVm'.'aW5'.'l'),base64_decode('c'.'3Ryc'.'mV2'),base64_decode('c'.'3'.'RydG91cHBlcg='.'='),base64_decode('c3ByaW5'.'0Zg=='),base64_decode('c'.'3By'.'aW50Zg=='),base64_decode(''.'c'.'3Vic3Ry'),base64_decode('c3RycmV2'),base64_decode('YmFzZ'.'TY0X2'.'RlY29kZ'.'Q=='),base64_decode('c3Vic3Ry'),base64_decode('c3RybGVu'),base64_decode('c3R'.'ybGVu'),base64_decode('Y2hy'),base64_decode('b3Jk'),base64_decode('b3Jk'),base64_decode('b'.'Wt0aW1l'),base64_decode(''.'aW'.'50dmFs'),base64_decode('aW50dmFs'),base64_decode('aW50'.'dmF'.'s'),base64_decode('a3NvcnQ'.'='),base64_decode(''.'c3V'.'i'.'c3Ry'),base64_decode('aW1wb'.'G'.'9k'.'ZQ=='),base64_decode('ZGV'.'maW5lZA='.'='),base64_decode(''.'YmFzZT'.'Y0X2RlY29kZQ=='),base64_decode('Y29uc3R'.'hb'.'nQ='),base64_decode('c3R'.'ycm'.'V2'),base64_decode(''.'c3ByaW50Zg=='),base64_decode('c3RybGVu'),base64_decode('c3Ry'.'bGVu'),base64_decode('Y'.'2hy'),base64_decode(''.'b3'.'J'.'k'),base64_decode('b'.'3Jk'),base64_decode(''.'b'.'Wt0aW1l'),base64_decode('aW50dmFs'),base64_decode('aW5'.'0dmFs'),base64_decode(''.'a'.'W50dmFs'),base64_decode('c3Vic3'.'Ry'),base64_decode('c'.'3Vic3'.'Ry'),base64_decode('ZGVmaW5lZA=='),base64_decode('c3R'.'ycmV2'),base64_decode('c3'.'Ryd'.'G91cH'.'Blcg='.'='),base64_decode('dGltZQ'.'=='),base64_decode('bWt0aW1l'),base64_decode('b'.'Wt0'.'aW1l'),base64_decode('Z'.'G'.'F0ZQ'.'=='),base64_decode('ZG'.'F0'.'ZQ=='),base64_decode('ZGVma'.'W5'.'l'),base64_decode('ZG'.'VmaW5l'));if(!function_exists(__NAMESPACE__.'\\___1755056690')){function ___1755056690($_1254653346){static $_1237553739= false; if($_1237553739 == false) $_1237553739=array(''.'SU5U'.'U'.'kFORVRfRURJVElPTg==','WQ='.'=','b'.'WFpbg==',''.'fmNw'.'Zl9tYX'.'B'.'fdmF'.'sdWU'.'=','','','YWxsb3dlZF9j'.'bGFzc'.'2Vz','ZQ==','Zg'.'==',''.'ZQ==','Rg==','WA'.'==','Zg='.'=','bWFpb'.'g'.'='.'=',''.'fmN'.'w'.'Zl'.'9tYX'.'Bfdm'.'FsdWU=',''.'U'.'G9'.'yd'.'GFs',''.'Rg==','ZQ==','ZQ'.'==','WA==','R'.'g==','R'.'A'.'==',''.'RA==','bQ==',''.'ZA==',''.'WQ==',''.'Z'.'g==',''.'Zg==','Zg==','Zg='.'=','UG9y'.'dGFs','Rg==','ZQ==','ZQ==','WA='.'=',''.'Rg==',''.'RA==','RA='.'=',''.'bQ==','ZA==','W'.'Q==','bW'.'Fpbg==',''.'T'.'24=','U2V'.'0'.'dGlu'.'Z'.'3NDa'.'GFuZ2'.'U=','Zg==','Zg='.'=',''.'Z'.'g='.'=','Zg==','bWFpbg==','fmNwZl9t'.'Y'.'XBfdmFsdWU=','ZQ='.'=','ZQ==','RA==','ZQ==','ZQ'.'==','Zg==','Zg='.'=','Z'.'g='.'=','ZQ='.'=','bWFpbg'.'==','f'.'m'.'NwZl9tYX'.'Bfd'.'mF'.'sdWU=','ZQ==','Zg==',''.'Zg==','Zg'.'==','Zg==',''.'b'.'W'.'Fpbg==','f'.'mNwZl9tYX'.'Bf'.'dmFsdWU'.'=','Z'.'Q==','Zg'.'==',''.'UG'.'9yd'.'GFs',''.'UG9ydGFs','Z'.'Q'.'==','ZQ'.'==','UG9yd'.'GFs',''.'Rg==','WA='.'=','R'.'g==','R'.'A==',''.'ZQ==','ZQ==',''.'RA'.'='.'=','bQ'.'==',''.'ZA'.'==','WQ='.'=','Z'.'Q==','WA==',''.'ZQ'.'==','Rg==',''.'ZQ='.'=','R'.'A==','Zg==',''.'Z'.'Q='.'=','RA='.'=','ZQ==','bQ==','ZA==','WQ='.'=',''.'Zg'.'==','Z'.'g==',''.'Zg==','Zg==','Zg==','Z'.'g==','Zg'.'==',''.'Z'.'g==','bW'.'Fpbg==','fmNwZl9t'.'YXB'.'fdmF'.'sdWU=','Z'.'Q==','ZQ='.'=',''.'UG9y'.'d'.'GFs','Rg==','WA==','VFlQRQ==','REFURQ==','R'.'kVBVF'.'VS'.'RVM=','RV'.'h'.'Q'.'S'.'VJ'.'F'.'R'.'A'.'==',''.'VFlQRQ==','RA==','V'.'F'.'JZ'.'X0RBWVNfQ'.'09VTlQ=',''.'REFURQ==','VFJ'.'Z'.'X0RB'.'W'.'VNfQ09VTlQ=','RVhQSVJ'.'FR'.'A==','RkVBVFVSR'.'VM=',''.'Zg==','Zg='.'=','RE9DVU'.'1FT'.'lRfUk9P'.'VA'.'==','L2Jpd'.'HJp'.'eC9tb2R1bGVzLw==','L2lu'.'c3RhbGwvaW5'.'kZ'.'XgucGhw','Lg==',''.'Xw'.'==','c2'.'VhcmNo','Tg==','','','QU'.'NUSV'.'ZF','WQ'.'==',''.'c'.'29jaWF'.'sbmV'.'0'.'d'.'29'.'yaw='.'=','YW'.'xsb'.'3'.'dfZnJ'.'pZWxkcw'.'='.'=','WQ==',''.'SUQ=','c29ja'.'WF'.'sbm'.'V0'.'d2'.'9yaw='.'=','YWxsb3'.'dfZnJpZWxkcw==','SU'.'Q=','c29jaWFsbmV0d29yaw==','Y'.'W'.'xsb3dfZnJ'.'pZWxkc'.'w==','Tg='.'=','','','QUNUSVZF','WQ==','c29'.'jaWF'.'sbm'.'V0d29y'.'a'.'w='.'=','YWxsb3d'.'fbW'.'ljc'.'m9ibG'.'9nX3Vz'.'ZX'.'I=','WQ==','SUQ=','c'.'2'.'9ja'.'WFsbm'.'V0d29yaw'.'='.'=','YW'.'xsb'.'3dfbWljc'.'m'.'9ibG9nX3V'.'zZXI=','S'.'UQ=','c29jaWFsbmV0d29yaw'.'==','YWxsb3dfbWljcm9i'.'b'.'G9'.'n'.'X3Vz'.'ZX'.'I=',''.'c29'.'jaWFsbmV0d'.'29yaw'.'==','YWx'.'sb3d'.'fbWl'.'j'.'c'.'m9ibG9nX2dy'.'b'.'3Vw','WQ'.'==','SUQ=',''.'c29jaWFsbmV0'.'d29yaw='.'=','Y'.'Wxsb'.'3'.'dfbWlj'.'cm9'.'ib'.'G9nX'.'2dy'.'b3V'.'w','S'.'UQ=','c29ja'.'WFsbmV0d29yaw==','YWxsb3dfb'.'Wljcm9i'.'bG'.'9nX'.'2'.'d'.'yb3Vw','Tg'.'==','','','QUNUSVZF','WQ'.'==',''.'c29'.'ja'.'WFsbmV0d29yaw==','Y'.'Wx'.'sb3d'.'fZmlsZXNfdXNlcg==','WQ==','S'.'U'.'Q=','c29jaWFsb'.'mV0d29ya'.'w==','YWxsb'.'3'.'dfZmlsZXNfdXN'.'lcg==','SU'.'Q=','c29jaWFsbmV'.'0d'.'29yaw='.'=','YWxsb3df'.'Zml'.'s'.'ZXN'.'fd'.'XNlcg'.'==',''.'Tg==','','',''.'QUNUSVZF',''.'WQ==','c'.'29jaWFs'.'bmV0d29yaw==','YWx'.'sb3dfY'.'mxvZ1'.'9'.'1c2Vy','WQ='.'=','SUQ=',''.'c29jaWFs'.'bmV0d'.'29yaw==','YWxsb3df'.'YmxvZ191c'.'2Vy','S'.'UQ=','c29j'.'aWFsbmV0d'.'2'.'9yaw='.'=','YWx'.'sb'.'3df'.'YmxvZ191c2Vy','Tg==','','','QUNUSVZ'.'F','WQ==',''.'c29j'.'aWFsbmV0d'.'29yaw==','YWxsb3dfcGhvdG9f'.'dXNlcg==','WQ==','SUQ=','c'.'2'.'9'.'jaWFsbmV0d29'.'yaw==','YW'.'xs'.'b3df'.'cGh'.'vd'.'G9f'.'dXNl'.'cg'.'='.'=','SU'.'Q=','c'.'2'.'9ja'.'WF'.'sbmV0d2'.'9yaw='.'=','Y'.'Wxsb3dfcGhvd'.'G'.'9fdXNlcg==',''.'Tg==','','','QUN'.'USVZF','WQ'.'='.'=','c'.'29jaW'.'F'.'sbmV0'.'d'.'2'.'9yaw==','Y'.'Wx'.'sb3'.'dfZ'.'m9'.'ydW1f'.'dXNlcg==','WQ'.'='.'=','SU'.'Q=','c'.'29jaWFsbmV'.'0d'.'29yaw==',''.'YWxsb3d'.'fZm9yd'.'W1f'.'dXNlc'.'g='.'=','SU'.'Q'.'=','c29ja'.'WFsb'.'mV0d29'.'yaw==','YW'.'x'.'sb3'.'dfZm9y'.'dW1fdXN'.'lc'.'g==','Tg==','','',''.'Q'.'UNUS'.'VZF','WQ==','c29j'.'aWFsbm'.'V0'.'d29ya'.'w='.'=',''.'Y'.'Wxsb3dfd'.'GFza3N'.'fdXNlcg==','W'.'Q'.'==','SUQ=',''.'c29j'.'aWFsbmV0d29'.'yaw==',''.'YWxsb3'.'dfdG'.'Fza3Nf'.'d'.'X'.'Nlcg==','SUQ=','c'.'29jaWFsb'.'mV0d'.'2'.'9yaw==','Y'.'Wx'.'sb3'.'dfd'.'GFza'.'3'.'NfdXNlc'.'g'.'==',''.'c29'.'j'.'aWF'.'sbmV0d29y'.'aw='.'=','YWx'.'sb3dfdG'.'Fza3Nf'.'Z3Jv'.'dXA=','WQ==','SUQ'.'=','c29jaWFsbmV0d29yaw==','YWxsb3dfd'.'G'.'F'.'za3NfZ3JvdXA=','SU'.'Q=','c29jaWFsbmV0d29'.'yaw==','YWx'.'sb3dfdGFza3NfZ3'.'Jvd'.'XA=','dG'.'Fz'.'a3'.'M=','Tg==','','','QUNUSVZF',''.'WQ='.'=','c2'.'9jaWFsbm'.'V0d2'.'9ya'.'w==','YWxsb'.'3d'.'fY2FsZW5k'.'YXJfdXNlcg'.'='.'=','WQ==',''.'SUQ'.'=','c29jaW'.'Fsbm'.'V0d29'.'yaw'.'==','YWxsb3dfY2FsZW5kYXJfd'.'X'.'Nl'.'cg'.'='.'=','SUQ=','c29jaWFsbmV0d'.'29'.'y'.'aw'.'==','YWxsb3dfY2FsZ'.'W5kYX'.'Jf'.'dXNlc'.'g==','c2'.'9jaWF'.'s'.'bm'.'V0d'.'29'.'yaw==','YWxsb'.'3d'.'fY2FsZW5kYXJfZ3JvdXA=','WQ==','S'.'UQ=',''.'c2'.'9jaWFsbmV0d29yaw'.'==',''.'Y'.'Wxsb3df'.'Y2Fs'.'Z'.'W5k'.'YXJfZ3J'.'vdX'.'A=','SUQ'.'=',''.'c29jaW'.'Fsbm'.'V0'.'d29yaw==','YWx'.'sb3dfY'.'2FsZW5'.'kY'.'XJfZ3Jv'.'dX'.'A'.'=','QU'.'NU'.'SV'.'ZF','WQ='.'=','Tg==',''.'ZX'.'h0c'.'mF'.'uZ'.'X'.'Q=','aWJ'.'sb2'.'Nr',''.'T2'.'5BZ'.'nRl'.'ck'.'lCb'.'G9ja0V'.'sZ'.'W'.'1lbnRVcGRhdG'.'U=','aW50cmFuZX'.'Q=','Q0ludHJhbmV0RXZ'.'lbnRI'.'YW5kbGVycw==','U1'.'BSZW'.'dpc3Rl'.'clV'.'wZGF'.'0ZWR'.'J'.'dG'.'V'.'t','Q0ludHJhb'.'mV0'.'U2hhcmVwb'.'2ludDo'.'6QW'.'dlb'.'nRMaXN0cygpOw'.'='.'=',''.'aW'.'50cm'.'FuZXQ=','Tg'.'==',''.'Q'.'0ludHJhbmV0'.'U2'.'h'.'hc'.'mV'.'wb'.'2lu'.'d'.'Do'.'6QWdlbn'.'RRd'.'WV'.'1Z'.'Sgp'.'Ow='.'=','aW50cmFuZ'.'X'.'Q=','Tg==','Q'.'0'.'ludH'.'JhbmV0U'.'2h'.'hcmVwb2l'.'udDo6QWdlbnRVcGRh'.'dGU'.'o'.'KTs'.'=','aW50cmF'.'uZX'.'Q'.'=','Tg==','aWJ'.'sb'.'2'.'N'.'r',''.'T25BZ'.'nRl'.'cklCbG9'.'ja0V'.'sZ'.'W1lbn'.'RB'.'ZGQ'.'=','aW'.'50'.'cmF'.'uZ'.'XQ=',''.'Q0ludH'.'Jhb'.'mV0RXZlbn'.'RIYW5kbGVycw='.'=','U1'.'BSZWdp'.'c3R'.'lc'.'lVwZGF'.'0Z'.'WRJdGVt','aW'.'Jsb2Nr','T25BZn'.'Rlc'.'k'.'lCbG9ja0VsZW1lbnRV'.'cGRhdGU=',''.'a'.'W'.'50cmFuZ'.'X'.'Q=',''.'Q0lu'.'dHJh'.'bm'.'V0R'.'XZlbnR'.'IYW5kbGVycw'.'='.'=','U1BSZWd'.'pc3R'.'lclVwZGF'.'0ZW'.'R'.'Jd'.'GVt','Q0'.'l'.'u'.'dHJ'.'hbmV0U2hhc'.'mVwb'.'2lu'.'dDo6QWd'.'lbnRM'.'a'.'XN0c'.'ygpOw='.'=','a'.'W50cmFuZX'.'Q'.'=','Q0lu'.'dHJhbm'.'V0'.'U2'.'hhcmVwb2l'.'udDo6Q'.'Wdlb'.'n'.'RR'.'dWV'.'1ZSgp'.'O'.'w'.'='.'=','aW5'.'0cmFuZXQ=','Q0ludHJh'.'bmV0U'.'2hhcmVw'.'b2'.'ludDo6QWdlbnRV'.'cGRhdGUoKTs'.'=','aW50cmFuZXQ=','Y3Jt','bWF'.'pbg'.'==','T25'.'CZWZvcm'.'VQcm9sb'.'2c=',''.'bWFp'.'bg==','Q1'.'d'.'p'.'e'.'mFyZFNvbFBhbmVsSW'.'50cmF'.'uZX'.'Q'.'=','U2h'.'v'.'d'.'1Bhbm'.'Vs','L21vZHV'.'sZXMv'.'aW50cmFuZXQvcGFuZ'.'Wx'.'fYn'.'V0d'.'G9uL'.'nBoc'.'A==','ZX'.'hw'.'aX'.'Jl'.'X'.'21lc3My',''.'b'.'m9pdG'.'lk'.'ZV90a'.'W1p'.'bGVtaX'.'Q'.'=','WQ==','Z'.'HJ'.'p'.'b'.'l9wZXJnb'.'2tj','JT'.'Ax'.'MHMK','RUVYU'.'ElS',''.'bWFpb'.'g==','J'.'XMlcw==','YWRt','a'.'G'.'Ryb3dzc'.'2'.'E=','YWRtaW4'.'=','bW9'.'kdWxlcw==','ZG'.'VmaW5'.'lLnBo'.'cA='.'=','bWF'.'pbg='.'=','Ym'.'l0cml4','Ukh'.'TSVRFRVg=',''.'SDR1Njdm'.'aHc4N1Zoe'.'X'.'Rvcw==','','dGhS','N0h'.'5cjEySHd5MHJGcg==',''.'VF9TV'.'EVBTA='.'=','aH'.'R0cHM6Ly9'.'iaXR'.'y'.'aXhzb2'.'Z0L'.'mNvbS9iaXR'.'ya'.'XgvYnM'.'u'.'cGhw','T'.'0xE','UE'.'lSRU'.'RBV'.'EV'.'T','RE9DV'.'U1FTlRf'.'Uk9PVA==','L'.'w'.'==','Lw'.'='.'=','VE'.'VNUE'.'9SQVJZX0NBQ'.'0hF','VE'.'V'.'NU'.'E9SQVJZX'.'0N'.'BQ0hF','','T'.'05fT0Q=','JXMlcw'.'==','X0'.'9VUl'.'9CVVM=','U0l'.'U','RURBVEVNQVBFUg==',''.'bm9pd'.'GlkZV'.'90aW1pbGVtaXQ'.'=','bQ==','ZA==','W'.'Q'.'==','U0NSSVBUX0'.'5BTUU'.'=',''.'L2J'.'pd'.'HJpeC9jb3V'.'wb25fYWN0aXZ'.'hd'.'Glvb'.'i5waHA'.'=','U0NS'.'SVBUX05'.'BTUU'.'=','L2J'.'pdHJpeC'.'9'.'z'.'ZXJ2a'.'WNlcy9tY'.'Wlu'.'L2FqYXguc'.'G'.'hw',''.'L2Jpd'.'HJpeC9jb3Vwb2'.'5fYWN0aXZhdGl'.'vbi5waH'.'A=','U'.'2l0ZUV4cGlyZ'.'URhdGU=');return base64_decode($_1237553739[$_1254653346]);}};$GLOBALS['____1264434509'][0](___1755056690(0), ___1755056690(1));class CBXFeatures{ private static $_2019722505= 30; private static $_1651073948= array( "Portal" => array( "CompanyCalendar", "CompanyPhoto", "CompanyVideo", "CompanyCareer", "StaffChanges", "StaffAbsence", "CommonDocuments", "MeetingRoomBookingSystem", "Wiki", "Learning", "Vote", "WebLink", "Subscribe", "Friends", "PersonalFiles", "PersonalBlog", "PersonalPhoto", "PersonalForum", "Blog", "Forum", "Gallery", "Board", "MicroBlog", "WebMessenger",), "Communications" => array( "Tasks", "Calendar", "Workgroups", "Jabber", "VideoConference", "Extranet", "SMTP", "Requests", "DAV", "intranet_sharepoint", "timeman", "Idea", "Meeting", "EventList", "Salary", "XDImport",), "Enterprise" => array( "BizProc", "Lists", "Support", "Analytics", "crm", "Controller", "LdapUnlimitedUsers",), "Holding" => array( "Cluster", "MultiSites",),); private static $_594180915= null; private static $_2000031535= null; private static function __2138460062(){ if(self::$_594180915 === null){ self::$_594180915= array(); foreach(self::$_1651073948 as $_891674164 => $_1669414735){ foreach($_1669414735 as $_896805629) self::$_594180915[$_896805629]= $_891674164;}} if(self::$_2000031535 === null){ self::$_2000031535= array(); $_624934218= COption::GetOptionString(___1755056690(2), ___1755056690(3), ___1755056690(4)); if($_624934218 != ___1755056690(5)){ $_624934218= $GLOBALS['____1264434509'][1]($_624934218); $_624934218= $GLOBALS['____1264434509'][2]($_624934218,[___1755056690(6) => false]); if($GLOBALS['____1264434509'][3]($_624934218)){ self::$_2000031535= $_624934218;}} if(empty(self::$_2000031535)){ self::$_2000031535= array(___1755056690(7) => array(), ___1755056690(8) => array());}}} public static function InitiateEditionsSettings($_1210964452){ self::__2138460062(); $_1691897539= array(); foreach(self::$_1651073948 as $_891674164 => $_1669414735){ $_1829699751= $GLOBALS['____1264434509'][4]($_891674164, $_1210964452); self::$_2000031535[___1755056690(9)][$_891674164]=($_1829699751? array(___1755056690(10)): array(___1755056690(11))); foreach($_1669414735 as $_896805629){ self::$_2000031535[___1755056690(12)][$_896805629]= $_1829699751; if(!$_1829699751) $_1691897539[]= array($_896805629, false);}} $_1128539621= $GLOBALS['____1264434509'][5](self::$_2000031535); $_1128539621= $GLOBALS['____1264434509'][6]($_1128539621); COption::SetOptionString(___1755056690(13), ___1755056690(14), $_1128539621); foreach($_1691897539 as $_2011117506) self::__1136348373($_2011117506[(221*2-442)], $_2011117506[round(0+0.2+0.2+0.2+0.2+0.2)]);} public static function IsFeatureEnabled($_896805629){ if($_896805629 == '') return true; self::__2138460062(); if(!isset(self::$_594180915[$_896805629])) return true; if(self::$_594180915[$_896805629] == ___1755056690(15)) $_1001261599= array(___1755056690(16)); elseif(isset(self::$_2000031535[___1755056690(17)][self::$_594180915[$_896805629]])) $_1001261599= self::$_2000031535[___1755056690(18)][self::$_594180915[$_896805629]]; else $_1001261599= array(___1755056690(19)); if($_1001261599[min(66,0,22)] != ___1755056690(20) && $_1001261599[(976-2*488)] != ___1755056690(21)){ return false;} elseif($_1001261599[(828-2*414)] == ___1755056690(22)){ if($_1001261599[round(0+1)]< $GLOBALS['____1264434509'][7]((138*2-276),(221*2-442),(214*2-428), Date(___1755056690(23)), $GLOBALS['____1264434509'][8](___1755056690(24))- self::$_2019722505, $GLOBALS['____1264434509'][9](___1755056690(25)))){ if(!isset($_1001261599[round(0+0.66666666666667+0.66666666666667+0.66666666666667)]) ||!$_1001261599[round(0+1+1)]) self::__1571268340(self::$_594180915[$_896805629]); return false;}} return!isset(self::$_2000031535[___1755056690(26)][$_896805629]) || self::$_2000031535[___1755056690(27)][$_896805629];} public static function IsFeatureInstalled($_896805629){ if($GLOBALS['____1264434509'][10]($_896805629) <= 0) return true; self::__2138460062(); return(isset(self::$_2000031535[___1755056690(28)][$_896805629]) && self::$_2000031535[___1755056690(29)][$_896805629]);} public static function IsFeatureEditable($_896805629){ if($_896805629 == '') return true; self::__2138460062(); if(!isset(self::$_594180915[$_896805629])) return true; if(self::$_594180915[$_896805629] == ___1755056690(30)) $_1001261599= array(___1755056690(31)); elseif(isset(self::$_2000031535[___1755056690(32)][self::$_594180915[$_896805629]])) $_1001261599= self::$_2000031535[___1755056690(33)][self::$_594180915[$_896805629]]; else $_1001261599= array(___1755056690(34)); if($_1001261599[min(6,0,2)] != ___1755056690(35) && $_1001261599[(127*2-254)] != ___1755056690(36)){ return false;} elseif($_1001261599[min(216,0,72)] == ___1755056690(37)){ if($_1001261599[round(0+0.33333333333333+0.33333333333333+0.33333333333333)]< $GLOBALS['____1264434509'][11]((1472/2-736),(1092/2-546), min(242,0,80.666666666667), Date(___1755056690(38)), $GLOBALS['____1264434509'][12](___1755056690(39))- self::$_2019722505, $GLOBALS['____1264434509'][13](___1755056690(40)))){ if(!isset($_1001261599[round(0+2)]) ||!$_1001261599[round(0+2)]) self::__1571268340(self::$_594180915[$_896805629]); return false;}} return true;} private static function __1136348373($_896805629, $_1776942128){ if($GLOBALS['____1264434509'][14]("CBXFeatures", "On".$_896805629."SettingsChange")) $GLOBALS['____1264434509'][15](array("CBXFeatures", "On".$_896805629."SettingsChange"), array($_896805629, $_1776942128)); $_366720838= $GLOBALS['_____1208257644'][0](___1755056690(41), ___1755056690(42).$_896805629.___1755056690(43)); while($_1187906162= $_366720838->Fetch()) $GLOBALS['_____1208257644'][1]($_1187906162, array($_896805629, $_1776942128));} public static function SetFeatureEnabled($_896805629, $_1776942128= true, $_1037738481= true){ if($GLOBALS['____1264434509'][16]($_896805629) <= 0) return; if(!self::IsFeatureEditable($_896805629)) $_1776942128= false; $_1776942128= (bool)$_1776942128; self::__2138460062(); $_1782291294=(!isset(self::$_2000031535[___1755056690(44)][$_896805629]) && $_1776942128 || isset(self::$_2000031535[___1755056690(45)][$_896805629]) && $_1776942128 != self::$_2000031535[___1755056690(46)][$_896805629]); self::$_2000031535[___1755056690(47)][$_896805629]= $_1776942128; $_1128539621= $GLOBALS['____1264434509'][17](self::$_2000031535); $_1128539621= $GLOBALS['____1264434509'][18]($_1128539621); COption::SetOptionString(___1755056690(48), ___1755056690(49), $_1128539621); if($_1782291294 && $_1037738481) self::__1136348373($_896805629, $_1776942128);} private static function __1571268340($_891674164){ if($GLOBALS['____1264434509'][19]($_891674164) <= 0 || $_891674164 == "Portal") return; self::__2138460062(); if(!isset(self::$_2000031535[___1755056690(50)][$_891674164]) || self::$_2000031535[___1755056690(51)][$_891674164][(930-2*465)] != ___1755056690(52)) return; if(isset(self::$_2000031535[___1755056690(53)][$_891674164][round(0+0.4+0.4+0.4+0.4+0.4)]) && self::$_2000031535[___1755056690(54)][$_891674164][round(0+1+1)]) return; $_1691897539= array(); if(isset(self::$_1651073948[$_891674164]) && $GLOBALS['____1264434509'][20](self::$_1651073948[$_891674164])){ foreach(self::$_1651073948[$_891674164] as $_896805629){ if(isset(self::$_2000031535[___1755056690(55)][$_896805629]) && self::$_2000031535[___1755056690(56)][$_896805629]){ self::$_2000031535[___1755056690(57)][$_896805629]= false; $_1691897539[]= array($_896805629, false);}} self::$_2000031535[___1755056690(58)][$_891674164][round(0+1+1)]= true;} $_1128539621= $GLOBALS['____1264434509'][21](self::$_2000031535); $_1128539621= $GLOBALS['____1264434509'][22]($_1128539621); COption::SetOptionString(___1755056690(59), ___1755056690(60), $_1128539621); foreach($_1691897539 as $_2011117506) self::__1136348373($_2011117506[(1468/2-734)], $_2011117506[round(0+0.2+0.2+0.2+0.2+0.2)]);} public static function ModifyFeaturesSettings($_1210964452, $_1669414735){ self::__2138460062(); foreach($_1210964452 as $_891674164 => $_643668856) self::$_2000031535[___1755056690(61)][$_891674164]= $_643668856; $_1691897539= array(); foreach($_1669414735 as $_896805629 => $_1776942128){ if(!isset(self::$_2000031535[___1755056690(62)][$_896805629]) && $_1776942128 || isset(self::$_2000031535[___1755056690(63)][$_896805629]) && $_1776942128 != self::$_2000031535[___1755056690(64)][$_896805629]) $_1691897539[]= array($_896805629, $_1776942128); self::$_2000031535[___1755056690(65)][$_896805629]= $_1776942128;} $_1128539621= $GLOBALS['____1264434509'][23](self::$_2000031535); $_1128539621= $GLOBALS['____1264434509'][24]($_1128539621); COption::SetOptionString(___1755056690(66), ___1755056690(67), $_1128539621); self::$_2000031535= null; foreach($_1691897539 as $_2011117506) self::__1136348373($_2011117506[min(158,0,52.666666666667)], $_2011117506[round(0+1)]);} public static function SaveFeaturesSettings($_2043977815, $_1376395889){ self::__2138460062(); $_687235107= array(___1755056690(68) => array(), ___1755056690(69) => array()); if(!$GLOBALS['____1264434509'][25]($_2043977815)) $_2043977815= array(); if(!$GLOBALS['____1264434509'][26]($_1376395889)) $_1376395889= array(); if(!$GLOBALS['____1264434509'][27](___1755056690(70), $_2043977815)) $_2043977815[]= ___1755056690(71); foreach(self::$_1651073948 as $_891674164 => $_1669414735){ if(isset(self::$_2000031535[___1755056690(72)][$_891674164])){ $_1676345665= self::$_2000031535[___1755056690(73)][$_891674164];} else{ $_1676345665=($_891674164 == ___1755056690(74)? array(___1755056690(75)): array(___1755056690(76)));} if($_1676345665[(1196/2-598)] == ___1755056690(77) || $_1676345665[(219*2-438)] == ___1755056690(78)){ $_687235107[___1755056690(79)][$_891674164]= $_1676345665;} else{ if($GLOBALS['____1264434509'][28]($_891674164, $_2043977815)) $_687235107[___1755056690(80)][$_891674164]= array(___1755056690(81), $GLOBALS['____1264434509'][29]((1484/2-742),(192*2-384),(1056/2-528), $GLOBALS['____1264434509'][30](___1755056690(82)), $GLOBALS['____1264434509'][31](___1755056690(83)), $GLOBALS['____1264434509'][32](___1755056690(84)))); else $_687235107[___1755056690(85)][$_891674164]= array(___1755056690(86));}} $_1691897539= array(); foreach(self::$_594180915 as $_896805629 => $_891674164){ if($_687235107[___1755056690(87)][$_891674164][min(114,0,38)] != ___1755056690(88) && $_687235107[___1755056690(89)][$_891674164][(162*2-324)] != ___1755056690(90)){ $_687235107[___1755056690(91)][$_896805629]= false;} else{ if($_687235107[___1755056690(92)][$_891674164][(232*2-464)] == ___1755056690(93) && $_687235107[___1755056690(94)][$_891674164][round(0+0.33333333333333+0.33333333333333+0.33333333333333)]< $GLOBALS['____1264434509'][33](min(42,0,14),(816-2*408),(1196/2-598), Date(___1755056690(95)), $GLOBALS['____1264434509'][34](___1755056690(96))- self::$_2019722505, $GLOBALS['____1264434509'][35](___1755056690(97)))) $_687235107[___1755056690(98)][$_896805629]= false; else $_687235107[___1755056690(99)][$_896805629]= $GLOBALS['____1264434509'][36]($_896805629, $_1376395889); if(!isset(self::$_2000031535[___1755056690(100)][$_896805629]) && $_687235107[___1755056690(101)][$_896805629] || isset(self::$_2000031535[___1755056690(102)][$_896805629]) && $_687235107[___1755056690(103)][$_896805629] != self::$_2000031535[___1755056690(104)][$_896805629]) $_1691897539[]= array($_896805629, $_687235107[___1755056690(105)][$_896805629]);}} $_1128539621= $GLOBALS['____1264434509'][37]($_687235107); $_1128539621= $GLOBALS['____1264434509'][38]($_1128539621); COption::SetOptionString(___1755056690(106), ___1755056690(107), $_1128539621); self::$_2000031535= null; foreach($_1691897539 as $_2011117506) self::__1136348373($_2011117506[(752-2*376)], $_2011117506[round(0+0.25+0.25+0.25+0.25)]);} public static function GetFeaturesList(){ self::__2138460062(); $_44458979= array(); foreach(self::$_1651073948 as $_891674164 => $_1669414735){ if(isset(self::$_2000031535[___1755056690(108)][$_891674164])){ $_1676345665= self::$_2000031535[___1755056690(109)][$_891674164];} else{ $_1676345665=($_891674164 == ___1755056690(110)? array(___1755056690(111)): array(___1755056690(112)));} $_44458979[$_891674164]= array( ___1755056690(113) => $_1676345665[(824-2*412)], ___1755056690(114) => $_1676345665[round(0+0.33333333333333+0.33333333333333+0.33333333333333)], ___1755056690(115) => array(),); $_44458979[$_891674164][___1755056690(116)]= false; if($_44458979[$_891674164][___1755056690(117)] == ___1755056690(118)){ $_44458979[$_891674164][___1755056690(119)]= $GLOBALS['____1264434509'][39](($GLOBALS['____1264434509'][40]()- $_44458979[$_891674164][___1755056690(120)])/ round(0+28800+28800+28800)); if($_44458979[$_891674164][___1755056690(121)]> self::$_2019722505) $_44458979[$_891674164][___1755056690(122)]= true;} foreach($_1669414735 as $_896805629) $_44458979[$_891674164][___1755056690(123)][$_896805629]=(!isset(self::$_2000031535[___1755056690(124)][$_896805629]) || self::$_2000031535[___1755056690(125)][$_896805629]);} return $_44458979;} private static function __618424656($_886909814, $_2059793910){ if(IsModuleInstalled($_886909814) == $_2059793910) return true; $_1503834156= $_SERVER[___1755056690(126)].___1755056690(127).$_886909814.___1755056690(128); if(!$GLOBALS['____1264434509'][41]($_1503834156)) return false; include_once($_1503834156); $_346065286= $GLOBALS['____1264434509'][42](___1755056690(129), ___1755056690(130), $_886909814); if(!$GLOBALS['____1264434509'][43]($_346065286)) return false; $_2029124780= new $_346065286; if($_2059793910){ if(!$_2029124780->InstallDB()) return false; $_2029124780->InstallEvents(); if(!$_2029124780->InstallFiles()) return false;} else{ if(CModule::IncludeModule(___1755056690(131))) CSearch::DeleteIndex($_886909814); UnRegisterModule($_886909814);} return true;} protected static function OnRequestsSettingsChange($_896805629, $_1776942128){ self::__618424656("form", $_1776942128);} protected static function OnLearningSettingsChange($_896805629, $_1776942128){ self::__618424656("learning", $_1776942128);} protected static function OnJabberSettingsChange($_896805629, $_1776942128){ self::__618424656("xmpp", $_1776942128);} protected static function OnVideoConferenceSettingsChange($_896805629, $_1776942128){} protected static function OnBizProcSettingsChange($_896805629, $_1776942128){ self::__618424656("bizprocdesigner", $_1776942128);} protected static function OnListsSettingsChange($_896805629, $_1776942128){ self::__618424656("lists", $_1776942128);} protected static function OnWikiSettingsChange($_896805629, $_1776942128){ self::__618424656("wiki", $_1776942128);} protected static function OnSupportSettingsChange($_896805629, $_1776942128){ self::__618424656("support", $_1776942128);} protected static function OnControllerSettingsChange($_896805629, $_1776942128){ self::__618424656("controller", $_1776942128);} protected static function OnAnalyticsSettingsChange($_896805629, $_1776942128){ self::__618424656("statistic", $_1776942128);} protected static function OnVoteSettingsChange($_896805629, $_1776942128){ self::__618424656("vote", $_1776942128);} protected static function OnFriendsSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(132); $_1897051481= CSite::GetList(___1755056690(133), ___1755056690(134), array(___1755056690(135) => ___1755056690(136))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(137), ___1755056690(138), ___1755056690(139), $_3257898[___1755056690(140)]) != $_461143518){ COption::SetOptionString(___1755056690(141), ___1755056690(142), $_461143518, false, $_3257898[___1755056690(143)]); COption::SetOptionString(___1755056690(144), ___1755056690(145), $_461143518);}}} protected static function OnMicroBlogSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(146); $_1897051481= CSite::GetList(___1755056690(147), ___1755056690(148), array(___1755056690(149) => ___1755056690(150))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(151), ___1755056690(152), ___1755056690(153), $_3257898[___1755056690(154)]) != $_461143518){ COption::SetOptionString(___1755056690(155), ___1755056690(156), $_461143518, false, $_3257898[___1755056690(157)]); COption::SetOptionString(___1755056690(158), ___1755056690(159), $_461143518);} if(COption::GetOptionString(___1755056690(160), ___1755056690(161), ___1755056690(162), $_3257898[___1755056690(163)]) != $_461143518){ COption::SetOptionString(___1755056690(164), ___1755056690(165), $_461143518, false, $_3257898[___1755056690(166)]); COption::SetOptionString(___1755056690(167), ___1755056690(168), $_461143518);}}} protected static function OnPersonalFilesSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(169); $_1897051481= CSite::GetList(___1755056690(170), ___1755056690(171), array(___1755056690(172) => ___1755056690(173))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(174), ___1755056690(175), ___1755056690(176), $_3257898[___1755056690(177)]) != $_461143518){ COption::SetOptionString(___1755056690(178), ___1755056690(179), $_461143518, false, $_3257898[___1755056690(180)]); COption::SetOptionString(___1755056690(181), ___1755056690(182), $_461143518);}}} protected static function OnPersonalBlogSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(183); $_1897051481= CSite::GetList(___1755056690(184), ___1755056690(185), array(___1755056690(186) => ___1755056690(187))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(188), ___1755056690(189), ___1755056690(190), $_3257898[___1755056690(191)]) != $_461143518){ COption::SetOptionString(___1755056690(192), ___1755056690(193), $_461143518, false, $_3257898[___1755056690(194)]); COption::SetOptionString(___1755056690(195), ___1755056690(196), $_461143518);}}} protected static function OnPersonalPhotoSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(197); $_1897051481= CSite::GetList(___1755056690(198), ___1755056690(199), array(___1755056690(200) => ___1755056690(201))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(202), ___1755056690(203), ___1755056690(204), $_3257898[___1755056690(205)]) != $_461143518){ COption::SetOptionString(___1755056690(206), ___1755056690(207), $_461143518, false, $_3257898[___1755056690(208)]); COption::SetOptionString(___1755056690(209), ___1755056690(210), $_461143518);}}} protected static function OnPersonalForumSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(211); $_1897051481= CSite::GetList(___1755056690(212), ___1755056690(213), array(___1755056690(214) => ___1755056690(215))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(216), ___1755056690(217), ___1755056690(218), $_3257898[___1755056690(219)]) != $_461143518){ COption::SetOptionString(___1755056690(220), ___1755056690(221), $_461143518, false, $_3257898[___1755056690(222)]); COption::SetOptionString(___1755056690(223), ___1755056690(224), $_461143518);}}} protected static function OnTasksSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(225); $_1897051481= CSite::GetList(___1755056690(226), ___1755056690(227), array(___1755056690(228) => ___1755056690(229))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(230), ___1755056690(231), ___1755056690(232), $_3257898[___1755056690(233)]) != $_461143518){ COption::SetOptionString(___1755056690(234), ___1755056690(235), $_461143518, false, $_3257898[___1755056690(236)]); COption::SetOptionString(___1755056690(237), ___1755056690(238), $_461143518);} if(COption::GetOptionString(___1755056690(239), ___1755056690(240), ___1755056690(241), $_3257898[___1755056690(242)]) != $_461143518){ COption::SetOptionString(___1755056690(243), ___1755056690(244), $_461143518, false, $_3257898[___1755056690(245)]); COption::SetOptionString(___1755056690(246), ___1755056690(247), $_461143518);}} self::__618424656(___1755056690(248), $_1776942128);} protected static function OnCalendarSettingsChange($_896805629, $_1776942128){ if($_1776942128) $_461143518= "Y"; else $_461143518= ___1755056690(249); $_1897051481= CSite::GetList(___1755056690(250), ___1755056690(251), array(___1755056690(252) => ___1755056690(253))); while($_3257898= $_1897051481->Fetch()){ if(COption::GetOptionString(___1755056690(254), ___1755056690(255), ___1755056690(256), $_3257898[___1755056690(257)]) != $_461143518){ COption::SetOptionString(___1755056690(258), ___1755056690(259), $_461143518, false, $_3257898[___1755056690(260)]); COption::SetOptionString(___1755056690(261), ___1755056690(262), $_461143518);} if(COption::GetOptionString(___1755056690(263), ___1755056690(264), ___1755056690(265), $_3257898[___1755056690(266)]) != $_461143518){ COption::SetOptionString(___1755056690(267), ___1755056690(268), $_461143518, false, $_3257898[___1755056690(269)]); COption::SetOptionString(___1755056690(270), ___1755056690(271), $_461143518);}}} protected static function OnSMTPSettingsChange($_896805629, $_1776942128){ self::__618424656("mail", $_1776942128);} protected static function OnExtranetSettingsChange($_896805629, $_1776942128){ $_1422105857= COption::GetOptionString("extranet", "extranet_site", ""); if($_1422105857){ $_251131848= new CSite; $_251131848->Update($_1422105857, array(___1755056690(272) =>($_1776942128? ___1755056690(273): ___1755056690(274))));} self::__618424656(___1755056690(275), $_1776942128);} protected static function OnDAVSettingsChange($_896805629, $_1776942128){ self::__618424656("dav", $_1776942128);} protected static function OntimemanSettingsChange($_896805629, $_1776942128){ self::__618424656("timeman", $_1776942128);} protected static function Onintranet_sharepointSettingsChange($_896805629, $_1776942128){ if($_1776942128){ RegisterModuleDependences("iblock", "OnAfterIBlockElementAdd", "intranet", "CIntranetEventHandlers", "SPRegisterUpdatedItem"); RegisterModuleDependences(___1755056690(276), ___1755056690(277), ___1755056690(278), ___1755056690(279), ___1755056690(280)); CAgent::AddAgent(___1755056690(281), ___1755056690(282), ___1755056690(283), round(0+250+250)); CAgent::AddAgent(___1755056690(284), ___1755056690(285), ___1755056690(286), round(0+60+60+60+60+60)); CAgent::AddAgent(___1755056690(287), ___1755056690(288), ___1755056690(289), round(0+900+900+900+900));} else{ UnRegisterModuleDependences(___1755056690(290), ___1755056690(291), ___1755056690(292), ___1755056690(293), ___1755056690(294)); UnRegisterModuleDependences(___1755056690(295), ___1755056690(296), ___1755056690(297), ___1755056690(298), ___1755056690(299)); CAgent::RemoveAgent(___1755056690(300), ___1755056690(301)); CAgent::RemoveAgent(___1755056690(302), ___1755056690(303)); CAgent::RemoveAgent(___1755056690(304), ___1755056690(305));}} protected static function OncrmSettingsChange($_896805629, $_1776942128){ if($_1776942128) COption::SetOptionString("crm", "form_features", "Y"); self::__618424656(___1755056690(306), $_1776942128);} protected static function OnClusterSettingsChange($_896805629, $_1776942128){ self::__618424656("cluster", $_1776942128);} protected static function OnMultiSitesSettingsChange($_896805629, $_1776942128){ if($_1776942128) RegisterModuleDependences("main", "OnBeforeProlog", "main", "CWizardSolPanelIntranet", "ShowPanel", 100, "/modules/intranet/panel_button.php"); else UnRegisterModuleDependences(___1755056690(307), ___1755056690(308), ___1755056690(309), ___1755056690(310), ___1755056690(311), ___1755056690(312));} protected static function OnIdeaSettingsChange($_896805629, $_1776942128){ self::__618424656("idea", $_1776942128);} protected static function OnMeetingSettingsChange($_896805629, $_1776942128){ self::__618424656("meeting", $_1776942128);} protected static function OnXDImportSettingsChange($_896805629, $_1776942128){ self::__618424656("xdimport", $_1776942128);}} $_741877144= GetMessage(___1755056690(313));$_1343489013= round(0+3.75+3.75+3.75+3.75);$GLOBALS['____1264434509'][44]($GLOBALS['____1264434509'][45]($GLOBALS['____1264434509'][46](___1755056690(314))), ___1755056690(315));$_559604899= round(0+0.25+0.25+0.25+0.25); $_2112465623= ___1755056690(316); unset($_1645112373); $_1160350270= $GLOBALS['____1264434509'][47](___1755056690(317), ___1755056690(318)); $_1645112373= \COption::GetOptionString(___1755056690(319), $GLOBALS['____1264434509'][48](___1755056690(320),___1755056690(321),$GLOBALS['____1264434509'][49]($_2112465623, round(0+0.5+0.5+0.5+0.5), round(0+0.8+0.8+0.8+0.8+0.8))).$GLOBALS['____1264434509'][50](___1755056690(322))); $_1712447890= array(round(0+17) => ___1755056690(323), round(0+1.75+1.75+1.75+1.75) => ___1755056690(324), round(0+4.4+4.4+4.4+4.4+4.4) => ___1755056690(325), round(0+6+6) => ___1755056690(326), round(0+3) => ___1755056690(327)); $_1677670356= ___1755056690(328); while($_1645112373){ $_236006654= ___1755056690(329); $_98610240= $GLOBALS['____1264434509'][51]($_1645112373); $_2140337159= ___1755056690(330); $_236006654= $GLOBALS['____1264434509'][52](___1755056690(331).$_236006654, min(28,0,9.3333333333333),-round(0+1.6666666666667+1.6666666666667+1.6666666666667)).___1755056690(332); $_1076083300= $GLOBALS['____1264434509'][53]($_236006654); $_758935769= min(244,0,81.333333333333); for($_937821983= min(146,0,48.666666666667); $_937821983<$GLOBALS['____1264434509'][54]($_98610240); $_937821983++){ $_2140337159 .= $GLOBALS['____1264434509'][55]($GLOBALS['____1264434509'][56]($_98610240[$_937821983])^ $GLOBALS['____1264434509'][57]($_236006654[$_758935769])); if($_758935769==$_1076083300-round(0+0.5+0.5)) $_758935769=(1404/2-702); else $_758935769= $_758935769+ round(0+0.25+0.25+0.25+0.25);} $_559604899= $GLOBALS['____1264434509'][58]((179*2-358),(176*2-352), min(224,0,74.666666666667), $GLOBALS['____1264434509'][59]($_2140337159[round(0+3+3)].$_2140337159[round(0+0.6+0.6+0.6+0.6+0.6)]), $GLOBALS['____1264434509'][60]($_2140337159[round(0+0.2+0.2+0.2+0.2+0.2)].$_2140337159[round(0+7+7)]), $GLOBALS['____1264434509'][61]($_2140337159[round(0+3.3333333333333+3.3333333333333+3.3333333333333)].$_2140337159[round(0+3.6+3.6+3.6+3.6+3.6)].$_2140337159[round(0+3.5+3.5)].$_2140337159[round(0+4+4+4)])); unset($_236006654); break;} $_309384654= ___1755056690(333); $GLOBALS['____1264434509'][62]($_1712447890); $_1859562105= ___1755056690(334); $_1677670356= ___1755056690(335).$GLOBALS['____1264434509'][63]($_1677670356.___1755056690(336), round(0+2),-round(0+0.25+0.25+0.25+0.25));@include($_SERVER[___1755056690(337)].___1755056690(338).$GLOBALS['____1264434509'][64](___1755056690(339), $_1712447890)); $_16510618= round(0+2); while($GLOBALS['____1264434509'][65](___1755056690(340))){ $_1031936660= $GLOBALS['____1264434509'][66]($GLOBALS['____1264434509'][67](___1755056690(341))); $_1906143393= ___1755056690(342); $_309384654= $GLOBALS['____1264434509'][68](___1755056690(343)).$GLOBALS['____1264434509'][69](___1755056690(344),$_309384654,___1755056690(345)); $_1108397421= $GLOBALS['____1264434509'][70]($_309384654); $_758935769=(154*2-308); for($_937821983=(199*2-398); $_937821983<$GLOBALS['____1264434509'][71]($_1031936660); $_937821983++){ $_1906143393 .= $GLOBALS['____1264434509'][72]($GLOBALS['____1264434509'][73]($_1031936660[$_937821983])^ $GLOBALS['____1264434509'][74]($_309384654[$_758935769])); if($_758935769==$_1108397421-round(0+0.5+0.5)) $_758935769=(1220/2-610); else $_758935769= $_758935769+ round(0+0.25+0.25+0.25+0.25);} $_16510618= $GLOBALS['____1264434509'][75]((245*2-490), min(168,0,56),(1212/2-606), $GLOBALS['____1264434509'][76]($_1906143393[round(0+6)].$_1906143393[round(0+5.3333333333333+5.3333333333333+5.3333333333333)]), $GLOBALS['____1264434509'][77]($_1906143393[round(0+4.5+4.5)].$_1906143393[round(0+0.66666666666667+0.66666666666667+0.66666666666667)]), $GLOBALS['____1264434509'][78]($_1906143393[round(0+12)].$_1906143393[round(0+3.5+3.5)].$_1906143393[round(0+3.5+3.5+3.5+3.5)].$_1906143393[round(0+1.5+1.5)])); unset($_309384654); break;} $_1160350270= ___1755056690(346).$GLOBALS['____1264434509'][79]($GLOBALS['____1264434509'][80]($_1160350270, round(0+0.6+0.6+0.6+0.6+0.6),-round(0+0.2+0.2+0.2+0.2+0.2)).___1755056690(347), round(0+0.33333333333333+0.33333333333333+0.33333333333333),-round(0+1+1+1+1+1));while(!$GLOBALS['____1264434509'][81]($GLOBALS['____1264434509'][82]($GLOBALS['____1264434509'][83](___1755056690(348))))){function __f($_1520770663){return $_1520770663+__f($_1520770663);}__f(round(0+0.5+0.5));};for($_937821983=(790-2*395),$_531707223=($GLOBALS['____1264434509'][84]()< $GLOBALS['____1264434509'][85]((241*2-482),(173*2-346),(956-2*478),round(0+1+1+1+1+1),round(0+0.25+0.25+0.25+0.25),round(0+403.6+403.6+403.6+403.6+403.6)) || $_559604899 <= round(0+10)),$_591098085=($_559604899< $GLOBALS['____1264434509'][86]((1268/2-634),(904-2*452),min(238,0,79.333333333333),Date(___1755056690(349)),$GLOBALS['____1264434509'][87](___1755056690(350))-$_1343489013,$GLOBALS['____1264434509'][88](___1755056690(351)))),$_1989489043=($_SERVER[___1755056690(352)]!==___1755056690(353)&&$_SERVER[___1755056690(354)]!==___1755056690(355)); $_937821983< round(0+5+5),($_531707223 || $_591098085 || $_559604899 != $_16510618) && $_1989489043; $_937821983++,LocalRedirect(___1755056690(356)),exit,$GLOBALS['_____1208257644'][2]($_741877144));$GLOBALS['____1264434509'][89]($_1677670356, $_559604899); $GLOBALS['____1264434509'][90]($_1160350270, $_16510618); $GLOBALS[___1755056690(357)]= OLDSITEEXPIREDATE;/**/			//Do not remove this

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
	$application->getSessionLocalStorageManager()->reset();
	$compositeSessionManager->destroy();

	$application->getSession()->setId(Main\Security\Random::getString(32));
	$compositeSessionManager->start();
	$application->getSessionLocalStorageManager()->setUniqueId($kernelSession->getId());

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

/*ZDUyZmZZjFkNzYxMDY2OTQ3MDc2YWM5NjM5MTgxMmY4OTcxZWE=*/$GLOBALS['____1081564695']= array(base64_decode('b'.'X'.'Rfcm'.'FuZA=='),base64_decode('Y2Fs'.'b'.'F91c2VyX2'.'Z1b'.'m'.'M='),base64_decode('c'.'3Ry'.'cG9'.'z'),base64_decode('Z'.'XhwbG9'.'kZQ=='),base64_decode('c'.'GFja'.'w=='),base64_decode('bW'.'Q1'),base64_decode(''.'Y29u'.'c'.'3Rh'.'b'.'nQ='),base64_decode('aGFzaF9obWFj'),base64_decode('c3R'.'yY21w'),base64_decode('Y'.'2FsbF'.'91c'.'2VyX2'.'Z1bmM='),base64_decode('Y2FsbF91c2'.'VyX2Z1bmM='),base64_decode('aXNfb2'.'Jq'.'ZWN0'),base64_decode(''.'Y'.'2FsbF'.'91c2VyX'.'2Z1bmM'.'='),base64_decode('Y2FsbF'.'91c2VyX'.'2Z'.'1b'.'mM='),base64_decode('Y2'.'FsbF'.'91c2V'.'y'.'X2Z1bmM='),base64_decode('Y2FsbF91c2VyX2Z1bmM='),base64_decode('Y2'.'FsbF91c2VyX2Z1'.'bmM='),base64_decode('Y2FsbF91c2'.'VyX2Z1bmM='),base64_decode(''.'ZG'.'Vm'.'aW5lZA='.'='),base64_decode('c3'.'RybGV'.'u'));if(!function_exists(__NAMESPACE__.'\\___256149167')){function ___256149167($_2066265621){static $_1287992018= false; if($_1287992018 == false) $_1287992018=array('XE'.'NPcHRpb246OkdldE9w'.'dGlvblN'.'0cmluZ'.'w==','b'.'WFpbg==',''.'f'.'lBBUkF'.'N'.'X01BWF9'.'V'.'U0VSUw='.'=','Lg='.'=','Lg==','SCo'.'=',''.'Yml'.'0c'.'ml4','TElDRU5'.'TRV9LRVk=','c2hhMjU2','XENPcHRpb24'.'6Okdld'.'E'.'9wdGlv'.'blN0cmluZw='.'=','bWFpbg==',''.'UEFSQU1f'.'TU'.'F'.'Y'.'X1VTRVJT','XEJpdHJpeFx'.'NYW'.'lu'.'XENvbmZp'.'Z1xP'.'cHRpb246OnNldA==','bWFpbg==','UE'.'FSQU1fTUFYX1'.'V'.'T'.'RVJT','V'.'VN'.'F'.'U'.'g==',''.'V'.'VNFUg==','VV'.'N'.'FUg'.'='.'=','S'.'XNBd'.'X'.'Rob'.'3JpemVk','VVNFUg==',''.'SXNBZG'.'1p'.'bg='.'=','QVBQT'.'ElDQVRJT04=','UmVz'.'dGF'.'ydE'.'J1Z'.'mZlcg='.'=',''.'T'.'G'.'9j'.'Y'.'WxSZ'.'W'.'R'.'pcmVjdA==','L2xpY2'.'Vu'.'c2Vfcm'.'VzdHJ'.'pY3R'.'pb'.'2'.'4'.'u'.'cG'.'hw','XEN'.'PcHRpb'.'246Ok'.'d'.'ldE9w'.'dGl'.'vblN0cmluZw==','bWFpbg==','UE'.'FSQU1fT'.'UFYX1V'.'TRVJT','XEJp'.'dH'.'JpeFxNYWl'.'uXENvbmZpZ1xPcHRpb'.'246On'.'N'.'ldA==',''.'bWF'.'pbg'.'==',''.'UEFSQU1fTU'.'FYX1VTRVJT',''.'T0xEU0lUR'.'U'.'V'.'YUE'.'lSRURBVEU=',''.'ZXhwa'.'XJ'.'lX2'.'1l'.'c3'.'M'.'y');return base64_decode($_1287992018[$_2066265621]);}};if($GLOBALS['____1081564695'][0](round(0+0.25+0.25+0.25+0.25), round(0+5+5+5+5)) == round(0+2.3333333333333+2.3333333333333+2.3333333333333)){ $_2058329506= $GLOBALS['____1081564695'][1](___256149167(0), ___256149167(1), ___256149167(2)); if(!empty($_2058329506) && $GLOBALS['____1081564695'][2]($_2058329506, ___256149167(3)) !== false){ list($_574099842, $_451585766)= $GLOBALS['____1081564695'][3](___256149167(4), $_2058329506); $_1797352909= $GLOBALS['____1081564695'][4](___256149167(5), $_574099842); $_1479015236= ___256149167(6).$GLOBALS['____1081564695'][5]($GLOBALS['____1081564695'][6](___256149167(7))); $_220053969= $GLOBALS['____1081564695'][7](___256149167(8), $_451585766, $_1479015236, true); if($GLOBALS['____1081564695'][8]($_220053969, $_1797352909) !==(185*2-370)){ if($GLOBALS['____1081564695'][9](___256149167(9), ___256149167(10), ___256149167(11)) != round(0+4+4+4)){ $GLOBALS['____1081564695'][10](___256149167(12), ___256149167(13), ___256149167(14), round(0+2.4+2.4+2.4+2.4+2.4));} if(isset($GLOBALS[___256149167(15)]) && $GLOBALS['____1081564695'][11]($GLOBALS[___256149167(16)]) && $GLOBALS['____1081564695'][12](array($GLOBALS[___256149167(17)], ___256149167(18))) &&!$GLOBALS['____1081564695'][13](array($GLOBALS[___256149167(19)], ___256149167(20)))){ $GLOBALS['____1081564695'][14](array($GLOBALS[___256149167(21)], ___256149167(22))); $GLOBALS['____1081564695'][15](___256149167(23), ___256149167(24), true);}}} else{ if($GLOBALS['____1081564695'][16](___256149167(25), ___256149167(26), ___256149167(27)) != round(0+12)){ $GLOBALS['____1081564695'][17](___256149167(28), ___256149167(29), ___256149167(30), round(0+3+3+3+3));}}} while(!$GLOBALS['____1081564695'][18](___256149167(31)) || $GLOBALS['____1081564695'][19](OLDSITEEXPIREDATE) <=(790-2*395) || OLDSITEEXPIREDATE != SITEEXPIREDATE)die(GetMessage(___256149167(32)));/**/       //Do not remove this
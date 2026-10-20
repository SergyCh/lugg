<?
$MESS["INTR_MAIL_AJAX_ERROR"] = "क्वेरी निष्पादित करने में त्रुटि";
$MESS["INTR_MAIL_CHECK_JUST_NOW"] = "सेकंड पहले";
$MESS["INTR_MAIL_CHECK_TEXT"] = "अंतिम बार चेक किया #DATE#";
$MESS["INTR_MAIL_CHECK_TEXT_NA"] = "डोमेन स्टेटस का कोई डेटा नहीं";
$MESS["INTR_MAIL_CHECK_TEXT_NEXT"] = "#DATE# को अगली मेल जाँच";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM"] = "क्या आप डोमेन को डिस्कनेक्ट करना चाहते हैं?";
$MESS["INTR_MAIL_DOMAINREMOVE_CONFIRM_TEXT"] = "क्या आप डोमेन को डिटैच (अलग) करना चाहते हैं?<br>पोर्टल से अटैच सभी मेलबॉक्स भी डिटैच हो जाएँगे!";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME"] = "अमान्य नाम";
$MESS["INTR_MAIL_DOMAIN_BAD_NAME_HINT"] = "डोमेन नाम में लैटिन वर्ण, अंक और हाइफ़न शामिल हो सकते हैं; इसे हाइफ़न से शुरू या समाप्त नहीं कर किया जा सकता, या 3 और 4 पोजीशन पर हाइफ़न को दुहराया नहीं जा सकता। नाम को <b>.com</b> लगाकर समाप्त करें।";
$MESS["INTR_MAIL_DOMAIN_CHECK"] = "सत्यापित करें";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_HINT"] = ".ru डोमेन में एक नाम चुनें";
$MESS["INTR_MAIL_DOMAIN_CHOOSE_TITLE"] = "डोमेन चुनें";
$MESS["INTR_MAIL_DOMAIN_EMPTY_NAME"] = "नाम दर्ज करें";
$MESS["INTR_MAIL_DOMAIN_EULA_CONFIRM"] = "मुझे <a href=\"http://www.bitrix24.ru/about/domain.php\" target=\"_blank\">लाइसेंस अनुबंध</a> की शर्तें स्वीकार हैं";
$MESS["INTR_MAIL_DOMAIN_HELP"] = "यदि Yandex होस्टेड ई-मेल संबंधी उपयोग के लिए आपके डोमेन को कॉन्फ़िगर नहीं किया गया है, तो इसे अभी करें।
<br/><br/>
- <a href=\"https://passport.yandex.com/registration/\" target=\"_blank\"> एक Yandex होस्टेड ई-मेल अकाउंट</a> बनाएँ या यदि आपके पास कोई मौजूदा मेलबॉक्स हो तो उसका उपयोग करें।
- <a href=\"https://pdd.yandex.ru/domains_add/\" target=\"_blank\">अपने डोमेन को</a> Yandex होस्टेड ई-मेल से अटैच करें।<sup> (<a href=\"http://help.yandex.ru/pdd/add-domain/add-exist.xml\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup><br/>
- अपना डोमेन स्वामित्व सत्यापित करें <sup>(<a href=\"http://help.yandex.ru/pdd/confirm-domain.xml\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup><br/>
- MX रिकॉर्ड कॉन्फ़िगर करें <sup>(<a href=\"http://help.yandex.ru/pdd/records.xml#mx\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup> या Yandex पर अपना डोमेन डेलीगेट करें <sup>(<a href=\"http://help.yandex.ru/pdd/hosting.xml#delegate\" target=\"_blank\" title=\"How do I do it?\">?</a>)</sup>
<br/><br/>
आपका Yandex होस्टेड ई-मेल अकाउंट कॉन्फ़िगर होने के बाद, डोमेन को अपने Bitrix24 से अटैच करें:
<br/><br/>
- <a href=\"https://pddimp.yandex.ru/api2/admin/get_token\" target=\"_blank\" onclick=\"window.open(this.href, '_blank', 'height=480,width=720,top='+parseInt(screen.height/2-240)+',left='+parseInt(screen.width/2-360)); return false; \">टोकन पाएँ</a> (फॉर्म के फ़ील्ड भरें और इसे क्लिक करें: \"टोकन पाएँ&quot;. टोकन जब दिख जाए, इसे क्लिपबोर्ड पर कॉपी करें)<br/>
- पैरामीटर में डोमेन और टोकन जोड़ें।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1"] = "चरण&nbsp;1.&nbsp;&nbsp;डोमेन के स्वामित्व की पुष्टि करें";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_A"] = "<b>#SECRET_N#.html</b> नाम की फ़ाइल को अपनी वेबसाइट की रूट डायरेक्टरी में अपलोड करें। फ़ाइल में यह टेक्स्ट होना चाहिए: <b>#SECRET_C#</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B"] = "CNAME रिकॉर्ड कॉन्फ़िगर करने के लिए, आपको उस रजिस्ट्रार या वेब होस्टिंग सेवा पर अपने डोमेन के DNS रिकॉर्ड्स के लिए राइट करने की अनुमति होनी चाहिए, जिस पर आपने अपना डोमेन रजिस्टर किया है। आपको ये सेटिंग्स अपने अकाउंट या कंट्रोल पैनल में मिलेंगी।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAME"] = "रिकॉर्ड का नाम: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_NAMEV"] = "<b>yamail-#SECRET_N#</b> (या<b>yamail-#SECRET_N#.#DOMAIN#.</b> जो इंटरफेस पर निर्भर करता है। अंत में स्थित पूर्णविराम पर ध्यान दें।)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_PROMPT"] = "ये मान निर्दिष्ट करें:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_TYPE"] = "रिकॉर्ड का प्रकार: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUE"] = "मान: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_B_VALUEV"] = "<b>mail.yandex.ru.</b> (एक बार फिर, पूर्णविराम का ध्यान रखें)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C"] = "अपनी डोमेन रजिस्ट्रेशन जानकारी में संपर्क ई-मेल पते को <b>#SECRET_N#@yandex.ru</b> पर सेट करें। ई-मेल पता सेट करने के लिए अपने डोमेन रजिस्ट्रार का कंट्रोल पैनल इस्तेमाल करें।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_C_HINT"] = "डोमेन की पुष्टि होते ही इस पते को अपने वास्तविक ईमेल से बदलें।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_HINT"] = "अपने डोमेन-स्वामित्व के सत्यापन से जुड़े किसी भी सवाल के लिए, कृपया <a href=\"https://helpdesk.bitrix24.com/\" target=\"_blank\">helpdesk.bitrix24.com</a>पर जाकर हेल्पडेस्क से संपर्क करें।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_OR"] = "या";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP1_PROMPT"] = "आपको निम्न विधियों में से किसी एक के जरिये निर्दिष्ट डोमेन के स्वामित्व की पुष्टि करनी होगी:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2"] = "चरण&nbsp;2.&nbsp;&nbsp;MX रिकॉर्ड्स कॉन्फ़िगर करें";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_HINT"] = "Yandex से संबंधित न होने वाले सभी अन्य MX व TXT रिकॉर्ड डिलीट करें। MX में किए गए परिवर्तनों को इंटरनेट पर अपडेट होने में चंद घंटों से लेकर तीन दिन तक का समय लग सकता है।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_MXPROMPT"] = "निम्नलिखित पैरामीटर्स के साथ एक नया MX रिकॉर्ड बनाएँ:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAME"] = "रिकॉर्ड का नाम:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_NAMEV"] = "<b>@</b> (or <b>#DOMAIN#.</b> - यदि जरूरी हो। अंत में पूर्णविराम का ध्यान रखें)";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PRIORITY"] = "प्राथमिकता: ";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_PROMPT"] = "अपने डोमेन-स्वामित्व की पुष्टि होते ही, आपको अपनी वेब होस्टिंग पर संबंधित MX रिकॉर्ड्स में बदलाव करना होगा।";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TITLE"] = "MX रिकॉर्ड्स कॉन्फ़िगर करें";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_TYPE"] = "रिकॉर्ड का प्रकार:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUE"] = "मान:";
$MESS["INTR_MAIL_DOMAIN_INSTR_STEP2_VALUEV"] = "<b>mx.yandex.net.</b>";
$MESS["INTR_MAIL_DOMAIN_INSTR_TITLE"] = "अपने डोमेन को Bitrix24 से कनेक्ट करने के लिए, कुछ कदम उठाने होते हैं। ";
$MESS["INTR_MAIL_DOMAIN_LONG_NAME"] = ".ru से पहले अधिकतम 63 वर्ण";
$MESS["INTR_MAIL_DOMAIN_NAME_FREE"] = "यह नाम उपलब्ध है";
$MESS["INTR_MAIL_DOMAIN_NAME_OCCUPIED"] = "यह नाम उपलब्ध नहीं है";
$MESS["INTR_MAIL_DOMAIN_NOCONFIRM"] = "डोमेन की पुष्टि नहीं हुई";
$MESS["INTR_MAIL_DOMAIN_NOMX"] = "MX रिकॉर्ड कॉन्फ़िगर नहीं हुए";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TEXT"] = "एक बार कनेक्ट हो जाने के बाद, आप डोमेन नाम नहीं बदल सकेंगे<br>या दूसरा डोमेन नाम नहीं पा सकेंगे क्योंकि आप<br>अपने Bitrix24 के लिए केवल एक ही डोमेन रजिस्टर कर सकते हैं।<br><br>यदि आप नाम <b>#DOMAIN#</b> को सही पाते हैं, तो अपने नए डोमेन की पुष्टि करें।";
$MESS["INTR_MAIL_DOMAIN_REG_CONFIRM_TITLE"] = "कृपया जाँचें कि आपने डोमेन नाम सही तरीके से दर्ज किया है या नहीं।";
$MESS["INTR_MAIL_DOMAIN_REMOVE"] = "डिटैच (अलग) करें";
$MESS["INTR_MAIL_DOMAIN_SAVE"] = "सेव करें";
$MESS["INTR_MAIL_DOMAIN_SAVE2"] = "अटैच करें";
$MESS["INTR_MAIL_DOMAIN_SETUP_HINT"] = "डोमेन नाम की पुष्टि में 1 घंटे से लेकर कई दिन लग सकते हैं।";
$MESS["INTR_MAIL_DOMAIN_SHORT_NAME"] = ".ru से पहले कम से कम दो वर्ण";
$MESS["INTR_MAIL_DOMAIN_STATUS_CONFIRM"] = "पुष्टि हुई";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOCONFIRM"] = "पुष्टि नहीं हुई";
$MESS["INTR_MAIL_DOMAIN_STATUS_NOMX"] = "MX रिकॉर्ड कॉन्फ़िगर नहीं हुए";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE"] = "डोमेन लिंक स्टेटस";
$MESS["INTR_MAIL_DOMAIN_STATUS_TITLE2"] = "डोमेन की पुष्टि हुई";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_MORE"] = "अन्य विकल्प दिखाएँ";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_TITLE"] = "कृपयो कोई दूसरा नाम भरें या इनमें से एक चुनें";
$MESS["INTR_MAIL_DOMAIN_SUGGEST_WAIT"] = "संभावित नाम खोज रहे हैं...";
$MESS["INTR_MAIL_DOMAIN_TITLE"] = "आपका डोमेन यदि, डोमेन वाले Yandex.Mail में काम के लिए कॉन्फ़िगर है तो नीचे दिए गए फॉर्म में बस डोमेन नाम और टोकन दर्ज करें";
$MESS["INTR_MAIL_DOMAIN_TITLE2"] = "डोमेन अब आपके पोर्टल से लिंक हो गया है";
$MESS["INTR_MAIL_DOMAIN_TITLE3"] = "आपके ईमेल के लिए डोमेन";
$MESS["INTR_MAIL_DOMAIN_WAITCONFIRM"] = "पुष्टि की प्रतीक्षा में";
$MESS["INTR_MAIL_DOMAIN_WAITMX"] = "MX रिकॉर्ड कॉन्फ़िगर नहीं हुए";
$MESS["INTR_MAIL_DOMAIN_WHOIS"] = "देखें";
$MESS["INTR_MAIL_GET_TOKEN"] = "पाएँ";
$MESS["INTR_MAIL_INP_CANCEL"] = "रद्द करें";
$MESS["INTR_MAIL_INP_DOMAIN"] = "डोमेन नाम";
$MESS["INTR_MAIL_INP_PUBLIC_DOMAIN"] = "कर्मचारी इस डोमेन में मेलबॉक्स रजिस्टर कर सकते हैं";
$MESS["INTR_MAIL_INP_TOKEN"] = "टोकन";
$MESS["INTR_MAIL_MANAGE"] = "कर्मचारी मेलबॉक्स कॉन्फ़िगर करें";
?>
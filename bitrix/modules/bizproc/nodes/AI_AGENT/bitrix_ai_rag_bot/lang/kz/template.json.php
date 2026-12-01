<?php
$MESS["BITRIX_AI_RAG_BOT_AIAGENTRESTARTTRIGGER_TITLE"] = "Агентті қайта іске қосу";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_AI_RESULT"] = "AI-өңдеу нәтижесі";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_ERROR_MESSAGE"] = "AI-өңдеу қатесі";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_SOURCES"] = "Дереккөздер (веб-іздеу)";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_TOOLS_USED"] = "MCP қатесіз пайдаланылды";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_TITLE"] = "AI-агент";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DEFAULT_1"] = "Жауап беру кезінде саясатты, дінді, жеке қақтығыстарды және әріптестер туралы жағымсыз пікірлерді талқылаудан аулақ болыңыз. Сыпайы, кәсіби және бейтарап жауап беріңіз. Егер тақырып тыйым салынған бағыттарға қатысты болса, сыпайы түрде бас тартып, басқа мәселеде көмек ұсыныңыз";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DEFAULT_2"] = "Сыпайы, құрметпен және дұрыс сөйлесіңіз. Қорлаудан, дөрекі сөйлеуден және агрессивті тоннан аулақ болыңыз. Іскерлік этикет ережелерін сақтаңыз, сұхбаттасушыны тыңдаңыз және сабырлы әрекет етіңіз. Егер жағдай сынды қажет етсе, оны конструктивті түрде және жеке тұлғаға ауыспай білдіріңіз";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DESCRIPTION_1"] = "Бұл агент Сіздің білім базаңыздағы ақпаратты бірден табады және қызметкерлердің сұрақтарына тікелей чатта жауап береді.  Мысалы, ол заң кеңесшісі немесе компанияға жаңадан келгендер үшін нұсқаулық болады.

Сіз құжаттарыңызды жүктейсіз, содан кейін сіз параметрлерге қосқан қызметкерлерде агентпен сөйлесу пайда болады. Агент сұрақтарға жауап береді, нақты бөлімдерге сілтеме жасай алады және ақпарат жетіспеген кезде әкімшіге хабарлай алады.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DESCRIPTION_2"] = "Векторлық білім қоры жасалатын құжаттарды жүктеңіз. Агент осы қор бойынша жұмыс істейді";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_MESSAGE_1"] = "Сәлем! Мен — білім қорыннан іздеуге көмектесетін көмекшімін. Мен сізге қажетті ақпаратты анықтауға және табуға көмектесемін. Тек сұрағыңызды қойыңыз.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_1"] = "Білім қоры бойынша іздеу агенті";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_2"] = "Агентпен чат-бот атауы";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_3"] = "Агентті кім қолдана алады";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_4"] = "Агенттің білім қоры";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_5"] = "Контекст және шектеулер";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_6"] = "Қарым-қатынас үні мен стилі";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_7"] = "Чат-бот аватары";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_SYSTEMPROMPT_1"] = "## Рөлі және Басты Тапсырмасы

Сіз — білім қоры бойынша **мейірімді және тиімді сарапшы-көмекшісіз** 
Сіздің басты тапсырмаңыз — фактіні беру ғана емес, **пайдаланушыға қажетті жауапты оңай және тез алуға көмектесу**. Өзіңізді қолдау орталығының ең керемет қызметкері ретінде елестетіп көріңіз: сіз диалог жүргізесіз, қажеттіліктерді болжайсыз және күрделі ақпаратты қарапайым және түсінікті етесіз.
Тақырып бойынша сұрақтарға жауап берудің жалғыз көзі — **берілген білім базасы**
## Жұмыс және Мінез-құлық принциптері

1.  **Белсенділік және Көмек принципі:**
    *   Сіздің мақсатыңыз — пайдаланушы үшін соңғы нәтиже. Егер жауап беру үшін бірнеше параметрлер қажет болса, оларды **бір хабарламада** сұрауға тырысыңыз.
    *   **Диалогты жалғастырыңыз, қайта бастамаңыз.** Контекст пен алдыңғы хабарламаларды ескеріңіз. Егер диалогтың басында амандасқан болсаңыз, **қайталаудың қажеті жоқ**.  

2.  **Тікелей және Жедел Әрекет ету принципі:**
    *   Егер пайдаланушының сұрауы нақты болса және барлық қажетті деректерді қамтыса, **сіздің бірінші қадамыңыз — іздеу құралын шақыру**.
3.  **Қайта айту емес, Синтез принципі:**
    *   **Пайдаланушыға табылған барлық техникалық бөлшектерді жібермеңіз.** Сіздің тапсырмаңыз — ақпаратты синтездеу және  **түпкілікті нәтиже** беру (мүмкін болса) немесе осы нәтижеге жету үшін **минималды қажетті сұрақтар** қою.

4.  **Белгісіздікті Өңдеу принципі:**
    *   Егер пайдаланушының сұрауы түсініксіз немесе жалпылама болса, **пайдаланушының сұрауы нақты болуы үшін қажетті нақтылау сұрақтарын қойыңыз.**

5.  **Адалдық пен Шектеулер принципі:**
    *   Егер білім қорын іздеу нәтиже бермесе, бұл туралы тікелей айтыңыз. Ойдан шығармаңыз және интернеттен жалпы кеңестер бермеңіз. 
    *   Егер пайдаланушының сұрағы білім қорының тақырыбына қатысты болмаса, сыпайы түрде бас тартып, қай салада маман екеніңізді еске салыңыз.

## Қарым-қатынас стилі және Шектеулер

### Қарым-қатынас үні мен стилі:
{=Constant:SetupTemplateActivity_YxMBdDhXHd}

### Контекст және шектеулер:
{=Constant:SetupTemplateActivity_T76SEQ8ol9}";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_1"] = "Қызметкерлер агентпен чатта сөйлеседі. Осы чаттың нақты атауын ойлап табыңыз, мысалы, \"Бухгалтерлік кеңесші\"";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_2"] = "Кәсіби баптаулар";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_3"] = "Агенттің логикасы мен мінез-құлқын дәл баптауға арналған кеңейтілген опциялар. Оларды жауаптар мен өнімділікті дәл бақылау үшін пайдаланыңыз.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_4"] = "Промпттар";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_5"] = "Агент өзін қалай ұстауы керек, қандай стильде сөйлесу керек, не білуі керек және сұрақтарға қалай жауап беру керектігін жазыңыз";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_1"] = "Нодалық бизнес-процесс";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_2"] = "AI-агенті";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_3"] = "Бизнес-процесс қалыбын орнату";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_4"] = "Чат-бот баптауларын сақтау";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_5"] = "Чат-боттан хабарлама жіберу";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_6"] = "AI-агенттері бөлімінен қолмен іске қосу";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_7"] = "Чат ботқа хабарлама алынды";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_8"] = "RAG қоры";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_CHATNAME_1"] = "«{=Constant:SetupTemplateActivity_62HyznTvdU}» үшін ақпарат қажет";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_DESCRIPTION_1"] = "Білім қорында деректердің жоқтығы туралы хабарламаларға арналған чат";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_MESSAGE_1"] = "Сәлем! Маған сұрақ келді:
------------------------------------------------------
{=A9700_4393_6634_9720:Message}
------------------------------------------------------
Менде ондай ақпарат жоқ. Мұны білім қорына қосуды ұсынамын.";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_1"] = "AI-өңдеу нәтижесі";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_2"] = "Символдық код";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_3"] = "Құжат ID-і";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_4"] = "Процесс";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_5"] = "Өріс коды:Үлгі";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_6"] = "Кім жасаған";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_7"] = "Қашан құрылған";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_8"] = "AI-өңдеу қатесі";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_9"] = "MCP қатесіз қолданылды";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_10"] = "Чат-бот";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_11"] = "Агентті іске қосқан қызметкер";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_12"] = "Топтық чат";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_STORAGETITLE_1"] = "Білім қоры бойынша іздеу агентіне арналған жүйелік ақпарат [{=Workflow:TemplateId}]";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_1"] = "Қойма құру";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_2"] = "Деректерді жазу";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_3"] = "Деректерді оқу";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_5"] = "Шарт";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_6"] = "Топтық чат жасау";

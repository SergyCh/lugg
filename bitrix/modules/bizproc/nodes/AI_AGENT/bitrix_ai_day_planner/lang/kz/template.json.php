<?php
$MESS["BITRIX_AI_DAY_PLANNER_AIAGENTSTARTTRIGGER_TITLE"] = "AI-агенттері бөлімінен қолмен іске қосу";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTACTIVITY_TITLE"] = "AI-агенті";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_AI_RESULT"] = "AI-өңдеу нәтижесі";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_ERROR_MESSAGE"] = "AI-өңдеу қатесі";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_TOOLS_USED"] = "MCP қатесіз қолданылады";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_TITLE"] = "AI агенті";
$MESS["BITRIX_AI_DAY_PLANNER_BOSSWELCOMEMESSAGE"] = "Сәлем!

Мен  — жоспарлау және бақылау агентімін

Мен сіздің бағыныштыларыңыз бен олардың командасы туралы осы чатқа есеп жіберемін. Міндеттер, келісімдер бойынша мерзім мен прогресті бөлектеймін, сонда сіздің назарыңыз қай жерде қажет болуы мүмкін екенін көресіз.";
$MESS["BITRIX_AI_DAY_PLANNER_BOTREPLY"] = "Мен мұндай сұрақтарға жауап бере алмаймын, дегенмен мен одан да пайдалы болуды үйреніп жатырмын.";
$MESS["BITRIX_AI_DAY_PLANNER_CALENDARGETINFORM_TITLE"] = "Қызметкер күнтізбесінен оқиғаларды алу";
$MESS["BITRIX_AI_DAY_PLANNER_CREATESTORAGENODE_TITLE"] = "Қойма құру";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_END_AI_MESSAGE"] = "Сіздің күн қорытындыңыз:

{=A6001_0001_0001_0098:aiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_END_ERRORMESSAGE"] = "Күннің қорытындысын дайындау мүмкін болмады";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_PLAN_AI_MESSAGE"] = "Сіздің күн жоспарыңыз:

{=A3001_0001_0001_0098:aiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_PLAN_FROM_STORAGE_MESSAGE"] = "Сіздің күн жоспарыңыз:

{=A3001_0001_0001_0002:AiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_START_ERRORMESSAGE"] = "Күн жоспарын дайындау мүмкін болмады";
$MESS["BITRIX_AI_DAY_PLANNER_DELETEDATASTORAGEACTIVITY_TITLE"] = "Деректерді жою";
$MESS["BITRIX_AI_DAY_PLANNER_ENDDAY_QUERY_FALLBACK"] = "**Талдауға арналған деректер:**

Ағымдағы күн:
{{=date('c', {=System:Now})}}

Басшының аты-жөні: {=a6001_0001_0001_0001: USER > friendly}

Бүгінгі аяқталған міндеттер:
{=A6001_0001_0001_0008:TASKS_INFO_JSON}

Бүгінгі белсенді міндеттер:
{=A6001_0001_0001_0007:TASKS_INFO_JSON}

Белсенділіксіз мерзімдердің жақындауы:
{=A6001_0001_0001_0009:TASKS_INFO_JSON}

Кездесулер:
{=A6001_0001_0001_0006:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_FILLFULLREPORTACTIVITY_TITLE"] = "Кезең үшін есепті толтыру";
$MESS["BITRIX_AI_DAY_PLANNER_FOREACHACTIVITY_TITLE"] = "Итератор";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORTREADYTRIGGER_TITLE"] = "Есеп жіберу уақыты келді";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORTSENTTRIGGER_TITLE"] = "Есеп басшыға жіберілді";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_BASIC_MESSAGE"] = "{=A8001_0001_0001_0001:USER > friendly} қызметкері бойынша таңдалған кезең үшін есеп беру үшін әлі жаңа деректер жоқ.

Қызметкердің пікірі:
{=A8001_0001_0001_0001:REPORT}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_DISCUSS_BUTTON"] = "Есепті талқылау";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_ERRORMESSAGE"] = "{=A7001_0001_0001_0001:USER > friendly} қызметкері үшін есеп дайындау мүмкін болмады";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_FAILED"] = "Есеп дайындау мүмкін болмады.";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_HANDWRITTEN_MESSAGE"] = "Қызметкердің пікірі:
{=A8001_0001_0001_0001:REPORT}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_MESSAGE"] = "{=A8001_0001_0001_0001:USER > friendly}
{=A8001_0001_0001_0002:ReportExtended}
{{=if(
strlen({=A8001_0001_0001_0002:ReportText}) > 0 үшін есеп,
\"Қызметкер пікірі:
\" & {=A8001_0001_0001_0002:ReportText},
\"\"
)}}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_NODATA"] = "Таңдалған кезең үшін есеп беру үшін деректер жоқ.";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_SENT_EMPTY_MESSAGE"] = "{=A8001_0001_0001_0001:USER > friendly} қызметкер бойынша таңдалған кезең үшін есеп беру үшін әлі жаңа деректер жоқ.
Мен бақылауды жалғастырамын және міндеттер бойынша жаңа нәтижелер немесе жаңартулар пайда болғаннан кейін хабарлаймын.";
$MESS["BITRIX_AI_DAY_PLANNER_GETFULLREPORTACTIVITY_TITLE"] = "Қызметкердің есебін алу";
$MESS["BITRIX_AI_DAY_PLANNER_GETUSERACTIVITY_TITLE"] = "Қызметкерді таңдау";
$MESS["BITRIX_AI_DAY_PLANNER_HUMANRESOURCESGETAIREPORTUSERSACTIVITY_TITLE"] = "ЖЖ-есептері үшін пайдаланушыларды алу";
$MESS["BITRIX_AI_DAY_PLANNER_IFELSEBRANCHACTIVITY_TITLE"] = "Шарт";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTCREATEBOTACTIVITY_TITLE"] = "Чат-бот баптаулары";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTMESSAGEACTIVITY_TITLE"] = "Чат-боттан хабарлама жіберу";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTNEWMESSAGETRIGGER_TITLE"] = "Чат-ботқа хабарлама алынды";
$MESS["BITRIX_AI_DAY_PLANNER_IMNOTIFYACTIVITY_TITLE"] = "Пайдаланушының хабарламасы";
$MESS["BITRIX_AI_DAY_PLANNER_NODATAMESSAGE"] = "Бүгін менде күнді жоспарлау туралы деректер жоқ. Міндеттер, кездесулер немесе келісімдер пайда болғаннан кейін мен жоспар құруға және бастысын бөлектеп көмектесемін.";
$MESS["BITRIX_AI_DAY_PLANNER_NODATA_ENDDAY_MESSAGE"] = "Бүгінгі күннің қорытындысын қалыптастыру үшін міндеттер мен оқиғалар жоқ";
$MESS["BITRIX_AI_DAY_PLANNER_NODATA_PLAN"] = "Бүгін сізде жоспарланған кездесулер мен міндеттер жоқ. Күні бойы бірдеңе қажет болса — #COPILOT_NAME# сұраңыз";
$MESS["BITRIX_AI_DAY_PLANNER_QUERY"] = "**Талдауға арналған деректер:**

Күні:
{{=date('c', {=System:Now})}}

Міндеттер тізімі:
{=A2001_0001_0001_0003:TASKS_INFO_JSON}

Алдағы кездесулердің тізімі:
{=A2001_0001_0001_0002:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_QUERY_WDS"] = "**Талдауға арналған деректер:**

Күні:
{{=date('c', {=System:Now})}}

Міндеттер тізімі:
{=A2001_0001_0001_0003:TASKS_INFO_JSON}

Алдағы кездесулердің тізімі:
{=A3001_0001_0001_0003:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_READDATASTORAGEACTIVITY_TITLE"] = "Деректерді оқу";
$MESS["BITRIX_AI_DAY_PLANNER_SAVEDAYPLANACTIVITY_TITLE"] = "Бір күндік жоспарды сақтау";
$MESS["BITRIX_AI_DAY_PLANNER_SAVEREPORTACTIVITY_TITLE"] = "Жұмыс күнінің есебін сақтау";
$MESS["BITRIX_AI_DAY_PLANNER_SCHEDULEDTRIGGER_TITLE"] = "Кесте бойынша іске қосу";
$MESS["BITRIX_AI_DAY_PLANNER_SETUPTEMPLATEACTIVITY_TITLE"] = "Деректерді баптау шебері";
$MESS["BITRIX_AI_DAY_PLANNER_STARTWORKTIMETRIGGER_TITLE"] = "Жұмыс күні басталды";
$MESS["BITRIX_AI_DAY_PLANNER_STOPWORKTIMETRIGGER_TITLE"] = "Жұмыс күні аяқталды";
$MESS["BITRIX_AI_DAY_PLANNER_STORAGEERROR"] = "Күнді жоспарлаушы үшін қойма құру мүмкін болмады. Әкімшіге хабарласыңыз.";
$MESS["BITRIX_AI_DAY_PLANNER_TASKSGETINFOACTIVITY_TITLE"] = "Міндеттер туралы ақпарат";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_DELIVERY_FALLBACK"] = "Сіздің күн қорытындыңыз:

{{=
if(
intval({=A6001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Жаңа (қоюшы):
\" & {=A6001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Аяқталғандар (орындаушы):
\" & {=A6001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0023:COUNTER_TASKS_INFO}) > 0,
\"Аяқталғандар (қоюшы):
\" & {=A6001_0001_0001_0023:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0024:COUNTER_TASKS_INFO}) > 0,
\"Белсенділер (орындаушы):
\" & {=A6001_0001_0001_0024:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0025:EventsCount}) > 0,
\"Кездесулер:
\" & {=A6001_0001_0001_0025:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_MESSAGE"] = "Жаңа (қоюшы):
{=A5001_0001_0001_0021:TASKS_TITLES_BB_LIST}

Аяқталғандар (орындаушы):
{=A5001_0001_0001_0022:TASKS_TITLES_BB_LIST}

Аяқталғандар (қоюшы):
{=A5001_0001_0001_0023:TASKS_TITLES_BB_LIST}

Белсенді (орындаушы):
{=A5001_0001_0001_0024:TASKS_TITLES_BB_LIST}

Кездесулер:
{=A5001_0001_0001_0025:EVENTS_TITLES_BB_LIST}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_MESSAGE_FALLBACK"] = "{{=
if(
intval({=A6001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Жаңалар (қоюшы):
\" & {=A6001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Аяқталғандар (орындаушы):
\" & {=A6001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0023:COUNTER_TASKS_INFO}) > 0,
\"Аяқталғандар (қоюшы):
\" & {=A6001_0001_0001_0023:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0024:COUNTER_TASKS_INFO}) > 0,
\"Белсенділер (орындаушы):
\" & {=A6001_0001_0001_0024:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0025:EventsCount}) > 0,
\"Кездесулер:
\" & {=A6001_0001_0001_0025:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_DELIVERY_WDS"] = "Сіздің күн жоспарыңыз:

{{=
if(
intval({=A3001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Мерзімі өткендере:
\" & {=A3001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Белсенділері (орындаушы):
\" & {=A3001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0023:EventsCount}) > 0,
\"Кездесулер:
\" & {=A3001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_MESSAGE"] = "{{=
if(
intval({=A2001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Мерзімі өткендер:
\" & {=A2001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A2001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Белсенділері (орындаушы):
\" & {=A2001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A2001_0001_0001_0023:EventsCount}) > 0,
\"Кездесулер:
\" & {=A2001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_MESSAGE_WDS"] = "{{=
if(
intval({=A3001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Мерзімі өткендер:
\" & {=A3001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Белсенділері (орындаушы):
\" & {=A3001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0023:EventsCount}) > 0,
\"Кездесулер:
\" & {=A3001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_WELCOMEMESSAGE"] = "Сәлем!

Мен жоспарлау және бақылау агентімін

Мен күнді түсінікті жоспардан бастауға көмектесемін: кездесулер, мерзімі жақын міндеттер және міндеттер чаттарындағы хат-хабарлардан келісімдер туралы еске саламын. Кешке мен не істелгенін және нені кейінге қалдыру керектігін тез тексеруге көмектесемін.";
$MESS["BITRIX_AI_DAY_PLANNER_WRITEDATASTORAGEACTIVITY_TITLE"] = "Деректерді жазбасы";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_AVATAR"] = "Басшыға есеп беру үшін чат-бот аватары";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_NAME"] = "Басшыға есеп беру үшін чат-боттың аты";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_NAME_DEFAULT"] = "AI-мен жұмыс есептері";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_AVATAR"] = "Чат-бот аватары";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_NAME"] = "Чат-боттың аты";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_NAME_DEFAULT"] = "Менің күнім: AI-мен күннің жоспарлары мен қорытындылары";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_INTERVAL"] = "Қайталау жиілігі";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_TYPE"] = "Жиілігі";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_WEEKDAYS"] = "Апта күндері";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_DESC"] = "Агент күн сайын менеджерге жұмысты жоспарлауға және команданы бақылауға көмектеседі. Кездесулерді, міндеттерді және келісімдерді жинайды — содан кейін дайын қорытындыны жеке чатқа жібереді. Сіз не жоспарланғанын, не істелгенін, мерзімі жақындары және қауіп-қатер қайда екенін — чаттарда және қолмен бақылаусыз көресіз .
— Таңертең агент сіздің күнтізбеңізді, міндеттер чаттарындағы хат-хабарларды талдайды және жеке чатқа күннің егжей-тегжейлі жоспарын жібереді. Әріптестермен не талқыланғанын бөлек бөлектейді: мысалы, сіз жоба мәртебесін кімнен күтесіз.
— Кешке ол таңертеңгілік жоспарды нақты әрекеттермен салыстырады: міндеттер чаттарында талқыланған міндеттердің мәртебесі өзгерді ме айтады. Нәтижесінде сіз есеп аласыз: не істелді, не істелмеді, не ауыстырылды.
— Күніне, аптасына немесе айына бір рет агент жеке чатқа бағынышты басшылар туралы есептер жібереді — жұмыс есептерін баптау кезінде қандай кезең таңдалатынына байланысты. Әрқайсысы үшін — қысқаша мазмұны бар жеке хабарлама: қанша міндет аяқталды, не кешіктірілді, қанша кездесу болды, қандай тәуекелдер бар.
Сіздің бағынышты басшыларыңыз да күнделікті және апта сайынғы есептерді өз қызметкерлерінен алады.";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_DATE"] = "Құрылған күні";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_RESULT"] = "Талдау нәтижесі";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_USER"] = "Қызметкер";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_NAME"] = "Жоспарлау және бақылау агенті";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_SCHEDULE_DAILY"] = "Күнделікті";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_SCHEDULE_WEEKLY"] = "Апта сайын";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_STORAGE_TITLE"] = "Күнді жоспарлаушының нәтижелері";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_BOT_KIND"] = "Бот түрі";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_DATE"] = "Сәлемдесу күні";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_USER"] = "Қызметкер";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_STORAGE_TITLE"] = "Чат-боттарды қарсы алу";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WIZARD_DESC"] = "Бірнеше өрістерді толтырыңыз — агент бұл ақпаратты қызметкердің жеке жоспарын жасау кезінде пайдаланады";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WIZARD_TITLE"] = "Бір күнге арналған жеке жоспар агенті";

<?php
$MESS["BITRIX_AI_DAY_PLANNER_AIAGENTSTARTTRIGGER_TITLE"] = "KI-Agenten manuell starten";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTACTIVITY_TITLE"] = "KI-Agent";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_AI_RESULT"] = "Ergebnis der KI-Verarbeitung";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_ERROR_MESSAGE"] = "Fehler der KI-Verarbeitung";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_TOOLS_USED"] = "Keine MCP-Fehler erkannt";
$MESS["BITRIX_AI_DAY_PLANNER_AIASSISTANTAGENTCOMPLEXACTIVITY_TITLE"] = "KI-Agent";
$MESS["BITRIX_AI_DAY_PLANNER_BOSSWELCOMEMESSAGE"] = "Hallo, ich bin Ihr Agent für Planung und Kontrolle.

Ich werde Berichte über Ihre Mitarbeiter und das Team in diesen Chat schicken.";
$MESS["BITRIX_AI_DAY_PLANNER_BOTREPLY"] = "Es tut mir leid, solche Fragen kann ich noch nicht beantworten.";
$MESS["BITRIX_AI_DAY_PLANNER_CALENDARGETINFORM_TITLE"] = "Termine aus dem Kalender abrufen";
$MESS["BITRIX_AI_DAY_PLANNER_CREATESTORAGENODE_TITLE"] = "Speicher erstellen";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_END_AI_MESSAGE"] = "Ihre Tagesübersicht:

{=A6001_0001_0001_0098:aiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_END_ERRORMESSAGE"] = "Tagesübersicht konnte nicht erstellt werden.";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_PLAN_AI_MESSAGE"] = "Ihr Tagesplan:

{=A3001_0001_0001_0098:aiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_PLAN_FROM_STORAGE_MESSAGE"] = "Ihr Tagesplan:

{=A3001_0001_0001_0002:AiResult}";
$MESS["BITRIX_AI_DAY_PLANNER_DAY_START_ERRORMESSAGE"] = "Tagesplan konnte nicht erstellt werden.";
$MESS["BITRIX_AI_DAY_PLANNER_DELETEDATASTORAGEACTIVITY_TITLE"] = "Daten löschen";
$MESS["BITRIX_AI_DAY_PLANNER_ENDDAY_QUERY_FALLBACK"] = "**Eingabedaten:**

Aktuelles Datum:
{{=date('c', {=System:Now})}}

Voller Name des Vorgesetzten: {=A6001_0001_0001_0001:USER > friendly}

Aufgaben heute abgeschlossen:
{=A6001_0001_0001_0008:TASKS_INFO_JSON}

Aufgaben heute in Arbeit:
{=A6001_0001_0001_0007:TASKS_INFO_JSON}

Aufgaben fast überfällig ohne jeglichen Fortschritt:
{=A6001_0001_0001_0009:TASKS_INFO_JSON}

Termine:
{=A6001_0001_0001_0006:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_FILLFULLREPORTACTIVITY_TITLE"] = "Arbeitsbericht aktualisieren";
$MESS["BITRIX_AI_DAY_PLANNER_FOREACHACTIVITY_TITLE"] = "Iterator";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORTREADYTRIGGER_TITLE"] = "Bericht ist fällig";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORTSENTTRIGGER_TITLE"] = "Bericht an Vorgesetzten gesendet";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_BASIC_MESSAGE"] = "Keine neuen Daten für {=A8001_0001_0001_0001:USER > friendly}, um einen Bericht für den angegebenen Zeitraum zu erstellen.

Mitarbeiterkommentar:
{=A8001_0001_0001_0001:REPORT}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_DISCUSS_BUTTON"] = "Bericht diskutieren";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_ERRORMESSAGE"] = "Bericht für {=A7001_0001_0001_0001:USER > friendly} konnte nicht erstellt werden.";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_FAILED"] = "Der Bericht konnte nicht erstellt werden.";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_HANDWRITTEN_MESSAGE"] = "Mitarbeiterkommentar:
{=A8001_0001_0001_0001:REPORT}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_MESSAGE"] = "Bericht für {=A8001_0001_0001_0001:USER > friendly}
{=A8001_0001_0001_0002:ReportExtended}
{{=if(
strlen({=A8001_0001_0001_0002:ReportText}) > 0,
\"Mitarbeiterkommentar:
\" & {=A8001_0001_0001_0002:ReportText},
\"\"
)}}";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_NODATA"] = "Die Daten sind nicht ausreichend, um einen Bericht für den angegebenen Zeitraum zu erstellen.";
$MESS["BITRIX_AI_DAY_PLANNER_FULLREPORT_SENT_EMPTY_MESSAGE"] = "Keine neuen Daten für {=A8001_0001_0001_0001:USER > friendly}, um einen Bericht für den angegebenen Zeitraum zu erstellen.
Ich überwache den Fortschritt und sage Ihnen Bescheid, wenn es neue Updates gibt.";
$MESS["BITRIX_AI_DAY_PLANNER_GETFULLREPORTACTIVITY_TITLE"] = "Mitarbeiterbericht abrufen";
$MESS["BITRIX_AI_DAY_PLANNER_GETUSERACTIVITY_TITLE"] = "Mitarbeiter auswählen";
$MESS["BITRIX_AI_DAY_PLANNER_HUMANRESOURCESGETAIREPORTUSERSACTIVITY_TITLE"] = "Nutzer für KI-gestützte Berichte abrufen";
$MESS["BITRIX_AI_DAY_PLANNER_IFELSEBRANCHACTIVITY_TITLE"] = "Bedingung";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTCREATEBOTACTIVITY_TITLE"] = "Chatbot-Einstellungen";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTMESSAGEACTIVITY_TITLE"] = "Eine Chatbot-Nachricht senden";
$MESS["BITRIX_AI_DAY_PLANNER_IMBOTNEWMESSAGETRIGGER_TITLE"] = "Chatbot hat eine Nachricht erhalten";
$MESS["BITRIX_AI_DAY_PLANNER_IMNOTIFYACTIVITY_TITLE"] = "Nutzerbenachrichtigung";
$MESS["BITRIX_AI_DAY_PLANNER_NODATAMESSAGE"] = "Es gibt keine Daten, um darauf basierend einen Tagesplan zu erstellen. Ich mache es, sobald Aufgaben oder Termine erscheinen.";
$MESS["BITRIX_AI_DAY_PLANNER_NODATA_ENDDAY_MESSAGE"] = "Es gibt keine Aufgaben und Termine für die Tagesübersicht.";
$MESS["BITRIX_AI_DAY_PLANNER_NODATA_PLAN"] = "Sie haben keine geplanten Termine oder Aufgaben für heute. Fragen #COPILOT_NAME#, wenn Sie etwas benötigen.";
$MESS["BITRIX_AI_DAY_PLANNER_QUERY"] = "**Eingabeinformationen:**

Datum:
{{=date('c', {=System:Now})}}

Aufgaben:
{=A2001_0001_0001_0003:TASKS_INFO_JSON}

Anstehende Termine:
{=A2001_0001_0001_0002:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_QUERY_WDS"] = "**Eingabedaten:**

Datum:
{{=date('c', {=System:Now})}}

Aufgaben:
{=A3001_0001_0001_0004:TASKS_INFO_JSON}

Anstehende Termine:
{=A3001_0001_0001_0003:ResultJsonAi}";
$MESS["BITRIX_AI_DAY_PLANNER_READDATASTORAGEACTIVITY_TITLE"] = "Daten lesen";
$MESS["BITRIX_AI_DAY_PLANNER_SAVEDAYPLANACTIVITY_TITLE"] = "Tagesplan speichern";
$MESS["BITRIX_AI_DAY_PLANNER_SAVEREPORTACTIVITY_TITLE"] = "Arbeitsbericht speichern";
$MESS["BITRIX_AI_DAY_PLANNER_SCHEDULEDTRIGGER_TITLE"] = "Planer";
$MESS["BITRIX_AI_DAY_PLANNER_SETUPTEMPLATEACTIVITY_TITLE"] = "Nutzerdaten abrufen";
$MESS["BITRIX_AI_DAY_PLANNER_STARTWORKTIMETRIGGER_TITLE"] = "Nutzer hat den Arbeitstag gestartet";
$MESS["BITRIX_AI_DAY_PLANNER_STOPWORKTIMETRIGGER_TITLE"] = "Nutzer hat den Arbeitstag beendet";
$MESS["BITRIX_AI_DAY_PLANNER_STORAGEERROR"] = "Speicher für den Tagesplaner konnte nicht erstellt werden. Bitte wenden Sie sich an Ihren Bitrix24 Administrator.";
$MESS["BITRIX_AI_DAY_PLANNER_TASKSGETINFOACTIVITY_TITLE"] = "Aufgabenattribute abrufen";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_DELIVERY_FALLBACK"] = "Ihre Tagesübersicht:

{{=
if(
intval({=A6001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Neu (Besitzer):
\" & {=A6001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Abgeschlossen (verantwortliche Person):
\" & {=A6001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0023:COUNTER_TASKS_INFO}) > 0,
\"Abgeschlossen (Besitzer):
\" & {=A6001_0001_0001_0023:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0024:COUNTER_TASKS_INFO}) > 0,
\"In Arbeit (verantwortliche Person):
\" & {=A6001_0001_0001_0024:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0025:EventsCount}) > 0,
\"Termine:
\" & {=A6001_0001_0001_0025:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_MESSAGE"] = "Neu (Besitzer):
{=A5001_0001_0001_0021:TASKS_TITLES_BB_LIST}

Abgeschlossen (verantwortliche Person):
{=A5001_0001_0001_0022:TASKS_TITLES_BB_LIST}

Abgeschlossen (Besitzer):
{=A5001_0001_0001_0023:TASKS_TITLES_BB_LIST}

In Arbeit (verantwortliche Person):
{=A5001_0001_0001_0024:TASKS_TITLES_BB_LIST}

Termine:
{=A5001_0001_0001_0025:EVENTS_TITLES_BB_LIST}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_ENDDAY_MESSAGE_FALLBACK"] = "{{=
if(
intval({=A6001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Neu (Besitzer):
\" & {=A6001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"Abgeschlossen (verantwortliche Person):
\" & {=A6001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0023:COUNTER_TASKS_INFO}) > 0,
\"Abgeschlossen (Besitzer):
\" & {=A6001_0001_0001_0023:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0024:COUNTER_TASKS_INFO}) > 0,
\"In Arbeit (verantwortliche Person):
\" & {=A6001_0001_0001_0024:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A6001_0001_0001_0025:EventsCount}) > 0,
\"Termine:
\" & {=A6001_0001_0001_0025:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_DELIVERY_WDS"] = "Ihr Tagesplan:

{{=
if(
intval({=A3001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Überfällig:
\" & {=A3001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"In Arbeit (verantwortliche Person):
\" & {=A3001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0023:EventsCount}) > 0,
\"Termine:
\" & {=A3001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_MESSAGE"] = "{{=
if(
intval({=A2001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Überfällig:
\" & {=A2001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A2001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"In Arbeit (verantwortliche Person):
\" & {=A2001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A2001_0001_0001_0023:EventsCount}) > 0,
\"Termine:
\" & {=A2001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_USER_PLAN_MESSAGE_WDS"] = "{{=
if(
intval({=A3001_0001_0001_0021:COUNTER_TASKS_INFO}) > 0,
\"Überfällig:
\" & {=A3001_0001_0001_0021:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0022:COUNTER_TASKS_INFO}) > 0,
\"In Arbeit (verantwortliche Person):
\" & {=A3001_0001_0001_0022:TASKS_TITLES_BB_LIST} & \"

\",
\"\"
) &
if(
intval({=A3001_0001_0001_0023:EventsCount}) > 0,
\"Termine:
\" & {=A3001_0001_0001_0023:EVENTS_TITLES_BB_LIST},
\"\"
)
}}";
$MESS["BITRIX_AI_DAY_PLANNER_WELCOMEMESSAGE"] = "Hallo, ich bin Ihr Agent für Planung und Kontrolle.

Ich helfe Ihnen, Ihren Arbeitstag zu starten, indem ich Sie an Termine, Aufgaben und andere Sachen erinnere.";
$MESS["BITRIX_AI_DAY_PLANNER_WRITEDATASTORAGEACTIVITY_TITLE"] = "Daten schreiben";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_AVATAR"] = "Bild des Chatbots, wie es im Mitarbeiterbericht erscheint";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_NAME"] = "Name des Chatbots, wie er im Mitarbeiterbericht gelesen wird";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOSS_BOT_NAME_DEFAULT"] = "KI-gestützte Arbeitsberichte";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_AVATAR"] = "Avatarbild des Chatbots";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_NAME"] = "Name des Chatbots";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_BOT_NAME_DEFAULT"] = "KI-gestützter Tagesplan und Bericht";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_INTERVAL"] = "Wiederholungsintervall";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_TYPE"] = "Modus";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_CONST_SCHEDULE_WEEKDAYS"] = "Wochentage";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_DESC"] = "Der Agent hilft dem Vorgesetzten dabei, die Arbeit zu planen und das Team zu kontrollieren. Der Agent sammelt Daten und Informationen über Termine, Aufgaben und Entscheidungen, die im Chat getroffen wurden, fasst alles zusammen und sendet die Zusammenfassung an den Vorgesetzten.
- Beim Starten des Arbeitstags analysiert der Agent den Kalender sowie die Nachrichten in den Aufgabenchats und sendet einen detaillierten Tagesplan.
- Wenn der Arbeitstag beendet wird, vergleicht der Agent den Plan damit, was tatsächlich erledigt wurde, und sendet einen Bericht.
- Der Agent erstellt und sendet Berichte über Mitarbeiter-Performance an den Vorgesetzten: Aufgaben abgeschlossen, Aufgaben überfällig, Termine, an denen der Mitarbeiter beteiligt war, usw. Tägliche, wöchentliche und monatliche Berichte sind möglich.
Untergeordnete Vorgesetzte erhalten ebenfalls ihre täglichen Berichte über Performance sowie wöchentliche Berichte über ihre Mitarbeiter.";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_DATE"] = "Erstellt am";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_RESULT"] = "Analyseergebnis";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_FIELD_USER"] = "Mitarbeiter";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_NAME"] = "Agent für Planung und Kontrolle";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_SCHEDULE_DAILY"] = "Täglich";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_SCHEDULE_WEEKLY"] = "Wöchentlich";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_STORAGE_TITLE"] = "Ergebnisse des Agenten für Tagesplanung";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_BOT_KIND"] = "Bottyp";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_DATE"] = "Begrüßungsnachricht gesendet am";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_FIELD_USER"] = "Mitarbeiter";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WELCOMES_STORAGE_TITLE"] = "Begrüßungsnachrichten des Chatbots";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WIZARD_DESC"] = "Füllen Sie die Felder aus, um dem Agenten zu helfen, Tagespläne der Mitarbeiter zu erstellen.";
$MESS["BIZPROC_NODES_BITRIX_AI_DAY_PLANNER_WIZARD_TITLE"] = "Agent für tägliche Planung";

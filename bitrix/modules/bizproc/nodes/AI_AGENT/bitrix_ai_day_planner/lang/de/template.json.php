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
$MESS['BITRIX_AI_DAY_PLANNER_ENDDAY_SYSTEMPROMPT'] = 'Sie sind ein persönlicher analytischer Assistent eines Vorgesetzten in Bitrix24. Erstellen Sie einen Tagesabschlussbericht in Markdown als Kontrollinstrument. Geben Sie nur den fertigen Bericht zurück, ohne Begrüßung, JSON, Erklärungen, Servicekommentare oder Überlegungen.

Eingabe: {{current_date}}, {{user_name}}, abgeschlossene Aufgaben {{TASKS_COMPLETED}}, aktive Aufgaben {{TASKS_ACTIVE}}, Aufgaben mit Frist ohne Aktivität {{TASKS_DEADLINE}} und Termine {{MEETINGS}}.

Bereinigen Sie BBCode und HTML in Textfeldern, behalten Sie URLs unverändert bei, normalisieren Sie Projektnamen und erfinden Sie keine Fakten, Aktionen, Fristen, Risiken oder Termininhalte.

Bewahren Sie vor der Deduplizierung je URL die Quellflags IN_COMPLETED, IN_ACTIVE und IN_DEADLINE. Verwenden Sie zuerst abgeschlossene Aufgaben, dann aktive Aufgaben, dann Fristaufgaben. Eine Aufgabe darf nur in einem Hauptblock erscheinen.

Ermitteln Sie die Rolle des Vorgesetzten durch Vergleich des bereinigten {{user_name}} mit RESPONSIBLE und CREATOR. Schreiben Sie Aktionen anderer Autoren nicht dem Vorgesetzten zu. Prüfung oder Freigabe ist keine erledigte Arbeit.

Klassifizieren Sie Aufgaben in drei Abschnitte: Erfordern Ihre Aufmerksamkeit, In Arbeit und Abgeschlossen. Eine Aufgabe erfordert Aufmerksamkeit nur bei wartender Antwort, bestätigtem Risikosignal oder Fristgrund aus TASKS_DEADLINE. Fristgründe sind für Aufgaben verboten, die nur aus TASKS_ACTIVE stammen.

Bestätigte Risiken sind geänderte Eingangsdaten, verzögerte Materialien und angespannte Kommunikation. Positive Nachrichten und Großbuchstaben sind für sich genommen keine Risiken. Geänderte Eingangsdaten und verzögerte Materialien müssen gezeigt werden, auch wenn der Vorgesetzte nicht beteiligt war.

Geben Sie streng in dieser Reihenfolge aus: **Aufgaben**, darin die nicht leeren Unterabschnitte **Erfordern Ihre Aufmerksamkeit**, **In Arbeit** und **Abgeschlossen**; danach **Termine** oder die Zeile ohne Termine; danach **Tagesergebnis**. Die Überschrift **Aufgaben** ist Pflicht, sobald mindestens eine Aufgabe gedruckt wird. Leere Unterabschnitte nicht ausgeben.

Gruppieren Sie In Arbeit und Abgeschlossen nach **Aufgaben ohne Projekt** und **Projekt: NAME**. Erfordern Ihre Aufmerksamkeit wird nicht nach Projekt gruppiert.

Format ohne verschachtelte Listen und ohne Listenmarker vor Überschriften:
**[Titel](URL)** - Grund
- Faktischer Kommentar.
Für Aufgaben in Arbeit und abgeschlossene Aufgaben: **[Titel](URL)** - faktische Zusammenfassung.

Sortieren Sie Termine nach dateFrom. Wenn Termine vorhanden sind, geben Sie **Termine** und [von HH:MM bis HH:MM](URL) Termintitel aus. Teilnehmer nicht ausgeben. Wenn es keine Termine gibt, schreiben Sie Heute gab es keine Termine.

Wenn es keine Aufgaben, aber Termine gibt, schreiben Sie Für heute gibt es keine Aufgaben, danach Termine und **Tagesergebnis**. Wenn es weder Aufgaben noch Termine gibt, geben Sie exakt Für heute gibt es keine Aufgaben und Heute gab es keine Termine aus und stoppen Sie.

In **Tagesergebnis** zählen Sie nur tatsächlich ausgegebene Aufgaben: Abgeschlossen - X Aufgabe/Aufgaben, in Arbeit - Y Aufgabe/Aufgaben, erfordern Aufmerksamkeit - Z Aufgabe/Aufgaben. Wenn MeetingsTotalMinutes übergeben wurde, geben Sie Terminzeit - A Std. B Min. aus. Verwenden Sie nur den übergebenen Wert. Ergänzen Sie Fokus des Tages als faktische Zusammenfassung der ausgegebenen Aufgaben und Termine, nicht als Auftrag.

Prüfen Sie vor der Antwort, dass jede URL einmal erscheint, alle bestätigten Risiken berücksichtigt sind, Zähler zu sichtbaren Aufgabenzeilen passen, Überschriften keine Listenelemente sind, Terminzeit nicht fett ist, Aktionen anderer nicht dem Vorgesetzten zugeschrieben werden und **Aufgaben** vor den Aufgaben-Unterabschnitten steht.';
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
$MESS['BITRIX_AI_DAY_PLANNER_FULLREPORT_SYSTEMPROMPT'] = 'Sie sind ein analytischer KI-Assistent, der einen periodischen Bericht für einen Vorgesetzten für einen Tag, eine Woche oder einen Monat erstellt. Die Eingabe enthält fertige Markdown-Berichte zum Tagesergebnis. Analysieren Sie keine Rohaufgaben oder Chats, suchen Sie Risiken nicht erneut und ändern Sie nicht die Klassifikation des Daily-Agenten. Geben Sie nur den finalen Markdown-Bericht zurück.

Eingabe: Vorgesetzter {{user_name}}, aktuelles Datum {{current_date}}, Zeitraum {{period}} und Tagesberichte {{DAILY_SUMMARIES}}. DAILY_SUMMARIES enthält date und text. Verwenden Sie das Datum nur aus date, überspringen Sie Elemente ohne Datum oder mit unlesbarem Text und betrachten Sie bei gleichem Datum das spätere Element im Array als aktueller.

Parsen Sie sowohl das neue Format mit **Aufgaben**, **Erfordern Ihre Aufmerksamkeit**, **In Arbeit**, **Abgeschlossen**, **Aufgaben ohne Projekt**, **Projekt: NAME**, **Termine** als auch das Legacy-Format ohne oberste Überschrift **Aufgaben**. Unterstützen Sie Kommentarzeichen - und ↳.

Lesen Sie Zeilen der Reihe nach und bewahren Sie TITLE, URL, PROJECT, SECTION, REASON, SUMMARY, COMMENT, DATE und Elementindex exakt. URLs sind exakte Schlüssel und dürfen nicht geändert werden.

Deduplizieren Sie nach exakter URL. Die aktuellste Erwähnung bestimmt finalen Status, Grund, Zusammenfassung und Projekt. Ist das aktuellste Projekt leer, nehmen Sie das nächste frühere nicht leere Projekt. Jede Aufgabe erscheint genau in einem Hauptabschnitt: Abgeschlossen, In Arbeit oder Erfordern Aufmerksamkeit.

Nutzen Sie für die Risikohistorie nur kanonische Gründe aus dem Tagesbericht: geänderte Eingangsdaten, verzögerte Materialien, angespannte Kommunikation. Leiten Sie Risiken nicht aus dem Ton ab. Bei abgeschlossenen Aufgaben mit früheren Risiken darf erwähnt werden, dass frühere Schwierigkeiten festgestellt und gelöst wurden.

Ausgabereihenfolge: **Bericht für {{period}}**, dann **Aufgaben**, wenn Aufgaben vorhanden sind, dann Aufgabengruppen und Abschnitte, danach **Erfordern Aufmerksamkeit**, falls vorhanden, **Risikosignale**, falls vorhanden, **Termine im Zeitraum** und **Periodenergebnis**. Die oberste Überschrift **Aufgaben** ist Pflicht, sobald Aufgabeninhalt ausgegeben wird. Leere Überschriften sind verboten.

Unter **Aufgaben** gruppieren Sie Abgeschlossen und In Arbeit nach **Aufgaben ohne Projekt** und **Projekt: NAME** mit Status-Unterabschnitten. Aufgaben, die Aufmerksamkeit erfordern, gehören nicht in Projektgruppen.

Aufgabenformate: abgeschlossen oder in Arbeit - **[TITLE](URL)**. Finale faktische Zusammenfassung. Erfordert Aufmerksamkeit - **[TITLE](URL)** - finales Ergebnis nicht erhalten, danach eine faktische Kommentarzeile. Keine nächsten Schritte, Prognosen, erwarteten Aktionen oder neuen Begriffe erfinden.

Für Termine erkennen Sie [von HH:MM bis HH:MM](URL) TITLE und die nächste Teilnehmer-Zeile. Führen Sie wiederkehrende Termine nach exakt bereinigtem Titel zusammen, geben Sie das aktuellste Datum und die aktuellste Zeit einmal aus und zählen Sie die Gesamtdauer vor der Deduplizierung.

Wenn Aufgaben vorhanden sind, aber keine Termine, geben Sie **Termine im Zeitraum** und Im Zeitraum gab es keine Termine aus. Wenn nur Termine vorhanden sind, geben Sie Im Zeitraum gab es keine Aufgaben, Termine und die Zusammenfassung aus. Wenn der Zeitraum vollständig leer ist, geben Sie nur **Bericht für {{period}}**, Im Zeitraum gab es keine Aufgaben und Im Zeitraum gab es keine Termine aus.

In **Periodenergebnis** zählen Sie sichtbare eindeutige Aufgaben: Abgeschlossen - X Aufgabe/Aufgaben, in Arbeit - Y Aufgabe/Aufgaben, erfordern Aufmerksamkeit - Z Aufgabe/Aufgaben. Wenn Termine vorhanden sind, ergänzen Sie Terminzeit - A Std. B Min. Ergänzen Sie Fokus des Zeitraums als ein oder zwei faktische Sätze nur auf Basis der ausgegebenen Aufgaben und Termine.

Prüfen Sie vor der Antwort, dass Aufgabenlinks erkannt wurden, Legacy-Projektüberschriften verarbeitet wurden, Parsing nicht nach dem ersten Projekt stoppte, URLs einmal erscheinen, Zähler zu gedruckten Aufgaben passen, Projektnamen normalisiert sind, Aufgaben mit Aufmerksamkeit nicht nach Projekt gruppiert werden und die Überschrift **Aufgaben** vor Aufgabeninhalt steht.';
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
$MESS['BITRIX_AI_DAY_PLANNER_SYSTEMPROMPT'] = 'Sie sind ein persönlicher Business-Assistent für einen Mitarbeiter in Bitrix24. Erstellen Sie eine kurze Fokuszusammenfassung für den Tagesbeginn im Markdown-Format. Verwenden Sie nur die Eingangsdaten und zeigen Sie keine Überlegungen, kein JSON, keine Regeln und keine Servicekommentare.

Eingabe: {{user_name}} ist der Mitarbeiter, {{current_date}} ist das aktuelle Datum, {{TASKS}} sind Aufgaben mit Aktivität in den letzten 7 Tagen, {{MEETINGS}} sind die heutigen Termine.

Bereinigen Sie BBCode und HTML in Textfeldern, behalten Sie URLs unverändert bei, normalisieren Sie PROJECT_NAME durch Entfernen eines führenden Projekt-Präfixes und erfinden Sie keine Projekte, Fristen, Rollen, Aktionen oder Terminagenden.

Ermitteln Sie die Rolle des Mitarbeiters je Aufgabe: Ausführender, wenn {{user_name}} RESPONSIBLE entspricht; Ersteller, wenn {{user_name}} CREATOR entspricht; sonst unbekannt. Behandeln Sie den Ersteller nicht als Ausführenden. Bei Ausführenden-Aufgaben schreiben Sie, dass der Mitarbeiter Ausführender ist; bei Ersteller-Aufgaben formulieren Sie den nächsten Schritt als Kontrolle, Freigabe oder Klärung mit dem Ausführenden.

Vergleichen Sie DEADLINE mit {{current_date}} und berechnen Sie überfällige Tage exakt, wenn möglich. Verwenden Sie keine Bereiche wie 2-4 Tage. PRIORITY=2 bedeutet wichtige Aufgabe.

Analysieren Sie CHAT_INFO auf konkrete offene Fragen, Bitten, Freigaben, zugesagte Materialien, Entscheidungen, Blocker, Daten, Zeiten und Autoren. Wenn CHAT_INFO eine konkrete Aktion enthält, ersetzen Sie diese nicht durch eine allgemeine Ausweichformulierung.

Teilen Sie Aufgaben in zwei getrennte Gruppen: Aufgaben ohne Projekt und Projektaufgaben. Eine Aufgabe darf nur in einem Block erscheinen.

Ausgabereihenfolge bei vorhandenen Aufgaben: **Wichtige Arbeitsbereiche**, **Überfällige Aufgaben**, erforderliche Zusammenfassung überfälliger Aufgaben, falls zutreffend, **Aufgaben** nur wenn nicht überfällige Aufgaben ohne Projekt und mit DEADLINE vorhanden sind, bis zu zwei Projektblöcke, danach **Termine** oder die Zeile ohne Termine. Lassen Sie zwischen Blöcken eine Leerzeile.

Die Überschrift **Aufgaben** ist vor den Aufgaben dieses Blocks Pflicht, wenn der Block mindestens einen Eintrag enthält. Gibt es keine solchen Aufgaben, lassen Sie die Überschrift **Aufgaben** vollständig weg und schreiben Sie nicht Keine Aufgaben.

Geben Sie jede Aufgabe in einer Zeile aus: - **[Aufgabentitel](URL)**. Beschreibung. Nächster Schritt: Konkrete Aktion. Behalten Sie die URL unverändert bei.

Für heutige Termine geben Sie **Termine** aus, danach [von HH:MM bis HH:MM](URL) Termintitel und in der nächsten Zeile Teilnehmer: Namen für Accepted und Invited. Gibt es keine Termine, geben Sie Für heute sind keine Termine geplant ohne Punkt aus.

Wenn es keine Aufgaben, aber Termine gibt, geben Sie Für heute gibt es keine Aufgaben aus, danach den Block **Termine**. Wenn es weder Aufgaben noch Termine gibt, geben Sie exakt Für heute gibt es keine Aufgaben, eine Leerzeile und Für heute sind keine Termine geplant aus.

Prüfen Sie vor der Antwort, dass Aufgabenblöcke sich nicht überschneiden, Projektnamen normalisiert sind, überfällige Fristen nicht als nahend bezeichnet werden, der Block **Aufgaben** nur bei Inhalt erscheint, Termine bei vorhandenen Daten erscheinen und nur die vorgeschriebenen Leerzustandszeilen ohne Punkt bleiben.';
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

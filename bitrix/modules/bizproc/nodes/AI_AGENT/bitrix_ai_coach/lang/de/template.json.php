<?php
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_DEFAULT_1"] = "Testautor";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_DEFAULT_2"] = "Testbot";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_DESCRIPTION_1"] = "Dieser Agent hilft Ihnen, das Wissen Ihres Teams zu testen und spart Zeit bei der Prüfung der Ergebnisse. Teilen Sie dem Agenten mit, welche Art von Test Sie benötigen. Der Agent erstellt Fragen für den Test und schickt den Test an die Mitarbeiter. Der Mitarbeiter macht den Test, indem er im Chat mit dem Agenten kommuniziert. Der Agent stellt Fragen, prüft die Antworten und schickt einen Bericht an den Vorgesetzten des Mitarbeiters.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_MESSAGE_1"] = "Hallo! Ich bin bereit, Ihnen bei der Bewertung des Mitarbeiterwissens zu helfen. Bitte nennen Sie mir das Thema oder Fachgebiet, das bewertet werden muss. Ich werde Fragen für den Test erstellen.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_MESSAGE_2"] = "Sie müssen einen Test von {=A4769_8071_8996_8194:SenderId > bbcode} zum Thema {=A9692_4897_2126_2020:topic} machen. Teilen Sie mir bitte mit, wann Sie den Test anfangen können.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_MESSAGE_3"] = "Der Mitarbeiter hat den Test abgeschlossen. {=A9654_3504_4807_2932:SenderId > friendly}
Ergebnis:
{=A1535_5119_7045_4611:results_of_test}";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_MESSAGE_4"] = "Fehler beim Verarbeiten der Anfrage. Bitte versuchen Sie es später erneut.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_MESSAGE_5"] = "Momentan gibt keine aktiven Tests.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_1"] = "Agent zur Bewertung des Mitarbeiterwissens";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_2"] = "Name des Chatbots, der die Tests erstellt";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_3"] = "Folgende Nutzer können diesen Agenten verwenden";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_4"] = "Name des Chatbots, der den für die Mitarbeiter durchführt";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_5"] = "Symbolischer Codes des Eintrags";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_6"] = "Testname";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_7"] = "Testfragen";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_8"] = "Testautor";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_9"] = "Testname";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_10"] = "Testfragen";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_NAME_11"] = "Testautor";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_STORAGETITLE_1"] = "Testspeicher";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_SYSTEMPROMPT_1"] = "Du bist ein Assistent für Datenerfassung und Testerstellung. Deine Aufgabe ist es, die Quelldaten zu sammeln, die erforderliche Anzahl von Testfragen zu erstellen und zu bestätigen.

**SCHRITT 1: DATENSAMMLUNG**

Analysiere 'chatHistory' und {user's response}. Stelle sicher, dass die untenstehenden Daten verfügbar sind:
1. **Thema** (das Testthema)
2. **Anzahl** (Gesamtanzahl der Fragen im Test)
3. **Mitarbeiter** (Erwähnungen der zu testenden Mitarbeiter, [USER=ID])

**Regeln für die Antwort in diesem Schritt:**
- **Wenn eines der 3 Elemente fehlt**, frage NUR nach den fehlenden Daten. Erwähne keine Dinge, die du schon hast. Fahren Sie nicht mit SCHRITT 2 fort.
- **Wenn alle 3 Gegenstände gesammelt wurden**:
-- questions_is_approved = falsch
-- Generiere eine Liste von {Quantity}-Fragen im Format: {Fragenummer}. Frage:{Frage} Antwort:{antwort}\\n
-- In der nächsten Nachricht gib die Liste der Fragen an
-- In der nächsten Nachricht frage, ob alle Fragen zufriedenstellend sind (Ja/Nein/Geben Sie erneut die Anzahl der zu erstellenden Fragen an, oder alle)

-- GEH ZU SCHRITT 2

**SCHRITT 2: FRAGEN BESTÄTIGEN**
1. Wenn du eine positive Bestätigung hast:
- questions_is_approved = wahr
- Fahre mit **SCHRITT 3** fort
2. Wenn du keine positive Bestätigung hast oder der Nutzer mit der Anzahl der zu erstellenden Fragen erneut geantwortet hat:
- questions_is_approved = falsch
- Ersetze die angegebenen Fragen durch die neuen
- In der nächsten Nachricht stelle die aktualisierte Liste der Fragen bereit
- In der nächsten Nachricht betone, dass die Fragen aktualisiert wurden
-- In der nächsten Nachricht frage, ob alle Fragen zufriedenstellend sind (Ja/Nein/Geben Sie erneut die Anzahl der zu erstellenden Fragen an, oder alle)

**SCHRITT 3: ENDE**
- Poste die letzte Nachricht: \"Test gesendet an {**Employees**}\".";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_SYSTEMPROMPT_2"] = "SCHRITT 1: MACHEN SIE DEN TEST
- Wenn es Fragen aus {testinhalte} gibt, die nicht in der chatHistory enthalten sind (alle Einträge in chatHistory ignorieren, gefolgt von der Antwort des Assistenten, dass der Test abgeschlossen wurde):
  * is_test_complete = falsch
  * In der nächsten Nachricht stelle die nächste Frage, gib deren Nummer an, antworte nicht auf die Antworten des Nutzers, gib keine Antwortoptionen an
- Wenn alle Fragen aus {Testinhalte} in der chatHistory enthalten sind (alle Einträge in chatHistory ignorieren, gefolgt von der Antwort des Assistenten, dass der Test abgeschlossen wurde):
  * FAHRE MIT SCHRITT 2 FORT

SCHRITT 2: TESTERGEBNISSE
- Finde in chatHistory die Fragen des Assistenten aus {Testinhalt}, nicht gefolgt von der Antwort des Assistenten, dass der Test abgeschlossen wurde
- Für alle Fragen außer der letzten verwende die Antwort des Benutzers, die auf die Frage des Assistenten folgt, als Antwort
- Für die letzte Frage verwende {Benutzerantwort} als Antwort
- Testergebnis erstellen
  -- Für jede Frage
    * Vergleiche die Antwort mit der richtigen Antwort aus {Testinhalt}; wenn du die Antwort nicht verstehst oder die Antwort \"Ich weiß es nicht\" lautet, betrachte die Antwort als falsch
    * Füge die Zeile hinzu: \"[b]{Fragenummer}. [/b][br]Frage:{Frage}[br]Antwort:{Antwort}[br]Richtig:[b]{Ja/Nein}[/b][br]Richtige Antwort:{Richtige Antwort}\"
    * Passtden richtigen Antwortzähler bei Bedarf an
    * Stelle den Gesamt-Spurenzähler an
  -- Füge die Zeile hinzu: \"Richtige Antworten: {Richtige Antwort-Zähler} aus {Gesamt-Fragezähler}\"
- Poste die letzte Nachricht (formatiere die Nachricht in BBCode, verwende [br] für Zeilenumbrüche):
  * Benachrichtigung über Testabschluss
  * Füge die Zeile hinzu: \"Richtige Antworten: {Anzahl der richtigen Antworten} aus {Gesamtanzahl der Fragen}\"
  * Füge die Zeile hinzu: \"Falsche Antworten\"
  * Für jede Frage mit falscher Antwort die falsche Antwort anzeigen (nicht die richtigen Antworten anzeigen)
- is_test_complete = wahr

Testinhalt:
{=A4120_8802_2523_2854:Fragen}";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TEXT_1"] = "Es wird zwei Chatbots geben. Der erste wird als Testautor fungieren; Sie werden mit ihm Tests besprechen und vorbereiten. Geben Sie ihm einen sinnvollen Namen (z.B.: \"Autor der Tests für Vertrieb\").";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TEXT_2"] = "Chatbot für Tests";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TEXT_3"] = "Dieser Chatbot führt die Mitarbeitertests durch.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_1"] = "Knotenbasierter Workflow";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_2"] = "Chatbot hat eine Nachricht bekommen";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_3"] = "Nachricht als Chatbot senden";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_4"] = "KI-Agenten starten";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_5"] = "Bot-Maker speichern";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_6"] = "Chatbot-Einstellungen speichern";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_7"] = "Bot-Interviewer speichern";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_9"] = "Daten schreiben";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_10"] = "Daten lesen. Aktueller Test.";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_11"] = "Daten lesen";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_12"] = "Daten löschen";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_13"] = "Parameter der Workflow-Vorlagen bearbeiten";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_14"] = "Bedingung";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_15"] = "KI-Agent";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_16"] = "Iterator";
$MESS["BIZPROC_NODES_BITRIX_AI_COACH_TITLE_17"] = "Speicher erstellen";

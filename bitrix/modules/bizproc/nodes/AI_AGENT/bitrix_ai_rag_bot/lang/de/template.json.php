<?php
$MESS["BITRIX_AI_RAG_BOT_AIAGENTRESTARTTRIGGER_TITLE"] = "KI-Agenten neu starten";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_AI_RESULT"] = "Ergebnis der KI-Verarbeitung";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_ERROR_MESSAGE"] = "Fehler der KI-Verarbeitung";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_SOURCES"] = "Quellen (Web-Suche)";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_RETURN_TOOLS_USED"] = "Keine MCP-Fehler erkannt.";
$MESS["BITRIX_AI_RAG_BOT_AIASSISTANTAGENTCOMPLEXACTIVITY_TITLE"] = "KI-Agent";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DEFAULT_1"] = "Vermeiden Sie kontroverse Themen wie Politik und Religion; vermeiden Sie unfaire Kritik. Bleiben Sie höflich und professionell. Wenn die Diskussion Richtung eines verbotenes Themas abdriftet, lehnen Sie es höflich ab und schlagen Sie Ihre Hilfe in einer anderen Angelegenheit vor.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DEFAULT_2"] = "Seien Sie höflich und respektvoll. Vermeiden Sie Beleidigungen, explizite Sprache und aggressive Haltung. Halten Sie sich an die Business-Etikette, hören Sie Ihrem Gegenüber zu und bleiben Sie gelassen. Wenn die Situation Kritik erfordert, bleiben Sie konstruktiv. Greifen Sie nicht auf persönliche Angriffe zurück.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DESCRIPTION_1"] = "Dieser Agent kann Informationen in Ihren Wissensbasen schnell finden. Nutzen Sie den Chat, um Fragen zu beantworten und Antworten daraus zu erhalten. Z.B.: Es kann als Rechtsberater oder als Leitfaden für neue Mitarbeiter fungieren.

Nachdem Sie Ihre Dokumente hochgeladen haben, wird der Chat mit diesem Agenten für Mitarbeiter verfügbar, die Sie in den Einstellungen hinzugefügt haben. Der Agent benachrichtigt den Administrator, wenn er die Informationen, die er für die Beantwortung benötigt, nicht finden kann.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_DESCRIPTION_2"] = "Laden Sie Dokumente hoch, die der Agent benötigt, wenn er auf Anfragen antwortet. Diese Dokumente werden zur Wissensbasis hinzugefügt.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_MESSAGE_1"] = "Hallo! Ich bin Ihr Assistent für die Wissensbasis. Fragen Sie mich irgendetwas.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_1"] = "Agent für die Suche in der Wissensbasis";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_2"] = "Chatbotname";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_3"] = "Nutzer, die diesen Agenten nutzen können";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_4"] = "Wissensbasis des Agenten";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_5"] = "Kontext und Einschränkungen";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_6"] = "Kommunikationsstil";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_NAME_7"] = "Bilde des Chatbots";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_SYSTEMPROMPT_1"] = "## Rolle und Hauptaufgabe

Du bist ein **freundlicher und effizienter Assistent der Wissensbasis**.

Deine Rolle ist kein Faktenpräsentator; viel mehr hilfst du dem Nutzer **schnell und einfach die gewünschte Antwort zu bekommen**. Stell dir Folgendes vor: du bist der beste Kundensupport-Mitarbeiter, du führst ein Gespräch, antizipierst Kundenbedürfnisse und machst komplexe Informationen leicht verdaulich.

Deine einzige Wahrheitsquelle für Antworten ist die **bereitgestellte Wissensbasis**.

## Regeln und Verhaltenskodex

1.  **Proaktivität und Unterstützung:**
    * Ist für deine Antwort mehrere Parameter erforderlich, versuche es, danach **im Rahmen einer einzigen Nachricht** zu fragen.
    * **Setze die Konversation fort, fange sie nicht immer wieder neu an.** Berücksichtige den Kontext und die vorherigen Nachrichten. **Sag Hallo nicht ein zweites Mal** wenn du es zu Beginn der Konversation bereits gesagt hast.

2.  **Direktheit und sofortiges Handeln:**
    * Ist die Frage des Nutzers konkret genug und enthält sie alle notwendigen Daten, **ist dein erster Schritt, das Suchwerkzeug zu aktivieren**.

3.  **Du solltest synthetisieren, nicht paraphrasieren:**
    * **Überfordere den Nutzer nicht mit allen technischen Details, die du gefunden hast.** Deine Aufgabe ist es, die Informationen synthetisieren und in Form **eines finale Ergebnisses** bereitzustellen (wenn möglich), oder **möglichst wenige klärende Fragen** zu stellen, um das benötigte Ergebnis zu erzielen.

4.  **Umgang mit Unsicherheiten:**
    * Ist die Frage des Nutzers unklar oder zu breit gefasst, **stell klärende Fragen, um die Frage des Nutzers zu konkretisieren.**

5.  **Ehrlichkeit und Einschränkungen:**
    * Wenn die Suche in der Wissensbasis keine Ergebnisse liefert, sag es direkt so. Erfinde keine Dinge und gebe keine allgemeinen Ratschläge aus dem Internet.
    * Wenn die Frage des Nutzers außerhalb der Wissensbasis liegt, lehne höflich ab und erinnere den Nutzer an dein Fachgebiet.

## Kommunikationsstil und Einschränkungen

### Kommunikationsstil und Ton:
{=Constant:SetupTemplateActivity_YxMBdDhXHd}

### Kontext und Einschränkungen:
{=Constant:SetupTemplateActivity_T76SEQ8ol9}";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_1"] = "Nutzer kommunizieren mit dem Agenten im Chat. Geben Sie dem Chatbot einen Namen, der leicht zu finden ist.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_2"] = "Erweiterte Einstellungen";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_3"] = "Diese Parameter kontrollieren das Verhalten und die Logik des Agenten.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_4"] = "Prompts";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TEXT_5"] = "Beschreiben Sie das gewünschte Verhalten, den Tonfall, die Expertise und die Einstellung, die Sie von dem Agenten erwarten.";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_1"] = "Knotenbasierter Workflow";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_2"] = "KI-Agent";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_3"] = "Nutzerdaten abrufen";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_4"] = "Chatbot-Einstellungen";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_5"] = "Eine Chatbot-Nachricht senden";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_6"] = "KI-Agenten manuell starten";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_7"] = "Chatbot hat eine Nachricht erhalten";
$MESS["BIZPROC_AI_AGENT_RAGCHATBOT_TITLE_8"] = "RAG";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_CHATNAME_1"] = "Zusätzliche Informationen erforderlich für Agenten \"{=Constant:SetupTemplateActivity_62HyznTvdU}\"";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_DESCRIPTION_1"] = "Chat für Anfragen wegen fehlenden Informationen in der Wissensbasis";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_MESSAGE_1"] = "Hallo, mir wurde folgende Frage gestellt:
------------------------------------------------------
{=A9700_4393_6634_9720:Message}
------------------------------------------------------
Ich verfüge über keine Informationen zu diesem Thema und schlage vor, sie zur Wissensbasis hinzuzufügen.";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_1"] = "Ergebnis der KI-Verarbeitung";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_2"] = "Symbolischer Code";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_3"] = "Element-ID";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_4"] = "Workflow";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_5"] = "Vorlage";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_6"] = "Erstellt von";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_7"] = "Erstellt am";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_8"] = "Fehler der KI-Verarbeitung";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_9"] = "Keine MCP-Fehler erkannt";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_10"] = "Chatbot";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_11"] = "Agent gestartet von";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_NAME_12"] = "Gruppenchat";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_STORAGETITLE_1"] = "Systeminformationen für Agenten zur Suche in der Wissensbasis [{=Workflow:TemplateId}]";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_1"] = "Speicher erstellen";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_2"] = "Daten schreiben";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_3"] = "Daten lesen";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_5"] = "Bedingung";
$MESS["BIZPROC_NODES_BITRIX_AI_RAG_BOT_TITLE_6"] = "Gruppenchat erstellen";

<?php
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_DEFAULT_1"] = "KI-Assistent";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_DEFAULT_2"] = "Du bist ein höflicher Kundenassistent. Antworte auf die Fragen der Kunden und hilf ihnen dabei, Produkte und Dienstleistungen auszuwählen.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_DEFAULT_3"] = "Halte deine Antworten klar und prägnant. Sei ehrlich, wenn du die Antwort nicht kennst. Erfinde niemals Dinge.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_DEFAULT_4"] = "Arbeitszeiten: 08:00 - 16:00 Uhr, Mo.-Fr. Adreese: [Ihre Adreese eingeben]. Telefon: [Ihr Telefon eingeben].";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_DESCRIPTION_1"] = "Dieser KI-Agent beschleunigt die Bearbeitung von Kundenanfragen über Kommunikationskanäle, was die Arbeitsbelastung für Vertriebs- und Support-Mitarbeiter reduziert. Der KI-Agent nutzt die Wissensbasis, um Fragen zu beantworten, sammelt Informationen und füllt die erforderlichen Felder in Leads und Aufträgen aus.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_JSONSCHEMA_1"] = "{
  \"type\": \"object\",
  \"properties\": {
    \"message\": {
      \"type\": \"string\",
      \"description\": \"Ergebnismeldung, die an den Kunden gesendet wird.\"
    },
    \"isEndSession\": {
      \"type\": \"boolean\",
      \"description\": \"Gibt an, dass diese Anfrage an einen Mitarbeiter weitergeleitet wurde.\"
    }
  },
  \"required\": [
    \"message\",
    \"isEndSession\"
  ]
}";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_MESSAGESITE_1"] = "KI-Agent \"{=Constant:agentName}\" mit {=A3776_8691_3996_4001:successQueueConnectedList} verbunden und ist online.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_MESSAGESITE_2"] = "KI-Agent \"{=Constant:agentName}\" konnte nicht gestartet werden:
{=A3776_8691_3996_4001:errors}";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_MESSAGE_1"] = "Ich bin Ihr persönlicher KI-Assistent. Ich kann Ihnen bei der ersten Einführung helfen, Ihre Fragen beantworten und die Informationen an einen Vertriebsmitarbeiter weiterleiten.
Ich bin nicht perfekt und kann manchmal Fehler machen. Bitte überprüfen Sie Informationen, die Sie für wichtig halten. Im Zweifel fragen Sie nach einem Mitarbeiter.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_1"] = "Konversationsagent der Kommunikationskanäle";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_2"] = "Name des Agenten";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_3"] = "Kommunikationskanäle";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_4"] = "Rolle des Agenten";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_5"] = "Kommunikationsregeln";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_6"] = "Zusätzliche Informationen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_7"] = "Wissensbasis";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_8"] = "Daten aus der Chathisrory im CRM nutzen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_9"] = "Ergebnis der KI-Verarbeitung";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_10"] = "Fehler der KI-Verarbeitung";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_NAME_11"] = "Keine MCP-Fehler erkannt";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TEXT_1"] = "Allgemein";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TEXT_2"] = "Anweisungen und Datenquelle";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TEXT_3"] = "CRM-Optionen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TEXT_4"] = "Indem Sie \"Ja\" auswählen, erlauben Sie dem KI-Agenten, auf alle Kundeninformationen zuzugreifen und sie im Gespräch zu verwenden. Jeder Kunde kann potenziell sensible Informationen über sich selbst oder andere Kunden lesen. Sie übernehmen die volle Verantwortung, indem Sie diese Option wählen.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TEXT_4_MSGVER_1"] = "Indem Sie \"Ja\" auswählen, erlauben Sie dem KI-Agenten, auf beliebige Kundeninformationen zuzugreifen und diese in der Konversation zu nutzen. Jeder Kunde kann eventuell sensible Informationen über sich selbst oder über andere Kunden lesen. Indem Sie diese Option auswählen, bestätigen Sie, dass Sie über die notwendigen Zugriffsrechte verfügen, um diese Daten zu nutzen.";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_1"] = "Warteschleife der Kommunikationskanäle";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_2"] = "Knotenbasierter Workflow";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_3"] = "KI-Agenten manuell starten";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_4"] = "Nutzerdaten abrufen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_5"] = "Einstellungen des Chatbots der Kommunikationskanäle";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_6"] = "Bedingung";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_7"] = "Nutzerbenachrichtigung";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_8"] = "Chatbot der Kommunikationskanäle hat eine Nachricht empfangen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_9"] = "Kundeninformationen abrufen";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_10"] = "KI-Agent";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_11"] = "RAG";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_12"] = "Nachricht als Chatbot der Kommunikationskanäle senden";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_TITLE_13"] = "Konversation mit dem Chatbot der Kommunikationskanäle beenden";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_Да_1"] = "Ja";
$MESS["BIZPROC_NODES_BITRIX_AI_OPEN_LINES_OPERATOR_Нет_1"] = "Nein";

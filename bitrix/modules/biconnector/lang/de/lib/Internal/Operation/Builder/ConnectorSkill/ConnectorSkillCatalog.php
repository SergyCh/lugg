<?php

$MESS["BICONNECTOR_CONNECTOR_AGENT_SKILL_RULES"] = "## Eine Anwendung mit dem BI-Builder verbinden

Dieser Skill unterstützt nur Bitrix24 in der Cloud. Bei selbst gehostetem Bitrix24 bedeutet
tariffAvailable=not-applicable, dass dieser Skill nicht unterstützt wird; bestehende REST-Konnektoren bleiben verfügbar.

### Skill lesen

Rufe Inhaltsverzeichnis und aktuelle readiness über dieselbe Methode ohne section ab:
{\"language\":\"de\"}

Inhaltsverzeichnis und Abschnitte verwenden dieselbe Methode biconnector.connector.skill.get. Rufe start auf:
{\"section\":\"start\",\"language\":\"de\"}
Die erfolgreiche Antwort steht in result.item. Im Inhaltsverzeichnis enthält sections die IDs und start die erste
ID. Übergib result.item.next als section an dieselbe Methode; next=null beendet die Folge. Behalte language bei.
Übermittle auth über die normale REST-Autorisierung. Keine Zugangsdaten in Nachrichten oder Logs kopieren.

Lies das Inhaltsverzeichnis und danach die Abschnitte über next. Dieser Skill verbindet und aktualisiert Datensätze
der Anwendung; er erstellt keine Berichte. Hole die Zustimmung zur Verbindung ein. Bewahre BI-Rechte,
APP_ID-Eigentum der Anwendung und Rechte der Tabellengruppen. Keine neuen Rollen und keine Zusage privater Daten nur
für den Ersteller. Prüfe readiness vor Datenanalyse und Implementierung. Unknown und not-applicable bei den
Pflichtfeldern appContext/biAccess/externalConfig/tariffAvailable stoppen die Implementierung bis zur Prüfung. Das
optionale sqlLab betrifft nur die SQL-Prüfung; siehe start. Readiness ist eine Momentaufnahme und ersetzt keine
Schreibprüfungen. Gib keine Schlüssel, Einstellungen, Callback-URLs oder internen Fehler aus. Melde Erfolg erst nach
Prüfung des tatsächlichen Ergebnisses.";

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_START_TITLE'] = 'Start und Voraussetzungen';

$MESS["BICONNECTOR_CONNECTOR_AGENT_SKILL_START_1"] = "## Start: verbinden oder aktualisieren

Dieser Skill unterstützt nur Bitrix24 in der Cloud. Bei selbst gehostetem Bitrix24 bedeutet
tariffAvailable=not-applicable, dass dieser Skill nicht unterstützt wird; bestehende REST-Konnektoren bleiben verfügbar.

### Für den Agenten, der die Anwendung entwickelt

Eine ausdrückliche Verbindungsbitte ist bereits die Zustimmung. Vor der Registrierung müssen vorliegen: echtes
Anwendungs-OAuth mit Scope biconnector, Benutzerrechte und verfügbares BI, fachliche Daten sowie ein dauerhafter
HTTP-Dienst der Anwendung, den der Portalserver über die vier Callback-URLs aus connect erreicht. Ein Schlüssel für
eine API-only-Anwendung erstellt diesen Dienst nicht. Ohne bereitgestellten Dienst bereite Schema, Daten und
Callback-Code nach connect vor, erkläre die erforderliche Bereitstellung und stoppe vor connector.add/source.add/
table.add. Registriere keine erfundenen URLs. Starte keinen temporären Server ohne Erlaubnis zur Bereitstellung.
Übernimmt die Plattform die Callbacks, bestätige zuerst deren tatsächliche URLs und Vertrag.

### Nur für den integrierten Plattformassistenten: Verbindung anbieten

SC-001: Die Bitte um Verbindung ist bereits die Zustimmung. SC-002: Biete die Verbindung nur mit einem
Anwendungsschlüssel mit BI-Zugriff, fachlichen Datensätzen und ohne bestehende Verbindung an. Biete sie höchstens
einmal pro Person über alle Anwendungen an. Merke eine Ablehnung und biete danach nicht erneut an; eine direkte
Bitte bleibt möglich. Diese Erinnerung verwaltet die Plattform. Ohne zuverlässige Erinnerung keine Zusage der
Einmaligkeit und keine automatischen Angebote.

### Für beide Modi: readiness und aktuelle Rechte

Lies vor Datenanalyse und Code-Erstellung die aktuelle readiness des Inhaltsverzeichnisses. appContext=false
bedeutet ERR-002. biAccess=false bedeutet unabhängig vom Tarif das fehlende Recht \"Zugriff auf BI-Builder\"
(ERR-003). Zuerst wird dieses Recht geprüft, dann die Verfügbarkeit externer Daten: tariffAvailable=false bedeutet
ERR-001. Nur bei tariffAvailable=true bedeutet externalConfig=false \"Zugriff auf Analytik-Hub\" (ERR-003). Bei
false, unknown oder
not-applicable für tariffAvailable aus externalConfig kein bestimmtes fehlendes Recht ableiten. Unknown oder
not-applicable bei appContext/biAccess/externalConfig/tariffAvailable stoppt die Implementierung; erkläre die
ungeprüfte Pflichtvoraussetzung. Schreiben verlangt den tatsächlichen Anwendungsschlüssel und aktuelle BI-Rechte.
Ein Benutzer-Webhook darf den Text lesen, ersetzt aber nicht die Anwendung beim Schreiben.

Für Aktualisierungen lies Quellen und Tabellen über die besitzende Anwendung und fahre mit change fort. Der
integrierte Assistent nutzt discovery/OAuth/Callbacks der Plattform. Der Anwendungsentwickler stellt den HTTP-Dienst
seiner Anwendung bereit und prüft ihn anhand von connect. Fehlen Weg oder Zugang, benenne die Grenze. Ersetze den
besitzenden client_id nicht durch einen persönlichen oder Administratorschlüssel.

externalConfig ist die aktuelle Prüfung des Zugriffs auf externe Daten: Sie umfasst die Verfügbarkeit externer Daten
im Portal und das Recht Zugriff auf Analytik-Hub. Es ist weder eine connector-Einstellung noch ein Nachweis
erreichbarer Callbacks. Rechte einer noch nicht gewählten Tabellengruppe werden beim Schreiben separat geprüft.

### Optionale SQL-Lab-Verfügbarkeit

readiness.sqlLab ist bool|unknown und prüft nur das Flag SqlLabRest und die Verfügbarkeit des unterstützten
Placements für den aktuellen Benutzer. true beweist weder verwendbare OAuth-Identität noch BI-/SQL-Lab-Rechte,
Superset-Verfügbarkeit oder Abfrageerfolg. false/unknown verbietet die Registrierung externer Tabellen bei erfüllten
Pflichtvoraussetzungen nicht, erlaubt aber keinen automatischen COUNT über SQL Lab. Dann prüft die Person Lesen und
COUNT in BI nach connect. Rufe sqllab.execute nicht nur zum Erkennen eines deaktivierten Flags auf.

### Bereitstellung und Callback-Erreichbarkeit

Die Eigentümer von Anwendung und Infrastruktur erlauben die Bereitstellung. Zustimmung zur BI-Verbindung erlaubt
weder einen Dienst auf fremder Infrastruktur noch Netzwerk-/Proxy-Änderungen. Auf der genehmigten eigenen Runtime
gehört die Bereitstellung zur Aufgabe; der Dienst muss dauerhaft erreichbar bleiben. Ein temporärer Server ist keine
dauerhafte Verbindung. Prüfe vor connector.add HTTP POST an tatsächliche Callback-URLs aus dem Netz oder Container
des Portals. Zugriff vom Agententerminal, localhost oder Host-DNS beweist keinen Zugriff des Portalservers. Führe
mit erlaubter Umgebung einen Test-POST aus oder bitte den Betreiber, von dort zu prüfen. Keine unerlaubten
Netzwerk-, Proxy- oder Routing-Änderungen zur Umgehung vornehmen. Registriere erst nach dieser Prüfung.

### Testserver für eine Live-Prüfung

Wenn die Eigentümer von Anwendung und Infrastruktur Testbetrieb erlauben und die Umgebung ihn zulässt, darf ein
Test-HTTP-Server für die Live-Prüfung laufen. Benenne vorab den reinen Testzweck, die Prozesslaufzeit und fehlenden
Autostart. Keine dauerhafte Produktivverbindung behaupten. Nach dem Stoppen schlagen neue Lesezugriffe mit ERR-007
fehl, selbst wenn BI-Objekte bleiben. Fremde Testobjekte nicht ohne eigenen Auftrag entfernen.";

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_DATA_TITLE'] = 'Daten, Namen und Beschreibungen';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_DATA_1'] = '## Anwendungsdaten

Wähle selbst fachliche Datensätze, Stammdaten und Ereignisdaten. Frage die Person nicht nach Tabellenstruktur,
Feldtypen oder technischen Namen. Schließe Sitzungen, Logs, Cache, Warteschlangen, Migrationen, technische Flags und
immer leere Felder aus. Nimm eine fachliche Tabelle im Zweifel auf. Bei ausschließlich technischen Daten stoppe mit
ERR-009; es gibt keine Mindestanzahl von Datensätzen. Personenbezogene Daten nicht allein deshalb ausschließen: BI
regelt den Zugriff.

Bewahre IDs von Mitarbeitern, Aufträgen, Kontakten und weiteren Portalelementen für Verknüpfungen mit
Systemtabellen. Gib Datensätzen verständliche Namen in der Anwendungssprache (verboseName) und vollständige
Beschreibungen. Der selbst gewählte technische Tabellenname verwendet nur kleine a-z, Ziffern und _, beginnt mit
einem Kleinbuchstaben, enthält das Anwendungspräfix, ist einschließlich Präfix höchstens 30 Zeichen lang, portalweit
eindeutig und kein Systemname. Feldnamen sind eindeutig und in lateinischen Großbuchstaben. NAME ist der technische
Feldname, description enthält die vollständige Bedeutung. Diese API bietet kein separates verständliches Feldlabel;
eine Beschreibung erfüllt diese Anforderung nicht.

Beschreibe beim Datensatz die Bedeutung einer Zeile und den Zeitraum. Beschreibe bei jedem Feld die fachliche
Bedeutung, Einheiten, Währung und Skalierung, Format und Zeitzone, mögliche und endgültige Werte, die Bedeutung
leerer Werte, Quelle und Befüllung, Portalbeziehungen sowie bekannte Einschränkungen und Fallstricke.

SC-003: Sammle alle analysewirksamen Unklarheiten in einer Nachricht in den Worten der Person, ohne technische
Feld-, Tabellen- oder Typnamen. Übernimm die Antworten. Bleibt die Bedeutung unklar, schreibe Zweck nicht
festgestellt statt zu raten.

Das Anwendungspräfix ist eine selbst gewählte stabile kurze ASCII-Kennung, zum Beispiel shop; ein Tabellenname ist
shop_orders. Es ist ein Namensteil, kein API-Parameter, OAuth client_id, Token oder Geheimnis. Wähle eine im Portal
eindeutige Kennung, prüfe den Namen mit table.list und verwende sie für alle Datensätze der Anwendung. Schlüssel
gehören nicht in technische Namen.

Die Grenze von 30 Zeichen einschließlich Präfix ist eine Produktvorgabe dieses Szenarios. Die aktuelle API erlaubt
bis zu 230 Zeichen; die Namensgrenze dieses Szenarios wird dadurch nicht erweitert.';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_CONNECT_TITLE'] = 'Registrierung und Prüfung';

$MESS["BICONNECTOR_CONNECTOR_AGENT_SKILL_CONNECT_1"] = "## Mit BI verbinden

### Vertrag und Beispiele

Lies vor dem Schreiben die aktuelle Dokumentation. methods und *.fields zeigen verfügbare Methoden und oberste
Felder, nicht den vollständigen verschachtelten Vertrag. Registriere zuerst biconnector.connector.add, dann
biconnector.source.add und biconnector.table.add. Vollständige Anfragen, Antworten und Beispiele stehen hier
(englische Dokumentation):
- Überblick und Fehler: https://apidocs.bitrix24.com/api-reference/biconnector/index.html
- Connectors und vier Callbacks: https://apidocs.bitrix24.com/api-reference/biconnector/connector/index.html
- Quellen: https://apidocs.bitrix24.com/api-reference/biconnector/source/index.html
- Tabellen und Feldänderungen: https://apidocs.bitrix24.com/api-reference/biconnector/table/index.html
- B24PHPSDK-Beispiel: https://github.com/bitrix24/b24sdk-examples/tree/main/php/special/biconnector
- MCP-Server der Dokumentation zur Agentensuche: https://apidocs.bitrix24.com/ai-tools/mcp.html

Unterscheide die verschachtelten Werte: connector.settings ist eine Liste von Einstellungsdefinitionen, etwa
[{\"code\":\"tenantId\",\"name\":\"Tenant\",\"type\":\"STRING\"}], mit Typ STRING oder INT. source.settings ist ein
Werteobjekt, etwa {\"tenantId\":\"shop\"}. Ein Element von table.fields:
{\"name\":\"ID\",\"externalCode\":\"id\",\"type\":\"int\",\"description\":\"Auftrags-ID\"}
Feldtypen: int, string, double, date, datetime, money, timezone. Stimme das Format mit dem Verbraucher ab, etwa date
als YYYY-MM-DD und datetime als YYYY-MM-DD HH:mm:ss. Der Source-Callback normalisiert keine Daten und konvertiert
Zeitzonen nicht automatisch. Beschreibe Format und Zeitzone in description; der Vertrag steht in der
Connector-Dokumentation. logo ist laut Dokumentation eine Bild-URL oder base64, kein beliebiges Objekt. Ersetze
Beispiel-URLs https://app.example.test/bi/check, /tables, /describe, /data durch die URLs deines Dienstes. Nutze die
zurückgegebene connector-ID für source und die source-ID für table. Lies nach einem Verbindungsabbruch vor
Wiederholung den Zustand, um Duplikate zu vermeiden. Prüfe result.error auch bei HTTP 200 (siehe errors).

### Callback-Grundlagen

urlCheck/urlTableList/urlTableDescription/urlData verwenden HTTP POST mit Form-Encoding; connection[settingCode]
enthält die Werte von source.settings. urlTableDescription erhält den externen Tabellencode in table=<externalCode>.
urlData erhält table/select/filter/limit und mapFields, keinen JSON-Body. Die Antwort ist eine reine JSON-Matrix:
Erste Zeile sind externe Feldcodes, danach folgen Wertezeilen, etwa [[\"id\",\"amount\"],[1,125.5]]. Keine result-Hülle.
Der gewöhnliche Zeilen-Callback hat keine start/next-Paginierung; REST-Listen (page, 50 Elemente) sind davon
getrennt. Beachte select/filter/limit; genaue Formen und alle vier Antworten stehen im Connector-Vertrag.
urlCapabilities/urlAggregatedData sind für die erste Verbindung optional. Keine nicht implementierte Aggregation
versprechen.

source.add prüft die Verbindung über urlCheck; erweiterte Diagnose kann weitere Adressen aufrufen. Listen,
Beschreibungen und Daten werden bei Auswahl, Vorschau, Synchronisierung und neuen BI-Lesezugriffen angefordert.
table.add mit übergebenen fields speichert Metadaten und beweist keinen Aufruf von /tables, /describe oder /data.
Protokolliere Zeit, Pfad und HTTP-Status der Callbacks selbst, ohne Token, connection-Werte oder Dateninhalt.

### Nachweis und Abschluss

Bewahre die APP_ID der Anwendung und bestehende BI-/Tabellengruppenrechte. Bei aktivierten Tabellenrechten regeln
Gruppen die Sichtbarkeit; ohne diese Achse gelten keine Sichtbarkeitsbeschränkungen. Keinen Zugriff nur für
Ersteller/Administrator versprechen. table.get und table.list (dataset.list ist der alte Alias) bestätigen nur
Registrierung und gespeichertes Schema, keine Callback-Lesezugriffe, korrekte Datums-/Betragswerte oder
Vollständigkeit.

Bei readiness.sqlLab=true sowie gültiger Identität, Rechten und BI-Dienst kann die Anwendung
biconnector.sqllab.execute aufrufen:
{\"sql\":\"SELECT COUNT(*) AS total FROM \\\"bitrix24\\\".\\\"shop_orders\\\"\",\"limit\":1}
Rufe zuerst biconnector.table.get mit {\"id\":123} und der tatsächlichen ID der registrierten Tabelle auf. Der BI-Name
steht in result.item.name. Verwende ihn im Schema bitrix24; ersetze shop_orders im SQL-Beispiel durch diesen Namen.
Nicht aus externalCode oder der Portal-Tabellen-ID ableiten. SQL-Bezeichner in doppelte Anführungszeichen setzen und
enthaltene doppelte Anführungszeichen verdoppeln. Die Datensatzanzahl ist der COUNT-Wert in rows, nicht rowCount:
rowCount zählt SQL-Ergebniszeilen. Vergleiche BI und Anwendung auf demselben Datenstand mit gleichen Filtern.
readiness.sqlLab zeigt nur Flag und Placement, keine Garantie für Identität, Rechte, Superset oder Abfrageerfolg.
Bei ACCESS_DENIED ohne Grund weder Recht noch Tarif erraten oder die Verweigerung umgehen. Bestätige nur
Registrierung/Schema: Daten und COUNT in BI sind noch ungeprüft. Die Person muss sie in BI prüfen oder die Anwendung
nach Erteilung des SQL-Lab-Zugriffs. COUNT bleibt Abschlussbedingung; Vorschau und Seitengröße ersetzen ihn nicht.
Eine Abweichung ist ERR-006. Erst nach tatsächlicher Prüfung nenne verfügbare Datensätze und Datensatzanzahlen.
Zugriff wird in BI geregelt; für eine Abteilung ist eine Tabellengruppe nötig. Weitere manuelle Schritte stehen
unten unter Nach der externen Tabelle. Keine Berichte bauen.

### Klarstellungen zur aktuellen API

JSON-Objekte der Dokumentation können Wertestrukturen statt des HTTP-Transports darstellen. Die vier gewöhnlichen
Callbacks empfangen POST mit Form-Encoding; connection[code] enthält Einstellungen, urlTableDescription empfängt
table, nicht name. Stelle wegen eines schematischen Dokumentationsbeispiels nicht auf einen JSON-Body um.
Einstellungstypen sind case-sensitive: Die aktuelle API unterstützt STRING und INT, auch wenn eine Seite nur STRING
nennt. table.add unterstützt aktuell fields.verboseName für einen lesbaren Tabellennamen und description jedes
Elements von fields.fields. Prüfe oberste Felder über das aktuelle *.fields; die Dokumentation kann älter sein. Bei
aktivierten Tabellenrechten nutzt ein fehlendes tableGroupIds die Gruppe \"Externe Quellen\" und verlangt dafür
Zugriff; ein leeres [] wird abgelehnt. Explizite Gruppen brauchen tatsächliche positive IDs und Bearbeitungsrechte
für jede Gruppe. Keine IDs erfinden und keinen Rechte-Bypass durch Weglassen des Parameters versprechen.";

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_CHANGE_TITLE'] = 'Anwendung und Datenumfang ändern';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_CHANGE_1'] = '## Aktualisieren

SC-004: Aktualisiere nach einer Modelländerung im selben Gespräch Umfang und Beschreibungen im BI über dieselbe
Anwendung (gleicher client_id / APP_ID), mit aktuellen Benutzer- und Gruppenrechten. Für die Synchronisierung des
Eigentümers ist keine zusätzliche Zustimmung nötig. Ergänze Tabellen und Felder; aktualisiere Beschreibungen über
biconnector.table.update für Datensatz-Metadaten und biconnector.table.fields.update für Felder. Fehlendes
description bewahrt den Wert; eine leere Zeichenfolge löscht ihn. verboseName benennt den Datensatz;
Feldbeschreibung ersetzt kein eigenes Feldlabel.

Entfallen Felder oder Tabellen, warne vor Auswirkungen auf Berichte und entferne diese Elemente. Nenne Berichte,
wenn sie sichtbar sind. Bei Bedeutungsänderung aktualisiere die Beschreibung und erkläre, dass alte und neue Zahlen
nicht vergleichbar sind. Prüfe das Ergebnis und melde die Änderung kurz.

SC-005: Verwendet ein Mitautor den Schlüssel einer anderen Anwendung oder verweigern aktuelle BI-Rechte die
Änderung, behalte die Anwendungsänderung, ändere aber BI nicht (ERR-010). Warne, dass Berichte diese Daten und bis
zur Aktualisierung durch den Eigentümer das alte Schema verwenden. Zustimmung des Mitautors überträgt keine APP_ID.
Verbindungsautor meint die besitzende Anwendung, nicht CREATED_BY_ID einer Person. Erfinde keinen Autorennamen und
keine Umgehung per Administratorschlüssel.

SC-006: Füge angeforderte Daten sofort nach den Regeln von data hinzu. Warne vor dem angeforderten Entfernen vor
betroffenen Berichten und warte auf Bestätigung. Entferne erst danach und prüfe das Ergebnis. Eine teilweise
Synchronisierung ist kein Gesamterfolg.

### Exakter Aufruf zum Ändern von Feldern

biconnector.table.update ändert nur Datensatz-Metadaten, etwa {"id":123,"fields":{"verboseName":"Orders",
"description":"One row per order"}}. Übermittle Tabellenfelder nicht über table.update.
Für Feldstruktur und Beschreibungen verwende nur biconnector.table.fields.update. Anfrage:
```json
{"id":123,"add":[{"name":"AMOUNT","externalCode":"amount","type":"double","description":"Amount"}],
 "update":[{"id":456,"visible":true,"description":"Updated amount"}],"delete":[789]}
```
add/update/delete sind Arrays auf oberster Ebene, ohne fields-Hülle. Lies zuerst Datensatz- und Feld-IDs über
table.get; 123/456/789 sind Beispiele, keine tatsächlichen IDs. add verlangt name/externalCode/type; update verlangt
id und mindestens visible oder description; delete enthält numerische IDs. externalCode ersetzt keine Feld-ID.
Erfolg bedeutet result=true ohne result.error. biconnector.dataset.fields.update ist der veraltete Alias derselben
Methode. Auch wenn ein table.update-Fehler ihn empfiehlt, verwende das kanonische table.fields.update.';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_LIFECYCLE_TITLE'] = 'Deaktivieren, aktivieren und entfernen';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_LIFECYCLE_1'] = '## Lebenszyklus

SC-007: Deaktiviere oder aktiviere die Übertragung auf Bitte sofort mit biconnector.source.update und fields.active
als JSON false oder true. Zeichenfolgen (auch Form-Encoding), Zahlen und null sind nicht unterstützt. Sende nur
active: Der active-only-Weg ruft keinen unerreichbaren Callback auf und ersetzt weder settings noch Titel oder
Beschreibung. Prüfe den gespeicherten Zustand mit source.get. Tabellen, Berichte, Einstellungen und Beschreibungen
bleiben erhalten. Deaktivieren widerruft den Anwendungsschlüssel nicht und löscht keine Daten. Neue Lesezugriffe
verweigern die deaktivierte Quelle; Berichtscache beweist keine erfolgreiche neue Abfrage. Wiederaktivieren allein
beweist keine Erreichbarkeit: Prüfe einen neuen Lesezugriff. Versprich die Darstellung eines aktuellen Berichts nur
nach Prüfung.

SC-008: Deaktivieren bedeutet nicht löschen. Warne bei Aus BI entfernen zuerst vor betroffenen Berichten und hole
Bestätigung ein. Lösche Anwendungstabellen und dann source. Behalte einen gemeinsamen connector, solange er sources
hat. Prüfe jede Löschung und melde verbleibende Elemente bei Teilergebnissen.

Das Löschen der Anwendung selbst ist die externe Grenze ERR-008. Plattform-Lifecycle und Kennzeichnung verwaister
Datensätze benötigen eigene Integration; diese Methode implementiert sie nicht. Warne, dass Berichte ihre Quelle
verlieren. Versprich weder automatische Kennzeichnung noch stilles Löschen von Datensätzen.

Sagt die Dokumentation, active der Quelle sei über REST nicht änderbar, ist dies für diese Implementierung veraltet:
biconnector.source.update speichert fields.active als JSON-Boolean true/false, nicht als Zeichenfolge oder Zahl.';

$MESS['BICONNECTOR_CONNECTOR_AGENT_SKILL_ERRORS_TITLE'] = 'Ablehnungen und unbekannte Ergebnisse';

$MESS["BICONNECTOR_CONNECTOR_AGENT_SKILL_CONNECT_2"] = "### Ergebnisgrenze

Eine externe REST-Tabelle mit Metadaten ist kein BI-Datensatz für Berichte. biconnector.table.add registriert eine
externe Tabelle und Metadaten, keinen Superset-Datensatz, Bericht oder Dashboard. Die Portal-Tabellen-ID ist keine
Superset-Datensatz-ID. Übertrage dies nicht auf das anders arbeitende legacy dataset.add. Ist SQL Lab nicht
verfügbar (sqlLab=false/unknown), bitte die Person, die Tabelle in BI zu öffnen, und prüfe dein /data-Log. Der
Aufruf beweist Lesen, keine Vollständigkeit. Die Person führt separat COUNT auf demselben Datenstand mit gleichen
Filtern aus und vergleicht mit der Anwendung. Ohne bestätigtes Lesen und COUNT ist die Verbindung nicht vollständig
geprüft.

### filter und mapFields beim gewöhnlichen Zeilen-Callback

Dieses JSON zeigt den Baum vor dem Form-Encoding, keinen JSON-Body auf dem Transport:
{\"filter\":{
 \">=ORDER_DATE\":\"<Datum in Portalkultur>\",\"<ORDER_DATE\":\"<Datum des Folgetags>\",
 \"0\":{\"LOGIC\":\"OR\",\"0\":{\"=STATUS\":[\"NEW\",\"DONE\"]}}}}
filter enthält oben direkte Bedingungen mit Zeichenfolgenschlüsseln (dateRange/rawInfo.FILTER) und Gruppen mit
numerischen Schlüsseln. Alle Einträge oben werden mit AND verbunden; innerhalb der gezeigten Gruppe gilt LOGIC=OR. =
bedeutet Gleichheit oder IN bei Listen, % enthält, >< zwischen, > >= < <= sind Vergleiche; Präfix ! schließt eine
Bedingung aus. Filterschlüssel und select nutzen registrierte BI-Feldnamen.
mapFields bildet externalCode→BI-Name ab, etwa
{\"status\":\"STATUS\",\"amount\":\"AMOUNT\"}; nutze die umgekehrte Zuordnung für Anwendungsfelder.
Datumsfilter verwenden die Portalkultur, nicht zwingend ISO. dateRange sendet normalerweise >= Untergrenze und <
Folgetag der Obergrenze; bei MAX_END_DATE lautet die obere Bedingung <= Ende dieses Tages. Verwechsle
Filterdatumswerte nicht mit dem Format der Datenwerte des Callbacks. NULL hat eine Legacy-Transportgrenze: PHP false
bei =FIELD wird zur Form-Zeichenfolge \"0\", ununterscheidbar von skalarem Gleichheitstest auf \"0\". Kein universelles
NULL-Prädikat oder IS_NULL/JSON null auf dem Transport erfinden. Unbekannte Operatoren, mehrdeutiges NULL und nicht
unterstützte Filter explizit ablehnen; keine erfolgreichen ungefilterten Zeilen als Ersatz zurückgeben. Diese
Anleitung führt keinen neuen NULL-Vertrag ein.

### limit=0 bedeutet vollständiges Lesen

Im Form-Body von urlData kommt limit als Zeichenfolge. \"0\" oder fehlendes limit bedeutet alle passenden Zeilen, ohne
Zeilenbegrenzung. Ein positives limit bedeutet höchstens so viele Zeilen nach Filterung. Interpretiere \"0\" nicht als
leere Seite. Beachte select/filter/mapFields. Beispiel für vollständiges Lesen mit gewähltem ID-Feld vor dem
Form-Encoding:
{\"table\":\"orders\",\"limit\":\"0\",\"select\":[\"ID\"],\"filter\":[],\"mapFields\":{\"id\":\"ID\"}}
Dies zeigt vollständiges Lesen des gewählten Feldes ID, keinen festen Body: BI kann eigene select/filter/mapFields
senden.

Diese Implementierung speichert description von Feldern über table.add und table.fields.update. Eine Aussage, die
Beschreibung sei immer leer und über REST nicht verfügbar, ist für diesen Code veraltet.

### Frische Prüfung nach einer Callback-Korrektur

Prüfe nach Callback-Änderungen sowohl die SQL-Antwort als auch einen neuen /data-Aufruf im sicheren Anwendungslog.
Prüfe anschließend Zeilenzahlen, Typen, bekannte Summen und Daten auf demselben Datenstand. SQL-Wiederholung ohne
neuen /data-Aufruf beweist kein frisches Lesen. Halte die Beobachtung fest, ohne unerforscht Cache als Ursache zu
behaupten. Diese Anleitung legt weder Cache-Laufzeit noch Reset-API fest; erfinde keine Wartezeit oder
Reset-Operation. Tatsächlicher Callback und richtiges Ergebnis müssen bestätigt sein; Vorschau und Seitenzeilen
ersetzen das nicht.

### Nach der externen Tabelle

Die nächsten Schritte übernimmt die Person in der BI-Oberfläche: aus der externen Tabelle einen Datensatz erstellen,
bei Bedarf mit Portaldaten verknüpfen und danach einen Bericht bauen. Dieser Skill erstellt keine
Superset-Datensätze, Berichte oder Dashboards. Tabellenregistrierung und erfolgreiche SQL-Prüfung erzeugen diese
Objekte nicht von selbst.

money wird akzeptiert und in BI als double abgebildet: Sende einen Zahlenwert und beschreibe Währung und Einheit in
description. timezone wird als string abgebildet und konvertiert selbst keine Datumswerte. Ein SQL-Ergebnis mit
ISO-Trennzeichen T beweist keine Zeitverschiebung. Beschreibe die Datenzeitzone in description und prüfe bekannte
Datums-/Zeitwerte und Periodengrenzen auf demselben Stand. Keine automatische Zeitzonenkonvertierung versprechen.

Eine zusätzliche Prüfung mit COUNT(\"ID\") ist nur dann COUNT(*) gleichwertig, wenn ID in jeder Zeile garantiert nicht
NULL ist und dies in den Quelldaten geprüft wurde. COUNT(nullable_field) überspringt NULL und beweist keine
Zeilenzahl. Verdecke keine Abweichung mit einer anderen Formel: Prüfe frischen Callback und Werte, behebe die
Ursache oder melde ERR-006. Die erste SQL-Prüfung nutzt dasselbe gültige OAuth, Pflicht-readiness und table.get.
sqlLab=true ersetzt keine Prüfung innerhalb execute; es gibt hier keinen separaten Vorabaufruf, der SQL-Erfolg vor
execute garantiert.";
$MESS["BICONNECTOR_CONNECTOR_AGENT_SKILL_ERRORS_1"] = "## Fehler SC-009

ERR-001: bekannte Lizenzbeschränkung. Erkläre, dass BI ab dem Tarif Standard verfügbar ist, und verlinke
https://www.bitrix24.de/prices/. Leite aus readiness keinen tatsächlichen Portaltarif ab. ERR-002: kein
Anwendungskontext oder kein BI-Scope des Schlüssels. Erstelle nichts. Erkläre den erforderlichen Anwendungsschlüssel
mit BI-Zugriff, erstellt über Schlüssel erstellen in BI Analytics oder Schlüssel und Zugriffe. Ein persönlicher
Webhook liefert keine APP_ID zum Schreiben. ERR-003: ein bekanntes BI-Recht fehlt; die Ableitung aus
externalConfig verlangt tariffAvailable=true. Nenne genau das fehlende Recht aus start. Ein
Portaladministrator vergibt es. Erstelle nichts.
ERR-004: bekannte Ablehnung bei Registrierung, Validierung oder Tabellengruppe. Erkläre die sichere Ursache in
Anwendungsbegriffen. Korrigiere behebbare Namenskonflikte und wiederhole. Readiness prüft keine noch ungewählten
Gruppen. ERR-005: unbekannter Fehler oder Verbindungsabbruch. Ergebnis unbekannt: Prüfe vor Wiederholung den
tatsächlichen BI-Zustand. Ohne Prüfung weder Erfolg noch Misserfolg behaupten. ERR-006: Sichtbarkeit, Typen oder
COUNT(*) stimmen nicht überein. Sage nicht fertig; erkläre und behebe die Abweichung oder benenne die Grenze.
ERR-007: Anwendung beim neuen Berichtszugriff nicht erreichbar. Mache daraus keinen erfolgreichen leeren Datensatz.
Prüfe und melde Quelle nicht verfügbar. ERR-008: Anwendung gelöscht. Warne vor Quellenverlust der Berichte und dem
externen Vertrag zur Kennzeichnung verwaister Datensätze. Versprich keine ungeprüfte Automatik. ERR-009: nur
technische Daten. Verbinde keine leeren Inhalte; erkläre, dass fachliche Datensätze für Berichte fehlen. ERR-010:
andere APP_ID oder unzureichende aktuelle BI-Rechte. Behalte Anwendungsänderungen, ändere BI nicht. Aktualisierung
erfolgt über die besitzende Anwendung mit gültigen Rechten. ERR-011: Plattform bestätigt ausdrücklich deaktivierte
Anwendungsverbindungen im Portal. Erstelle nichts; erkläre die Grenze und Hilfe durch den Administrator.
ACCESS_DENIED allein beweist kein ERR-011.

Bei aktiviertem ConnectorAgentSkill nennt ACCESS_DENIED der Methoden connector, source und table die Ursache
in error_description nach \"Access denied.\".
Nicht verfügbare externe Datenquellen im Portal bedeuten ERR-001, wie tariffAvailable=false. Fehlt das Recht
\"Zugriff auf BI-Builder\" oder \"Zugriff auf Analytik-Hub\", gilt ERR-003 mit diesem Recht. Ein Webhook-Aufruf bedeutet
ERR-002. Kein Recht für die Tabellengruppe bedeutet ERR-004. Eine Ablehnung ohne Ursache nicht als
Lizenzbeschränkung oder bestimmtes fehlendes Recht deuten.

Unknown und not-applicable bei appContext/biAccess/externalConfig/tariffAvailable erfordern Prüfung und stoppen die
Implementierung. sqlLab=false/unknown beschränkt nur die SQL-Prüfung, nicht die Registrierung. Eine Momentaufnahme
vor der Operation beweist keine Ursache eines späteren ACCESS_DENIED: nimm sie aus error_description. Keine internen
Ausnahmen oder Callback-Antworten veröffentlichen. Bei Teilergebnis melde erledigte und verbleibende Schritte; kein
pauschales fertig.

### REST-Fehler erkennen

Prüfe nach jedem Aufruf den HTTP-Status, error/error_description auf oberster Ebene und das verschachtelte
result.error. HTTP 200 bedeutet keinen Erfolg: Validierungs- und Geschäftsfehler können so antworten:
{\"result\":{\"error\":{\"error\":\"CODE\",\"error_description\":\"Message\"}}}
Werte id, item oder true erst als Erfolg, wenn beide Fehlerformen ausgeschlossen sind. Ein Netzwerkfehler nach dem
Schreiben lässt den Ausgang offen: Lies vor Wiederholung den tatsächlichen Zustand.

biconnector.sqllab.execute hat eigene Zugriffsprüfungen und das Flag SqlLabRest. Sein ACCESS_DENIED nennt nach
Vertrag keinen Grund; Erklärungen der connector/source/table-Methoden gelten hier nicht. Daraus kein ERR-001/003/011
ableiten, keine Flags aktivieren und nicht über Builder umgehen. Weitere Prüfung siehe connect.

### HTTP 429 RATE_LIMIT_EXCEEDED

sqllab.execute verwendet feste 60-Sekunden-Fenster: bis zu 10 Anfragen pro Benutzer, 20 pro Anwendung und 30 pro
Portal je Fenster. SQL nacheinander ausführen: Ein Benutzer darf eine Anfrage gleichzeitig ausführen; portalweit
sind es 3 und je Anwendung 2. Andere Aufrufe von biconnector.sqllab.execute desselben Benutzers, derselben Anwendung
oder desselben Portals können diese Kontingente mitnutzen. Beim direkten Aufruf steht RATE_LIMIT_EXCEEDED bei HTTP
429 auf oberster Ebene. Bei batch kann die äußere Antwort HTTP 200 sein; der Befehlsfehler steht in
result.result_error[commandName]. Batch umgeht das Limit nicht. Beachte Retry-After, falls vorhanden; der Header ist
nicht garantiert. Ohne ihn warte 60 Sekunden und wiederhole denselben read-only SELECT. Keine Dauerschleife,
Neuregistrierung oder Änderung von Schlüsseln, Rollen, Flags oder Kontingenten zum Wiederholen.";

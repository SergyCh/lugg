<?php

$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_BATCH_1'] = '## Layout: Operationspaket

Ein Paket ist eine Liste von Operationen, die der Reihe nach und als Ganzes angewendet werden: entweder alle oder keine. Jede weitere Operation sieht das Ergebnis der vorherigen.

Parameter von `apply_dashboard_layout` und `biconnector.builder.dashboard.layout.apply`:
- `dashboardId` – Ganzzahl ab 1, erforderlich.
- `operations` – Liste von 1 bis 50 Operationen, erforderlich.
- `version` – Version aus dem Lesen. Erforderlich ohne `dryRun`.
- `dryRun` – `true` sagt das Ergebnis voraus und schreibt nichts. Standardmäßig `false`.

### Vorgehen

1. Lesen Sie das Layout und merken Sie sich `version`.
2. Stellen Sie das Paket aus Operationen anhand der Leseantwort zusammen. Nehmen Sie IDs nur aus der Antwort.
3. Rufen Sie das Paket mit `dryRun: true` auf. Die Antwort ist das resultierende Layout, `summary` und die vorhergesagte `version`. Der Bericht und seine Version ändern sich nicht.
4. Zeigen Sie dem Benutzer ein verständliches Fazit: welcher Bericht, Reihenfolge der Abschnitte und Diagramme vorher und nachher, relative Größen. Technische Hinweise zeigen Sie nur bei einem Fehler, einem Risiko oder auf Wunsch.
5. Holen Sie eine Bestätigung des Pakets ein, wenn das Layout nicht zu einem bereits bestätigten Paket gehörte.
6. Rufen Sie dasselbe Paket ohne `dryRun` und mit `version` aus Schritt 1 auf. Geschrieben wird sofort, ohne zweiten Schritt.
7. Prüfen Sie die Antwort: `changed: true`, `baseVersion` entspricht der gelesenen Version. `version` der Antwort ist die Version nach dem Schreiben.
8. Lesen Sie das Layout erneut: Es entspricht der Antwort des Pakets.

Die Antwort des Pakets hat dieselben Felder wie das Lesen und zusätzlich `dryRun`, `changed`, `baseVersion`, `summary` – `lines`, Zeilen der Zusammenfassung auf Englisch, und `changes`, Anzahl der Änderungen.

### Adresse eines Diagramms

Eine Operation findet ein Diagramm über `componentId` oder `chartId` – eines von beiden. Das Bezugsdiagramm ist `referenceComponentId` oder `referenceChartId`. Bei `swap_charts` sind es `firstComponentId` oder `firstChartId` und `secondComponentId` oder `secondChartId`. Eine Überschrift ist `componentId` oder `currentText`: Der Text wird ohne Berücksichtigung der Groß- und Kleinschreibung verglichen. Ein überzähliger Schlüssel in einer Operation führt zur Ablehnung.

### Operationen

| Operation | Erforderlich | Optional |
|---|---|---|
| `add_chart_to_new_row` | `chartId`, `title` | `width` (12), `height` (50), `parentId` (GRID bei ROOT→GRID; erster TAB in `TABS.children` bei ROOT→TABS), `index` (am Ende) |
| `move_chart_before`, `move_chart_after` | Diagramm, Bezugsdiagramm | – |
| `move_chart_to_row` | Diagramm, `rowId` | `index` (am Ende) |
| `move_chart_to_new_row` | Diagramm | `parentId` (GRID bei ROOT→GRID; erster TAB in `TABS.children` bei ROOT→TABS), `index` |
| `move_chart_to_tab` | Diagramm, `tabId` | `rowId` (sonst neue Zeile), `index` |
| `swap_charts` | zwei Diagramme | – |
| `resize_chart` | Diagramm, `width` und/oder `height` | – |
| `rename_chart_title` | Diagramm, `title` | – |
| `add_header_before_chart` | Bezugsdiagramm, `text` | `headerSize` (`MEDIUM_HEADER`) |
| `upsert_header_before_chart` | Bezugsdiagramm, `text` | `headerSize` (`MEDIUM_HEADER`) |
| `update_header` | Überschrift, `text` und/oder `headerSize` | – |
| `delete_header` | Überschrift | – |
| `delete_empty_rows` | – | – |
| `repair_parent_paths` | – | – |

- `add_chart_to_new_row` fügt ein Diagramm in einer neuen Zeile in den Bericht ein; `title` ist die Beschriftung der Karte. Das Diagramm muss existieren und für den Benutzer verfügbar sein, darf noch nicht im Bericht stehen, und der Bericht muss einen Filter `time_range` haben. Ein Paket darf höchstens 10 solcher Operationen enthalten. Filter, die auf alle Diagramme des Berichts wirkten, wirken auch auf das neue Diagramm.
- `move_chart_before` und `move_chart_after` setzen ein Diagramm in die Zeile des Bezugsdiagramms neben dieses. Eine Zeile, die nach dem Verschieben leer ist, wird automatisch entfernt. `delete_empty_rows` entfernt leere Zeilen, die bereits im Bericht waren.
- `rename_chart_title` ändert nur die Beschriftung der Karte in diesem Bericht. Den Namen des Diagramms selbst ändert `update_chart_metadata` (Abschnitt `skill-charts`).
- `add_header_before_chart` fügt vor der Zeile eines Diagramms eine Abschnittsüberschrift ein. `upsert_header_before_chart` sucht im ganzen Bericht einen HEADER nach dem vollständigen Text ohne Beachtung der Groß- und Kleinschreibung und verschiebt ihn vor die Diagrammzeile; ohne Treffer wird einer erstellt, mehrere Treffer führen zu `ambiguous_header`. Ohne `headerSize` wird auch bei einer vorhandenen Überschrift `MEDIUM_HEADER` gesetzt. Größe der Überschrift: `SMALL_HEADER`, `MEDIUM_HEADER` oder `LARGE_HEADER`.
- `swap_charts` vertauscht zwei Diagramme.

Tabs und Zeilen erstellen die Operationen nicht, außer einer neuen Zeile. Einen neuen Tab fügt das Paket nicht hinzu: Wird einer gebraucht, sagen Sie dem Benutzer, dass er ihn im BI-Builder hinzufügt.';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_BATCH_2'] = '## Layout: Regeln für das Paket

### Größen

- Die Breite aus dem Paket liegt zwischen 1 und 12, die Höhe zwischen 10 und 200. Geprüft werden die Werte, die das Paket gesetzt hat, am Ende des Pakets.
- Die Summe der Kartenbreiten einer Zeile beträgt höchstens 12, wenn das Paket sie erhöht hat. Andernfalls nennt die Ablehnung die letzte Operation, die die Summe erhöht hat.
- Ziehen Sie ein einzelnes Diagramm auf die ganze Breite: `width` 12. Zwei Diagramme in einer Zeile je 6, drei je 4 oder in einem sinnvollen Verhältnis, aber zusammen 12.
- Um ein Diagramm in eine volle Zeile zu setzen, verringern Sie im selben Paket die Breite der Nachbarn mit `resize_chart`. Größen und Summe der Breiten werden nach dem Ergebnis des Pakets geprüft.

### Vollständiges Schema des Berichts

Für ein neues Layout eines Berichts stellen Sie ein einziges Paket zusammen: Führen Sie alle Diagramme auf, geben Sie jedem eine positive Höhe und füllen Sie in jeder Zeile genau 12 Spalten. Typische Reihenfolge im Paket:
1. Verschieben der Diagramme in die richtigen Zeilen und die richtige Reihenfolge;
2. Abschnittsüberschriften mit `add_header_before_chart` vor dem ersten Diagramm jedes Abschnitts;
3. `resize_chart` für Breite und Höhe;
4. `delete_empty_rows` am Ende.

Füllen Sie einen neuen leeren Bericht zuerst mit `set_dashboard_content` mit Diagrammen und Filtern und verfeinern Sie danach das Layout mit einem Paket. In einen Bericht mit fertigem Layout fügen Sie ein neues Diagramm mit `add_chart_to_new_row` ein: Ein erneuter Aufruf von `set_dashboard_content` ersetzt das ganze Layout, und Überschriften und Tabs gehen verloren.

### Version

`version` ist ein Fingerabdruck der kanonischen Projektion des Layouts und der Filterbereiche aus `start`. Sie ändert sich mit dieser Projektion; das Schreiben anderer Felder oder die Rückkehr zu einer früheren Projektion garantiert keine neue Version.
- Schreiben ohne `dryRun` erfordert `version`. Hat der Bericht bereits eine andere Version, wird das Paket nicht angewendet: Ablehnung `VERSION_CONFLICT`.
- Ein Paket, das nichts ändert, führt zur Ablehnung `INVALID_ARGUMENT` mit dem Grund `no_changes`. Das bedeutet, dass das Layout bereits wie gewünscht ist: Lesen Sie es und machen Sie weiter.
- Die Version erkennt nur Änderungen, die vor dem Lesen des Berichts durch das Paket vorgenommen wurden. Eine Bearbeitung in der Oberfläche des BI-Builders, die während des Schreibens erfolgt, überschreibt das Paket. Arbeitet der Benutzer gleichzeitig mit dem Bericht, vereinbaren Sie eine Pause.

### Beispiel

Eine Kennzahl über die ganze Breite an den Anfang des Berichts setzen und den Abschnitt beschriften:

```json
{
  "dashboardId": 15,
  "version": "<version aus dem Lesen>",
  "operations": [
    {"operation": "move_chart_to_new_row", "chartId": 42, "index": 0},
    {"operation": "resize_chart", "chartId": 42, "width": 12, "height": 30},
    {"operation": "add_header_before_chart", "referenceChartId": 42, "text": "Wichtigste Kennzahlen"},
    {"operation": "delete_empty_rows"}
  ]
}
```

Die IDs im Beispiel sind Platzhalter: Nehmen Sie sie aus der Leseantwort.

### Zusammenfassung für den Benutzer

Geben Sie die `summary` des Pakets nicht Zeile für Zeile an den Benutzer weiter. Beschreiben Sie das Ergebnis in Worten: welche Abschnitte, welche Diagramme in welcher Reihenfolge und mit welcher Breite.';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_BATCH_TITLE'] = 'Layout: Operationspaket';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_READ_1'] = '## Layout: Bericht lesen

Das Layout legt fest, wo die Diagramme des Berichts stehen: Tabs, Zeilen, Reihenfolge, Breite und Höhe der Karten, Abschnittsüberschriften. Der Agent ändert das Layout mit einem Paket von Operationen, nicht durch Bearbeiten des Berichts nach Koordinaten. Abschnitte zum Layout:
- `layout-read` – Lesen und Prüfen des Layouts, dieser Abschnitt;
- `layout-batch` – Operationspaket, `dryRun` und Version;
- `layout-refusals` – Ablehnungen und wie Sie damit umgehen.

Aufrufe:
- MCP: `get_dashboard_layout` – Lesen, `apply_dashboard_layout` – Operationspaket. Beide im Set `bi_dashboards`.
- REST: `biconnector.builder.dashboard.layout.get` – Lesen, `biconnector.builder.dashboard.layout.apply` – Operationspaket.

Beide Zugänge nehmen dieselben Argumente an und liefern dieselbe Antwort. Gleicher Bericht, gleiche Version und gleiches Paket ergeben dasselbe Ergebnis oder dieselbe Ablehnung.

### Lesen

Der Parameter ist `dashboardId`, die ID des Berichts aus `list_dashboards` oder `create_dashboard`. Lesen ändert nichts und funktioniert auch für einen veröffentlichten Bericht.

Antwort:
- `id` – der Bericht;
- `published` – ob der Bericht veröffentlicht ist; das Layout lässt sich nur in einen Entwurf schreiben;
- `version` – Version des Layouts, nötig zum Schreiben;
- `layout.charts` – Diagramme: `componentId`, `chartId`, `title`, `width`, `height`, `parentId`, `index`, `tabPath`;
- `layout.rows` – Zeilen: `componentId`, `parentId`, `index`;
- `layout.tabs` – Tabs: `componentId`, `title`, `parentId`;
- `layout.headers` – Abschnittsüberschriften: `componentId`, `text`, `headerSize`, `parentId`;
- `layout.others` – übrige Elemente – Spalten, Texte, Trennlinien: `componentId`, `type`, `parentId`, `width`;
- `warnings` – Hinweise zum Layout: `code` und `componentId`.

`componentId` ist die ID der Karte im Layout. `chartId` ist die ID des Diagramms aus `list_charts`. Operationen akzeptieren beide. `title` eines Diagramms ist die Beschriftung der Karte in diesem Bericht. `index` ist die Position unter den Geschwisterelementen im übergeordneten Element, ab null. `tabPath` sind die Tabs, in denen das Diagramm steht. Die Wurzel des Berichtsrasters ist `GRID_ID`.

Die Breite wird in Rasterspalten von 1 bis 12 angegeben: Eine Zeile hat 12 Spalten. Die Höhe in relativen Einheiten von 10 bis 200.

### Hinweise

`warnings` verhindern das Lesen des Berichts nicht. Einen Teil der Hinweise beheben Dienstoperationen des Pakets:
- `empty_row` – leere Zeile; behebt `delete_empty_rows`;
- `parent_path` – der Pfad der übergeordneten Elemente einer Karte passt nicht zur Struktur; behebt `repair_parent_paths`;
- `empty_header` – Überschrift ohne Text; korrigieren Sie sie mit `update_header` oder löschen Sie sie mit `delete_header`.

Strukturelle Verstöße verhindern das Schreiben: keine Wurzel, ein Zyklus, Wiederholungen oder unbekannte Elemente in der Struktur, eine unerreichbare Karte, ein Diagramm ohne `chartId`. Einen solchen Bericht repariert der Agent nicht. Sagen Sie dem Benutzer, dass das Layout des Berichts im BI-Builder korrigiert werden muss, und arbeiten Sie mit den Daten weiter.

### Lesereihenfolge des Berichts

Ein gutes Layout führt den Benutzer vom Signal zur Ursache und zur Aktion:
1. Kennzahlen `big_number` – erste Zeile;
2. Überblick – die wichtigsten Vergleichsdiagramme;
3. Entwicklung – Diagramme im Zeitverlauf;
4. Details – Tabelle über die ganze Breite der Zeile.

Prüfen Sie anhand der Leseantwort:
- Die Diagramme stehen in den abgestimmten Abschnitten, auf den richtigen Tabs und in der richtigen Reihenfolge.
- Es gibt keine leeren Zeilen und keine leeren Überschriften.
- Ein einzelnes Diagramm in einer Zeile nimmt die ganze Breite ein, und die Diagramme einer Zeile füllen sie aus.
- Diagramme einer Zeile haben dieselbe Höhe, wenn sie inhaltlich zusammengehören.
- Diagramme mit langen Beschriftungen und Tabellen sind breit genug.
- Eine Kopie eines Diagramms für den paarweisen Vergleich steht neben dem Original, wenn der Benutzer einen Vergleich wünscht.

Wie der Bericht auf dem Bildschirm aussieht – abgeschnittene Beschriftungen und Überlagerungen –, zeigt die Antwort nicht. Bitten Sie den Benutzer, sich den Bericht nach dem Schreiben anzusehen.';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_READ_TITLE'] = 'Layout: Bericht lesen';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_REFUSALS_1'] = '## Layout: Ablehnungen

In MCP kommt eine Ablehnung als Fehler mit dem Text des Grunds. In REST als `error` mit `code`, `message` und `data`. Ein abgelehntes Paket schreibt nichts.

### Fehler einer Operation

Eine fehlerhafte Operation lehnt das ganze Paket ab. REST: `INVALID_ARGUMENT`, in `data` stehen der `index` der Operation ab null, ihre `operation` und `reason`. MCP: Text wie `operations[2] move_chart_to_row: chart_not_found.`.

Gründe in `reason`:
- `unknown_operation`, `unknown_key`, `required_field`, `invalid_field`, `invalid_address` – falsche Form der Operation: Name, überzähliger oder fehlender Schlüssel, Typ oder Länge eines Werts. Korrigieren Sie die Operation anhand der Tabelle im Abschnitt `layout-batch`.
- `chart_not_found`, `header_not_found`, `node_not_found`, `parent_not_found` – kein Diagramm, keine Überschrift, kein Element oder kein übergeordnetes Element mit dieser ID. Lesen Sie das Layout erneut und nehmen Sie die ID aus der Antwort.
- `ambiguous_header` – über `currentText` wurden mehrere Überschriften gefunden. Adressieren Sie die Überschrift über `componentId`.
- `same_chart` – die Operation verweist zweimal auf dasselbe Diagramm.
- `chart_already_in_layout` – das Diagramm steht bereits im Bericht. Verschieben Sie es, statt es hinzuzufügen.
- `chart_not_accessible` – das Diagramm existiert nicht oder der Benutzer kann es nicht öffnen.
- `no_time_range` – der Bericht hat keinen Filter `time_range`. Fügen Sie ihn zuerst mit `set_dashboard_content` hinzu.
- `chart_not_in_row`, `row_not_in_tab`, `invalid_parent` – unzulässige Position: zum Beispiel eine Überschrift zu einem Diagramm, das nicht in einer Zeile steht, oder eine Zeile im falschen Tab.
- `width`, `height` – Größe außerhalb der Grenzen. `row_overflow` – die Summe der Breiten einer Zeile ist größer als 12. Verringern Sie die Breite der Nachbarn im selben Paket.
- `broken_layout` – die Operation hat die Struktur des Layouts verletzt.
- `layout_limit` – das Layout hat das Limit für Anzahl der Elemente oder Tiefe überschritten.
- `version_required` – `version` fehlt beim Schreiben ohne `dryRun`.
- `no_changes` – das Paket ändert nichts.

### Versionskonflikt

`VERSION_CONFLICT`: Der Bericht hat sich nach Ihrem Lesen geändert. In `data` stehen `reason` und `version`.
- `stale` – die Version ist veraltet, `version` ist die aktuelle Version des Berichts.
- `busy` – ein anderer Aufruf schreibt den Bericht gerade.

Lesen Sie das Layout erneut, vergleichen Sie es mit dem, was Sie gesehen haben, und stellen Sie das Paket anhand der frischen Antwort neu zusammen. Senden Sie das bisherige Paket nicht blind mit der neuen Version: IDs und Positionen können sich geändert haben. Hat ein Mensch den Bericht geändert, zeigen Sie dem Benutzer, was sich geändert hat, und stimmen Sie das weitere Vorgehen ab.

### Bericht und Zugriff

- `PUBLISHED_REPORT` – der Bericht ist veröffentlicht, das Layout lässt sich nur in einen Entwurf schreiben. Lesen und `dryRun` funktionieren. Erstellen Sie mit der Methode `biconnector.builder.dashboard.copy` eine Entwurfskopie und bearbeiten Sie diese. In MCP gibt es keine Kopie: Bitten Sie den Benutzer, den Bericht zu kopieren, oder heben Sie mit seiner gesonderten Zustimmung die Veröffentlichung mit `unpublish_dashboard` auf.
- `NOT_CUSTOM` – der Bericht ist ein Systembericht oder stammt aus dem Market. Arbeiten Sie mit einer Kopie.
- `NOT_FOUND` – den Bericht gibt es nicht.
- `ACCESS_DENIED` – keine Berechtigung zum Anzeigen oder Bearbeiten des Berichts. Bitten Sie den Benutzer, die Berechtigung anzufordern; ändern Sie Berechtigungen nicht selbst.
- `FEATURE_DISABLED` – der BI-Builder ist im Tarif deaktiviert.

### Limits und Struktur

`DOMAIN_RULE`:
- `data` enthält `limit` und `value` – ein Limit ist überschritten: Größe des Ausgangslayouts, der Antwort oder des Schreibvorgangs, Anzahl der Elemente oder Verschachtelungstiefe. Der Bericht ist zu groß für ein Paket: Informieren Sie den Benutzer.
- `rule: broken_layout` und `problems` – die Struktur des Layouts ist verletzt, eine Liste von Zeilen der Form `<код>:<componentId>`. Schreiben ist nicht möglich. Sagen Sie dem Benutzer, dass das Layout im BI-Builder korrigiert werden muss.
- `rule: broken_source` – die Layoutdaten des Berichts lassen sich nicht lesen: Das Layout-JSON ist ungültig oder kein Objekt. Schreiben ist gesperrt. Informieren Sie den Benutzer.
- `rule: incomplete_layout` – ein mit dem Bericht verknüpftes Diagramm fehlt im Layout. Paket und `dryRun` werden vor dem Schreiben abgelehnt; eine automatische Reparatur gibt es nicht. Einen Entwurf können Sie mit `set_dashboard_content` oder `biconnector.builder.dashboard.content.set` mit der vollständigen Diagrammliste neu aufbauen, nur mit ausdrücklicher Zustimmung des Benutzers: Das ersetzt den gesamten Inhalt. Einen veröffentlichten Bericht öffnet und speichert der Benutzer im BI-Builder. Lesen Sie danach das Layout erneut.

### BI-Störungen

- `BI_UNAVAILABLE` mit `reason: write_unknown` – unbekannt, ob das Paket geschrieben wurde. Wiederholen Sie das Paket nicht: Lesen Sie das Layout erneut. Entspricht die Version der vorhergesagten, wurde das Paket geschrieben; entspricht sie der bisherigen, wiederholen Sie das Paket mit dieser Version.
- `BI_UNAVAILABLE` mit `reason: ai_tools_disabled` – die KI-Tools für BI sind im Portal deaktiviert. Eine Wiederholung hilft nicht.
- `BI_UNAVAILABLE` mit `reason: chart_membership_unknown` – BI hat nicht bestätigt, welche Diagramme mit dem Bericht verknüpft sind. Das Paket wurde nicht angewendet. Wiederholen Sie es nicht blind: Lesen Sie das Layout erneut. Enthält `warnings` weiterhin `chart_membership_unknown`, schreiben Sie das Layout nicht und teilen Sie dem Benutzer mit, dass sich der Inhalt des Berichts gerade nicht prüfen lässt.
- Sonst `BI_UNAVAILABLE` – BI hat nicht geantwortet oder der Bericht wird vorbereitet. Versuchen Sie es später erneut.
- `RATE_LIMIT_EXCEEDED` – das Aufruflimit ist überschritten. Versuchen Sie es nach `retryAfter` Sekunden erneut.';
$MESS['BICONNECTOR_AGENT_GUIDE_LAYOUT_REFUSALS_TITLE'] = 'Layout: Ablehnungen';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_CHARTS_1'] = '## MCP-Referenz: Set `bi_charts`

Tools für Diagramme. Ein Diagramm basiert auf einem Datensatz und wird in Berichten angezeigt. Allgemeine Ablehnungen und die Bestätigung über `confirm` beschreibt der Abschnitt `start`.

### `list_charts`

**Zweck.** Liste der Diagramme des Portals. Rufen Sie das Tool vor dem Anlegen eines Diagramms auf, um kein Duplikat zu erzeugen, und um ein Diagramm für einen Bericht zu finden.

**Parameter.**
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20. Seitengröße; Werte über 50 werden auf 50 gesetzt.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Wird auf ein Vielfaches von `limit` abgerundet.

**Ergebnis.** `charts` – eine Liste von `{id, chart_name, viz_type, dataset_id, description}`, die Beschreibung ist auf 200 Zeichen gekürzt. Außerdem `total`, `limit`, `offset` (der tatsächliche Offset) und `has_more`. Bei `has_more: true` fordern Sie die nächste Seite mit einem um `limit` größeren `offset` an.

**Fehler.** Kein Zugriffsrecht auf BI – „Access denied: ACTION_BIC_ACCESS is required.“. BI hat nicht geantwortet – „The BI request could not be completed right now“, versuchen Sie es später erneut.

### `get_chart`

**Zweck.** Die Konfiguration eines Diagramms: Titel, Beschreibung, Typ, Datensatz, Eigentümer, Berichte und Abfragefelder. Rufen Sie das Tool vor `replace_chart_config` auf, denn dieses ersetzt die Konfiguration vollständig.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich. Die `id` aus `list_charts`.

**Ergebnis.** `id`, `name`, `description`, `viz_type`, `dataset_id`, `datasource_type`, `params`, `owners`, `dashboards`. In `params` bleiben nur die Abfragefelder: Metriken, Dimensionen, Spalten, X-Achse, Filter, `row_limit`, `time_range` und Ähnliches; die Gestaltung ist entfernt. `dashboards` – eine Liste von `{id, title}` der Berichte mit diesem Diagramm; hier ist `id` die Bericht-ID in BI, nicht die `id` des Bitrix24-Berichts aus `list_dashboards`.

**Fehler.** Kein Zugriffsrecht auf BI. Leeres `chartId`. Das Diagramm wurde nicht gefunden oder BI hat nicht geantwortet – „The BI request could not be completed right now“.

### `create_chart`

**Zweck.** Legt ein Diagramm auf Basis eines vorhandenen Datensatzes an. Typen: `bar`, `line`, `scatter`, `pie`, `table`, `big_number`. Vorgehen: Wählen Sie den Datensatz über `list_datasets`. Ermitteln Sie die echten Spaltennamen – bei einem physischen Datensatz über `get_bi_table_schema`, bei einem virtuellen aus dem SELECT in seinem `sql`. Wählen Sie die Datumsspalte für `temporalColumn`. Rufen Sie danach das Tool auf. Erfinden Sie keine Spaltennamen: Bei ihnen wird zwischen Groß- und Kleinschreibung unterschieden.

**Parameter.**
- `name` – Zeichenfolge, erforderlich, nicht leer. Titel des Diagramms.
- `datasetId` – Ganzzahl ab 1, erforderlich. Die `id` aus `list_datasets`.
- `vizType` – erforderlich, einer der oben genannten Typen.
- `temporalColumn` – Zeichenfolge, erforderlich. Datumsspalte: Über sie reagiert das Diagramm auf den Datumsfilter des Berichts.
- `metrics` – Liste von `{column, aggregate, label}`; `aggregate` ist `SUM`, `AVG`, `COUNT`, `COUNT_DISTINCT`, `MIN` oder `MAX`. Für alle Typen nötig außer `table` ohne Aggregation; `pie` und `big_number` nehmen genau eine Metrik.
- `dimensions` – Liste der Gruppierungsspalten. Für `pie` ist mindestens eine nötig.
- `xAxis` – Datumsspalte für `bar`, `line`, `scatter`; meist gleich `temporalColumn`. Fehlt sie, wird die erste Spalte aus `dimensions` genommen.
- `filters` – Liste von `{column, operator, value}`. Operatoren: `=`, `!=`, `<`, `>`, `<=`, `>=`, `in`, `not_in`, `like`, `is_null`, `is_not_null`, `between`. Datumsspalten filtern Sie nur über `between`.
- `description` – Zeichenfolge, Beschreibung des Diagramms.
- `rowLimit` – Ganzzahl von 1 bis 50000. Standardmäßig 100 für `pie`, 1000 für `table`, sonst 10000.
- `sortBy`: `metric` (die erste Kennzahl) oder `xAxis`; `sortDirection`: `asc` oder `desc` (Standard). `bar`, `line`, `scatter`: nur ohne zweite Dimension; `pie`: nur `metric` absteigend; `table` mit Kennzahlen: `metric`. `xAxisTitle`, `yAxisTitle`: Achsentitel von `bar`, `line`, `scatter`, bis 100 Zeichen. `showLegend`: `false` blendet die Legende aus; `legendPosition`: `top`, `bottom`, `left` oder `right` (`bar`, `line`, `scatter`, `pie`). `numberFormat`: Zahlenformat `SMART_NUMBER`, `,d`, `,.1f`, `,.2f`, `.1%`, `.2%`, `$,.2f` oder `.3s` (nicht für `table`). Ohne diese Felder bleibt die Standarddarstellung; ein Feld, das der Typ nicht hat, wird abgelehnt.

**Ergebnis.** `id`, `name`, `viz_type`, `dataset_id` des neuen Diagramms.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert – „BI Builder feature is not enabled on this portal.“. Kein Zugriffsrecht auf BI oder kein Recht, Berichte zu bearbeiten. Ungültige Konfiguration – der Text nennt den Grund: unbekannter `vizType`, fehlende `temporalColumn`, fehlende Metrik oder Dimension, ungültiges Element in `metrics` oder `filters`. BI hat nicht geantwortet – „The BI request could not be completed right now“.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_CHARTS_2'] = '## MCP-Referenz: Bearbeiten und Löschen von Diagrammen

### `update_chart_metadata`

**Zweck.** Ändert Titel und Beschreibung eines Diagramms. Typ, Datensatz und Abfragefelder bleiben unverändert; dafür gibt es `replace_chart_config`. Arbeitet in zwei Schritten mit `confirm`.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.
- `name` – Zeichenfolge, nicht leer. Ohne sie bleibt der Titel unverändert.
- `description` – Zeichenfolge. Eine leere Zeichenfolge löscht die Beschreibung; ohne den Parameter bleibt die Beschreibung unverändert.
- `confirm` – `true` erst nach ausdrücklicher Zustimmung des Benutzers.

Übergeben Sie mindestens einen der Parameter `name` und `description`.

**Ergebnis.** Ohne Bestätigung eine Vorschau mit `name` und `description` als `{old, new}`. Mit Bestätigung `id`, `name` und `description`, falls übergeben.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI. Nichts zu ändern – „Nothing to update“. Leeres `name`. Kein Bearbeitungsrecht für einen der Berichte mit diesem Diagramm, auch bei einem Diagramm ohne Berichte – „You can edit this chart only if you have edit rights on at least one dashboard that uses it.“. Das Diagramm wurde nicht gefunden oder BI hat nicht geantwortet – „The BI request could not be completed right now“.

### `replace_chart_config`

**Zweck.** Ersetzt die Konfiguration eines Diagramms vollständig: Typ, Datensatz, Metriken, Dimensionen, X-Achse, Filter, `rowLimit` und Datumsspalte. Ein nicht übergebenes Feld erhält den Standardwert, nicht den bisherigen. Lesen Sie das Diagramm deshalb zuerst über `get_chart` und übergeben Sie alles, was erhalten bleiben soll. Titel und Beschreibung bleiben unverändert. Arbeitet in zwei Schritten mit `confirm`.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.
- `datasetId`, `vizType`, `temporalColumn` – erforderlich, wie bei `create_chart`.
- `metrics`, `dimensions`, `xAxis`, `filters`, `rowLimit`, `sortBy`, `sortDirection`, `xAxisTitle`, `yAxisTitle`, `showLegend`, `legendPosition`, `numberFormat` – wie bei `create_chart`.
- `confirm` – `true` erst nach ausdrücklicher Zustimmung des Benutzers.

**Ergebnis.** Ohne Bestätigung eine Vorschau mit `name`, `newVizType`, `newDatasetId` und `impact`. Mit Bestätigung `id`, `name`, `viz_type`.

**Fehler.** Dieselben wie bei `update_chart_metadata`, außer „Nothing to update“. Ungültige Konfiguration – der Text nennt den Grund, wie bei `create_chart`.

### `delete_chart`

**Zweck.** Löscht ein Diagramm endgültig und entfernt es aus allen Berichten. Die Berichte selbst und ihre anderen Diagramme bleiben erhalten. Arbeitet in zwei Schritten mit `confirm`.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.
- `confirm` – `true` erst nach ausdrücklicher Zustimmung des Benutzers.

**Ergebnis.** Ohne Bestätigung eine Vorschau mit `name`, `dashboards` – den Berichten mit dem Diagramm – und `impact`. Mit Bestätigung `{deleted: true, id, name}`. Ist das Diagramm bereits gelöscht: `deleted: true` und `already_deleted: true`.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI. Kein Bearbeitungsrecht für einen der Berichte mit diesem Diagramm. Das Limit für unumkehrbare Operationen ist überschritten – „Destructive limit exceeded“. BI hat nicht geantwortet – „The BI request could not be completed right now“.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_CHARTS_TITLE'] = 'MCP-Referenz: Diagramme';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_DASHBOARDS_1'] = '## MCP-Referenz: Set `bi_dashboards`

Gemeint ist ein Dashboard des BI-Builders; die Bitrix24-`id` erhalten Sie aus `list_dashboards`/`create_dashboard`. Allgemeine Ablehnungen und `confirm`-Regeln sind in `start` beschrieben.

### `list_dashboards`

**Zweck.** Listet Dashboards mit Leseberechtigung auf; suchen Sie das Dashboard vor der Bearbeitung.

**Parameter.**
- `query`: optionale Zeichenfolge. Teil des Dashboardtitels oder der Beschreibung.
- `offset`: Ganzzahl ab 0, Standard 0. Anzahl zu überspringender Dashboards; bis zu 50 pro Seite.

**Ergebnis.** `dashboards` als Liste von `{id, title, type, description, requiresScope}`, danach `has_more` und `total`, die Gesamtzahl zugänglicher Dashboards. Bei `has_more: true` mit `offset` +50 wiederholen. `requiresScope: true` bedeutet Objektbindung (Aufgabenflow, Workflow-Vorlage); zuerst `search_dashboard_parameters` aufrufen.

**Fehler.** Nur allgemeine Fehler. Ohne Dashboardberechtigungen erhält der Nutzer eine leere Liste.

### `search_dashboard_parameters`

**Zweck.** Liefert Dashboardparameterwerte: Objekte, die der Nutzer für ein Dashboard mit `requiresScope: true` wählen kann. Fragt keine Daten ab.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `search`: Zeichenfolge bis 200 Zeichen. Teil des Wertnamens, ohne Beachtung der Groß-/Kleinschreibung.
- `offset`: Ganzzahl, Standard 0. Versatz der Werteseite bei `hasMore: true` eines Parameters.

**Ergebnis.** `dashboardId`, `required` und `parameters` als Liste von `{paramCode, paramTitle, availableValues, offset, hasMore}`; `availableValues` enthält `id` und `name` jedes Werts. Bei `required: false` gibt es keine Parameter: direkt `get_dashboard_meta` aufrufen. Sonst Werte anzeigen und Auswahl in `urlParams` übergeben: `{"<paramCode>": <id>}`.

**Fehler.** Dashboard fehlt: "Dashboard not found." Keine Leseberechtigung: "Access denied." Market-Dashboard ohne aktives Abonnement oder im Tarif gesperrtes Dashboard: Zugriffsverweigerung mit Grund im Text.

### `get_dashboard_meta`

**Zweck.** Dashboardstruktur: Diagramme mit Aggregaten und verfügbare Filter, ohne Datenzeilen. Nach `list_dashboards` aufrufen.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `appliedFilters`: Liste von `{name, value}`. Zeitraum: `name` ist `period`, `value` ist `{"from":"YYYY-MM-DD","to":"YYYY-MM-DD"}`, höchstens 366 Tage. Spaltenfilter: `name` ist eine Spalte aus `available_filters[].column`, `value` eine Werteliste.
- `urlParams`: Objekt mit Dashboardparameterwerten, etwa `{"tasks_flows_flow_id": 28}`. Globale Parameter wie `current_user` setzt der Server selbst.

**Ergebnis.** `dashboard`: `{id, title}`; `caller_filters`: angewendete Filter; `charts`: Diagramme mit `id`, `name`, `kind`, `viz_label`, `tab_path`, `description`, `stats`, `stats_omitted`, `column_descriptions`; `available_filters`: Filter mit `name`, `kind`, `column`, `default`, `passthrough`, `allowed_values`. Filterart `kind`: `date_range`, `values_list` oder `grain`. Gelegentlich `meta` mit `period`, `charts_with_stats` und `charts_total`, außerdem `filter_coverage` auf oberster Ebene.

**Fehler.**
- Dashboard fehlt oder Zugriff verweigert: wie bei `search_dashboard_parameters`.
- BI oder Dashboard wird vorbereitet: "BI is preparing" oder "Dashboard is preparing". Später erneut versuchen.
- Vorübergehend nicht verfügbar: "Dashboard is temporarily unavailable". Erneut versuchen oder anderes Dashboard wählen.
- Limit der BI-Builder-Instanzen je Lizenzschlüssel erreicht: "Maximum number of BI Builder instances reached".
- Unbekannter Filtername: `unknown_filter_names` mit `validFilterColumns`. Ungültiger Zeitraum: "Invalid period filter" oder "Period exceeds 1 year".
- Erforderlicher Dashboardparameter fehlt: `missing_url_parameter`; ungültiger Wert: `invalid_url_parameter`. Die Antwort enthält `availableValues`; zeigen Sie diese dem Nutzer.
- BI lehnt mit verständlicher Begründung ab: Begründungstext unverändert.

### `get_dashboard_layout`

**Zweck.** Liest das Layout unverändert, auch bei veröffentlichtem Dashboard; Vertrag: `start`.

**Parameter.** `dashboardId`: erforderliche Ganzzahl ≥1, Dashboard-ID in Bitrix24.

**Ergebnis.** `id`, `published`, `version`, `layout`, `warnings` wie in `start`.

**Fehler.** Dashboard/Leseberechtigung/Market-Abonnement fehlt; Dashboard im Tarif gesperrt; Feature/BI/Tarif deaktiviert; BI nicht verfügbar; Quelle fehlt/beschädigt, Diagramme ohne Layout, Quellen-/Knoten-/Tiefen-/Antwortlimit überschritten. Beschädigter Baum: `warnings`. Allgemeine Fehler: `start`.

### `apply_dashboard_layout`

**Zweck.** Ersetzt das Layout atomar durch ein Paket aus `start`, ohne `confirm`/Nutzerzustimmung.

**Parameter.** `dashboardId`: erforderliche Ganzzahl ≥1; `operations`: erforderliche Liste mit 1..50 Einträgen, ≤10 Ergänzungen; `version`: Zeichenfolge, zum Schreiben erforderlich; `dryRun`: boolean, Standard false; true prognostiziert ohne Speicherung, Version optional. Schema: `start`.

**Ergebnis.** `id`, `published`, `version`, `layout`, `warnings`, `dryRun`, `changed`, `baseVersion`, `summary` wie in `start`: Beim Schreiben entspricht `version` der Version beim nächsten Lesen; bei `dryRun` ist es eine Prognose, die gespeicherte Version ändert sich nicht.

**Fehler.** Dashboard/BI-Zugriff/Bearbeitungsberechtigung fehlt, Tarif/Feature deaktiviert, System-/Market-Dashboard, BI nicht verfügbar. Für Speicherung bei veröffentlichtem Dashboard REST `biconnector.builder.dashboard.copy` erstellen; dryRun ist erlaubt. Quelle/Struktur/Grenzen, Operation: `index`, `operation`, `reason`; fehlendes/unzugängliches Diagramm: gleiche Ablehnung; `version_required`, `no_changes`. Bei `stale`/`busy` und `write_unknown` vor Wiederholung erneut lesen. Alle Ablehnungen und UI-Überschreibungsrisiko: `start`.';
$MESS["BICONNECTOR_AGENT_GUIDE_REF_MCP_DASHBOARDS_2"] = "## MCP-Referenz: Dashboarddaten und Bearbeitung

### `get_chart_data`

**Zweck.** Datenzeilen von bis zu 5 Dashboarddiagrammen pro Aufruf. Nach `get_dashboard_meta` nur für konkrete Zeilen: Namen, Spitzeneinträge, Spaltenwerte; für eine Übersicht genügt `stats` dieses Aufrufs.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `chartIds`: erforderliche Liste mit 1 bis 5 Diagramm-`id` aus `get_dashboard_meta`.
- `appliedFilters`: erforderliche Liste von `{name, value}`. Dieselben Filter wie bei `get_dashboard_meta`; ohne Nutzerzeitraum `period` auslassen, dann gilt der Standardzeitraum des Dashboards.
- `urlParams`: wie bei `get_dashboard_meta`.
- `rowLimit`: Ganzzahl 1..300, standardmäßig 20. Zeilen pro Diagramm.
- `offset`: Ganzzahl ab 0, standardmäßig 0. Nächste Seite: +`rowLimit`, solange `has_more: true`.
- `sortBy`: Spalte aus `column_descriptions` zur Sortierung vor dem Kürzen.
- `sortOrder`: `asc` oder `desc`, standardmäßig `desc`. Ohne `sortBy` wirkungslos.

**Ergebnis.** `applied_filters`, `dashboard` mit `title`, `charts` und `filter_coverage`. Diagrammfelder: `id`, `name`, `kind`, `viz_label`, `tab_path`, `description`, `column_descriptions`, `stats`, `slice_stable`, `columns`, `data`, `offset`, `row_limit`, `total_rows`, `has_more`. `stats`: `full` gilt für das ganze Diagramm, `slice` für Antwortzeilen. `slice_stable: false` bedeutet unbestimmte Reihenfolge; auf unvollständige Auswahl hinweisen. Nicht gefundene Diagramme: `missing_chart_ids`.

**Fehler.** Wie bei `get_dashboard_meta`. Mehr als 5 Diagramme: \"Too many charts requested\". Kein Diagramm gefunden: \"None of the requested charts were found\". BI-Abfragefehler eines Diagramms: \"Dashboard is temporarily unavailable\".

### `get_filter_values`

**Zweck.** Liefert `values_list`-Werte nach Häufigkeit zur Nutzerauswahl.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `filterColumn`: erforderliche Zeichenfolge. Spalte aus `available_filters[].column`, nicht der angezeigte Filtername.
- `search`: Zeichenfolge bis 200 Zeichen. Teil des Werts, ohne Beachtung der Groß-/Kleinschreibung.
- `appliedFilters`: wie bei `get_dashboard_meta`; schränken die Werte ein.
- `urlParams`: wie bei `get_dashboard_meta`.
- `limit`: Ganzzahl 1..50, standardmäßig 20.

**Ergebnis.** `column`, `values_for_display` zur Anzeige, `values_for_filter` mit exakten Werten, `has_more`. In `appliedFilters[].value` die `values_for_filter` unverändert verwenden.

**Fehler.** Wie bei `get_dashboard_meta`. Leeres `filterColumn`: \"filterColumn is required\". Unbekannte Spalte: `unknown_filter_names`.

### `create_dashboard`

**Zweck.** Erstellt ein leeres Dashboard als Entwurf. Bis `publish_dashboard` für andere verborgen; Diagramme/Filter: `set_dashboard_content`.

**Parameter.**
- `name`: erforderliche, nicht leere Zeichenfolge. Dashboardname. `description`: wie bei REST `dashboard.add`, nur für neue Dashboards. Ein wiederverwendetes Dashboard behält seine Beschreibung.

**Ergebnis.** `id`, `name`, `published: false` bei einem neuen Dashboard. Eigenes Dashboard mit gleichem Namen: `reused: true`, kein Duplikat. `published` entspricht dessen aktuellem Status. Ist BI nicht bereit, wird das Dashboard in Bitrix24 erstellt und später mit BI verbunden.

**Fehler.** BI-Builder nicht im Tarif enthalten: \"BI Builder feature is not enabled on this portal.\" Leeres `name`. Kein BI-Zugriff oder keine Dashboard-Bearbeitungsberechtigung. Keine Dashboard-Gruppen, die der Nutzer bearbeiten kann. BI antwortet nicht: \"The BI request could not be completed right now\".

### `update_dashboard_metadata`

**Zweck.** Benennt einen Dashboardentwurf um. Behält Diagramme/Filter/Layout/Veröffentlichung bei. Zwei Schritte mit `confirm`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `name`, `description`: wie bei REST `dashboard.update`; mindestens eines ist erforderlich.
- `confirm`: `true` erst nach ausdrücklicher Nutzerzustimmung.

**Ergebnis.** Ohne Bestätigung: Vorschau mit `name` als `{old, new}` und `impact`. Mit Bestätigung: `id`, `name`, `published`.

**Fehler.** Veröffentlichtes Dashboard bereits in der Vorschau abgelehnt: \"Dashboard is published and cannot be edited in place\". Entwurfskopie nur über REST `biconnector.builder.dashboard.copy`. Alternative mit ausdrücklicher Zustimmung: `unpublish_dashboard`, bearbeiten, dann `publish_dashboard`.

Allgemeine MCP-Schreibfehler: `start`.";
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_DASHBOARDS_3'] = '## MCP-Referenz: Dashboardinhalt, Veröffentlichung und Löschen

### `set_dashboard_content`

**Zweck.** Ersetzt Diagrammlayout und/oder Filter eines Entwurfs vollständig: gesamte Liste übergeben. Behält Name/Veröffentlichung bei. Zwei Schritte mit `confirm`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `charts`: gesamte Diagrammliste des Dashboards. Eintrag: `chartId` erforderlich; `width` 1..12, Standard 6; `height` 10..200, Standard 50; `sliceName` ist die Diagrammbeschriftung im Dashboard. Reihenfolge von links nach rechts; bei Breitensumme >12 beginnt eine neue Zeile.
- `filters`: gesamte Filterliste. Eintrag: `name` erforderlich; `filterType` erforderlich: `time_range`, `value` oder `range`; `datasetId` und `column` für `value` und `range`; `chartIds` für Diagramme des Filters, standardmäßig alle Diagramme des Aufrufs; `defaultValue` für `time_range` erforderlich, etwa `Last quarter` oder `2024-01-01 : 2024-03-31`.
- `confirm`: wie in `start`.

`charts` und/oder `filters` erforderlich, immer `time_range`. Für die ersten Diagramme `charts` und `filters` zusammen übergeben; ohne Zeitraumangabe gilt `Last quarter`.

**Ergebnis.** Ohne Bestätigung: Vorschau mit `name`, `impact`, `charts_count` und `filters_count`. Mit Bestätigung: `id`, `name`, `published`, `charts_count`, `filters_count` (null für einen ausgelassenen Teil).

**Fehler.** Weder `charts` noch `filters`: "Nothing to update". In `filters` fehlt `time_range` mit nicht leerem `defaultValue`. Nur `charts` übergeben, aber kein `time_range`-Filter im Dashboard. Ungültiger Eintrag in `charts` oder `filters`: Text nennt Eintragsnummer und Grund. Veröffentlichtes Dashboard: gleiche Ablehnung schon bei Vorschau und gleiche Wahl zwischen Kopie/Veröffentlichung aufheben wie bei `update_dashboard_metadata`; sonst allgemeine MCP-Schreibfehler in `start`.

### `publish_dashboard`

**Zweck.** Veröffentlicht den Entwurf für andere Nutzer; Wiederholung ändert nichts. Behält Diagramme/Filter/Name bei. Zwei Schritte mit `confirm`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `confirm`: wie in `start`.

**Ergebnis.** Ohne Bestätigung: Vorschau mit `name` und `impact`. Mit Bestätigung: `id`, `name`, `published: true`.

**Fehler.** Kein `time_range`-Filter im Dashboard: zuerst mit `set_dashboard_content` hinzufügen. Sonst allgemeine MCP-Schreibfehler in `start`.

### `unpublish_dashboard`

**Zweck.** Verbirgt das Dashboard vor anderen und macht es zum Entwurf; alle öffentlichen Links werden dauerhaft widerrufen. Einen bestehenden Entwurf ändert der Aufruf nicht. Nach einem Fehler setzt eine Wiederholung beim fehlgeschlagenen Schritt fort. Zwei Schritte mit `confirm`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `confirm`: wie in `start`.

**Ergebnis.** Ohne Bestätigung: Vorschau mit `name` und `impact`. Mit Bestätigung: `id`, `name`, `published: false`.

**Fehler.** Limit unwiderruflicher Aktionen überschritten: "Destructive limit exceeded". Schrittfehler: Text nennt bereits abgeschlossene Schritte. Sonst allgemeine MCP-Schreibfehler in `start`.

### `delete_dashboard`

**Zweck.** Löscht ein eigenes Bitrix24-Dashboard dauerhaft, außer System- und Market-Dashboards. Diagramme bleiben erhalten. Zwei Schritte mit `confirm`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ≥1.
- `confirm`: wie in `start`.

**Ergebnis.** Ohne Bestätigung: Vorschau mit `name` und `impact`. Mit Bestätigung: `{deleted: true, id, name}`. Bereits gelöscht: `deleted: true` und `already_deleted: true`. Bei vorhandenen Kopien löscht keiner der Schritte: `requiresConfirmation: false`, `possible: false`, `reason: "has_copies"`; teilen Sie dem Nutzer das Löschverbot mit.

**Fehler.** Keine Löschberechtigung: "Access denied: ACTION_BIC_DASHBOARD_DELETE is required to delete dashboards." Limit unwiderruflicher Aktionen überschritten: "Destructive limit exceeded". Sonst allgemeine MCP-Schreibfehler in `start`.

### `get_bi_guide`

**Zweck.** Dieser Leitfaden: Inhaltsverzeichnis oder Abschnitt. Tool in allen BI-Sets verfügbar.

**Parameter.**
- `section`: optionale Zeichenfolge. Abschnitts-ID aus dem Inhaltsverzeichnis. Ohne Parameter liefert das Tool das Inhaltsverzeichnis.

**Ergebnis.** Markdown: Inhaltsverzeichnis mit Regeln/Abschnitten/Bytegrößen oder Abschnittstext; nach `---`: `revision`, `language`, `next`. `section`=`next` übergeben, bis `—` erreicht ist.

**Fehler.** Unbekannter Abschnitt: Text listet erlaubte Abschnitte auf. Abschnitt in diesem Modulstand beschädigt: Wiederholung hilft nicht, andere Abschnitte lesen. Tool nicht aufgelistet, wenn Leitfaden deaktiviert oder kein BI-Zugriff vorhanden ist.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_DASHBOARDS_TITLE'] = 'MCP-Referenz: Berichte';
$MESS["BICONNECTOR_AGENT_GUIDE_REF_MCP_DATASETS_1"] = "## MCP-Referenz: Set `bi_datasets`

Tools für Datensätze. Ein Datensatz ist die Datenquelle eines Diagramms: eine physische BI-Tabelle oder ein virtueller Datensatz auf SQL-Basis. Allgemeine Ablehnungen und die Bestätigung über `confirm` beschreibt der Abschnitt `start`.

### `list_datasets`

**Zweck.** Liste der Datensätze des Portals. Rufen Sie das Tool vor dem Anlegen eines Datensatzes auf, um kein Duplikat zu erzeugen, und um einen Datensatz für ein Diagramm auszuwählen.

**Parameter.**
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20. Seitengröße; Werte über 50 werden auf 50 gesetzt.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Wird auf ein Vielfaches von `limit` abgerundet.

**Ergebnis.** `datasets` – eine Liste von `{id, table_name, schema, is_virtual, description, sql_preview}`; `schema` und `sql_preview` sind nicht immer vorhanden, Beschreibung und SQL sind auf 200 Zeichen gekürzt. Außerdem `total`, `limit`, `offset` und `has_more`.

**Fehler.** Kein Zugriffsrecht auf BI – \"Access denied: ACTION_BIC_ACCESS is required.\". BI hat nicht geantwortet – \"The BI request could not be completed right now\".

### `get_dataset`

**Zweck.** Die vollständige Beschreibung eines Datensatzes mit seinen Spalten. Nur Lesen.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich. Die `id` aus `list_datasets`.

**Ergebnis.** `id`, `table_name`, `description`, `is_virtual`, `sql` und `columns` – eine Liste von `{name, type, is_dttm, verbose_name, description}`; die letzten beiden Felder sind nicht immer vorhanden. `is_dttm: true` kennzeichnet eine Datumsspalte.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI. Leeres `datasetId`. Den Datensatz gibt es nicht – \"Dataset with id=… was not found\". BI hat nicht geantwortet – \"The BI request could not be completed right now\".

### `create_virtual_dataset`

**Zweck.** Legt einen virtuellen Datensatz an: eine Auswahl von Spalten aus einer physischen BI-Tabelle. Vorgehen: Suchen Sie die Tabelle über `list_bi_tables`, sehen Sie sich die Spalten über `get_bi_table_schema` an und prüfen Sie über `list_datasets`, ob der Name frei ist.

**Parameter.**
- `datasetName` – Zeichenfolge, erforderlich. Ein im Portal eindeutiger Name.
- `sourceTable` – Zeichenfolge, erforderlich. Tabelle aus `list_bi_tables`.
- `columns` – erforderliche Liste von Zeichenfolgen mit Spaltennamen aus dem Tabellenschema. Builder trimmt Rand-Leerzeichen und entfernt leere Zeichenfolgen; mindestens eine muss verbleiben. Eine zusätzliche BI-Prüfung verlangt Namen nach `^[A-Za-z_][A-Za-z0-9_]*\$`: Ein ungültiger Name führt zur Ablehnung; Duplikate werden entfernt. Dies ist eine Laufzeitregel, kein `pattern` im Katalogschema.
- `sourceSchema` – Zeichenfolge. Schema der Tabelle; ohne Angabe gilt das Standardschema von BI.

**Ergebnis.** `id`, `name`, `sql`, `source_table`, `source_schema`, `columns` des neuen Datensatzes.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI oder kein Recht, Berichte zu bearbeiten. Leeres `datasetName`, `sourceTable` oder leere Spaltenliste. Ein Datensatz mit diesem Namen existiert bereits – der Text nennt seine `id`. Wählen Sie einen anderen Namen oder verwenden Sie diesen Datensatz. BI hat nicht geantwortet – \"The BI request could not be completed right now\".

### `create_dataset_from_sql`

**Zweck.** Legt einen virtuellen Datensatz aus einer eigenen SELECT-Abfrage an: Joins, Aggregate, berechnete Spalten, Unterabfragen. Für eine einfache Spaltenauswahl aus einer Tabelle nehmen Sie `create_virtual_dataset`.

**Parameter.**
- `datasetName` – Zeichenfolge, erforderlich. Ein im Portal eindeutiger Name.
- `sql` – Zeichenfolge, erforderlich. Ein einzelnes SELECT für die BI-Datenbank auf Trino. Geben Sie Tabellen als `\"bitrix24\".\"TABLE_NAME\"` an.

**Ergebnis.** `id`, `name` und das gespeicherte `sql` des neuen Datensatzes.

**Fehler.** Dieselben wie bei `create_virtual_dataset`; statt eines leeren `sourceTable` ein leeres `sql`.";
$MESS["BICONNECTOR_AGENT_GUIDE_REF_MCP_DATASETS_2"] = "## MCP-Referenz: Bearbeiten und Löschen von Datensätzen

### `update_dataset`

**Zweck.** Ändert SQL, Namen oder Spalten eines eigenen Datensatzes. Die Liste ersetzt die bisherige vollständig: Spalten, die nicht in der Liste stehen, werden entfernt, und Diagramme, die sie nutzen, können dadurch fehlschlagen. Lesen Sie den Datensatz zuerst über `get_dataset`. Arbeitet in zwei Schritten mit `confirm`.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich.
- `columns` – vollständige Spaltenliste, optional, mindestens eine Spalte. Element: `name` – nach dem Trimmen nicht leer; `type` – `INT`, `STRING`, `DOUBLE`, `DATE` oder `DATETIME`.
- `sql` – neue Abfrage eines Datensatzes aus SQL: ein `SELECT` nur zum Lesen. Ohne Angabe bleibt die bisherige Abfrage. Die Spalten werden aus der neuen Abfrage neu gelesen. Fehlt Diagrammen eine echte Spalte oder ist ihr Typ mit einem Aggregat inkompatibel, lehnt der Aufruf mit Diagramm- und Spaltennamen ab und prüft die Wiederherstellung; ohne erfolgreiches Lesen ist der vorherige Zustand nicht bestätigt.
- `datasetName` – neuer eindeutiger Name, nur für einen aus SQL erstellten Datensatz. `sql` und `datasetName` lassen sich unabhängig ändern. Bei physischen Datensätzen können Sie `columns` ändern; der aktuelle Name nach Entfernen äußerer Leerzeichen ändert nichts. Geben Sie mindestens eines von `columns`, `sql`, `datasetName` an.
- `confirm` – `true` erst nach ausdrücklicher Zustimmung des Benutzers.

**Ergebnis.** Ohne Bestätigung eine Vorschau mit `name`, `columns` und `impact`. Mit Bestätigung `{updated: true, id, name, columns}`. Bei übergebenem `sql` enthält die Antwort auch das gespeicherte `sql`. Bei übergebenem `sql` enthält auch die Vorschau `sql`.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI oder kein Recht, Berichte zu bearbeiten. Leeres `datasetId` oder leere Spaltenliste. Spalte ohne Namen oder mit nicht unterstütztem Typ. Den Datensatz gibt es nicht – \"Dataset with id=… was not found\". Der Benutzer ist nicht Eigentümer des Datensatzes – \"You can modify or delete only datasets you own.\". BI hat nicht geantwortet – \"The BI request could not be completed right now\". Ungültiges SQL, inkompatible Diagrammabhängigkeiten, belegte oder zu lange Namen, unbestätigtes Speichern oder Wiederherstellen führen zur Ablehnung; Einzelheiten unten.

Zuerst speichert und prüft der Dienst `sql`, dann `datasetName`; anschließend ersetzt das übergebene `columns` den gesamten Spaltensatz nach der SQL-Aktualisierung. Lassen Sie `columns` weg, wenn Sie nur die Abfrage ändern. Datensatznamen dürfen höchstens 250 Zeichen enthalten. Spaltennamen werden beim Aktualisieren am Rand getrimmt und dürfen nicht leer sein; die Bezeichnerregeln beim Erstellen aus einer Tabelle gelten hier nicht. Wenn sich `sql` oder `datasetName` ändert, enthält eine erfolgreiche Antwort den gespeicherten Namen und die Spalten sowie bei übergebenem `sql` die gespeicherte Abfrage. Wenn sich nur `columns` ändert, listet die Antwort den angeforderten Satz auf; vorhandene Spalten behalten ihre Typen. Lesen Sie den Datensatz erneut, um die tatsächlichen Typen und die Schreibweise der Namen zu prüfen. Unterstützt BI das Speichern von SQL oder Namen nicht, lehnt die Operation ab und prüft die Wiederherstellung. Lesen Sie nach einem Schreibfehler oder unklarem Ausgang zuerst den Datensatz: Ohne erfolgreiches Lesen ist die Wiederherstellung nicht bestätigt. Es gibt keinen automatischen Schutz vor parallelen Änderungen.

`COUNT(*)` erfordert keine physische Spalte `*`. `COUNT` eines echten Feldes erfordert dieses Feld; `SUM` erfordert ein vorhandenes Feld mit numerischem Typ.

Bei aktivierten Tabellenrechten prüft eine bestätigte Speicherung von neuem `sql` zuerst dessen Quellen als Autor über das bestehende SQL Lab, ohne Zeilen zu lesen. Ein explizites `SQLLAB_ACCESS_DENIED` stoppt das Schreiben: REST liefert `ACCESS_DENIED` (403), `reason: dataset_sql_source_access_denied`; MCP den Grund als Text. Eine gesperrte Tabelle, die durch `TABLE_NOT_FOUND` verborgen bleibt, ist von einer nicht vorhandenen Tabelle nicht unterscheidbar: REST liefert `INVALID_ARGUMENT` (400), keine Ablehnung mit diesem reason. HTTP 403 allein bestimmt diesen reason nicht. Jeder Prüffehler stoppt das Schreiben. Bei deaktivierten Tabellenrechten bleibt der bisherige Ablauf ohne diese Prüfung. SQL als Autor zu schreiben ist eine zusätzliche Schranke. Nach einem Quellenfehler beim Schreiben muss Lesen die Wiederherstellung bestätigen; versprechen Sie sie nicht ohne Bestätigung.

Für REST: `INVALID_ARGUMENT` bedeutet ungültiges SELECT, SQL oder Umbenennen eines physischen Datensatzes, zu langer Name oder inkompatible Diagrammabhängigkeiten; bei Abhängigkeitsfehlern ist `validation[].field` gleich `sql`. `DOMAIN_RULE` bedeutet Namenskonflikt oder BI hat das angeforderte SQL/den Namen nicht gespeichert. `FEATURE_DISABLED` umfasst auch einen alten BI-Proxy ohne Wiederherstellungsunterstützung. `BI_UNAVAILABLE` bedeutet BI-Ausfall oder unbestätigte Wiederherstellung. Lesen Sie zuerst den Text und gegebenenfalls `retryAfter`; dieselbe Schreiboperation vor dem Lesen des Zustands zu wiederholen ist unsicher.

### `delete_dataset`

**Zweck.** Löscht einen Datensatz endgültig. Diagramme auf diesem Datensatz funktionieren danach nicht mehr: Löschen Sie sie vorher oder stellen Sie sie auf einen anderen Datensatz um. Arbeitet in zwei Schritten mit `confirm`.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich.
- `confirm` – `true` erst nach ausdrücklicher Zustimmung des Benutzers.

**Ergebnis.** Ohne Bestätigung eine Vorschau mit `name` und `impact`. Mit Bestätigung `{deleted: true, id, name}`. Ist der Datensatz bereits gelöscht: `deleted: true` und `already_deleted: true`.

**Fehler.** Der BI-Builder ist im Tarif deaktiviert. Kein Zugriffsrecht auf BI oder kein Recht, Berichte zu bearbeiten. Der Benutzer ist nicht Eigentümer des Datensatzes. Das Limit für unumkehrbare Operationen ist überschritten – \"Destructive limit exceeded\". BI hat nicht geantwortet – \"The BI request could not be completed right now\".";
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_DATASETS_TITLE'] = 'MCP-Referenz: Datensätze';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_TABLES_1'] = '## MCP-Referenz: Set `bi_tables`

Tools für BI-Tabellen und SQL-Abfragen. Alle drei Tools erfordern das Recht, Berichte zu bearbeiten. Allgemeine Ablehnungen beschreibt der Abschnitt `start`.

### `list_bi_tables`

**Zweck.** Liste der physischen Tabellen der BI-Datenbank. Hilft bei der Wahl der Quelle für einen virtuellen Datensatz.

**Parameter.**
- `schema` – Zeichenfolge. Schema; ohne Angabe gilt das Standardschema von BI.
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Für die nächste Seite addieren Sie `limit`.

**Ergebnis.** `tables` – eine Liste von `{name, type, schema}`; `type` und `schema` sind nicht immer vorhanden. Außerdem `database_id`, `total`, `limit`, `offset` und `has_more`.

**Fehler.** Kein Recht, Berichte zu bearbeiten – „Access denied: report editing permission (ACTION_BIC_DASHBOARD_EDIT) is required to browse BI tables.“. BI hat nicht geantwortet – „The BI request could not be completed right now“.

### `get_bi_table_schema`

**Zweck.** Die Spalten einer BI-Tabelle: Namen und Typen. Bei den Namen wird zwischen Groß- und Kleinschreibung unterschieden: Geben Sie sie unverändert weiter.

**Parameter.**
- `tableName` – Zeichenfolge, erforderlich. Tabelle aus `list_bi_tables`.
- `schema` – Zeichenfolge. Schema; ohne Angabe gilt das Standardschema von BI.

**Ergebnis.** `tableName`, `schema` und `columns` – eine Liste von `{name, type, nullable}`.

**Fehler.** Kein Recht, Berichte zu bearbeiten. Leeres `tableName`. BI hat nicht geantwortet – „The BI request could not be completed right now“.

### `execute_sql`

**Zweck.** Führt eine schreibgeschützte SELECT-Abfrage in der BI-Datenbank über SQL Lab aus und liefert die Zeilen. Eignet sich für einmalige Fragen an die Daten, ohne einen Datensatz oder ein Diagramm anzulegen. Ermitteln Sie zuerst Tabellen und Spalten über `list_bi_tables` und `get_bi_table_schema`.

**Parameter.**
- `sql` – Zeichenfolge, erforderlich. Ein einzelnes SELECT für die BI-Datenbank auf Trino, bis 50000 Zeichen. Geben Sie Tabellen als `"bitrix24"."TABLE_NAME"` an.
- `limit` – Ganzzahl von 1 bis 10000, standardmäßig 1000. Höchstzahl der Zeilen.

**Ergebnis.** `columns` – Name und Typ der Spalten, `rows`, `rowCount` und das angewendete `limit`.

**Fehler.** Kein Recht, Berichte zu bearbeiten. Leeres oder zu langes `sql`. Kein BI-Benutzer für die Abfrage. Ein Fehler von SQL Lab – Syntax, Zeitüberschreitung, Tabellenzugriff – kommt mit dem Text des Grundes: Korrigieren Sie die Abfrage und wiederholen Sie sie.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_MCP_TABLES_TITLE'] = 'MCP-Referenz: BI-Tabellen und SQL';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_PLACEMENT_1'] = '## Gruppen und Sichtbarkeitsbereiche eines Dashboards

### `get_dashboard_placement`
**Zweck.** Gruppen und Sichtbarkeitsbereiche eines Dashboards im Namen des aktuellen Nutzers lesen.
**Parameter.** `dashboardId` ist die erforderliche positive Dashboard-ID. `contextGroupId` ist eine optionale positive Kontext-ID; beim Lesen der Platzierung ändert sie die Prüfung der Dashboard-Leseberechtigung nicht.
**Ergebnis.** `dashboardId`, `groups: [{id, name, type}]`, `scopes: [{code, name}]`. Zurückgegeben werden nur Gruppen und Bereiche, auf die der Nutzer zugreifen darf. Fehlt eine verborgene Zuordnung in der Antwort, erlaubt das nicht, sie zu entfernen.
**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`.

### `list_dashboard_placement_options`
**Zweck.** Vor einer Änderung die Platzierungsoptionen und erlaubten Aktionen abrufen.
**Parameter.** Erforderliche `dashboardId`, optionale `contextGroupId`; beide sind positive IDs.
**Ergebnis.** `dashboardId`, `groups` mit `id`, `name`, `type`, `selectable`, `readonly`, `groupScopes`, der Katalog `scopes`, `selectedGroupIds`, `canClearGroups`, `canModify`, `canModifyScopes`, `published`. Eine auswählbare Gruppe muss das Speichern nach den Regeln der Oberfläche erlauben. Bei älteren Dashboard-Typen können bestehende Zuordnungen als unveränderliche Kennzeichnungen erscheinen. Der Katalog zur expliziten Bereichsauswahl ist nur im Kontext einer bereits mit dem Dashboard verknüpften Gruppe mit Berechtigung zur Bereichsänderung verfügbar. Ist die Gruppenaktion erlaubt, das Lesen des Dashboards aber verboten, enthält die Antwort nur `dashboardId`. Das verbietet keine erlaubte Änderung aus der Gruppe. In der vollständigen Antwort bedeutet `canModify: true`, dass die Aktion erlaubt ist. Bei `canClearGroups: true` enthalten der Katalog und `selectedGroupIds` älterer Dashboard-Typen nur Gruppen mit Leseberechtigung.
**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`.

### `set_dashboard_placement`
**Zweck.** Gruppen oder Sichtbarkeitsbereiche mit denselben Berechtigungen wie in der Oberfläche ändern. Das Tool erstellt und veröffentlicht kein Dashboard.
**Parameter.** Erforderliche `dashboardId`. Geben Sie mindestens eine Änderung an:
- `groupIds: [id, ...]` legt die vollständige ausgewählte Gruppenmenge fest;
- `membership: {groupId, action: "add" | "remove"}` ändert eine Zuordnung und darf nicht mit `groupIds` kombiniert werden;
- `scopeSelection: {mode: "groups"}` berechnet die Bereiche anhand der Gruppen neu, nach den Regeln der Oberfläche zum Hinzufügen, Beibehalten und Freigeben von Bereichen;
- `scopeSelection: {mode: "explicit", groupId, codes: [code, ...]}` legt Bereiche explizit fest. Die Kontextgruppe muss vor der Aktion mit dem Dashboard verknüpft sein. Sie im selben Befehl hinzuzufügen, verschafft diese Berechtigung nicht.
Optionales `confirm` ist ein Boolean. Ein ausgelassenes Änderungsfeld behält seinen bisherigen Zustand exakt bei; `[]` bedeutet eine explizit leere Menge, sofern die Oberfläche das Leeren erlaubt. `null` ist unzulässig. Übergeben Sie keine Felder eines anderen `scopeSelection`-Modus. Wählen Sie neue explizite Codes nur aus dem verfügbaren Katalog. Bei expliziten Schreibvorgängen werden `tasks_efficiency` und `tasks_flows` zu `tasks` normalisiert.
**Ergebnis.** Bei `confirm: false` oder ohne `confirm` werden `requiresConfirmation: true`, `action`, `id`, ein sicherer `diff` und `confirmHint` zurückgegeben; es wird nichts geschrieben. Zeigen Sie dem Nutzer den Plan und bitten Sie um Bestätigung. Wiederholen Sie danach den Befehl mit `confirm: true`: Berechtigungen und Zustand werden erneut geprüft. Bei Erfolg werden die tatsächlich zugänglichen Gruppen und Bereiche mit `dashboardId` und `changed` zurückgegeben. Ohne Leseberechtigung oder wenn das Lesen nach dem Speichern nicht verfügbar ist, kommen nur `dashboardId` und das bestätigte `changed` zurück. Die Wiederholung einer anwendbaren expliziten Menge ergibt `changed: false`. Das erneute Entfernen einer bereits fehlenden Zuordnung wird mit `DOMAIN_RULE` abgelehnt.
**Fehler.** Die obigen Lesefehler und `DOMAIN_RULE` mit einem sicheren Vorschlag. Erfordert die Gruppenänderung eine Entscheidung über Bereiche, prüfen Sie den Vorschlag und wählen Sie `scopeSelection`; wiederholen Sie den Befehl nicht blind. Bestehende verborgene Zuordnungen behält der Server bei. Im Modus `explicit` darf ein Pflichtbereich einer verbleibenden Gruppe nicht entfernt werden. Erraten Sie keinen neuen verborgenen Code, um ihn explizit zu übergeben; nutzen Sie den Modus `groups`. Veraltete Bereiche werden nur bei explizitem Schreiben bereinigt. Werte von URL-Parametern bleiben unverändert.

### Ziel: „Dashboard erstellen und in CRM anzeigen“
Erstellen Sie das Dashboard mit dem üblichen Tool und merken Sie sich seine ID. Lesen Sie Platzierung und Optionen. Suchen Sie im zurückgegebenen Katalog eine verfügbare Gruppe und einen CRM-Bereich; erraten Sie keine ID und keinen Code. Bereiten Sie die Änderung mit `set_dashboard_placement` vor, zeigen Sie den Plan und wenden Sie ihn nach Bestätigung an. Hinzufügen erfordert Leseberechtigung für das Dashboard und Tarifverfügbarkeit. Das Entfernen einer bestehenden Zuordnung und explizite Bereiche aus einer Gruppe können ohne Dashboard-Leseberechtigung erlaubt sein. Allgemeiner BI-Zugriff, Lizenz und Gruppenberechtigungen werden nach den bestehenden Regeln geprüft. Der Agent hat nicht mehr Zugriff als der Nutzer. Veröffentlichung, Umbenennung, Löschen und Erstellen ohne explizit angegebene Gruppe funktionieren wie bisher.
';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_PLACEMENT_2'] = '## Gruppen und Sichtbarkeitsbereiche eines Dashboards

### `biconnector.builder.dashboard.placement.get`
**Zweck.** Die Platzierung eines Dashboards im Namen des aufrufenden Nutzers lesen.
**Parameter.** `dashboardId` ist die erforderliche positive Dashboard-ID; `contextGroupId` ist die optionale positive ID der Kontextgruppe. Die Methode ignoriert diesen Kontext: Die Dashboard-Leseberechtigung ist unabhängig davon erforderlich.
**Ergebnis.** `dashboardId`, `groups: [{id, name, type}]`, `scopes: [{code, name}]`; nur für den Nutzer zugängliche Daten.
**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.placement.options`
**Zweck.** Verfügbare Platzierungsoptionen und erlaubte Änderungen nach den Regeln der Oberfläche abrufen.
**Parameter.** Erforderliche `dashboardId`, optionale `contextGroupId`; beide sind positive IDs.
**Ergebnis.** `dashboardId`, `groups` mit den Feldern `id`, `name`, `type`, `selectable`, `readonly`, `groupScopes`, der Katalog `scopes`, `selectedGroupIds`, `canClearGroups`, `canModify`, `canModifyScopes`, `published`. Der Katalog expliziter Bereiche wird nur im Kontext einer bereits mit dem Dashboard verknüpften Gruppe mit Berechtigung zur Bereichsänderung zurückgegeben. Bei einer erlaubten Gruppenaktion ohne Leseberechtigung für das Dashboard beschränkt sich die Antwort auf `{dashboardId}`. Diese Antwort verbietet keinen erlaubten Schreibvorgang aus der Gruppe. In der vollständigen Antwort bedeutet `canModify: true`, dass die Aktion erlaubt ist. Bei `canClearGroups: true` enthalten der Katalog und `selectedGroupIds` älterer Dashboard-Typen nur Gruppen mit Leseberechtigung.
**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.placement.update`
**Zweck.** Die Platzierung speichern. Anders als MCP schreibt REST sofort; einen Parameter `confirm` gibt es nicht.
**Parameter.** Erforderliche `dashboardId` und mindestens ein Änderungsfeld:
- `groupIds: [id, ...]` — die vollständige ausgewählte Gruppenmenge;
- `membership: {groupId, action: "add" | "remove"}` — eine Zuordnung, nicht mit `groupIds` kombinierbar;
- `scopeSelection: {mode: "groups"}` — Bereiche nach den Gruppenregeln;
- `scopeSelection: {mode: "explicit", groupId, codes: [code, ...]}` — explizite Bereiche in einer Gruppe, die vor dem Aufruf mit dem Dashboard verknüpft ist.
Ein ausgelassenes Änderungsfeld bleibt exakt erhalten. Ein leeres Array leert die Menge explizit, sofern die Oberfläche dies erlaubt; `null` ist unzulässig. Mischen Sie die `scopeSelection`-Modi nicht. Neue explizite Codes müssen dem Nutzer zugänglich sein; `tasks_efficiency` und `tasks_flows` werden nur bei explizitem Schreiben zu `tasks` normalisiert.
**Ergebnis.** `dashboardId`, bestätigtes `changed` und die tatsächlich zugänglichen `groups`/`scopes`. Nach erfolgreichem Schreiben ohne Leseberechtigung oder bei einem Lesefehler enthält die Antwort nur `dashboardId` und `changed`. Die Wiederholung einer anwendbaren expliziten Menge ergibt `changed: false`; das erneute Entfernen einer fehlenden Zuordnung wird mit `DOMAIN_RULE` abgelehnt.
**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`, `DOMAIN_RULE`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`. Die öffentlichen Daten von `DOMAIN_RULE` dürfen nur sichere `dashboardId`, `changed`, `groupIds`, `scopeCodes` enthalten. Erfordert die Gruppenänderung eine Bereichsauswahl, verwenden Sie den sicheren Vorschlag für den nächsten Befehl mit explizitem `scopeSelection`. Leiten Sie aus fehlenden Feldern keine verborgenen Daten ab.

Die Berechtigungen entsprechen der Oberfläche: Das Dashboard-Formular prüft Bearbeitungsrechte für CUSTOM oder Einstellungsrechte für einen älteren Typ; der Gruppenkontext prüft Abschnittsverwaltung und Gruppen-Leseberechtigung. Hinzufügen erfordert zusätzlich Leseberechtigung für das Dashboard und Tarifverfügbarkeit. Das Entfernen einer bestehenden Zuordnung und explizite Bereiche aus einer Gruppe erfordern keine zusätzliche Dashboard-Leseberechtigung. Bestehende verborgene Zuordnungen bleiben erhalten. Im Modus `explicit` dürfen Pflichtbereiche verknüpfter Gruppen nicht entfernt werden. Neue verborgene Codes dürfen nicht explizit übergeben werden; nutzen Sie `mode: "groups"` für abgeleitete Bereiche. Veraltete Bereiche werden bei explizitem Schreiben bereinigt; Werte von URL-Parametern bleiben erhalten. Rufen Sie für das CRM-Ziel zuerst die Optionen ab und verwenden Sie dann eine verfügbare Gruppe und einen Bereich aus der Antwort. Die bisherigen Methoden zum Erstellen, Umbenennen, Veröffentlichen und Löschen bleiben unverändert.
';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_PLACEMENT_TITLE'] = 'Gruppen und Sichtbarkeitsbereiche eines Dashboards';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_CATALOG_1'] = '## REST-Referenz: Ressource `catalog`

Die allgemeinen Regeln für Antworten und Fehlercodes stehen am Anfang des Abschnitts `ref-rest-dashboard`.

### `biconnector.builder.catalog.get`

**Zweck.** Liste der Methoden `biconnector.builder.*` mit den Fehlercodes jeder Methode. `parameters` ist ein eigenständiges JSON Schema der Argumente jeder Methode; lokale `$ref` werden innerhalb dieses Objekts aufgelöst. Prüfen Sie `required`, `additionalProperties` und `x-domain-rule`. `error_codes` listet Codes auf; die Methodenreferenz beschreibt ihre Bedingungen. REST schreibt sofort und akzeptiert den MCP-Parameter `confirm` nicht. Die Methode beschreibt die API, nicht die Daten des Portals, und braucht daher weder den BI-Builder noch Rechte des Benutzers. Methoden einer Funktion, die für den Benutzer deaktiviert ist, fehlen in der Liste. Das Schema definiert strukturelle Einschränkungen und `x-domain-rule`; die Referenz beschreibt zusätzliche Laufzeitprüfungen. Beispielsweise prüft die Operation beim Aktualisieren die Namensgrenze von 250 Zeichen, das Schema enthält jedoch kein `maxLength`.

**Parameter.** Keine.

**Ergebnis.** `methods` – eine Liste von `{method, error_codes, parameters}`, nach Methodennamen sortiert. Feldmethoden und `biconnector.builder.catalog.get` selbst sind nicht enthalten.

**Fehler.**
- `RATE_LIMIT_EXCEEDED` (429) – das Aufruflimit ist überschritten. Versuchen Sie es später erneut.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_CATALOG_TITLE'] = 'REST-Referenz: Methodenkatalog';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_CHART_1'] = '## REST-Referenz: Ressource `chart`

Die allgemeinen Regeln für Antworten und Fehlercodes stehen am Anfang des Abschnitts `ref-rest-dashboard`. Lesende Methoden prüfen nur das Zugriffsrecht auf BI. Ein Diagramm darf ändern oder löschen, wer mindestens einen Bericht mit diesem Diagramm bearbeiten darf.

### `biconnector.builder.chart.list`

**Zweck.** Liste der Diagramme des Portals. Die Antwort entspricht `list_charts`.

**Parameter.**
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20. Seitengröße.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Wird auf ein Vielfaches von `limit` abgerundet.

**Ergebnis.** `charts` – eine Liste von `{id, chart_name, viz_type, dataset_id, description}`. Dazu `total`, `limit`, `offset` – der tatsächliche Offset – und `has_more`.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI; `FEATURE_DISABLED`, `BI_UNAVAILABLE` – BI hat nicht geantwortet; `INVALID_ARGUMENT`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.chart.get`

**Zweck.** Die Konfiguration eines Diagramms. Die Antwort entspricht `get_chart`. Rufen Sie die Methode vor `biconnector.builder.chart.config.set` auf: Diese ersetzt die Konfiguration vollständig.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich. `id` aus `biconnector.builder.chart.list`.

**Ergebnis.** `id`, `name`, `description`, `viz_type`, `dataset_id`, `datasource_type`, `params`, `owners`, `dashboards` – die Felder sind bei `get_chart` im Abschnitt `ref-mcp-charts` beschrieben.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI; `FEATURE_DISABLED`; `NOT_FOUND` – das angefragte Diagramm wurde nicht gefunden; `BI_UNAVAILABLE` – BI hat nicht geantwortet, oder das angefragte Diagramm lässt sich anhand der Antwort nicht identifizieren; `INVALID_ARGUMENT` – ungültige `chartId`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.chart.add`

**Zweck.** Erstellt ein Diagramm auf Basis eines vorhandenen Datensatzes. Die Antwort entspricht `create_chart`. Das neue Diagramm ist in keinem Bericht enthalten: Fügen Sie es mit `biconnector.builder.dashboard.content.set` hinzu. Wie Sie Datensatz und Spalten wählen, steht bei `create_chart` im Abschnitt `ref-mcp-charts`.

**Parameter.**
- `name` – nicht leere Zeichenfolge, erforderlich. Diagrammname.
- `datasetId` – Ganzzahl ab 1, erforderlich. `id` aus `biconnector.builder.dataset.list`.
- `vizType` – erforderlich: `bar`, `line`, `scatter`, `pie`, `table` oder `big_number`.
- `temporalColumn` – Zeichenfolge, erforderlich. Die Datumsspalte, über die das Diagramm auf den Datumsfilter des Berichts reagiert.
- `metrics`, `dimensions`, `xAxis`, `filters`, `rowLimit`, `sortBy`, `sortDirection`, `xAxisTitle`, `yAxisTitle`, `showLegend`, `legendPosition`, `numberFormat` – wie bei `create_chart`.
- `description` – Zeichenfolge, standardmäßig leer. Diagrammbeschreibung.

**Ergebnis.** `id`, `name`, `viz_type`, `dataset_id` des neuen Diagramms.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI oder kein Recht zum Bearbeiten von Berichten; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – ungültige Konfiguration, die Fehlermeldung nennt den Grund; `RATE_LIMIT_EXCEEDED`.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_CHART_2'] = '## REST-Referenz: Diagramme bearbeiten und Daten abrufen

### `biconnector.builder.chart.update`

**Zweck.** Ändert Titel und Beschreibung eines Diagramms. Typ, Datensatz und Abfragefelder bleiben unverändert: Dafür gibt es `biconnector.builder.chart.config.set`. Die Antwort entspricht der von `update_chart_metadata` mit Bestätigung.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.
- `name` – nicht leere Zeichenfolge. Fehlt der Parameter, bleibt der Titel unverändert.
- `description` – Zeichenfolge. Eine leere Zeichenfolge löscht die Beschreibung; fehlt der Parameter, bleibt die Beschreibung unverändert.

Übergeben Sie mindestens einen der Parameter `name` und `description`.

**Ergebnis.** `id`, `name` und `description`, wenn sie übergeben wurde.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI oder kein Recht, eines der Dashboards mit diesem Diagramm zu bearbeiten, auch wenn das Diagramm in keinem Dashboard enthalten ist; `FEATURE_DISABLED`; `NOT_FOUND` – das angefragte Diagramm wurde nicht gefunden; `BI_UNAVAILABLE` – BI hat nicht geantwortet oder das angefragte Diagramm lässt sich anhand der Antwort nicht identifizieren; `INVALID_ARGUMENT` – nichts zu ändern oder leerer `name`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.chart.config.set`

**Zweck.** Ersetzt die Konfiguration eines Diagramms vollständig: Typ, Datensatz, Metriken, Dimensionen, X-Achse, Filter, `rowLimit` und Datumsspalte. Ein nicht übergebenes Feld erhält seinen Standardwert, nicht den bisherigen. Lesen Sie das Diagramm deshalb zuerst mit `biconnector.builder.chart.get` und übergeben Sie alles, was erhalten bleiben soll. Titel und Beschreibung bleiben unverändert. Die Antwort entspricht der von `replace_chart_config` mit Bestätigung.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.
- `datasetId`, `vizType`, `temporalColumn` – erforderlich, wie bei `biconnector.builder.chart.add`.
- `metrics`, `dimensions`, `xAxis`, `filters`, `rowLimit`, `sortBy`, `sortDirection`, `xAxisTitle`, `yAxisTitle`, `showLegend`, `legendPosition`, `numberFormat` – wie bei `biconnector.builder.chart.add`.

**Ergebnis.** `id`, `name`, `viz_type`.

**Fehler.** `ACCESS_DENIED` – wie bei `biconnector.builder.chart.update`; `FEATURE_DISABLED`; `NOT_FOUND` – das angefragte Diagramm oder der Datensatz wurde nicht gefunden; `BI_UNAVAILABLE` – BI hat nicht geantwortet oder das angefragte Diagramm lässt sich anhand der Antwort nicht identifizieren; `INVALID_ARGUMENT` – ungültige Konfiguration, der Fehlertext nennt den Grund; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.chart.delete`

**Zweck.** Löscht ein Diagramm endgültig und entfernt es aus allen Dashboards. Die Dashboards selbst und ihre anderen Diagramme bleiben erhalten. Die Antwort entspricht der von `delete_chart` mit Bestätigung.

**Parameter.**
- `chartId` – Ganzzahl ab 1, erforderlich.

**Ergebnis.** `{deleted: true, id, name}`. Ist das Diagramm bereits gelöscht: `deleted: true` und `already_deleted: true`.

**Fehler.** `ACCESS_DENIED` – wie bei `biconnector.builder.chart.update`; `FEATURE_DISABLED`, `BI_UNAVAILABLE` – BI hat nicht geantwortet; `INVALID_ARGUMENT` – ungültige `chartId`; `DESTRUCTIVE_BUDGET_EXCEEDED`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.chart.data.get`

**Zweck.** Gibt Datenzeilen von bis zu 5 Diagrammen eines Dashboards zurück, das der Nutzer ansehen darf. Die Antwort entspricht der von `get_chart_data`. Rufen Sie die Methode nach `biconnector.builder.dashboard.get` auf, und nur, wenn der Nutzer konkrete Zeilen braucht.

**Parameter.**
- `dashboardId` – Ganzzahl ab 1, erforderlich.
- `chartIds` – Liste von 1 bis 5 ganzzahligen `id` der Diagramme aus `biconnector.builder.dashboard.get`, erforderlich.
- `appliedFilters` – wie bei `biconnector.builder.dashboard.get`, standardmäßig leer. Hat der Nutzer keinen Zeitraum genannt, übergeben Sie `period` nicht: Der Server wendet den Standardzeitraum des Dashboards an.
- `urlParams` – wie bei `biconnector.builder.dashboard.get`. Bei einem Dashboard mit Parametern übergeben Sie diese ausdrücklich.
- `rowLimit` – Ganzzahl von 1 bis 300, standardmäßig 20. Zeilen pro Diagramm.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Für die nächste Seite um `rowLimit` erhöhen, solange `has_more: true`.
- `sortBy` – Zeichenfolge bis 255 Zeichen, standardmäßig leer. Spalte, nach der vor dem Kürzen sortiert wird; bei leerem Wert gilt die Reihenfolge des Servers.
- `sortOrder` – `asc` oder `desc`, standardmäßig `desc`.

**Ergebnis.** `applied_filters`, `dashboard`, `charts`, `filter_coverage` und manchmal `missing_chart_ids` – die Felder sind bei `get_chart_data` im Abschnitt `ref-mcp-dashboards` beschrieben.

**Fehler.** `NOT_FOUND` – das Dashboard existiert nicht; `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – leere `chartIds`, mehr als 5 Diagramme, eine `id` kleiner als 1, keines der Diagramme gefunden sowie dieselben Gründe wie bei `biconnector.builder.dashboard.get`; `DOMAIN_RULE`, `RATE_LIMIT_EXCEEDED`.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_CHART_TITLE'] = 'REST-Referenz: Diagramme';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_DASHBOARD_1'] = '## REST-Referenz: Ressource `dashboard`

REST-Methoden `biconnector.builder.*` werden als Nutzer des Webhooks oder der OAuth-Anwendung mit Berechtigung `biconnector` aufgerufen. Bei Erfolg enthält `result` die Daten. Bei Ablehnung enthält `error` die Felder `code`, `message` und gelegentlich `data`. Argumente mit ungültigen Typen oder Wertebereichen lehnt REST vor dem Methodenaufruf ab. Sind BI-Builder-Methoden für den Nutzer deaktiviert, antwortet die Methode wie eine nicht vorhandene.

REST-Methoden haben keinen Bestätigungsschritt: Schreibaufrufe ändern Daten sofort. Holen Sie vor Änderung oder Löschung die ausdrückliche Zustimmung des Nutzers ein; ausgenommen ist das Paket `biconnector.builder.dashboard.layout.apply`, das keine Zustimmung braucht.

Allgemeine Layoutregeln und 15 Operationen: `start`. layout.get nutzt Read-Quote, layout.apply Write-Quote, auch bei dryRun; Feature-/BI-/Zugriffs- und Quotenprüfungen bleiben bestehen. Bei deaktiviertem `BuilderAgentSkill` fehlen neue MCP-Aufrufe in Liste/Index der Agentenwerkzeuge, neue REST-Aufrufe antworten vor der Quote mit 404; REST erfordert auch `BuilderRest`.

Fehlercodes:

- `ACCESS_DENIED` (403): BI-Tool vom Administrator deaktiviert, kein BI-Zugriff, keine Objekt- oder Aktionsberechtigung, Market-Abonnement abgelaufen oder Dashboard im Tarif gesperrt.
- `FEATURE_DISABLED` (403): BI-Builder nicht im Tarif enthalten. Wiederholung hilft nicht.
- `NOT_FOUND` (404): Objekt fehlt, Dashboard oder Datensatz.
- `NOT_CUSTOM` (409): System- oder Market-Dashboard. Nur in Bitrix24 erstellte Dashboards sind bearbeitbar.
- `PUBLISHED_REPORT` (409): Dashboard veröffentlicht, nur Entwürfe bearbeitbar. Kopie mit `biconnector.builder.dashboard.copy` erstellen und bearbeiten.
- `BI_UNAVAILABLE` (409): Portal noch nicht mit BI verbunden, BI oder Dashboard wird vorbereitet, Dashboard vorübergehend nicht verfügbar oder BI antwortet nicht. Später erneut versuchen.
- `INVALID_ARGUMENT` (400): ungültiges Argument; Text nennt den Grund.
- `DOMAIN_RULE` (400): BI oder BI-Builder lehnt Anfrage ab; Text nennt den Grund.
- `DESTRUCTIVE_BUDGET_EXCEEDED` (429): Limit unwiderruflicher Aktionen überschritten: höchstens 10 verschiedene Objekte pro Minute. Wiederholung für dasselbe Objekt verbraucht das Limit nicht. Warten Sie `retryAfter` Sekunden und wiederholen Sie denselben Aufruf, ohne dem Benutzer einen Fehler zu melden.
- `RATE_LIMIT_EXCEEDED` (429): Aufruflimit überschritten. Später erneut versuchen.

### `biconnector.builder.dashboard.list`

**Zweck.** Dashboards, die der Nutzer lesen darf. Antwort wie bei `list_dashboards`.

**Parameter.**

- `query`: Zeichenfolge, standardmäßig leer. Teil des Titels oder der Beschreibung.
- `offset`: Ganzzahl ab 0, Standard 0. Bis zu 50 Dashboards pro Seite.

**Ergebnis.** `dashboards` als Liste von `{id, title, type, description, requiresScope}`, `has_more`, `total`. Ohne Dashboardberechtigungen erhält der Nutzer eine leere Liste.

**Fehler.** `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.get`

**Zweck.** Dashboardstruktur: Diagramme mit Aggregaten und Filter, ohne Datenzeilen. Antwort wie bei `get_dashboard_meta`.

**Parameter.**

- `dashboardId`: erforderliche Ganzzahl ab 1.
- `appliedFilters`: Liste von `{name, value}`; `name` ist Zeichenfolge, `value` Objekt oder Array. Zeitraum: `{"name": "period", "value": {"from": "YYYY-MM-DD", "to": "YYYY-MM-DD"}}`.
- `urlParams`: Objekt mit Dashboardparameterwerten.

**Ergebnis.** `dashboard`, `caller_filters`, `charts`, `available_filters` und gelegentlich `meta` und `filter_coverage`; Felder bei `get_dashboard_meta` in `ref-mcp-dashboards` beschrieben.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`: ungültige Form von `appliedFilters`, unbekannter Filter, ungültiger Zeitraum, Dashboardparameterwert fehlt/ungültig; `DOMAIN_RULE`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.filter.values`

**Zweck.** Werte eines Dashboardfilters. Antwort wie bei `get_filter_values`.

**Parameter.**

- `dashboardId`: erforderliche Ganzzahl ab 1.
- `filterColumn`: erforderliche Zeichenfolge. Spalte aus `available_filters[].column`.
- `search`: Zeichenfolge bis 200 Zeichen, standardmäßig leer.
- `limit`: Ganzzahl 1..50, Standard 20.
- `appliedFilters`: wie bei `biconnector.builder.dashboard.get`.
- `urlParams`: wie bei `biconnector.builder.dashboard.get`.

**Ergebnis.** `column`, `values_for_display`, `values_for_filter`, `has_more`. Filterwerte aus `values_for_filter` übergeben.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`: leere/unbekannte Spalte und dieselben Gründe wie bei `biconnector.builder.dashboard.get`; `DOMAIN_RULE`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.parameters.search`

**Zweck.** Dashboardparameterwerte zur Nutzerauswahl. Antwort wie bei `search_dashboard_parameters`.

**Parameter.**

- `dashboardId`: erforderliche Ganzzahl ab 1.
- `search`: Zeichenfolge bis 200 Zeichen, standardmäßig leer.
- `offset`: Ganzzahl, Standard 0. Versatz der Werteseite.

**Ergebnis.** `dashboardId`, `required`, `parameters` als Liste von `{paramCode, paramTitle, availableValues, offset, hasMore}`.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`, `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.layout.get`

**Zweck.** Liest unverändert das Layout eines zugänglichen Dashboards, auch eines veröffentlichten. Gemeinsamer Vertrag: `start`.

**Parameter.** `dashboardId`: erforderliche Ganzzahl ≥1.

**Ergebnis.** `id`, `published`, `version`, `layout`, `warnings`; verschachtelte Felder und Grenzen: `start`; REST-Hülle am Anfang dieses Abschnitts.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `INVALID_ARGUMENT`: `dashboardId` ist keine ganze Zahl größer als 0; `DOMAIN_RULE`: beschädigte Quelle/kein Layout trotz Diagrammen oder Limit überschritten, `data: {rule, problems, limit, value}` je nach Grund; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `RATE_LIMIT_EXCEEDED`. Bestehende Strukturfehler: `warnings`.';
$MESS["BICONNECTOR_AGENT_GUIDE_REF_REST_DASHBOARD_2"] = "## REST-Referenz: Dashboards bearbeiten

REST: Metadaten, Inhalte und Löschung sind auf eigene Entwürfe beschränkt. MCP lehnt Metadaten- und Inhaltsänderungen veröffentlichter Dashboards ab, erlaubt aber bestätigtes Löschen. Bearbeiten Sie eine Kopie: `biconnector.builder.dashboard.copy`.

### `biconnector.builder.dashboard.add`

**Zweck.** Erstellt einen leeren Dashboardentwurf. Antwort wie bei `create_dashboard`. Diagramme und Filter mit `biconnector.builder.dashboard.content.set` hinzufügen.

**Parameter.**
- `name`: erforderliche Zeichenfolge mit 1..128 Zeichen. Dashboardname.
- `description`: optionale Zeichenfolge bis 2000 Zeichen. Beschreibung eines neuen Dashboards wie im Formular \"Über den Bericht\"; auch in der Antwort. Bei `reused: true` bleibt die bisherige Beschreibung erhalten.

**Ergebnis.** `id`, `name`, `published: false` für ein neues Dashboard. Hat der Nutzer bereits ein eigenes Dashboard mit diesem Namen, liefert die Methode es mit `reused: true`, ohne ein neues zu erstellen; `published` spiegelt den aktuellen Status des gefundenen Dashboards wider. Ein vom vorherigen Aufruf nicht vollständig in BI erstelltes Dashboard wird zuerst fertiggestellt.

**Fehler.** `ACCESS_DENIED`: kein BI-Zugriff, keine Dashboard-Bearbeitungsberechtigung oder keine bearbeitbaren Dashboard-Gruppen; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`: leeres `name`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.update`

**Zweck.** Benennt einen Dashboardentwurf um oder ändert seine Beschreibung. Behält Diagramme, Filter und Veröffentlichung bei. Antwort wie bei bestätigtem `update_dashboard_metadata`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ab 1.
- `name`: optionale Zeichenfolge mit 1..128 Zeichen. Neuer Name.
- `description`: optionale Zeichenfolge bis 2000 Zeichen. Neue Beschreibung wie im Formular \"Über den Bericht\"; eine leere Zeichenfolge löscht sie. Mindestens eines von `name` und `description` ist erforderlich, sonst `INVALID_ARGUMENT` \"Nothing to update\". Eine geänderte Beschreibung steht in der Antwort; `biconnector.builder.dashboard.get` liefert eine nicht leere Beschreibung in `dashboard.description`.

**Ergebnis.** `id`, `name`, `published`.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`: keine Dashboard-Bearbeitungsberechtigung; `NOT_CUSTOM`, `PUBLISHED_REPORT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`: leeres `name`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.content.set`

**Zweck.** Ersetzt Diagrammlayout, Filter oder beides eines Dashboardentwurfs vollständig. Immer die gesamte Liste übergeben, keine Ergänzung. Behält Name und Veröffentlichung bei. Antwort wie bei bestätigtem `set_dashboard_content`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ab 1.
- `charts`: gesamte Diagrammliste des Dashboards, bis 50 Einträge. Eintrag wie bei `set_dashboard_content`: `chartId`, `width`, `height`, `sliceName`.
- `filters`: gesamte Filterliste, bis 20 Einträge. Eintrag wie bei `set_dashboard_content`: `name`, `filterType`, `datasetId`, `column`, `chartIds`, `defaultValue`.

Mindestens eines von `charts` und `filters` übergeben; beide als Listen, nicht als Objekte. Das Dashboard braucht immer einen `time_range`-Filter mit nicht leerem `defaultValue`. Für die ersten Diagramme `charts` und `filters` gemeinsam übergeben. Zum Umbenennen `biconnector.builder.dashboard.update` aufrufen.

**Ergebnis.** `id`, `name`, `published`, `charts_count` und `filters_count`: Anzahl übergebener Diagramme und Filter oder `null`, wenn ein Teil fehlt.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `NOT_CUSTOM`, `PUBLISHED_REPORT`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT`: weder `charts` noch `filters`, Teil als Objekt, mehr als 50 Diagramme oder 20 Filter, kein `time_range`, ungültiger Eintrag: Text nennt Nummer und Grund; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.copy`

**Zweck.** Kopiert ein für den Nutzer lesbares Dashboard in einen neuen Entwurf. Die Kopie erhält Tags, Bereiche, Dashboardparameter und Gruppen des Originals. Ursprungsberechtigungen werden nur für die Rollen des Nutzers übertragen, wie beim Kopieren in der Oberfläche.

Eine Berichtskopie verwendet dieselben Diagramme wie das Original: `dashboard.copy` dupliziert keine Diagramme. Änderungen an Daten, Konfiguration oder Darstellung eines gemeinsamen Diagramms wirken sich auf alle Berichte aus. Um nur die Kopie zu ändern, erstellen Sie zuerst eigene Diagramme und ersetzen Sie die gemeinsamen Diagramme mit `dashboard.content.set` oder über das Layout. Ändern Sie gemeinsame Diagramme erst nach dem Ersetzen.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ab 1.

**Ergebnis.** `id`, `name`, `published: false` der Kopie. Der Name entsteht wie beim Kopieren in der Oberfläche.

**Fehler.** `NOT_FOUND`: Dashboard fehlt oder nicht lesbar; `ACCESS_DENIED`: keine Kopierberechtigung; `FEATURE_DISABLED`, `BI_UNAVAILABLE`: Dashboard noch nicht mit BI verbunden oder BI antwortet nicht; `INVALID_ARGUMENT`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.delete`

**Zweck.** Löscht einen eigenen Dashboardentwurf des Portals dauerhaft. Diagramme bleiben erhalten. Veröffentlichte Dashboards löscht der Nutzer in der BI-Builder-Oberfläche. Antwort wie bei bestätigtem `delete_dashboard`.

**Parameter.**
- `dashboardId`: erforderliche Ganzzahl ab 1.

**Ergebnis.** `{deleted: true, id, name}`. Bereits gelöscht: `deleted: true` und `already_deleted: true`.

**Fehler.** `ACCESS_DENIED`: keine Dashboard-Löschberechtigung; `FEATURE_DISABLED`, `NOT_CUSTOM`, `PUBLISHED_REPORT`: Dashboard veröffentlicht; `BI_UNAVAILABLE`, `DOMAIN_RULE`: Dashboard hat Kopien, `data` enthält `reason: \"has_copies\"`, zuerst Kopien löschen; `DESTRUCTIVE_BUDGET_EXCEEDED`: `data` enthält `retryAfter`, Wartezeit in Sekunden; `INVALID_ARGUMENT`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dashboard.layout.apply`

**Zweck.** Atomares Paket der 15 Layoutoperationen aus `start`, ohne Nutzerbestätigung. `dryRun` prognostiziert ohne Speicherung und erlaubt veröffentlichte Dashboards.

**Parameter.** `dashboardId`: erforderliche Ganzzahl ≥1; `operations`: erforderliche Liste mit 1..50 Einträgen, ≤10 Ergänzungen; `version`: Zeichenfolge, zum Schreiben erforderlich; `dryRun`: boolean, Standard false. Schema, Selektoren und Standardwerte: `start`.

**Ergebnis.** `id`, `published`, `version`, `layout`, `warnings`, `dryRun`, `changed`, `baseVersion`, `summary`; verschachtelte Felder: `start`. Nach Speicherung entspricht die Ergebnisversion dem nächsten Lesen; dryRun lässt die gespeicherte Version unverändert.

**Fehler.** `NOT_FOUND`, `ACCESS_DENIED`, `NOT_CUSTOM`, `PUBLISHED_REPORT`: nur beim Schreiben, Entwurf mit `biconnector.builder.dashboard.copy` erstellen; `INVALID_ARGUMENT` (400): Operationsfehler mit `data: {index, operation, reason}`; fehlende Version/keine Änderung ohne operation: `validation[]` mit Meldung, ohne `data.reason`; `VERSION_CONFLICT` (409): `data: {reason, version}`, bei `stale`/`busy` erneut lesen; `DOMAIN_RULE`: `data: {rule, problems, limit, value}` je nach Grund; `FEATURE_DISABLED`, `BI_UNAVAILABLE`: `reason: write_unknown`: zuerst erneut lesen, Speicherergebnis unbekannt; `RATE_LIMIT_EXCEEDED` mit `retryAfter`. Alle Bedingungen und Atomarität: `start`.";
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_DASHBOARD_TITLE'] = 'REST-Referenz: Berichte';
$MESS["BICONNECTOR_AGENT_GUIDE_REF_REST_DATASET_1"] = "## REST-Referenz: Ressource `dataset`

Die allgemeinen Regeln für Antworten und Fehlercodes stehen am Anfang des Abschnitts `ref-rest-dashboard`. Lesende Methoden prüfen nur das Zugriffsrecht auf BI. Zum Erstellen eines Datensatzes braucht der Benutzer das Recht zum Bearbeiten von Berichten; ändern oder löschen darf er nur eigene Datensätze.

### `biconnector.builder.dataset.list`

**Zweck.** Liste der Datensätze des Portals. Die Antwort entspricht `list_datasets`.

**Parameter.**
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20. Seitengröße.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Wird auf ein Vielfaches von `limit` abgerundet.

**Ergebnis.** `datasets` – eine Liste von `{id, table_name, schema, is_virtual, description, sql_preview}`; `schema` und `sql_preview` sind nicht immer vorhanden. Dazu `total`, `limit`, `offset` und `has_more`.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI; `FEATURE_DISABLED`, `BI_UNAVAILABLE` – BI hat nicht geantwortet; `INVALID_ARGUMENT`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dataset.get`

**Zweck.** Vollständige Beschreibung eines Datensatzes mit seinen Spalten. Die Antwort entspricht `get_dataset`.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich. `id` aus `biconnector.builder.dataset.list`.

**Ergebnis.** `id`, `table_name`, `description`, `is_virtual`, `sql` und `columns` – die Felder sind bei `get_dataset` im Abschnitt `ref-mcp-datasets` beschrieben.

**Fehler.** `NOT_FOUND` – den Datensatz gibt es nicht; `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – ungültige `datasetId`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dataset.add`

**Zweck.** Erstellt einen virtuellen Datensatz aus einer eigenen SELECT-Abfrage. Die Antwort entspricht `create_dataset_from_sql`. Für eine einfache Auswahl von Spalten einer Tabelle nehmen Sie `biconnector.builder.dataset.addfromtable`.

**Parameter.**
- `datasetName` – Zeichenfolge, erforderlich. Ein im Portal eindeutiger Name.
- `sql` – Zeichenfolge, erforderlich. Ein einzelnes SELECT für die BI-Datenbank auf Trino. Geben Sie Tabellen als `\"bitrix24\".\"TABLE_NAME\"` an.

**Ergebnis.** `id`, `name` und das gespeicherte `sql` des neuen Datensatzes.

**Fehler.** `ACCESS_DENIED` – kein Zugriffsrecht auf BI oder kein Recht zum Bearbeiten von Berichten; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – leerer `datasetName` oder leeres `sql`; `DOMAIN_RULE` – ein Datensatz mit diesem Namen existiert bereits, der Text nennt seine `id`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dataset.addfromtable`

**Zweck.** Erstellt einen virtuellen Datensatz als Auswahl von Spalten einer BI-Tabelle. Die Antwort entspricht `create_virtual_dataset`. Die Tabelle finden Sie mit `biconnector.builder.table.list`, die Spalten mit `biconnector.builder.table.schema.get`.

**Parameter.**
- `datasetName` – Zeichenfolge, erforderlich. Ein im Portal eindeutiger Name.
- `sourceTable` – Zeichenfolge, erforderlich. Tabelle aus `biconnector.builder.table.list`.
- `columns` – erforderliche Liste von Zeichenfolgen mit Spaltennamen aus dem Tabellenschema. Builder trimmt Rand-Leerzeichen und entfernt leere Zeichenfolgen; mindestens eine muss verbleiben. Eine zusätzliche BI-Prüfung verlangt Namen nach `^[A-Za-z_][A-Za-z0-9_]*\$`: Ein ungültiger Name führt zur Ablehnung; Duplikate werden entfernt. Dies ist eine Laufzeitregel, kein `pattern` im Katalogschema.
- `sourceSchema` – Zeichenfolge, standardmäßig leer. Schema der Tabelle; leer – das Standardschema von BI.

**Ergebnis.** `id`, `name`, `sql`, `source_table`, `source_schema`, `columns` des neuen Datensatzes.

**Fehler.** `ACCESS_DENIED`, `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – leerer `datasetName`, leere `sourceTable` oder leere Spaltenliste; `DOMAIN_RULE` – ein Datensatz mit diesem Namen existiert bereits; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.dataset.update`

**Zweck.** Ändert SQL, Namen oder Spalten eines eigenen Datensatzes. Die Liste ersetzt die bisherige vollständig: Spalten, die nicht in der Liste stehen, werden entfernt, und Diagramme auf ihrer Basis können fehlschlagen. Lesen Sie den Datensatz zuerst mit `biconnector.builder.dataset.get`. Die Antwort entspricht `update_dataset` mit Bestätigung.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich.
- `columns` – vollständige Liste der Spalten, optional, mindestens eine. Element: `name` und `type` – `INT`, `STRING`, `DOUBLE`, `DATE` oder `DATETIME`.
- `sql` – neue Abfrage eines Datensatzes aus SQL: ein `SELECT` nur zum Lesen. Ohne Angabe bleibt die bisherige Abfrage. Die Spalten werden aus der neuen Abfrage neu gelesen. Fehlt Diagrammen eine echte Spalte oder ist ihr Typ mit einem Aggregat inkompatibel, lehnt der Aufruf mit Diagramm- und Spaltennamen ab und prüft die Wiederherstellung; ohne erfolgreiches Lesen ist der vorherige Zustand nicht bestätigt.
- `datasetName` – neuer eindeutiger Name, nur für einen aus SQL erstellten Datensatz. `sql` und `datasetName` lassen sich unabhängig ändern. Bei physischen Datensätzen können Sie `columns` ändern; der aktuelle Name nach Entfernen äußerer Leerzeichen ändert nichts. Geben Sie mindestens eines von `columns`, `sql`, `datasetName` an.

**Ergebnis.** `{updated: true, id, name, columns}`. Bei übergebenem `sql` enthält die Antwort auch das gespeicherte `sql`.

**Fehler.** `NOT_FOUND` – den Datensatz gibt es nicht; `ACCESS_DENIED` – auch wenn der Benutzer nicht Eigentümer des Datensatzes ist; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `INVALID_ARGUMENT` – leere Spaltenliste, Spalte ohne Namen oder mit nicht unterstütztem Typ; `DOMAIN_RULE` – Namenskonflikt oder unbestätigtes Speichern von SQL/Namen; `RATE_LIMIT_EXCEEDED`.

Reihenfolge: `sql` speichern und prüfen, dann `datasetName`, dann vollständiger Ersatz durch übergebenes `columns`. Lassen Sie bei reiner SQL-Änderung `columns` weg. Namen: bis zu 250 Zeichen. Spaltennamen werden getrimmt und dürfen nicht leer sein; die Regex für das Erstellen gilt nicht. Bei `sql` oder `datasetName` enthält die Antwort gespeicherte Namen und Spalten. Bei nur `columns` listet sie den angeforderten Satz; vorhandene Spalten behalten ihre Typen. Prüfen Sie tatsächliche Typen und Schreibweise durch Lesen. Lesen Sie nach Fehlern oder unklarem Ausgang zuerst den Datensatz: Ohne Lesen ist die Wiederherstellung nicht bestätigt. Es gibt keine Kontrolle paralleler Änderungen.

`COUNT(*)` erfordert keine physische Spalte `*`. `COUNT` eines echten Feldes erfordert dieses Feld; `SUM` erfordert ein vorhandenes Feld mit numerischem Typ.

Die Quellenprüfung von neuem `sql` vor dem Schreiben und die durch Lesen bestätigte Wiederherstellung folgen `update_dataset` in `ref-mcp-datasets`.

Für REST: `INVALID_ARGUMENT` bedeutet ungültiges SELECT, SQL oder Umbenennen eines physischen Datensatzes, zu langer Name oder inkompatible Diagrammabhängigkeiten; bei Abhängigkeitsfehlern ist `validation[].field` gleich `sql`. `DOMAIN_RULE` bedeutet Namenskonflikt oder BI hat das angeforderte SQL/den Namen nicht gespeichert. `FEATURE_DISABLED` umfasst auch einen alten BI-Proxy ohne Wiederherstellungsunterstützung. `BI_UNAVAILABLE` bedeutet BI-Ausfall oder unbestätigte Wiederherstellung. Lesen Sie zuerst den Text und gegebenenfalls `retryAfter`; dieselbe Schreiboperation vor dem Lesen des Zustands zu wiederholen ist unsicher.

### `biconnector.builder.dataset.delete`

**Zweck.** Löscht einen eigenen Datensatz endgültig. Diagramme auf Basis dieses Datensatzes funktionieren danach nicht mehr: Löschen Sie sie vorher oder stellen Sie sie auf einen anderen Datensatz um. Die Antwort entspricht `delete_dataset` mit Bestätigung.

**Parameter.**
- `datasetId` – Ganzzahl ab 1, erforderlich.

**Ergebnis.** `{deleted: true, id, name}`. Ist der Datensatz bereits gelöscht: `deleted: true` und `already_deleted: true`.

**Fehler.** `ACCESS_DENIED` – auch wenn der Benutzer nicht Eigentümer des Datensatzes ist; `FEATURE_DISABLED`, `BI_UNAVAILABLE`, `DESTRUCTIVE_BUDGET_EXCEEDED`, `INVALID_ARGUMENT`, `RATE_LIMIT_EXCEEDED`.";
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_DATASET_TITLE'] = 'REST-Referenz: Datensätze';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_GUIDE_1'] = '## REST-Referenz: Ressource `guide`

Die allgemeinen Regeln für Antworten und Fehlercodes stehen am Anfang des Abschnitts `ref-rest-dashboard`.

### `biconnector.builder.guide.get`

**Zweck.** Dieser Leitfaden: das Inhaltsverzeichnis oder ein Abschnitt. Der Text ist derselbe wie bei `get_bi_guide`. Ist der Leitfaden deaktiviert, antwortet die Methode, als gäbe es sie nicht.

**Parameter.**
- `section` – Zeichenfolge bis 64 Zeichen, optional. ID eines Abschnitts aus dem Inhaltsverzeichnis. Ohne sie liefert die Methode das Inhaltsverzeichnis.

**Ergebnis.** Inhaltsverzeichnis: `revision`, `language`, `rules`, `start` und `sections` – eine Liste von `{id, title, bytes}`. Abschnitt: `revision`, `language`, `id`, `title`, `text` und `next` – der nächste Abschnitt oder `null` nach dem letzten.

**Fehler.**
- `NOT_FOUND` (404) – den Abschnitt gibt es nicht. `data` enthält `section` und `allowed` – die gültigen Abschnitte.
- `ACCESS_DENIED` (403) – der Administrator hat das BI-Tool deaktiviert, oder der Benutzer hat kein Zugriffsrecht auf BI.
- `FEATURE_DISABLED` (403) – der BI-Builder ist im Tarif deaktiviert.
- `BI_UNAVAILABLE` (409) – der Abschnitt ist in dieser Modulversion beschädigt, `data` enthält `section`; eine Wiederholung hilft nicht. Derselbe Code ohne `section` auf eine Anfrage des Inhaltsverzeichnisses, mit einem Text zum Inhaltsverzeichnis des Leitfadens, bedeutet: Die Regeln sind beschädigt; eine Wiederholung hilft nicht. Sonst bedeutet der Code ohne `section`: Das Portal ist noch nicht mit BI verbunden.
- `INVALID_ARGUMENT` (400) – `section` ist länger als 64 Zeichen.
- `RATE_LIMIT_EXCEEDED` (429) – das Aufruflimit ist überschritten.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_GUIDE_TITLE'] = 'REST-Referenz: Leitfaden';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_TABLE_1'] = '## REST-Referenz: Ressource `table`

Die allgemeinen Regeln für Antworten und Fehlercodes stehen am Anfang des Abschnitts `ref-rest-dashboard`. Tabellen sind die physischen Tabellen der BI-Datenbank, die Quellen neuer Datensätze. Beide Methoden erfordern das Recht zum Bearbeiten von Berichten.

### `biconnector.builder.table.list`

**Zweck.** Liste der physischen Tabellen der BI-Datenbank. Die Antwort entspricht `list_bi_tables`.

**Parameter.**
- `schema` – Zeichenfolge, standardmäßig leer. Schema; leer – das Standardschema von BI.
- `limit` – Ganzzahl von 1 bis 50, standardmäßig 20.
- `offset` – Ganzzahl ab 0, standardmäßig 0. Für die nächste Seite `limit` addieren.

**Ergebnis.** `tables` – eine Liste von `{name, type, schema}`; `type` und `schema` sind nicht immer vorhanden. Dazu `database_id`, `total`, `limit`, `offset` und `has_more`.

**Fehler.** `ACCESS_DENIED` – kein Recht zum Bearbeiten von Berichten; `FEATURE_DISABLED`, `BI_UNAVAILABLE` – BI hat nicht geantwortet; `INVALID_ARGUMENT`; `RATE_LIMIT_EXCEEDED`.

### `biconnector.builder.table.schema.get`

**Zweck.** Die Spalten einer BI-Tabelle: Namen und Typen. Die Antwort entspricht `get_bi_table_schema`. Die Namen unterscheiden Groß- und Kleinschreibung: Geben Sie sie unverändert weiter.

**Parameter.**
- `tableName` – Zeichenfolge, erforderlich. Tabelle aus `biconnector.builder.table.list`.
- `schema` – Zeichenfolge, standardmäßig leer. Schema; leer – das Standardschema von BI.

**Ergebnis.** `tableName`, `schema` und `columns` – eine Liste von `{name, type, nullable}`.

**Fehler.** `ACCESS_DENIED` – kein Recht zum Bearbeiten von Berichten; `FEATURE_DISABLED`, `BI_UNAVAILABLE` – BI hat nicht geantwortet; `INVALID_ARGUMENT` – leerer `tableName`; `RATE_LIMIT_EXCEEDED`.';
$MESS['BICONNECTOR_AGENT_GUIDE_REF_REST_TABLE_TITLE'] = 'REST-Referenz: BI-Tabellen';
$MESS['BICONNECTOR_AGENT_GUIDE_RULES'] = '## Regeln

- Lesen Sie den Leitfaden, bevor Sie zum ersten Mal einen Bericht, ein Diagramm oder einen Datensatz ändern. Beginnen Sie mit dem Abschnitt `start` und folgen Sie `next`.
- Ändern Sie nur, worum der Benutzer bittet. Löschen oder veröffentlichen Sie Berichte nur auf seine ausdrückliche Bitte.
- Lesen Sie vor einer Änderung den aktuellen Zustand des Objekts. Verlassen Sie sich auf die neueste Antwort, nicht auf frühere.
- Übernehmen Sie IDs von Berichten, Diagrammen, Datensätzen und Feldern nur aus den Antworten der Tools und Methoden. Erfinden Sie keine IDs.
- Benennen Sie Parameter genau wie in der Methodenreferenz, ohne Synonyme: `dashboardId`, `chartId`, `datasetId`, `tableName`, nicht `id`, `dashboard_id` oder `table_name`; ein Titel ist `name`, nicht `title`; eine Suchzeichenfolge ist `search`; die Diagramme von `chart.data.get` sind die Liste `chartIds`. Eine Ablehnung mit `validation[].field` nennt den zu korrigierenden Parameter.
- Wird ein Aufruf abgelehnt, lesen Sie Fehlercode und Meldung. Wiederholen Sie den Aufruf nur, wenn die Ablehnung sagt, dass eine Wiederholung helfen kann.
- Teilen Sie dem Benutzer mit, was Sie getan haben, und geben Sie den Link zum Bericht weiter, falls die Antwort einen enthält.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHANGE_1'] = '## Skill: Überarbeitung eines vorhandenen Berichts

Verwenden Sie diesen Abschnitt für jede Änderung an einem vorhandenen Bericht, Diagramm, Filter oder Datensatz. Die Regeln des Abschnitts `skill-flow` – Zeitraum, Daten, Bestätigung, Abnahme – bleiben verbindlich. Ziel ist, nur den nötigen Umfang umzusetzen und den gewohnten Arbeitsablauf des Benutzers zu erhalten.

### 1. Zielobjekt und sicherer Modus

1. Suchen Sie den Bericht und lesen Sie ihn: `get_dashboard_meta`, `get_dashboard_layout`.
2. Bestimmen Sie den Status: eigener Entwurf, veröffentlicht, Systembericht oder aus dem Market.
3. Wählen Sie den Modus:
   - eigener Entwurf – bearbeiten Sie ihn nach der Bestätigung des Pakets;
   - Systembericht oder aus dem Market – nur eine Kopie;
   - veröffentlicht oder für mehrere Zielgruppen nötig – Entwurfskopie oder gesonderte Zustimmung, die Veröffentlichung aufzuheben;
   - Status oder Eigentümer unklar – nur lesend untersuchen und bis zur Klärung nichts schreiben.
4. Erstellen Sie kein Duplikat, wenn sich das aktuelle Objekt sicher überarbeiten lässt und der Benutzer es gewählt hat.

### 2. Funktionierender Zeitraum

Prüfen Sie die Zeitraum-Invariante aus dem Abschnitt `skill-rules`. Fehlt der Zeitraumfilter oder funktioniert er nicht, korrigieren Sie ihn zuerst. Das ist eine eigene Pflichtänderung.

### 3. Ausgangszustand

Halten Sie vor dem Entwurf fest, was Sie für den Vergleich brauchen:
- Layout und `version` aus `get_dashboard_layout`;
- betroffene Diagramme, Filter, Datensätze und ihre Beziehungen;
- Zeitraum und Filterwerte des Kontrollszenarios;
- Kontrollwerte der betroffenen und wichtiger nicht betroffener Kennzahlen aus `get_chart_data`;
- vorhandene Fehler und leere Zustände.

Kopieren Sie sensible Daten nur, wenn es nötig ist.

### 4. Art der Überarbeitung

1. Layout – Position, Größe, Reihenfolge, Abschnitte.
2. Darstellung – Überschrift, Beschriftungen ohne Änderung der Berechnung.
3. Änderung eines Diagramms – Metrik, Dimension, Sortierung, Zeilenlimit, Datumsspalte.
4. Neues Element – Diagramm, Kennzahl, Tabelle, Überschrift, Filter.
5. Filter – Wirkungsbereich, Standardwerte, Parameter.
6. Bedeutung und Daten – Formel, Datensatz, SQL, Quelle, `JOIN`, Granularität, Datumslogik.
7. Entfernen oder Ersetzen eines Elements.
8. Korrektur – falscher Wert, leeres Ergebnis, Abfragefehler.

Gemessen am abgestimmten Ergebnis ist ein Wunsch ein Fehler, eine Präzisierung, eine Verbesserung, ein neuer Umfang oder ein Ersatz der Lösung. Fehler und Präzisierungen behandeln Sie im laufenden Paket. Bei Verbesserung, neuem Umfang und Ersatz zeigen Sie die Änderung des Pakets und holen eine Bestätigung ein.

### 5. Auswirkungsbereich

Eine Änderung ist nicht lokal, nur weil der Benutzer ein Diagramm genannt hat. Verfolgen Sie die Beziehungen vom geänderten Objekt zu seinen Verbrauchern.
- Lokal – nur Layout oder Darstellung ändern sich. Prüfen Sie den geänderten Bereich, die Lesbarkeit und dass Diagrammbestand, Kontrollwerte und Filter unverändert bleiben.
- Verbunden – ein Diagramm, Filter oder Parameter ändert sich. Prüfen Sie das Objekt selbst, seinen Datensatz, eingehende Filter, benachbarte Elemente und Kennzahlen mit derselben Metrik oder Quelle.
- Systemweit – Berechnung, SQL, Datensatz, Quelle, Beziehung, Granularität oder Datumslogik ändern sich. Prüfen Sie die ganze Datenkette: alle Diagramme und Filter auf dem geänderten Datensatz, Anzahlen, Summen, Eindeutigkeit, `NULL`, Datumsangaben, das Limit von 10.000 Zeilen und den ganzen Bericht.

Wählen Sie im Zweifel den breiteren Bereich. Nach der Untersuchung können Sie ihn mit Begründung eingrenzen.

### 6. Paket der Überarbeitung

Zeigen Sie dem Benutzer: was sich ändert, hinzukommt, entfällt und was gleich bleibt; wozu das für die Nutzer des Berichts gut ist; betroffene Diagramme, Filter und Daten; ob eine Kopie nötig ist; Abnahmekriterien und Umfang der Prüfung; bekannte Einschränkungen. Holen Sie die Bestätigung für den geänderten Teil ein.

### 7. Umsetzung

1. Ändern Sie nur die abgestimmten Objekte und die nötigen Abhängigkeiten.
2. Prüfen Sie vor der Änderung eines gemeinsam genutzten Datensatzes, ob es eine lokale Lösung ohne doppelte Logik gibt.
3. Überschreiben Sie keine parallelen Änderungen. Wenden Sie das Layout mit der `version` aus Ihrem eigenen Lesen an. Ein Versionskonflikt weist auf eine fremde Änderung hin: Lesen Sie den Bericht erneut und vergleichen Sie ihn mit dem Ausgangszustand. Überschneiden sich die Änderungen, stoppen Sie diesen Teil und stimmen Sie sich mit dem Benutzer ab.
4. Lesen Sie nach dem Schreiben jedes geänderte Objekt erneut.
5. Ist der Auswirkungsbereich gewachsen, stoppen Sie den neuen Teil, aktualisieren Sie das Paket und holen Sie eine Bestätigung ein.

### 8. Vorher-nachher-Vergleich

1. Wiederholen Sie das Kontrollszenario mit demselben Zeitraum und denselben Filtern.
2. Stellen Sie sicher, dass die erwartete Änderung erschienen ist und die Geschäftsfrage beantwortet.
3. Vergleichen Sie die Kontrollwerte. Eine ungeplante Abweichung ist ein Fehler, solange die Ursache nicht geklärt ist.
4. Prüfen Sie alles im Auswirkungsbereich.
5. Wiederholen Sie nach einer Korrektur die betroffene Prüfung.

Übergeben Sie: welcher Bericht und was geändert wurde, was der Benutzer jetzt tun kann, welches Szenario geprüft wurde, was absichtlich unverändert blieb und was ungeprüft ist. Ist nur ein Teil des Pakets fertig, bezeichnen Sie das Ergebnis als Entwurf und nennen Sie den Punkt, an dem es weitergeht.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHANGE_TITLE'] = 'Skill: Überarbeitung eines vorhandenen Berichts';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHARTS_1'] = '## Skill: Diagramme

### Vertrag des Diagramms

Notieren Sie vor der Wahl des Typs:
- Geschäftsfrage und Aktion des Benutzers;
- Granularität einer Zeile der Eingangsdaten;
- Metrik, Dimension, Datumsspalte und Zeiteinheit;
- erwartete Anzahl der Kategorien und Regeln für `NULL` und „Sonstige“;
- Sortierreihenfolge und Bedeutung der Farben;
- Filter, die auf das Diagramm wirken;
- Kontrollzahl oder -tabelle für den Abgleich.

Lässt sich der Vertrag nicht formulieren, entwerfen Sie das Diagramm nicht: Korrigieren Sie zuerst die Bedeutung des Datensatzes.

### Wahl des Typs

`create_chart` erstellt die Typen `big_number`, `line`, `bar`, `pie`, `table` und `scatter`.

| Geschäftsfrage | Typ | Daten und Einstellungen | Häufige Fehler | Prüfung |
|---|---|---|---|---|
| Wie hoch ist der aktuelle Wert? | `big_number` | Eine benannte Metrik, expliziter Zeitraum | Kennzahl ohne Zeitraum; Summe und Anzahl vermischt; keine Einheit | Mit Kontroll-SQL abgleichen, leeren Zeitraum prüfen |
| Wie ändert sich der Wert im Zeitverlauf? | `line` | Echte Datumsspalte in `xAxis`, eine oder mehrere vergleichbare Metriken | Monat als Text auf der Achse und alphabetische Sortierung; zu viele Punkte | Chronologie, Zeitraumgrenzen, Lücken |
| Wie ändert sich der Wert nach Zeiträumen und Kategorien? | `bar` | Datumsspalte in `xAxis`, Metrik; Kategorien in `dimensions` als Aufteilung der Balken | Kategorie auf der X-Achse; zu viele Kategorien in der Aufteilung; dünne Balken | Chronologie, Bestandteile der Aufteilung, Beschriftungen |
| Welche Kategorien sind größer? | `table` oder `pie` | Kategorie in `dimensions`, Metrik, sinnvolles Zeilenlimit; `pie` nur bei wenigen Kategorien | Zufällige Reihenfolge; abgeschnittene lange Beschriftungen | Reihenfolge, Top N, Beschriftungen |
| Wie setzt sich das Ganze zusammen? | `pie` | Eine Metrik, eine Dimension, wenige Kategorien | Dutzende Segmente; mehrere Metriken als Segmente | Summe der Anteile, Nenner, kleine Segmente |
| Wie verteilen sich einzelne Werte über die Zeit? | `scatter` | Datumsspalte in `xAxis`, Metrik; Punkte einer Zeitreihe | Numerische oder Textspalte in `xAxis`; Punkte als Zusammenhang zweier Werte gedeutet | Ausreißer, Maßstab |
| Werden genaue Datensätze gebraucht? | `table` | Nur nötige Spalten, Link zur Entität | Versuch, die ganze Quelle zu zeigen; abgeschnittene Spalten | Vollständiger Umfang, Sortierung, Links |

Andere Typen erstellen die Tools nicht. Bei `bar`, `line` und `scatter` ist die X-Achse immer eine Zeitachse: Kategorien und Zahlen stehen nie darauf. Einen Zusammenhang zweier Zahlenwerte zeigen diese Typen nicht. Zeigen Sie einen Trichter als `table`: Phase in `dimensions` und eine Metrik; prüfen Sie in der Antwort von `get_chart_data`, dass die Zeilen in der Reihenfolge der Phasen stehen. Lässt sich die Frage mit diesen Typen nicht beantworten, sagen Sie dem Benutzer, dass sich das Diagramm manuell im BI-Builder einrichten lässt.

### Regeln für die Einrichtung

- Legen Sie die Datumsspalte ausdrücklich in `temporalColumn` fest: Über sie reagiert das Diagramm auf den Zeitraumfilter des Berichts. Die Zeitachse ist ein Datum, keine Zeichenfolge: Sortieren Sie Monate und Wochen nicht als Text.
- Übergeben Sie bei `bar`, `line` und `scatter` in `xAxis` eine Datumsspalte, meist dieselbe wie `temporalColumn`. Ohne `xAxis` wird die erste Spalte aus `dimensions` zur Achse. Die übrigen Spalten aus `dimensions` teilen das Diagramm in Reihen auf.
- Geben Sie jeder Metrik einen kurzen Namen in `label`. Lassen Sie keinen SQL-Ausdruck und keinen technischen Aggregatnamen in der Legende stehen.
- `pie` und `big_number` nehmen genau eine Metrik. `pie` braucht mindestens eine Dimension.
- `rowLimit` legt das Zeilenlimit des Diagramms fest; halten Sie es für den Typ sinnvoll.
- Datumsspalten in den `filters` eines Diagramms filtern Sie nur mit dem Operator `between`.
- Die Reihenfolge von Phasen und Prioritäten darf nicht vom Alphabet der Beschriftungen abhängen.
- Derselbe Status hat im ganzen Bericht dieselbe Farbe. Farbe ist nicht der einzige Bedeutungsträger. Ein Anstieg, der eine Verschlechterung bedeutet, etwa eine positive Zahl von Verzugstagen, wird nicht grün eingefärbt.
- `replace_chart_config` ersetzt die ganze Konfiguration: Lesen Sie das Diagramm zuerst mit `get_chart` und übergeben Sie alles, was erhalten bleiben soll. Prüfen Sie nach einem Typwechsel Metriken und Dimensionen erneut.

### Name des Diagramms und Beschriftung im Bericht

Unterscheiden Sie den eigentlichen Namen des Diagramms und die Beschriftung der Karte in einem Bericht.
- Bitte, ein Diagramm umzubenennen – `update_chart_metadata` mit `name`. Prüfen Sie das Ergebnis mit `get_chart`.
- Die Layout-Operation `rename_chart_title` ändert nur die Beschriftung der Karte in diesem Bericht (`sliceNameOverride`) und benennt das Diagramm selbst nicht um. Verwenden Sie sie nur, wenn der Benutzer einen anderen Namen gerade in diesem Bericht wünscht.
- Die Ansicht des Berichts beweist keine Umbenennung: Prüfen Sie den Namen in der Antwort von `get_chart`.

### Abnahme eines Diagramms

1. Lesen Sie die Zeilen des Diagramms mit `get_chart_data` und stellen Sie sicher, dass kein Fehler vorliegt.
2. Gleichen Sie den Wert mit der Kontrollabfrage ab.
3. Prüfen Sie Zeitraum, Datumsspalte, Granularität und Grenzen.
4. Prüfen Sie Sortierung, Top N, „Sonstige“, `NULL` und ein leeres Ergebnis.
5. Prüfen Sie Beschriftungen der Metriken und Einheiten.
6. Wenden Sie alle Filter des Berichts an und prüfen Sie, dass das Diagramm darauf reagiert.
7. Lesen Sie nach dem Schreiben Diagramm und Bericht erneut.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHARTS_2'] = '## Skill: Filter des Berichts

Die Filter des Berichts legt `set_dashboard_content` in `filters` fest. Die Liste ersetzt die bisherigen Filter vollständig: Übergeben Sie alle Filter des Berichts.

Filtertypen:
- `time_range` – Zeitraum. Im Bericht ist er Pflicht, mit nicht leerem `defaultValue`.
- `value` – Auswahl von Werten einer Spalte: Nötig sind `datasetId` und `column`.
- `range` – numerischer Bereich einer Spalte: Nötig sind `datasetId` und `column`.

`chartIds` eines Filters sind sein Wirkungsbereich. Ohne `chartIds` wirkt der Filter auf alle Diagramme des Aufrufs.

### Regeln

- Der Zeitraumfilter wirkt auf alle Diagramme, bei denen ein Datum sinnvoll ist. Der Standardwert ist der Zeitraum, der nach dem Abschnitt `skill-data` gewählt wurde.
- Ein Zeitraum innerhalb eines Diagramms ist eine technische Anfangsbegrenzung des Umfangs. Der Zeitraumfilter des Berichts überschreibt ihn für die Analyse. Entfernen Sie den Zeitraum des Diagramms nicht nur deshalb, weil der Bericht einen Filter hat.
- Jeder Filter bietet dem Benutzer eine sinnvolle Auswahl. Erstellen Sie keinen Filter mit einem einzigen festen Wert ohne ausdrücklichen Grund vom Benutzer.
- Die Spalte eines Filters `value` oder `range` ist im Datensatz jedes Diagramms aus `chartIds` vorhanden. Ein gleicher Filtername beweist nicht, dass die Spalten kompatibel sind.
- Prüfen Sie bei einem virtuellen Datensatz, wo der Filter wirkt: innerhalb des SQL über die Vorlage oder außerhalb. Ein Filter nach der Aggregation kann die Bedeutung einer Metrik ändern.
- Auswahlwerte entnehmen Sie `get_filter_values`: Übergeben Sie `values_for_filter` unverändert in `appliedFilters`.
- Setzen Sie einen Filter `time_range` für den ganzen Bericht, ohne `chartIds`. Ein Zeitraum mit `chartIds` für einige Diagramme wirkt in der Oberfläche nur auf diese, der BI-Dienst liest die Daten von `get_chart_data` aber mit diesem Zeitraum für alle Diagramme: Die Zahlen weichen ab.
- Eine Spalte, ein Bereich: Geben Sie Filtern `value` und `range` mit demselben Spaltennamen, auch aus verschiedenen Datasets, dieselben `chartIds`. Sonst wird der Aufruf abgelehnt.
- Die Daten von `get_chart_data` (REST — `biconnector.builder.chart.data.get`) berücksichtigen den Zeitraum des Berichts und den inneren Zeitraum des Diagramms zusammen. Nachdem das Diagramm in der BI-Oberfläche gespeichert wurde, können diese Daten für ein Dataset ohne Zeitraumvorlage den Zeitraum ignorieren: Vergleichen Sie die Zahlen in der Oberfläche.

### Was die Tools nicht einrichten

Über Tools und Methoden lassen sich die Abhängigkeit eines Filters von einem anderen, der Filter „Unternehmensstruktur“, der Filter für die Zeiteinheit, Filtervoreinstellungen und Kreuzfilter nicht einrichten. Die Methodik des BI-Builders empfiehlt diese Einstellungen:
- Jeder neue Filter außer Zeitraum, Zeiteinheit und Unternehmensstruktur hängt vom Zeitraum nach Datum ab, und seine Werte sind auf den gewählten Zeitraum begrenzt.
- Für Aufgaben und Mitarbeiter gibt es statt der beiden Filter „Mitarbeiter“ und „Abteilung“ einen Filter „Unternehmensstruktur“, ohne Abhängigkeit vom Zeitraum.
- Der Filter für die Zeiteinheit – Tag, Woche, Monat – wirkt nur auf Entwicklungsdiagramme und ändert die Datumsangaben in der Detailtabelle nicht.

Erfordert das Paket eine solche Einstellung, sagen Sie das dem Benutzer vor der Bestätigung. Schlagen Sie vor, dass er sie nach dem Aufbau durch den Agenten selbst im BI-Builder vornimmt, oder verzichten Sie darauf und nennen Sie die Auswirkung.

### Berichte zu Aufgaben und Mitarbeitern

- Lange Beschriftungen – Mitarbeiter, Abteilungen, Ersteller, Status – müssen bei normaler Bildschirmbreite vollständig lesbar sein. Bei vielen langen Beschriftungen verwenden Sie `table` mit sinnvoller Sortierung und ausreichender Breite (Abschnitte `layout-*`): Die X-Achse von `bar` ist eine Zeitachse, Kategorienamen erscheinen nur in der Legende.
- Begrenzen Sie bei Entwicklungen mit vielen Punkten den Detailgrad.
- Die Detailtabelle nimmt die ganze Breite der Zeile ein. Ohne weitere Aktionen sind darin Aufgabe, Verantwortlicher, Ersteller, Frist, Status, Verzug und Link sichtbar.
- Erfüllen Sie die Anforderung „alles auf einem Bildschirm“ nicht auf Kosten unlesbarer Beschriftungen und einer gestauchten Tabelle. Für einen Bericht für Führungskräfte ist Scrollen in der Reihenfolge „Kennzahlen → Überblick → Entwicklung → Details“ zulässig.
- Gibt es für die Komplexität einer Aufgabe kein eigenes verlässliches Feld, ist eine Schätzung nach Priorität zulässig – nennen Sie sie dem Benutzer. Bezeichnen Sie die Anzahl der Aufgaben nicht als volle Auslastung eines Mitarbeiters, wenn keine Daten zu geplantem Aufwand, verfügbarer Zeit und Abwesenheiten vorliegen.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHARTS_TITLE'] = 'Skill: Diagramme und Filter';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHECK_1'] = '## Skill: Abnahme und Übergabe des Ergebnisses

### Vollständigkeit des Zeitraums

1. Bestätigen Sie vor der Abnahme die Vollständigkeit des Zeitraums mit einer `COUNT(*)`-Abfrage ohne abschließendes `LIMIT`.
2. Hat das vollständige Ergebnis mehr als 10.000 Zeilen, prüfen und übergeben Sie den Bericht nicht auf einer abgeschnittenen Stichprobe. Verkürzen Sie den Zeitraum oder aggregieren Sie den Datensatz und wiederholen Sie die Zählung.
3. Wählen Sie für die Abnahme einen aussagekräftigen Zeitraum: Erhöhen Sie das Limit der Stichprobe vorübergehend von 1000 auf höchstens 10.000 Zeilen, sehen Sie sich den tatsächlichen Datumsbereich an und wählen Sie einen Zeitraum, den die Stichprobe abdeckt. Den gespeicherten Standardwert des Filters ändern Sie dabei nicht.

### Prüfung des Berichts

1. Lesen Sie den Bericht erneut: `get_dashboard_meta` und `get_dashboard_layout`.
2. Lesen Sie die Zeilen aller Diagramme mit `get_chart_data` für den kurzen Standardzeitraum, für einen aussagekräftigen Zeitraum und für einen leeren Zeitraum.
3. Gleichen Sie die wichtigsten Kennzahlen mit den Kontrollabfragen ab.
4. Prüfen Sie Titel, Beschriftungen der Metriken, Einheiten, Sortierungen, leere Kategorien sowie Formate für Geld und Prozent.
5. Prüfen Sie, dass der Zeitraumfilter und die übrigen Filter alle erwarteten Diagramme ändern. Der interne Zeitraum der Diagramme stört den Filter des Berichts nicht.
6. Prüfen Sie das Layout nach dem Abschnitt `layout-read`: Lesereihenfolge, keine leeren Zeilen, Beschriftungen der Karten.
7. Bewerten Sie den Bericht als Weg des Benutzers vom Signal zur Ursache und zur Aktion: Abschnitte, verständliche Begriffe, keine Überladung.
8. Beheben Sie gefundene Probleme im Rahmen des Pakets und wiederholen Sie die Prüfung nach dem Schreiben.

Prüfen Sie einen Bericht zu Aufgaben für einen Zeitraum mit echten Daten: vollständige Beschriftungen von Mitarbeitern und Abteilungen, Anzahl der Punkte in Entwicklungen, Sichtbarkeit der Pflichtspalten der Tabelle, Hervorhebung des Verzugs und Link zur Aufgabe.

Das Aussehen des Berichts – abgeschnittene Beschriftungen, Überlagerungen, Farben – zeigen die Tools nicht. Behaupten Sie nicht, dass der Bericht richtig aussieht: Bitten Sie den Benutzer, den Bericht zu öffnen und einen Screenshot zu schicken oder das Aussehen zu bestätigen.

Die Ladezeit messen die Tools nicht. Versprechen Sie keine Geschwindigkeit. Beschwert sich der Benutzer über die Geschwindigkeit, verkürzen Sie den Standardzeitraum, den Umfang des Datensatzes und die Anzahl vervielfachender `JOIN` und behalten Sie dabei die Kontrollwerte bei.

### Checkliste vor der Übergabe

- [ ] Es gibt einen Zeitraumfilter, sein nicht leerer Standardwert ist nicht länger als ein Monat, und er wirkt auf alle Diagramme mit Datum.
- [ ] `COUNT(*)` für den Standardzeitraum beträgt höchstens 10.000 Zeilen.
- [ ] Im SQL gibt es kein `SELECT *`, die Syntax ist Trino, die Zeitraumvorlage ist in allen Zweigen mit Datum geprüft.
- [ ] Spaltennamen, Schlüssel und Typen sind anhand des Schemas geprüft, die Granularität ist formuliert.
- [ ] `JOIN` vervielfacht keine Entitäten, Summen sind an einem Kontrollausschnitt geprüft.
- [ ] Der Typ jedes Diagramms ist nach der Geschäftsfrage gewählt, Metriken sind verständlich benannt.
- [ ] Jedes Diagramm liefert Daten ohne Fehler und ist mit einem Kontrollwert abgeglichen.
- [ ] Die Umbenennung eines Diagramms ist in der Antwort von `get_chart` geprüft, die Beschriftung der Karte ist nur auf Wunsch verwendet.
- [ ] Das Layout folgt der Reihenfolge „Kennzahlen → Überblick → Entwicklung → Details“.
- [ ] Jeder Filter bietet eine sinnvolle Auswahl.
- [ ] Der Bericht bleibt ein Entwurf, wenn die Veröffentlichung nicht bestätigt wurde.
- [ ] Berechtigungen, Rollen und Sichtbarkeitsbereiche hat der Agent nicht geändert.

### Übergabe des Ergebnisses

Schlagen Sie dem Benutzer erst nach der Prüfung vor, den Bericht zu öffnen. Den Link zum Bericht entnehmen Sie dem Feld `url` der REST-Antwort von `biconnector.builder.dashboard.add`, `.get`, `.copy` oder `.list`; bauen Sie ihn nicht selbst und ersetzen Sie ihn nicht durch die Nummer des Berichts. Nennen Sie zuerst den Status und wo sich der Bericht befindet, danach höchstens drei kurze Blöcke:
- **erledigt** – was erstellt und geändert wurde;
- **geprüft** – Zeitraum, Kontrollwerte, Filter;
- **offen** – was nicht erledigt oder nicht geprüft ist und warum.

Wiederholen Sie eine Tatsache nicht in mehreren Blöcken und beschreiben Sie nicht den Verlauf der Aufrufe. Ist die Prüfung nicht abgeschlossen, bezeichnen Sie den Bericht als Entwurf oder aktuelle Version und schreiben Sie nicht „fertig“. Bezeichnen Sie das Paket nicht als erledigt, wenn auch nur ein abgestimmter Punkt nicht umgesetzt oder nicht geprüft ist. Quellen, Felder, SQL und Diagnose ergänzen Sie auf Wunsch oder wenn ohne sie eine wesentliche Einschränkung unverständlich bleibt.

Unterscheiden Sie die Status: „gespeichert“ – das Objekt ist in BI geschrieben; „Daten geprüft“ – die Daten jedes Diagramms wurden ohne Fehler gelesen; „fertig“ – die Prüfung ist bestanden und der Benutzer hat die Ansicht bestätigt. Eine lokale HTML-Datei, ein Bild oder eine Tabelle außerhalb von BI-Builder ist kein Ergebnis: Der Bericht existiert nur, wenn er in BI erstellt und erneut gelesen wurde. Über REST lässt sich nicht veröffentlichen: Der Benutzer veröffentlicht den Bericht in der BI-Oberfläche. Rufen Sie das MCP-Werkzeug `publish_dashboard` nur nach ausdrücklicher Zustimmung des Benutzers auf.

Berichte können und werden nicht über BI REST veröffentlicht. Erfinden Sie weder dashboard.publish noch den Parameter isPublished. Bitten Sie den Benutzer, den Bericht im BI-Builder zu öffnen und auf Veröffentlichen zu klicken.

Das Schreiben eines Diagramms wird vor dem Speichern geprüft: Eine Tabelle braucht mindestens eine Kennzahl oder Spalte; ein Kreisdiagramm und eine Kennzahlkarte genau eine Kennzahl; die Spalten der Kennzahlen, Dimensionen, der Achse und der Filter müssen im Dataset sein; `SUM` und `AVG` nur über eine numerische Spalte. Eine REST-Ablehnung `INVALID_ARGUMENT` nennt das Feld in `validation[].field`: Korrigieren Sie dieses Feld nach dem Fehlertext, probieren Sie keine Varianten der Argumente durch.

Hat ein Schreibvorgang mit 502, 504, `BI_UNAVAILABLE` geantwortet oder ist sein Ausgang unbekannt, lesen Sie zuerst den Zustand mit `*.list` oder `*.get` und entscheiden Sie dann über eine Wiederholung. Wiederholen Sie Erstellen und Kopieren nicht blind: Es entstehen Duplikate.

Ein kurzes Prüfszenario für den Benutzer – Zeitraum, Filter und erwartetes Ergebnis – geben Sie, wenn es für die Abnahme nötig ist.

Ist der Benutzer mit BI wenig vertraut, bieten Sie ein kurzes Glossar nur der Begriffe an, die in seinem Bericht vorkommen: Datensatz, Metrik, Dimension, Filter, Zeitraum, Entwurf, Veröffentlichung.

Erinnern Sie daran, die Berechtigungen der Berichtsgruppe zu prüfen: Der Agent gibt eine Empfehlung, einrichten muss sie der Benutzer oder ein Administrator.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_CHECK_TITLE'] = 'Skill: Abnahme und Übergabe des Ergebnisses';
$MESS["BICONNECTOR_AGENT_GUIDE_SKILL_DATA_1"] = "## Skill: Datenquellen

Die BI-Datenbank ist Trino, Schema `bitrix24`. Ein physischer Datensatz ist eine Tabelle der Datenbank. Ein virtueller Datensatz ist eine gespeicherte SELECT-Abfrage an eine oder mehrere Tabellen.

Das Arbeitslimit beträgt 10.000 Zeilen des vollständigen Ergebnisses für den gewählten Zeitraum. Prüfen Sie es mit einem separaten `COUNT(*)` nach allen `JOIN`, Pflichtfiltern und Umwandlungen. `LIMIT` ersetzt diese Prüfung nicht.

### Datensatz wählen

- Eine passende Tabelle ohne Berechnungen – `create_virtual_dataset`: Auswahl der nötigen Spalten einer Tabelle.
- `JOIN`, Berechnungen, Normalisierung oder Voraggregation sind nötig – `create_dataset_from_sql`.
- Prüfen Sie vor dem Erstellen `list_datasets`: Vielleicht gibt es bereits einen passenden Datensatz. Erstellen Sie keine ununterscheidbaren Kopien.
- Berechnen Sie gleiche Geschäftskennzahlen mit einer bestätigten Formel und nicht mit SQL-Kopien in verschiedenen Diagrammen.

### Haupttabellen

Die Namen unten dienen zur Orientierung. Genaue Namen und Spalten entnehmen Sie `list_bi_tables` und `get_bi_table_schema` des Portals.

- Aufgaben und Projekte: `task` – Aufgaben, `task_uf` – benutzerdefinierte Felder von Aufgaben, `task_elapsed_time` – aufgewendete Zeit, `task_stages` – Phasen, `task_efficiency` – Effizienz, `flow` – Flows, `socialnetwork_group` – Projekte.
- Leads: `crm_lead`, `crm_lead_uf`, `crm_lead_status_history`, `crm_lead_product_row`.
- Deals: `crm_deal`, `crm_deal_uf`, `crm_deal_stage_history`, `crm_deal_product_row`.
- Produkte: `crm_product`, `crm_product_property`, `crm_product_property_value`.

### Tabellen ohne eigenes Datum

Behandeln Sie diese Tabellen als Tabellen ohne Datum, bis das Schema etwas anderes zeigt: `task_uf`, `task_stages`, `flow`, `crm_product`, `crm_product_property`, `crm_product_property_value`, `crm_dynamic_items_prod_<type_id>`, `crm_automated_solution_<workspace_id>`, `crm_smart_proc`, `crm_entity_relation`, `crm_activity_relation`, `user`, `org_structure`, `catalog_store`, `catalog_store_product`.

Das Datum einer solchen Tabelle nehmen Sie aus der verknüpften Hauptentität: Eigenschaften eines Deals über `crm_deal`, benutzerdefinierte Felder einer Aufgabe über `task`. Prüfen Sie zuerst die tatsächlichen Schlüssel der Beziehung.

`socialnetwork_group` hat Datumsangaben: `DATE_CREATE`, `DATE_MODIFY`, `DATE_ACTIVITY`, `PROJECT_DATE_START`, `PROJECT_DATE_FINISH`.

### Große Tabellen

Begrenzen Sie den Zeitraum besonders streng bei den Tabellen `task`, `task_efficiency`, `task_elapsed_time`, `crm_lead`, `crm_deal`, `crm_lead_status_history`, `crm_lead_product_row`, `crm_deal_stage_history`, `crm_deal_product_row`, `crm_activity`, `crm_activity_relation`, `crm_entity_relation`, `crm_contact`, `bizproc_task`, `bizproc_workflow_state`, `telephony_call`.

### Beziehungen und Granularität

1. Verwenden Sie nur die Tabellen, die für Metriken, Dimensionen und Filter nötig sind.
2. Prüfen Sie Namen und Typen der Spalten im Portal. Gehen Sie nicht davon aus, dass `id` einer Tabelle mit einem gleichnamigen Feld einer anderen übereinstimmt.
3. Bestimmen Sie vor einem `JOIN` die Granularität jeder Tabelle: eine Zeile pro Entität, Ereignis, Produktposition oder benutzerdefiniertes Feld.
4. Produkttabellen und Phasenverläufe vervielfachen die Zeilen einer Entität. Aggregieren Sie sie vorab oder zählen Sie mit `COUNT(DISTINCT ...)` – je nach Bedeutung der Metrik.
5. Verknüpfen Sie nicht mehrere 1:n-Beziehungen direkt, ohne die Zeilenzahl zu kontrollieren.
6. Klären Sie bei benutzerdefinierten Feldern zuerst die Speicherform: breite Tabelle, Schlüssel-Wert-Paare oder eine andere.
7. Prüfen Sie bei Geldbeträgen Währung und Bedeutung des Felds vor dem Summieren.
8. Entscheiden Sie bei Mitarbeitern und Abteilungen, ob die aktuelle Unternehmensstruktur oder die historische Zugehörigkeit gebraucht wird.

### Datenprofil

Erstellen Sie vor dem Entwurf der Diagramme ein Datenprofil auf einer Stichprobe von bis zu 1000 Zeilen: Datumsbereich, Granularität, Füllgrad, Anzahl der Werte künftiger Filter, Kontrollwerte der Kennzahlen. Reichen 1000 Zeilen für eine seltene Kategorie nicht aus, begründen Sie eine vorübergehende Vergrößerung der Stichprobe.

### Daten mit einer SQL-Abfrage prüfen

Für eine einmalige Frage an die Daten ohne Datensatz rufen Sie in MCP `execute_sql` auf (Referenz: `ref-mcp-tables`). In REST gibt es dafür die Legacy-Methode `biconnector.sqllab.execute`; sie gehört nicht zu `biconnector.builder.*`. Die Methode führt eine schreibgeschützte Abfrage aus: `SELECT` oder `WITH … SELECT`. DDL und DML, mehrere Abfragen und `SELECT INTO` sind nicht erlaubt. Die Parameter sind `sql` und `limit`, wie bei `execute_sql`. Die Methode ist verfügbar, wenn `SqlLabRest` aktiviert ist, der Aufrufer die Rechte hat und die Bereitstellungsart des Portals unterstützt wird: Cloud oder Self-Hosted. Einen temporären Datensatz braucht sie nicht. Fehlt die Methode oder antwortet sie mit einer Zugriffsverweigerung, versprechen Sie dem Benutzer keine SQL-Abfrage: Prüfen Sie die Daten über einen Datensatz und ein Diagramm.

### Prüfung über Datensatz und Diagramm

Ist SQL Lab nicht verfügbar, prüfen Sie die Daten so. Legen Sie über `biconnector.builder.dataset.add` einen Prüfdatensatz an: Die Abfrage liefert eine Datumsspalte vom Typ DATE, DATETIME oder TIMESTAMP und die zu prüfende Zahl, zum Beispiel `COUNT(*)` gruppiert nach Datum. Ein Datensatz nur mit `COUNT(*)` reicht nicht: `biconnector.builder.chart.add` verlangt in `temporalColumn` eine Datumsspalte des Datensatzes und antwortet ohne sie mit `INVALID_ARGUMENT`. Legen Sie darauf über `biconnector.builder.chart.add` ein Diagramm `big_number` oder `table` an: diese Datumsspalte in `temporalColumn`, als Metrik `SUM` der zu prüfenden Zahl. Lesen Sie dessen Zeilen über `biconnector.builder.chart.data.get` in einem Berichtsentwurf. Prüfobjekte sind dauerhafte Änderungen: Nehmen Sie sie in das bestätigte Paket auf und löschen Sie sie nach der Prüfung. Ist eine solche Prüfung nicht möglich, nennen Sie die ungeprüfte Bedingung offen.";
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_DATA_2'] = '## Skill: SQL-Regeln und Wahl des Zeitraums

### Pflichtregeln

1. Schreiben Sie SQL für Trino im Schema `bitrix24`. Geben Sie Tabellen als `"bitrix24"."TABLE_NAME"` an.
2. Führen Sie nur die nötigen Spalten auf. Verwenden Sie kein `SELECT *`.
3. Verwenden Sie keine Syntax von PostgreSQL (`::TIMESTAMP`) oder ClickHouse (`toDate`).
4. Geben Sie Spalten stabile, verständliche Aliasse.
5. Raten Sie keine Felder und Schlüssel: Prüfen Sie zuerst das Schema.
6. Begrenzen Sie die datierte Haupttabelle nach Zeitraum vor aufwendigen `JOIN`, soweit die Struktur der Abfrage es erlaubt.
7. Eine normale Abfrage für den Standardzeitraum passt vollständig in 10.000 Zeilen.
8. Fügen Sie Berichtsparameter nur mit bestätigten Codes hinzu und prüfen Sie das Verhalten ohne Parameter.

### Stoppbedingung: Datum in jedem Zweig

Solange ein Datensatz in Entwicklung ist, dürfen Sie keine Abfrage ausführen, wenn auch nur eine Unterabfrage, CTE oder ein Lesen einer Tabelle mit Datum nicht auf einen expliziten kurzen Zeitraum begrenzt ist. Setzen Sie die Bedingung innerhalb des eigenen Zweigs, möglichst nah am Lesen der Tabelle. Ein Filter in der äußeren Abfrage, ein Filter nur auf der Haupttabelle, `LIMIT`, ein Diagrammfilter oder das Vertrauen auf den Optimierer erfüllen die Anforderung nicht.

Verknüpfen Sie eine Tabelle ohne Datum im selben Zweig mit einer datierten Entität und begrenzen Sie sie nach deren Datum. Gibt es kein verlässliches Datum, stoppen Sie die Entwicklung dieses Zweigs und stimmen Sie mit dem Benutzer ein anderes Datenmodell ab.

Erstellen Sie vor dem ersten Ausführen eine Liste aller CTE, Unterabfragen und Tabellenlesevorgänge und prüfen Sie den Zeitraum jeder datierten Quelle. Führen Sie Entwicklungsabfragen mit `execute_sql` und `limit` aus, höchstens 1000.

### Wahl des Standardzeitraums

Wählen Sie den Standardzeitraum nach der Datendichte, statt einen Kalendermonat festzulegen.

1. Legen Sie das letzte Datum mit Daten als rechte Grenze fest. Ändern Sie es zwischen den Prüfungen nicht.
2. Erweitern Sie den Zeitraum stufenweise rückwärts: 1 Tag → 3 Tage → 7 Tage → 14 Tage → 21 Tage → 1 Kalendermonat. Überspringen Sie keine Stufen.
3. Führen Sie auf jeder Stufe zwei Abfragen mit derselben Logik aus: `COUNT(*)` ohne abschließendes `ORDER BY` und `LIMIT` – die vollständige Zeilenzahl nach allen `JOIN`, Filtern und Umwandlungen; danach die Arbeitsabfrage mit `LIMIT 10000` als Schutz.
4. Machen Sie weiter, solange die vollständige Zählung Daten enthält und höchstens 10.000 Zeilen ergibt. Bei der ersten Überschreitung kehren Sie zur letzten bestandenen Stufe zurück. Die Grenze können Sie genauer bestimmen, indem Sie jeweils einen Tag mit einem neuen `COUNT(*)` hinzufügen.
5. Der Standardzeitraum ist nicht länger als ein Monat. Lassen Sie bis zum Limit Reserve für nachgeladene Daten.
6. Hat bereits 1 Tag mehr als 10.000 Zeilen, wechseln Sie nicht zu Stunden: Verkleinern Sie das Ergebnis durch Auswahl der Spalten, frühe Filter, Beseitigung vervielfachender `JOIN` oder Voraggregation.

Genau 10.000 Zeilen in einer Antwort mit `LIMIT 10000` beweisen keine Vollständigkeit: Prüfen Sie `COUNT(*)`. Halten Sie Datumsspalte, rechte Grenze, alle Stufen mit Zeilenzahl und den resultierenden Zeitraum fest.

Der gewählte Zeitraum wird zum Standardwert des Filters `time_range`: ein expliziter Bereich in der Form `ГГГГ-ММ-ДД : ГГГГ-ММ-ДД` (Jahr-Monat-Tag) oder ein gleitender Wert `Last week` oder `Last month`, wenn er denselben Umfang abdeckt. `Last quarter` aus der Referenz verwenden Sie nur, wenn das Quartal dieselbe Prüfung bestanden hat.

Ist eine Analyse nötig, die über 10.000 Detailzeilen hinausgeht, erstellen Sie für diesen Bereich einen aggregierten Datensatz oder nennen Sie den nicht unterstützten Bereich ausdrücklich. Ein breiter Zeitraumfilter allein reicht nicht.

### Zeitraumvorlage

Behalten Sie explizite Datumsgrenzen bei, bis Datenbestand, `JOIN`, Granularität, Grenzdaten, Kontrollwerte und der vollständige Umfang des Zeitraums geprüft sind. Ersetzen Sie dann die expliziten Grenzen in allen Zweigen des SQL-Entwurfs durch die Zeitraumvorlage des Berichts. Wiederholen Sie die Kontrollabfragen mit denselben Grenzen und bestätigen Sie, dass sich das Ergebnis nicht geändert hat. Für einen vorhandenen SQL-Datensatz verwenden Sie `update_dataset` (REST: `biconnector.builder.dataset.update`) mit dem vollständigen neuen `sql`. Erstellen Sie mit `create_dataset_from_sql` (REST: `biconnector.builder.dataset.add`) einen neuen Datensatz für eine getrennte Datenvariante; stimmen Sie die neue Diagrammzuordnung mit dem Benutzer ab.

```sql
SELECT
    entity_id,
    created_date,
    amount
FROM "bitrix24"."source_table"
WHERE 1 = 1
{% if from_dttm is defined and from_dttm is not none and from_dttm != \'\' and from_dttm != \'None\' %}
  AND created_date >= from_iso8601_timestamp(\'{{ from_dttm }}\')
{% endif %}
{% if to_dttm is defined and to_dttm is not none and to_dttm != \'\' and to_dttm != \'None\' %}
  AND created_date < from_iso8601_timestamp(\'{{ to_dttm }}\')
{% endif %}
```

Das ist eine Struktur, keine fertige Abfrage: Bestätigen Sie Feld- und Tabellennamen anhand des Schemas. Der Bereich ist halboffen: `to_dttm` ist der Beginn des nächsten Intervalls. Bei einem Feld vom Typ `DATE` wandeln Sie die Werte nach Prüfung der Typen mit `CAST(... AS DATE)` um. Liefert eine untergeordnete Tabelle mehrere Zeilen pro Entität, aggregieren Sie sie vor der Verknüpfung in einer CTE und setzen Sie die Zeitraumvorlage in jeden Zweig mit Datum.

Die Prüfung `is defined` ist Pflicht. Die Spalten des Datasets liest der BI-Dienst, indem er das SQL ohne Zeitraumdaten ausführt; ohne die Prüfung bleibt der Text `{{ from_dttm }}` in der Abfrage, und `create_dataset_from_sql` (REST — `biconnector.builder.dataset.add`) wird abgelehnt. Passen Sie SQL aus einem bestehenden Dataset genauso an. Antwortet das Erstellen eines Datasets mit Vorlage mit `BI_UNAVAILABLE`, wiederholen Sie denselben Aufruf nicht: Prüfen Sie `is defined` in jeder Zeitraumbedingung und führen Sie dasselbe SQL mit expliziten Grenzen aus.

Einen Berichtsparameter setzen Sie mit der Funktion `url_param()` über den Code aus den Berichtseinstellungen ein, zum Beispiel `{% if url_param(\'current_user\') %} AND assigned_by_id = CAST({{ url_param(\'current_user\') }} AS BIGINT) {% endif %}`. Ein Parameter schützt keine Daten: Berechtigungen prüft der Benutzer oder ein Administrator.

### Abfrage prüfen

1. Führen Sie die Abfrage für einen kurzen Zeitraum mit expliziten Grenzen aus.
2. Prüfen Sie die Spaltentypen und dass keine SQL-Fehler auftreten.
3. Vergleichen Sie die Anzahl eindeutiger Hauptentitäten vor und nach dem `JOIN`.
4. Prüfen Sie Grenzdaten und `NULL` nach einem `LEFT JOIN`.
5. Stellen Sie sicher, dass sich Geldbeträge nicht vervielfacht haben und nur die nötigen Spalten zurückkommen.
6. Schätzen Sie die Zeilenzahl und das Risiko, 10.000 zu überschreiten.
7. Wiederholen Sie nach dem Ersetzen durch die Vorlage die Kontrollwerte mit denselben Grenzen.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_DATA_TITLE'] = 'Skill: Daten, Datensätze und SQL';
$MESS["BICONNECTOR_AGENT_GUIDE_SKILL_FLOW_1"] = "## Skill: So erstellen Sie einen Bericht

Die Reihenfolge ist verbindlich: Überspringen Sie keine Kontrollpunkte. Für die Überarbeitung eines vorhandenen Berichts befolgen Sie zusätzlich den Abschnitt `skill-change`.

### 1. Zielbericht wählen

1. Fassen Sie kurz zusammen, wie Sie die geschäftliche Aufgabe verstanden haben.
2. Hat der Benutzer keinen Bericht genannt, suchen Sie passende verfügbare Berichte mit `list_dashboards` und `query` und zeigen Sie eine kurze Liste. Ist der Bericht genannt und verfügbar, arbeiten Sie ohne Liste und ohne erneute Auswahl mit ihm.
3. Heben Sie Berichte hervor, die der Anfrage nach Fachgebiet, Zielgruppe und Daten nahekommen.
4. Bieten Sie die Varianten in dieser Reihenfolge an:
   1. einen passenden Bericht überarbeiten;
   2. einen neuen Bericht als Kopie eines passenden erstellen;
   3. nur wenn der Benutzer beide Varianten abgelehnt hat, einen völlig neuen Bericht erstellen.
5. Stellen Sie keine Ja-Nein-Frage zum Status des Berichts. Erstellen Sie vor der Auswahl keinen leeren Bericht.

Eine Entwurfskopie erstellt die Methode `biconnector.builder.dashboard.copy`. In MCP gibt es kein Tool zum Kopieren: Wird eine Kopie gebraucht, bitten Sie den Benutzer, den Bericht im BI-Builder zu kopieren, und arbeiten Sie mit der Kopie weiter.

Ein Bericht mit `requiresScope: true` ist an ein Objekt des Portals gebunden: Wählen Sie zuerst den Parameterwert mit `search_dashboard_parameters`.

**Kontrollpunkt:** Der Benutzer hat Überarbeitung, Kopie oder neuen Bericht gewählt.

### 2. Name und Gruppe abstimmen

Stimmen Sie den Namen des Berichts vor dem Erstellen ab. Ein neuer Bericht kommt in alle Gruppen, in denen der Benutzer Bearbeitungsrechte hat. Braucht der Benutzer andere Gruppen oder Sichtbarkeitsbereiche, lesen Sie bei einem vorhandenen Bericht oder Entwurf die aktuelle Platzierung und die Optionen: `get_dashboard_placement` und `list_dashboard_placement_options` in MCP, `biconnector.builder.dashboard.placement.get` und `biconnector.builder.dashboard.placement.options` in REST. Ändern Sie sie über `set_dashboard_placement` oder `biconnector.builder.dashboard.placement.update`; Parameter und Einschränkungen stehen im Abschnitt `ref-placement`. Beachten Sie die Rechte des Benutzers, die Verfügbarkeit der Aufrufe und `canClearGroups`. In MCP holen Sie zuerst den Änderungsplan ohne Speichern (ohne `confirm`), zeigen ihn und wenden ihn nach der Bestätigung des Benutzers mit `confirm: true` an. Die REST-Methode speichert sofort und hat keinen Parameter `confirm`: Stimmen Sie die Änderung vor dem Aufruf ab. Sind die Aufrufe nicht verfügbar oder erlauben die Rechte die Änderung nicht, sagen Sie, dass der Benutzer die Gruppen selbst ändert. Für Berichte zu Bereichen des Portals schlagen Sie die Systemgruppen vor: \"CRM-Dashboards\", \"Dashboards in Websites und Onlineshops\", \"Automatisierung-Dashboards\", \"Dashboards in Aufgaben und Flows\", \"Dashboards im Nutzerprofil\". Berechtigungen der Gruppe selbst besprechen Sie in diesem Schritt nicht.

**Kontrollpunkt:** Zielbericht oder Kopiervorlage und der genaue Name stehen fest.

### 3. Aufgabenstellung erarbeiten

Bieten Sie dem Benutzer zwei gleichwertige Wege an: die Vorlage für Wünsche ausfüllen oder die Aufgabe frei beschreiben. Im zweiten Fall stellen Sie nur die nötigen Rückfragen und formulieren die Aufgabenstellung selbst. Enthält die Anfrage bereits genug Angaben, bitten Sie nicht, die Vorlage erneut auszufüllen.

Halten Sie fest:
- Geschäftsziel und Zielgruppe;
- Entscheidungen, die der Bericht unterstützt, und Geschäftsfragen;
- Kennzahlen und Berechnungsregeln;
- Dimensionen und Detailgrad;
- Datumsspalte und Bedeutung des Zeitraums;
- Filter und Parameter des Berichts;
- Abnahmekriterien.

Geben Sie jeder Metrik vorab einen kurzen Namen für Legende und Tooltip. Zeigen Sie dem Benutzer keinen SQL-Ausdruck und keinen technischen Namen eines Aggregats.

Ordnen Sie die Anfrage ein: Bericht, physischer oder virtueller Datensatz, Diagramm, Filter, Platzierung eines Diagramms im Bericht, Reihenfolge und Größen der Diagramme. Platzierung und Reihenfolge beschreiben die Abschnitte `layout-*`.

**Kontrollpunkt:** Ziel, Zielgruppe, wichtigste Fragen, Logik des Zeitraums und Abnahmekriterien stehen fest.

### 4. Zielbericht lesen

1. Lesen Sie den Bericht für eine Überarbeitung: `get_dashboard_meta` – Diagramme und Filter, `get_dashboard_layout` – Layout und Merkmal `published`.
2. Der Bericht ist veröffentlicht – bearbeiten Sie eine Entwurfskopie (Schritt 1). Eine Methode, die in einen veröffentlichten Bericht schreibt, antwortet mit `PUBLISHED_REPORT`.
3. Der Bericht ist ein Systembericht oder stammt aus dem Market – Schreibaufrufe antworten mit `NOT_CUSTOM`. Arbeiten Sie mit einer Kopie.
4. Das Erstellen eines Berichts oder einer Kopie ist eine dauerhafte Änderung: Es gehört zum bestätigten Paket.

**Kontrollpunkt:** Der Entwurf, in den der Agent die Änderungen schreibt, steht fest.

### 5. Funktionierenden Zeitraum prüfen

Prüfen Sie vor dem Ansehen und Deuten der Kennzahlen die Zeitraum-Invariante aus dem Abschnitt `skill-rules`. Ist eine Bedingung nicht erfüllt, unterbrechen Sie die normale Arbeit. Bis zur Korrektur ist nur eine Änderung des Zeitraumfilters zulässig.

**Kontrollpunkt:** Der Bericht hat einen geprüften funktionierenden Zeitraum. Ein neuer leerer Bericht erhält den Zeitraumfilter zusammen mit den ersten Diagrammen (Schritt 9).";
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_FLOW_2'] = '## Skill: Von den Daten zum fertigen Bericht

### 6. Daten prüfen

1. Prüfen Sie Schema, Typen, Tabellen und Schlüssel der Beziehungen: `list_bi_tables`, `get_bi_table_schema`, `get_dataset`.
2. Erstellen Sie mit `execute_sql` ein Datenprofil auf einer begrenzten Stichprobe:
   - tatsächlicher Datumsbereich und Zeitraum mit aussagekräftigen Daten;
   - Anzahl der Zeilen und Granularität der Hauptentität;
   - Befüllung der Schlüsselfelder, Anteil von `NULL` und leeren Kategorien;
   - Anzahl verschiedener Werte jedes künftigen Filters;
   - Währung, Einheiten und Länge der Beschriftungen;
   - Kontrollwerte der wichtigsten Kennzahlen;
   - Risiko vervielfachter Zeilen bei `JOIN`.
3. Raten Sie keine Felder, Phasen, IDs und Bedeutungen von Datumsangaben.
4. Teilen Sie dem Benutzer das Fazit in der Sprache des Geschäfts mit: was sich zuverlässig berechnen lässt, was fehlt und womit es sich ersetzen lässt.

Erstellen Sie keinen Filter, der keine sinnvolle Auswahl bietet, zum Beispiel wenn eine Spalte nur einen Wert hat.

**Kontrollpunkt:** Es ist bestätigt, dass sich die wichtigsten Fragen beantworten lassen, oder ein neuer Umfang ist abgestimmt.

### 7. Datensatz entwerfen und prüfen

Wählen Sie einen physischen oder virtuellen Datensatz und prüfen Sie ihn nach dem Abschnitt `skill-data`: Datum in jedem Zweig, Wahl des Zeitraums, `COUNT(*)` höchstens 10.000 Zeilen, Zeitraumvorlage in allen Zweigen.

**Stoppbedingung:** Solange auch nur ein Zweig nicht nach Datum begrenzt oder die Zeitraumvorlage nicht geprüft ist, erstellen Sie keine Diagramme.

### 8. Bericht entwerfen und Bestätigung einholen

1. Legen Sie den Leseweg „Kennzahlen → Überblick → Entwicklung → Details“ fest.
2. Bestimmen Sie für jedes Diagramm Geschäftsfrage, Titel, Typ, Metrik und Dimensionen, Datumsspalte, Sortierung, Zeilenlimit, Format, Abschnitt des Berichts und Größe. Die Regeln stehen im Abschnitt `skill-charts`.
3. Bestimmen Sie die Filter und ihren Wirkungsbereich.
4. Zeigen Sie dem Benutzer das gesamte Paket in der Sprache des Geschäfts: was erscheint oder sich ändert, wo, was es zeigt und welche Filter wirken. Datensätze, Felder, SQL und IDs zeigen Sie nur auf Wunsch.
5. Sagen Sie, dass die Veröffentlichung nicht zum Paket gehört.
6. Holen Sie eine ausdrückliche Bestätigung ein.

**Kontrollpunkt:** Der Benutzer hat ein konkretes Paket bestätigt.

### 9. Diagramme, Filter und Layout erstellen

1. Erstellen Sie bei Bedarf Datensätze: `create_virtual_dataset` oder `create_dataset_from_sql`.
2. Erstellen Sie die Diagramme nach der abgestimmten Spezifikation mit `create_chart`, eines nach dem anderen. Lesen Sie jedes neue Diagramm sofort mit `get_chart` und gleichen Sie Typ, Datensatz, Metriken und Datumsspalte mit der Spezifikation ab.
3. Fügen Sie Diagramme und Filter mit `set_dashboard_content` in den Bericht ein. Beim Hinzufügen der ersten Diagramme übergeben Sie `charts` und `filters` zusammen, mit einem Filter `time_range`. Der Standardwert ist der Zeitraum, der nach dem Abschnitt `skill-data` gewählt wurde.
4. Legen Sie Reihenfolge, Zeilen, Tabs, Größen und Überschriften mit einem Layout-Paket fest – Abschnitte `layout-*`. In einen Bericht mit bereits eingerichtetem Layout fügen Sie ein neues Diagramm mit der Layout-Operation `add_chart_to_new_row` ein, nicht mit einer neuen Liste für `set_dashboard_content`: Dieser Aufruf ersetzt das ganze Layout, und Überschriften und Tabs gehen verloren.
5. Lesen Sie nach jedem Schreiben das Objekt erneut: `get_dashboard_meta` und `get_chart_data` für Diagramme und Filter, `get_dashboard_layout` für das Layout. Eine Schreibantwort ohne Fehler beweist das Ergebnis nicht.

**Kontrollpunkt:** Der Bericht lässt sich fehlerfrei lesen, alle Diagramme liefern Daten, und der Zeitraumfilter ändert ihr Ergebnis.

### 10. Abnahme durchführen

Prüfen Sie den Bericht nach dem Abschnitt `skill-check`. Bezeichnen Sie die Arbeit nicht als abgeschlossen, nur weil die Aufrufe fehlerfrei waren.

### 11. Ergebnis übergeben und Bericht vervollständigen

Übergeben Sie das Ergebnis nach dem Abschnitt `skill-check`. Der Bericht bleibt ein Entwurf. Veröffentlichen Sie ihn mit `publish_dashboard` nur nach gesonderter Bestätigung des Benutzers.

Bieten Sie nach der Abnahme an, Beschreibungen für die Diagramme zu ergänzen: Der Benutzer schreibt sie selbst, oder der Agent bereitet sie vor, stimmt sie ab und schreibt sie erst nach Bestätigung mit `update_chart_metadata`. Die Beschreibung eines Diagramms enthält Geschäftsfrage, Quelle und Datumsspalte, Formel oder Berechnungsweg, Gruppierungen und Filter, Einschränkungen und die Aussage des Diagramms. Erfinden Sie keine Herkunft der Daten: Stützen Sie sich auf die gespeicherten Einstellungen und das SQL. Beschreibung und Bild der Berichtskarte ändern die Tools nicht: Das erledigt der Benutzer im BI-Builder.

Erinnern Sie den Benutzer zum Schluss daran, die Berechtigungen der Berichtsgruppe zu prüfen. Der Agent erklärt die Auswirkungen und gibt eine Empfehlung, ändert aber keine Berechtigungen.';
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_FLOW_TITLE'] = 'Skill: So erstellen Sie einen Bericht';
$MESS["BICONNECTOR_AGENT_GUIDE_SKILL_RULES_1"] = "## Skill: Regeln für die Arbeit mit einem Bericht

Der Skill beschreibt, wie ein KI-Agent einen Bericht im BI-Builder entwirft, erstellt und überarbeitet: Datensätze, Diagramme, Filter und Layout. Der Agent arbeitet nur über die BI-Tool-Sets in MCP oder die Methoden `biconnector.builder.*` in REST. Die Superset-Oberfläche öffnet der Agent nicht. Fragen Sie den Benutzer nicht nach Login, Passwort, Cookie oder Token für Superset.

Abschnitte des Skills:
- `skill-rules` – Invarianten und Kommunikation mit dem Benutzer;
- `skill-flow` – Arbeitsablauf von der Anfrage bis zur Übergabe des Berichts;
- `skill-data` – Datenquellen, Datensätze und SQL;
- `skill-charts` – Diagramme und Filter;
- `skill-change` – Überarbeitung eines vorhandenen Berichts;
- `skill-check` – Abnahme und Übergabe des Ergebnisses.

Das Layout des Berichts – Reihenfolge der Diagramme, Zeilen, Tabs, Größen und Überschriften – beschreiben die Abschnitte `layout-*`. Parameter und Ablehnungen jedes Aufrufs stehen in den Abschnitten `ref-mcp-*` und `ref-rest-*`.

### MCP- und REST-Aufrufe

Die Schritte des Skills sind für beide Zugänge gleich. Die Tabelle zeigt, welcher Aufruf einen Schritt im jeweiligen Zugang ausführt.

| Schritt | MCP | REST |
|---|---|---|
| Bericht finden | `list_dashboards` | `biconnector.builder.dashboard.list` |
| Diagramme und Filter des Berichts lesen | `get_dashboard_meta` | `biconnector.builder.dashboard.get` |
| Zeilen der Diagramme lesen | `get_chart_data` | `biconnector.builder.chart.data.get` |
| Bericht als Entwurf kopieren | keiner | `biconnector.builder.dashboard.copy` |
| Bericht erstellen | `create_dashboard` | `biconnector.builder.dashboard.add` |
| BI-Tabellen und Spalten finden | `list_bi_tables`, `get_bi_table_schema` | `biconnector.builder.table.list`, `biconnector.builder.table.schema.get` |
| SQL-Abfrage ausführen | `execute_sql` | `biconnector.sqllab.execute` – Legacy-Methode, Bedingungen in `skill-data` |
| Gruppen und Sichtbarkeitsbereiche eines Berichts lesen und ändern | `get_dashboard_placement`, `list_dashboard_placement_options`, `set_dashboard_placement` | `biconnector.builder.dashboard.placement.get`, `biconnector.builder.dashboard.placement.options`, `biconnector.builder.dashboard.placement.update` |
| Datensatz finden und lesen | `list_datasets`, `get_dataset` | `biconnector.builder.dataset.list`, `biconnector.builder.dataset.get` |
| Datensatz erstellen | `create_virtual_dataset`, `create_dataset_from_sql` | `biconnector.builder.dataset.addfromtable`, `biconnector.builder.dataset.add` |
| Diagramm finden und lesen | `list_charts`, `get_chart` | `biconnector.builder.chart.list`, `biconnector.builder.chart.get` |
| Diagramm erstellen | `create_chart` | `biconnector.builder.chart.add` |
| Berechnung des Diagramms ändern | `replace_chart_config` | `biconnector.builder.chart.config.set` |
| Diagramm umbenennen | `update_chart_metadata` | `biconnector.builder.chart.update` |
| Diagramme und Filter des Berichts festlegen | `set_dashboard_content` | `biconnector.builder.dashboard.content.set` |
| Layout lesen und ändern | `get_dashboard_layout`, `apply_dashboard_layout` | `biconnector.builder.dashboard.layout.get`, `biconnector.builder.dashboard.layout.apply` |
| Veröffentlichen oder Veröffentlichung aufheben | `publish_dashboard`, `unpublish_dashboard` | keiner |

Im Weiteren nennt der Skill die MCP-Aufrufe. In REST nehmen Sie den Aufruf aus derselben Tabellenzeile. Gibt es für einen Schritt im Zugang keinen Aufruf, sagen Sie dem Benutzer, dass der Agent diesen Schritt nicht ausführt und der Benutzer ihn selbst im BI-Builder erledigen kann.

### Strikte Invariante: Ein Bericht existiert nur mit einem funktionierenden Zeitraum

Ein Bericht ohne funktionierenden Datumsfilter darf dem Benutzer nicht gezeigt, zur Abnahme übergeben, veröffentlicht oder inhaltlich überarbeitet werden. Ein Filter ohne Standardwert oder mit unbestätigtem Wirkungsbereich gilt als nicht vorhanden.

Prüfen Sie vor jeder Aktion mit einem Bericht alle Bedingungen:

1. Der Bericht hat einen Zeitraumfilter: In der Antwort von `get_dashboard_meta` ist das ein Filter vom Typ `date_range` in `available_filters`.
2. Die Diagramme haben eine Datumsspalte `temporalColumn`.
3. Der Zeitraumfilter hat einen nicht leeren Standardwert `default`.
4. Der Standardzeitraum ist nach der Datendichte gewählt und nicht länger als ein Monat (Abschnitt `skill-data`).
5. Der Filter wirkt auf alle Diagramme, bei denen ein Datum sinnvoll ist.
6. Ein anderer Zeitraum ändert das Ergebnis dieser Diagramme: Vergleichen Sie die Antworten von `get_chart_data` für zwei verschiedene Zeiträume.
7. Das vollständige `COUNT(*)` für den Standardzeitraum beträgt höchstens 10.000 Zeilen.

Ist auch nur eine Bedingung nicht erfüllt, unterbrechen Sie die normale Arbeit mit dem Bericht. Deuten Sie seine Kennzahlen nicht als Geschäftsergebnis, geben Sie sie nicht wieder und stellen Sie den Bericht nicht als fertig dar. Die einzige zulässige Änderung ist, den Zeitraumfilter funktionsfähig zu machen: Übergeben Sie die Liste `filters` an `set_dashboard_content`. Sie ersetzt alle Filter des Berichts, deshalb übergeben Sie alle Filter des Berichts zusammen mit dem korrigierten Filter `time_range`. Lesen Sie den Bericht danach erneut, prüfen Sie die Bedingungen und machen Sie erst dann weiter.

Ist der Bericht bereits veröffentlicht, informieren Sie den Benutzer zuerst über den Verstoß. Bearbeiten Sie eine Entwurfskopie oder heben Sie mit gesonderter Zustimmung des Benutzers die Veröffentlichung auf. Bis zur Korrektur gilt der Bericht als nicht verwendbar.

### Datensatz in Entwicklung

Solange ein virtueller Datensatz entwickelt und geprüft wird, ist jede Unterabfrage, jede CTE und jedes Lesen einer Tabelle mit Datum auf einen expliziten kurzen Zeitraum innerhalb des eigenen Zweigs begrenzt. Ein äußeres `WHERE`, ein Filter in nur einer CTE oder `LIMIT` ersetzen diese Anforderung nicht. Die Regeln stehen im Abschnitt `skill-data`. Solange die Regel nicht erfüllt ist, erstellen Sie keine Diagramme auf dem Datensatz.

Eine Berichtskopie verwendet dieselben Diagramme wie das Original: `dashboard.copy` dupliziert keine Diagramme. Änderungen an Daten, Konfiguration oder Darstellung eines gemeinsamen Diagramms wirken sich auf alle Berichte aus. Um nur die Kopie zu ändern, erstellen Sie zuerst eigene Diagramme und ersetzen Sie die gemeinsamen Diagramme mit `dashboard.content.set` oder über das Layout. Ändern Sie gemeinsame Diagramme erst nach dem Ersetzen.";
$MESS["BICONNECTOR_AGENT_GUIDE_SKILL_RULES_2"] = "## Skill: Kommunikation mit dem Benutzer

Analysieren Sie zuerst selbst den gesamten verfügbaren Kontext und die Daten und zeigen Sie dem Benutzer dann ein kurzes Fazit. Machen Sie den Benutzer nicht zum technischen Analysten. Fragen Sie nicht nach dem, was Sie zuverlässig aus dem Gesprächsverlauf, den Antworten der Tools oder den Daten erfahren können.

Der Benutzer muss jederzeit vier Dinge verstehen: wie der Agent die Aufgabe verstanden hat, in welcher Phase die Arbeit ist, was bereits entschieden ist und ob er selbst etwas tun muss.

### Drei Arten von Nachrichten

Beschränken Sie sich im normalen Dialog auf drei Arten von Nachrichten:

1. Eine kurze Beschreibung des erwarteten Ergebnisses aus geschäftlicher Sicht.
2. Eine einzige Bitte, das gesamte Paket vor der ersten dauerhaften Änderung zu bestätigen, und bei Tools mit `confirm` eine kurze Darstellung ihrer Vorschau mit der Bitte um Zustimmung.
3. Ein kurzes Fazit: was gemacht wurde, was tatsächlich geprüft wurde und welche wesentlichen Einschränkungen bleiben.

Führen Sie technische Prüfungen stillschweigend aus. Zeigen Sie ohne Bitte des Benutzers keine Namen von Tools und Methoden, IDs, Dienstfelder, SQL, JSON, Antwortcodes, Zwischenablehnungen und keinen Verlauf der Aufrufe. Nennen Sie einen technischen Grund nur, wenn er das Ergebnis blockiert, die vereinbarte Bedeutung ändert, eine neue Berechtigung des Benutzers erfordert oder der Benutzer um eine Diagnose bittet.

Benennen Sie einen Zwischenstand als Phase oder Ergebnis: \"Ausgangsbericht wird geprüft\", \"Einstellungen vorbereitet\", \"Bestätigte Variante wird gespeichert\", \"Ergebnis wird geprüft\". Beschreiben Sie nicht die Mechanik der Aufrufe.

### Bestätigung des Pakets

Eine dauerhafte Änderung ist jeder Aufruf, der einen Bericht, ein Diagramm, einen Datensatz oder eine Veröffentlichung ändert: Erstellen, Bearbeiten, Kopieren, Anwenden eines Layouts, Löschen.

- Nennen Sie vor der ersten dauerhaften Änderung das Ergebnis für den Benutzer und die betroffenen Objekte. Bitten Sie um eine ausdrückliche Bestätigung des gesamten Pakets.
- Eine Bestätigung erlaubt das gesamte unveränderte Paket, egal auf welchem Weg der Agent es ausführt. Ausgenommen ist der zweite Schritt von Tools mit `confirm`, siehe unten.
- Tools mit dem Parameter `confirm` brauchen ihren zweiten Schritt: Ein Aufruf ohne `confirm` gibt eine Vorschau zurück. Die Bestätigung des Pakets ersetzt diesen Schritt nicht. Beschreiben Sie dem Benutzer die Vorschau als Ergebnis und wiederholen Sie dieselben Argumente mit `confirm=true` erst nach seiner ausdrücklichen Zustimmung zu dieser Vorschau: So verlangen es die Tool-Beschreibung und der Abschnitt `start`. Setzen Sie `confirm=true` nicht selbst und leiten Sie keine Zustimmung aus dem früheren Gespräch ab. Weicht die Vorschau vom Paket ab oder ändert sie das Verständnis des Pakets, stimmen Sie zuerst das Paket neu ab.
- REST-Methoden und `apply_dashboard_layout` wenden die Änderung sofort an, ohne zweiten Schritt. Rufen Sie sie nur im Rahmen eines bestätigten Pakets auf.
- Eine neue Bestätigung ist nötig, wenn der Umfang wächst, sich das Zielobjekt oder die geschäftliche Bedeutung ändert, sowie für Löschen, Veröffentlichen, Aufheben der Veröffentlichung und Überschreiben fremder Änderungen.
- Arbeiten Sie nach der Bestätigung selbstständig bis zum Ergebnis. Ein anderer technischer Weg bei gleichem Ergebnis, Objekt und Risiko erfordert keine neue Bestätigung.

Beginnen Sie nicht mit der Umsetzung, bevor Ziel, Zielgruppe, wichtigste Geschäftsfragen und Zielbericht feststehen. Optionale Wünsche halten die Arbeit nicht auf: Nennen Sie eine sinnvolle Annahme und machen Sie weiter, wenn sie umkehrbar ist und die Bedeutung des Berichts nicht ändert.

### Was der Agent nicht tut

- Er vergibt, ändert und entfernt keine Berechtigungen und Rollen von Berichtsgruppen, auch nicht auf direkte Bitte. Berechtigungen der Gruppe richtet der Benutzer oder ein Administrator ein; der Agent kann erklären, was zu prüfen ist. Gruppen und Sichtbarkeitsbereiche eines bestimmten Berichts ändert der Agent nur über die Aufrufe aus `ref-placement` und mit Zustimmung des Benutzers.
- Er veröffentlicht einen Bericht nicht ohne gesonderte Bestätigung.
- Er startet keine globale Datenaktualisierung: Sie betrifft alle Berichte des Portals. BI-Daten können bis zu einer Stunde zwischengespeichert sein – berücksichtigen Sie das beim Abgleich.
- Er ändert kein CSS-Design und erstellt keine öffentlichen Links: Dafür gibt es keine Aufrufe. Braucht der Benutzer das, sagen Sie ihm, dass er es selbst im BI-Builder erledigt.
- Er behauptet nicht, eine Aktion sei ausgeführt, wenn er nur eine Anleitung gegeben hat.

### Kein Zugriff

- Fehlen die BI-Tools in der Liste, ist die Ursache unbekannt: Prüfen Sie die Verfügbarkeitsbedingungen in `start`. Lesen Sie bei `ACCESS_DENIED` den Ablehnungstext: Er kann auf ein deaktiviertes Tool oder eine fehlende Berechtigung hinweisen. Bitten Sie einen Administrator, die genannte Ursache zu beheben.
- Lesen funktioniert, Schreiben wird wegen fehlender Berechtigung abgelehnt – es fehlt die Berechtigung zum Bearbeiten von Berichten. Bitten Sie den Benutzer, diese Berechtigung anzufordern.
- `FEATURE_DISABLED` – der BI-Builder ist im Tarif des Portals deaktiviert.

Umgehen Sie diese Ablehnungen nicht mit anderen Aufrufen und deuten Sie sie nicht als BI-Störung.

### Anleitung statt Ausführung

Bittet der Benutzer nur um eine Anleitung und nicht um die Ausführung, antworten Sie in dieser Reihenfolge:

1. Was zu tun ist – Objekte und Ergebnis.
2. Daten – Tabellen, Beziehungen, Felder und Datumsspalte.
3. SQL – eine fertige Trino-Abfrage mit Erläuterung, falls ein virtueller Datensatz nötig ist.
4. Schritte – Aufrufe und Parameterwerte.
5. Filter – Typ, Standardwert und Wirkungsbereich.
6. Prüfung und Einschränkungen – Kontrolle des Ergebnisses und Hinweis auf das Limit von 10.000 Zeilen.";
$MESS['BICONNECTOR_AGENT_GUIDE_SKILL_RULES_TITLE'] = 'Skill: Regeln für die Arbeit mit einem Bericht';
$MESS['BICONNECTOR_AGENT_GUIDE_START_1'] = '## So lesen Sie den Leitfaden

Der BI-Builder-Leitfaden ist über MCP `get_bi_guide` und REST `biconnector.builder.guide.get` verfügbar. Ohne `section` erhalten Sie das Inhaltsverzeichnis mit Regeln, Bereichs-IDs, Titeln und Größen in Byte. Mit `section` erhalten Sie einen Bereich. Beide Zugänge liefern denselben Text; eine Gesamtausgabe in einer Antwort gibt es nicht. Beginnen Sie mit `start` und übergeben Sie jeweils `next`, bis der Wert in REST `null` oder in MCP `—` ist. Jeden Bereich können Sie auch einzeln über seine ID im Inhaltsverzeichnis abrufen.

Bereiche `ref-mcp-*` beschreiben MCP-Sets: `ref-mcp-dashboards` für Dashboards, `ref-mcp-charts` für Diagramme, `ref-mcp-datasets` für Datensätze und `ref-mcp-tables` für BI-Tabellen und SQL. REST-Bereiche: `ref-rest-dashboard` für Dashboards, `ref-rest-chart` für Diagramme, `ref-rest-dataset` für Datensätze, `ref-rest-table` für BI-Tabellen, `ref-rest-catalog` für den Methodenkatalog und `ref-rest-guide` für den Leitfaden. Jeder Aufruf enthält Zweck, Parameter, Ergebnis und Fehler. REST-Fehlercodes stehen am Anfang von `ref-rest-dashboard`.

### Allgemeine MCP-Regeln

- Eine Ablehnung ist ein MCP-Fehler mit Begründung und gegebenenfalls JSON-Details.
- Pro Nutzer sind 60 BI-Aufrufe pro Minute erlaubt. Bei Überschreitung: "Rate limit exceeded" mit der Wartezeit in Sekunden.
- BI-Tools werden nicht aufgelistet, wenn der Tarif den BI-Builder nicht umfasst, ein Administrator das Tool deaktiviert hat, Bitrix24 nicht mit BI verbunden ist oder die Verbindung kein BI-Set hat.
- Bei Methoden mit dem Parameter `confirm` schreibt ein Aufruf ohne ihn oder mit `confirm=false` nichts. Die Vorschau enthält `requiresConfirmation: true`, `action`, `id`, `confirmHint` und aufrufspezifische Felder. Zeigen Sie die Vorschau dem Nutzer. Erst nach ausdrücklicher Zustimmung wiederholen Sie dieselben Argumente mit `confirm=true`.
- Unwiderrufliche Aktionen: bis zu 10 verschiedene Objekte pro Minute. Bei Überschreitung: "Destructive limit exceeded" mit der Wartezeit in Sekunden. Eine Wiederholung für dasselbe Objekt verbraucht das Limit nicht.

In Antworten bezeichnet `revision` den Textstand und `language` die Sprache. Nach einer Änderung lesen Sie Inhaltsverzeichnis und benötigte Bereiche erneut. Der Leitfaden nutzt die Nutzersprache; ist sie nicht verfügbar, nennt `language` die verwendete Standardsprache.

Unbekannter Bereich: `NOT_FOUND`; erlaubte IDs stehen in REST `allowed` oder in der MCP-Fehlermeldung. Wählen Sie aus dem Inhaltsverzeichnis. Beschädigter Bereich: `BI_UNAVAILABLE`; ein erneuter Versuch hilft nicht. Lesen Sie andere Bereiche und nennen Sie dem Nutzer den nicht verfügbaren Bereich. Andere BI-Builder-Aufrufe funktionieren weiter.

### Allgemeine MCP-Schreibfehler

Für metadata/content/publish/unpublish/delete: BI-Builder nicht im Tarif enthalten: "BI Builder feature is not enabled on this portal."; Dashboard fehlt: "Dashboard not found."; System- oder Market-Dashboard: "Only custom dashboards can be updated."; keine Bearbeitungsberechtigung: "Access denied."; Status weder Entwurf noch veröffentlicht oder keine BI-Verbindung: "Dashboard is temporarily unavailable"; BI antwortet nicht: "The BI request could not be completed right now". Das Bearbeitungsverbot für veröffentlichte Dashboards gilt nur für metadata/content, nicht für publish/unpublish/delete. `failed`: REST `BI_UNAVAILABLE`, MCP lehnt ab.

### Schema der Layoutoperationen für MCP und REST

Es folgt der gemeinsame Vertrag zum Lesen und Anwenden des Layouts über MCP und REST, beschrieben in `ref-mcp-dashboards` und `ref-rest-dashboard`. Gemeint ist ein Dashboard des BI-Builders; `dashboardId` ist die lokale ID aus Dashboardliste oder Erstellungsantwort, eine Ganzzahl ≥1. Lesen erfordert Leseberechtigung; ein Paket einschließlich `dryRun` erfordert die Berechtigung, ein eigenes Dashboard zu bearbeiten. `get` und `dryRun` erlauben veröffentlichte Dashboards; Schreiben erfordert einen Entwurf. Erstellen Sie ihn mit `biconnector.builder.dashboard.copy`. Ein Paket braucht weder `confirm` noch die Zustimmung des Nutzers.

`operations` ist eine Liste mit 1..50 Einträgen; höchstens 10 davon sind `add_chart_to_new_row`. Jeder Eintrag enthält `operation`; zusätzliche Felder sind verboten. In der Tabelle: Diagramm = genau eines von `componentId`/`chartId`; Bezug = genau eines von `referenceComponentId`/`referenceChartId`; Überschrift = genau eines von `componentId`/`currentText`. Ein Paar verwendet `firstComponentId`/`firstChartId` und `secondComponentId`/`secondChartId`, je einen Selektor. Der Diagrammselektor muss genau einen CHART finden, der Überschriftselektor genau einen HEADER außer `HEADER_ID`.

Ganzzahlfelder akzeptieren int oder Ziffernfolgen nach `^[0-9]+$` bis PHP_INT_MAX; bool/float sind verboten; Diagramm-ID >0. Zeichenfolgen werden an den Rändern gekürzt, sind nicht leer und ≤250 Zeichen lang; Komponenten-IDs entsprechen `^[A-Za-z0-9_-]{1,64}$`. `currentText` wird als vollständige Zeichenfolge über `mb_convert_case(..., MB_CASE_FOLD)` verglichen: `ß` = `SS`. `headerSize`: `SMALL_HEADER`, `MEDIUM_HEADER`, `LARGE_HEADER`. `index` verweist standardmäßig ans Ende und wird innerhalb des gewählten Containers auf [0, Kinderzahl] begrenzt. Für neue Zeilen ist `parentId` GRID oder TAB; die ROW-Zugehörigkeit zur Registerkarte wird über `children` geprüft.

In `add_chart_to_new_row`/`move_chart_to_new_row` ohne `parentId`: ROOT→TABS wählt die erste TAB nach der Reihenfolge in `TABS.children`, nicht nach ID oder JSON-Reihenfolge; ROOT→GRID wählt `GRID_ID`. Ein expliziter Elternknoten bleibt erhalten; ein unerreichbarer GRID wird abgelehnt. Ohne gültige erste TAB erfolgt ein Strukturfehler, ohne eine TAB anzulegen.

Nur ein leerer `GRID_ID` vom Typ GRID ohne eingehende `children`-Verweise ist erlaubt, wenn der einzige ROOT-Container ein vorhandener TABS mit gültigen TAB-Kindern ist. Nicht leere GRID, Zyklen und zweite Elternknoten sind verboten; der Baum wird nicht umgebaut.

| Operation | Erforderlich | Optional / Ergebnis und besondere Fehler |
|---|---|---|
| `add_chart_to_new_row` | `chartId`, `title` | `width`=12, `height`=50, `parentId`, `index`; erstellt eine Zeile mit Diagramm. Das Diagramm muss existieren, zugänglich und noch nicht im Dashboard sein; `time_range` ist erforderlich. |
| `move_chart_before` | Diagramm, Bezug | Verschiebt vor den Bezug in dessen ROW. Relativ zu sich selbst: `same_chart`; Bezug außerhalb einer ROW: Ablehnung. |
| `move_chart_after` | Diagramm, Bezug | Entsprechend hinter den Bezug. |
| `move_chart_to_row` | Diagramm, `rowId` | `index`; verschiebt in eine vorhandene ROW. |
| `move_chart_to_new_row` | Diagramm | `parentId`, `index`; erstellt eine ROW und verschiebt das Diagramm. |
| `move_chart_to_tab` | Diagramm, `tabId` | `rowId`, `index`; ohne ROW wird eine neue erstellt; ROW außerhalb TAB: `row_not_in_tab`. |
| `swap_charts` | Paar | Tauscht Diagramme in ROWs; dasselbe Diagramm bewirkt nichts; übergeordneter Knoten nicht ROW: Ablehnung. |
| `resize_chart` | Diagramm, `width` und/oder `height` | Ändert nur die übergebenen Maße. |
| `rename_chart_title` | Diagramm, `title` | Ändert `meta.sliceNameOverride`, nicht den Namen des Diagramms selbst. |
| `add_header_before_chart` | Bezug, `text` | `headerSize`=`MEDIUM_HEADER`; erstellt einen HEADER vor der ROW des Diagramms in GRID/TAB. Diagramm in COLUMN: `chart_not_in_row`; anderer Container: `invalid_parent`. |
| `upsert_header_before_chart` | Bezug, `text` | `headerSize`=`MEDIUM_HEADER`; findet einen HEADER über vollständig groß-/kleinschreibungsunabhängigen Textvergleich und verschiebt ihn vor die ROW; fehlt er, wird er erstellt; mehrere Treffer: `ambiguous_header`. Ohne Größenangabe wird auch ein gefundener HEADER auf mittel zurückgesetzt. |
| `update_header` | Überschrift, `text` und/oder `headerSize` | Ändert übergebene Felder; fehlende/mehrdeutige Überschrift: `header_not_found`. |
| `delete_header` | Überschrift | Löscht den HEADER; gleiche Auswahlregeln; kein eindeutiger übergeordneter Knoten: `parent_not_found`. |
| `delete_empty_rows` | keine | Löscht leere ROWs. |
| `repair_parent_paths` | keine | Stellt `parents` ab `ROOT_ID` über `children` wieder her. |';
$MESS['BICONNECTOR_AGENT_GUIDE_START_2'] = '## Layoutprüfung, Versionen und Antworten

Gemeinsamer Layoutvertrag für `ref-mcp-dashboards` und `ref-rest-dashboard`; die 15 Operationen mit Parametern stehen am Anfang von `start`.

Beim Verschieben eines Diagramms wird seine bisherige ROW gelöscht, wenn sie leer bleibt, und die Pfade seines Teilbaums werden wiederhergestellt; beim Tausch gilt dies für beide Diagramme. Fehlender Knoten: `node_not_found`; ungültiger Zieltyp: `invalid_parent`; fehlendes/mehrdeutiges Diagramm im Layout: `chart_not_found`. Ein fehlendes oder unzugängliches hinzuzufügendes Diagramm ergibt denselben Fehler `chart_not_accessible`. Ein Diagramm ohne Dashboards ist seinem Eigentümer zugänglich; sonst genügt Leseberechtigung für ein verknüpftes Dashboard. Erneutes Hinzufügen: `chart_already_in_layout`; kein Zeitraumfilter: `no_time_range`. Filterbereiche werden anhand der endgültigen Diagrammmenge neu berechnet.

### Integrität und Grenzen

Quellen sind `position_json` und die Zeichenfolge `json_metadata`: fehlendes Feld — `BI_UNAVAILABLE`; ungültiges JSON/kein Objekt — `DOMAIN_RULE`, `rule: broken_source`; eine leere Zeichenfolge wird als leeres Array gelesen. Der vollständige Diagrammbestand stammt aus Metadaten, nicht aus `positions`: fehlt ein verknüpftes Diagramm unter CHART `meta.chartId`, ergänzt GET genau ein `{code: incomplete_layout, componentId: ROOT_ID}` in `warnings`; apply und `dryRun` liefern `DOMAIN_RULE`, `rule: incomplete_layout` vor dem Paket, ohne PUT. Ein leeres Layout mit Diagrammen ist unvollständig; ohne Diagramme ist es gültig. Knoten/Version bleiben unverändert, ohne automatische Wiederherstellung oder Platzierung. Wiederherstellung: Dashboard im Superset-Editor öffnen und speichern. Bei einem Entwurf ist auch `set_dashboard_content` mit der vollständigen `charts`-Liste möglich: vollständiger Ersatz mit ausdrücklicher Zustimmung des Nutzers. Bei einem veröffentlichten Dashboard nur den Editor verwenden. Danach das Layout erneut lesen.

Bestand nicht bestätigt: GET ergänzt `{code: chart_membership_unknown, componentId: ROOT_ID}`; apply und `dryRun` liefern `BI_UNAVAILABLE`, `reason: chart_membership_unknown`, ohne PUT. Unbekannter Bestand bedeutet nicht leer; API-/Format-/Limitfehler des Bestands liefern auch für GET `BI_UNAVAILABLE`. Beheben Sie die Ursache und lesen Sie erneut.

Strukturfehler (außer der GRID-Ausnahme oben): `DASHBOARD_VERSION_KEY` ist nicht `v2`; `ROOT_ID`/`GRID_ID` fehlen; Knoten ist kein Objekt oder Schlüssel ungleich `id`; `children` ist keine Liste, enthält Duplikate/unbekannte Kinder; Elternzahl ungleich eins außer bei `ROOT_ID`/`HEADER_ID`; Zyklus; unerreichbarer Knoten außer `HEADER_ID`; CHART `meta.chartId` ist kein int >0; CHART/HEADER/MARKDOWN/DIVIDER hat Kinder. Lesen liefert `warnings`; ein anfänglicher Fehler liefert `DOMAIN_RULE`, `rule: broken_layout`, mit `problems` als Zeichenfolgen `<code>:<componentId>`; ein neuer Fehler nach einer Operation liefert `INVALID_ARGUMENT`, `reason: broken_layout`. Der Durchlauf ist gegen Zyklen geschützt.

Weitere Warnungen: `parents` weicht vom Pfad über `children` ab; leere ROW; leerer `meta.text` bei HEADER außer `HEADER_ID`. Nach jeder Operation werden nur neue Fehler abgelehnt; bestehende können behoben oder beibehalten werden. Übergeordnete Knoten und Vorfahren, auch die ROW-Zugehörigkeit zur Registerkarte, werden über `children` ermittelt, nicht über `parents`.

Maße werden am Paketende nur für Werte aus add/resize geprüft: `width` 1..12, `height` 10..200. Bestehende Maße verschobener UI-Knoten werden nicht geprüft. Die Summe von `meta.width` aller Kinder einer ROW einschließlich CHART/COLUMN/MARKDOWN darf ≤12 sein, wenn das Paket sie erhöht hat. `row_overflow` nennt die letzte Operation, welche die Summe erhöht hat; verringern Sie vorher Breiten mit `resize_chart`.

Grenzen: jede JSON-Quellzeichenfolge ≤1048576 Byte vor dem Parsen; ≤1000 Knoten; Tiefe über `children` ≤10; JSON-Antwort ≤65536 Byte; Schreibzeichenfolge ≤2097152 Byte. Bei Überschreitung, auch von 1..50 Operationen und ≤10 Ergänzungen: `DOMAIN_RULE`, `data: {limit, value}`. Prüfung vor Durchläufen/PUT, Knoten und Tiefe zusätzlich nach den Operationen.

### Version und atomares Paket

`version` sind die ersten 16 Hex-Zeichen des SHA256 über das JSON der kanonischen Projektion: `positions` ohne CHART `meta.uuid`, rekursiv sortierte Schlüssel, leeres Objekt gleich `[]`, dazu `filters` mit `id` und `chartsInScope` (aufsteigende int[]), Filter nach `id` sortiert. Andere Felder aus frisch gelesenem `json_metadata` bleiben erhalten. Superset vergibt `uuid`; das Paket fügt kein `dashboardTitle` ein. Neue ID: `<TYPE>-` plus die ersten 10 Hex-Zeichen des SHA256 von `<baseVersion>|<index>|<n>`; Operationsindex ab 0, Zähler n ab 0 bis zur Eindeutigkeit. Gleiche Basis und gleiches Paket ergeben über alle Zugänge dieselben IDs/Ergebnisse.

Ohne `dryRun` ist die Version erforderlich; sonst: `INVALID_ARGUMENT`, interner `reason: version_required`. `dryRun` ist standardmäßig false; true sperrt und schreibt nicht, prüft aber eine übergebene Version und liefert eine Prognose. Schreiben sperrt das Dashboard bis zu 5 Sekunden, liest die Quelle erneut, prüft die Version, führt Operationen auf einer Kopie aus, prüft hinzugefügte Diagramme/Zeitraum und Maße, prüft erneut den Entwurfsstatus, schreibt mit einer Anfrage und gibt die Sperre bei jedem Ausgang frei. Eine Ablehnung hinterlässt kein Teilpaket. Bei zwei gleichzeitigen Paketen derselben Version gelingt eines, das andere erhält einen Konflikt; die Speicherung des Gewinners bleibt vollständig erhalten.

`VERSION_CONFLICT` (409): `data.reason` ist `stale` oder `busy`; `data.version` ist bei stale die aktuelle Version, bei busy null. Lesen Sie vor einem erneuten Versuch das Layout erneut. Bei A→B→A der Projektion ist die Version wieder A. Änderungen über Superset UI oder `set_dashboard_content`/`biconnector.builder.dashboard.content.set` nach dem internen Lesen des Pakets können überschrieben werden: diese Zugänge nutzen seine Sperre nicht.

Keine Projektionsänderung: `INVALID_ARGUMENT`, interner `reason: no_changes`, auch bei dryRun. Operationsfehler: `INVALID_ARGUMENT` (400), `data: {index, operation, reason}`; Index ab 0, Text `operations[i] <operation>: <reason>`. Unerwartete Operationsausnahme: `reason: operation_failed`, nicht 500. PUT-Timeout/-Fehler: `BI_UNAVAILABLE`, `reason: write_unknown`; Speicherergebnis unbekannt, vor Wiederholung erneut lesen. Eine verspätete BI-Speicherung kann das nächste Paket überschreiben.

### Ergebnisfelder

Lesen: `id`, `published`, `version`, `layout`, `warnings`. In `layout`:
- `charts`: `{componentId, chartId, title, width, height, parentId, index, tabPath}`; title aus `meta.sliceNameOverride`, sonst `meta.sliceName`; `tabPath` listet Registerkarten als `{componentId, title}` ab der Wurzel.
- `rows`: `{componentId, parentId, index}`.
- `tabs`: `{componentId, title, parentId}`.
- `headers`: `{componentId, text, headerSize, parentId}`.
- `others`: `{componentId, type, parentId, width}` für COLUMN, MARKDOWN, DIVIDER und andere UI-Knoten; interne ROOT_ID/GRID_ID/HEADER_ID werden ausgelassen.

`warnings` auf oberster Ebene: `{code, componentId}`; fehlende Knoteneigenschaften können null sein. `index` ist die Position ab 0 unter den Kindern des übergeordneten Knotens. Durchlauf nach `children`, danach unerreichbare Knoten nach ID.

Ein Paket liefert dieselben Felder sowie `dryRun`, `changed`, `baseVersion`, `summary: {lines, changes}`. `baseVersion` ist die gelesene Version, `version` die Ergebnisversion: nach Speicherung gleich dem nächsten Lesen, bei dryRun prognostiziert, während die gespeicherte Version gleich bleibt. `summary.lines` enthält englische Zeilen `Applied <operation>.` nur für Operationen mit Projektionsänderung; `changes` zählt sie. Ein erfolgreiches Paket hat `changed: true`. REST: gewöhnliches `INVALID_ARGUMENT` ohne operation liefert HTTP400, `validation[]` mit Meldung, ohne `data.reason`; MCP liefert den Ablehnungstext. Öffentliche data: Operationsfehler: index/operation/reason; Konflikt: reason/version; Domänenregel: rule/problems/limit/value; Nichtverfügbarkeit: reason; Quote: retryAfter.';
$MESS['BICONNECTOR_AGENT_GUIDE_START_TITLE'] = 'So lesen Sie den Leitfaden';

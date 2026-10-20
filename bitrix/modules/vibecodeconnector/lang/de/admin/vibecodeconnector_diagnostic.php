<?php
$MESS['VIBECODECONNECTOR_DIAG_TITLE'] = 'Bitrix24 Vibecode — Diagnostik';

$MESS['VIBECODECONNECTOR_DIAG_TAB_VERIFY'] = 'Verbindungsprüfung';
$MESS['VIBECODECONNECTOR_DIAG_TAB_VERIFY_TITLE'] = 'Die Statusseite beim ausgewählten Bitrix24 Vibecode Server anfordern und sicherstellen, dass sich beide Seiten sehen';
$MESS['VIBECODECONNECTOR_DIAG_TAB_STATE'] = 'Status und Links';
$MESS['VIBECODECONNECTOR_DIAG_TAB_STATE_TITLE'] = 'Aktuelle Modulkonfiguration und zugehörige Administrationsseiten';

$MESS['VIBECODECONNECTOR_DIAG_HEADING_STEP1'] = 'Schritt 1. Server für die Prüfung auswählen';
$MESS['VIBECODECONNECTOR_DIAG_HEADING_RESULT'] = 'Bitrix24 Vibecode Statusseite';
$MESS['VIBECODECONNECTOR_DIAG_HEADING_CHANNELS'] = 'Kommunikationskanäle';
$MESS['VIBECODECONNECTOR_DIAG_HEADING_LINKS'] = 'Zugehörige Seiten';

$MESS['VIBECODECONNECTOR_DIAG_STEP1_NOTE'] = 'Nach dem Klick auf „Prüfen“ sendet das On-Premise Bitrix24 eine issueStatusUrl-Anfrage an den ausgewählten Server. Bitrix24 Vibecode führt einen checkConnection-Rückruf mit einem signierten JWT aus, und wenn das On-Premise Bitrix24 die Signatur akzeptiert, gibt es die URL der Statusseite zurück. Wenn alles funktioniert, wird die Seite im iframe unten geladen.';
$MESS['VIBECODECONNECTOR_DIAG_NO_TARGETS'] = 'Es ist kein Kommunikationskanal mit Bitrix24 Vibecode konfiguriert. Registrieren Sie das Portal auf der <a href="#URL#">Moduleinstellungsseite</a>.';

$MESS['VIBECODECONNECTOR_DIAG_TARGET_CLOUD_SHARED'] = 'Cloud-shared (gemeinsamer Bitrix24 Vibecode Schlüssel)';
$MESS['VIBECODECONNECTOR_DIAG_TARGET_PAIRING'] = 'Pairing: #ISS#';
$MESS['VIBECODECONNECTOR_DIAG_PAIRING_EXPIRED'] = 'abgelaufen';
$MESS['VIBECODECONNECTOR_DIAG_PAIRING_EXPIRES_AT'] = 'aktiv bis: #TIME#';

$MESS['VIBECODECONNECTOR_DIAG_VERIFY_BUTTON'] = 'Prüfen';

$MESS['VIBECODECONNECTOR_DIAG_RESULT_OK'] = 'Verbindung bestätigt. Bitrix24 Vibecode hat unsere Signatur geprüft; beide Seiten sehen sich.';
$MESS['VIBECODECONNECTOR_DIAG_RESULT_FAIL'] = 'Verbindung konnte nicht bestätigt werden';
$MESS['VIBECODECONNECTOR_DIAG_RESULT_EXPIRES_AT'] = 'URL aktiv bis: #TIME#';

$MESS['VIBECODECONNECTOR_DIAG_BADGE_CLOUD_SHARED_LABEL'] = 'Cloud-shared';
$MESS['VIBECODECONNECTOR_DIAG_BADGE_CLOUD_SHARED_OK'] = 'konfiguriert';
$MESS["VIBECODECONNECTOR_DIAG_BADGE_CLOUD_SHARED_OFF"] = "nicht anwendbar";
$MESS['VIBECODECONNECTOR_DIAG_BADGE_PAIRINGS_LABEL'] = 'Pairings';
$MESS['VIBECODECONNECTOR_DIAG_BADGE_PAIRINGS'] = 'registriert: #COUNT#';

$MESS['VIBECODECONNECTOR_DIAG_COL_ISS'] = 'Issuer (iss)';
$MESS['VIBECODECONNECTOR_DIAG_COL_PORTAL_ID'] = 'Portal ID';
$MESS['VIBECODECONNECTOR_DIAG_COL_ENDPOINT'] = 'Endpoint';
$MESS['VIBECODECONNECTOR_DIAG_COL_EXPIRES_AT'] = 'Aktiv bis';

$MESS['VIBECODECONNECTOR_DIAG_LINK_INCOMING_LOG'] = 'Protokoll eingehender JWT';
$MESS['VIBECODECONNECTOR_DIAG_LINK_DEVELOPER_KEYS'] = 'Entwicklerschlüssel';
$MESS['VIBECODECONNECTOR_DIAG_LINK_SETTINGS'] = 'Moduleinstellungen';

$MESS['VIBECODECONNECTOR_DIAG_ERR_TARGET_REQUIRED'] = 'Server auswählen: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_TARGET_REQUIRED_MSG'] = 'keine der verfügbaren Optionen ist ausgewählt.';
$MESS['VIBECODECONNECTOR_DIAG_ERR_PAIRING_NOT_FOUND'] = 'Pairing nicht gefunden: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_PAIRING_NOT_FOUND_MSG'] = 'die ausgewählte Bindung ist nicht in der Datenbank. Möglicherweise wurde sie in einem anderen Tab gelöscht.';
$MESS['VIBECODECONNECTOR_DIAG_ERR_CLOUD_SHARED_NOT_CONFIGURED'] = 'Cloud-shared-Kanal nicht konfiguriert: #MESSAGE#';

$MESS['VIBECODECONNECTOR_DIAG_ERR_CONNECTION_CHECK_FAILED'] = 'Bitrix24 Vibecode konnte unsere Signatur nicht prüfen (#MESSAGE#). Der Pairing-Schlüssel ist höchstwahrscheinlich veraltet oder wurde auf der Portalseite entfernt. Versuchen Sie, den Schlüssel in den Moduleinstellungen zu aktualisieren.';
$MESS['VIBECODECONNECTOR_DIAG_ERR_LICENSE'] = 'Problem mit der On-Premise-Lizenz: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_UPSTREAM'] = 'Bitrix24 Vibecode ist unter der ausgewählten Adresse nicht verfügbar: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_INTERNAL'] = 'Interner Fehler von Bitrix24 Vibecode: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_INVALID_RESPONSE'] = 'Bitrix24 Vibecode hat eine Antwort in einem unerwarteten Format gesendet: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_UNKNOWN_ACTION'] = 'Diese Bitrix24 Vibecode Instanz unterstützt den aktuellen Vertrag nicht: #MESSAGE#';
$MESS['VIBECODECONNECTOR_DIAG_ERR_GENERIC'] = 'Fehler: #MESSAGE#';

$MESS["VIBECODECONNECTOR_DIAG_TARGET_CLOUD_SHARED_NO_KEY"] = "noch kein Schlüssel: er wird bei der Prüfung abgerufen";
$MESS["VIBECODECONNECTOR_DIAG_BADGE_CLOUD_SHARED_NO_KEY"] = "aktiv, noch kein Schlüssel";
$MESS["VIBECODECONNECTOR_DIAG_LINK_CLOUD_SHARED_KEY_LOG"] = "Protokoll des Schlüsselabrufs";
$MESS["VIBECODECONNECTOR_DIAG_ERR_CLOUD_SHARED_NOT_APPLICABLE_MSG"] = "dieses Bitrix24 ist nicht cloudbasiert oder die Netzwerk-ID ist leer.";

<?php
$MESS["SECURITY_INSTALL_SMS_EVENT_OTP_CONFIRM_DESC"] = "#USER_PHONE#: Telefonnummer
#CODE#: Bestätigungscode";
$MESS["SECURITY_INSTALL_SMS_EVENT_OTP_CONFIRM_NAME"] = "Loginbestätigung per SMS-Code";
$MESS["SECURITY_INSTALL_SMS_TEMPLATE_OTP_CONFIRM_MESS"] = "#CODE#: Bestätigungscode für Bitrix24 Login.";
$MESS["SEC_EVENT_USER_OTP_CONFIRM_DESC"] = "#USER_ID#: Nutzer-ID
#EMAIL#: Backup-E-Mail-Adresse für OTP
#LOGIN#: Login
#CODE#: Bestätigungscode
#DATE#: Datum und Uhrzeit";
$MESS["SEC_EVENT_USER_OTP_CONFIRM_NAME"] = "Backup-E-Mail bestätigen";
$MESS["SEC_EVENT_USER_OTP_DESC"] = "#USER_ID#: Nutzer-ID
#EMAIL#: Backup-E-Mail-Adresse für Einmalpasswörter
#LOGIN#: Login
#CODE#: Einmalpasswort
#DATE#: Datum und Uhrzeit
#DEVICE#: Gerät
#BROWSER#: Browser
#PLATFORM#: Betriebssystem
#DEVICE_INFO#: Informationen zum Gerät
#USER_AGENT#: User Agent des Browsers
#IP#: IP-Adresse
#COUNTRY#: Land
#REGION#: Region
#CITY#: Stadt
#LOCATION#: Vollständiger Standort
#HELP_URL#: URL der Seite im Help-Bereich";
$MESS["SEC_EVENT_USER_OTP_NAME"] = "Einmalpasswort";
$MESS["SEC_TEMPLATE_USER_OTP_CONFIRM_MESSAGE"] = "Kopieren Sie diesen Verifizierungscode für E-Mail und fügen Sie ihn ein, wenn Bitrix24 dies anfordert:
				
#CODE#
				
Ignorieren Sie diese Nachricht, wenn Sie sie nicht erwartet haben.

Ihr Bitrix24: #SERVER_NAME#
Login: #LOGIN#
Datum: #DATE#";
$MESS["SEC_TEMPLATE_USER_OTP_CONFIRM_SUBJECT"] = "#SITE_NAME#: Bestätigungscode für E-Mail";
$MESS["SEC_TEMPLATE_USER_OTP_MESSAGE"] = "Jemand hat sich in Ihren Account auf #SERVER_NAME# eingeloggt und ein Einmalpasswort angefordert:
				
#CODE#
				
Überprüfen Sie die Informationen weiter unten und stellen Sie sicher, dass Sie es waren.

Datum: #DATE#
Login: #LOGIN#
Gerät: #DEVICE_INFO#
Browser: #USER_AGENT#
IP-Adresse: #IP#
Standort: #LOCATION#

Können Sie nicht bestätigen, dass Sie es waren, ändern Sie Ihr Passwort so schnell wie möglich.

Mehr zur Account-Sicherheit finden Sie hier: #HELP_URL#";
$MESS["SEC_TEMPLATE_USER_OTP_SUBJECT"] = "#SITE_NAME#: Einmalpasswort";
$MESS["VIRUS_DETECTED_DESC"] = "#EMAIL# - E-Mail-Adresse des Siteadministrators (aus den Einstellungen des Hauptmoduls)";
$MESS["VIRUS_DETECTED_MESSAGE"] = "Informationsmitteilung von der Seite  #SITE_NAME#.

----------------------------------------

Sie erhalten diese Nachricht, weil das proaktive Schutzsystem des Servers #SERVER_NAME# einen potentiell gefährlichen Code, der Ähnlichkeit mit einem Virus hat, entdeckt hat.

1. Dieser potentiell gefährliche Code wurde aus dem HTML-Code geschnitten.
2. Überprüfen Sie das Ereignisprotokoll und vergewissern Sie sich, dass der Code wirklich schädlich ist und nicht nur ein einfacher Counter- oder Framework-Code.
 (link: http://#SERVER_NAME#/bitrix/admin/event_log.php?lang=de&set_filter=Y&find_type=audit_type_id&find_audit_type[]=SECURITY_VIRUS)
3. Falls der Code nicht schädlich ist, fügen Sie ihn der &#8220;Ausnahme-Liste&#8221; auf der Antivirus-Einstellungen-Seite hinzu.
(link: http://#SERVER_NAME#/bitrix/admin/security_antivirus.php?lang=de&tabControl_active_tab=exceptions)
4. Falls der Code doch ein Virus ist, dann führen Sie nachfolgende Schritte aus:
a) Ändern Sie das Administrator-Login-Passwort und gegebenenfalls auch die Passwörter anderer Benutzer mit dementsprechenden Berechtigungen
b) Ändern sie das Login-Passwort für den FTP-Zugang und den SSH-Zugang
c) Testen Sie die Computer von Administratoren, die Zugang zur Seite durch SSH oder FTP haben, auf Viren und löschen Sie gegebenenfalls eventuelle Funde.
d) Schalten Sie die \"Passwort speichern\" Funktion bei Programmen aus, die einen Zugang über SSH oder FTP zu Ihrer Seite herstellen können.
e) Löschen Sie den bedrohlichen Code aus den infizierten Dateien. Das können Sie zum Beispiel durch Neuinstallation dieser Dateien aus dem letzten Backup erreichen.

---------------------------------------------------------------------
Diese Nachricht wurde automatisch generiert.";
$MESS["VIRUS_DETECTED_NAME"] = "Virus gefunden";
$MESS["VIRUS_DETECTED_SUBJECT"] = "#SITE_NAME#: Virus gefunden";

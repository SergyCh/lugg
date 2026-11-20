<?
$MESS["SERVICES_TITLE"] = "Workflows";
$MESS["SERVICES_INFO"] = "<div> Inhalt:
  <ul>
    <li><a href='&#35;introduction' >Workflow</a></li>

    <li><a href='&#35;workflow' >Workflow</a></li>

    <li><a href='&#35;bizproc' >Workflows</a></li>

    <li><a href='&#35;tipical' >Standardworkflows</a></li>

    <li><a href='&#35;work' >Erstellung der Workflows</a></li>

    <li><a href='&#35;perfomance' >Initiierung und Ausführung der Workflows </a></li>
   </ul>

  <br />

  <h1><a name='introduction'></a>Workflow</h1>

  <p>Das <b>Bitrix Intranet</b> verfügt in seinen verschiedenen Editionen über zwei Module, welche eine gemeinsame Arbeit mit Dokumenten aller
  Art im Rahmen des Produktes ermöglichen:</p>

  <ul>
    <li>Das Modul <b>Workflow</b> sieht ein Verfahren zur sequentiellen Bearbeitung von statischen Seiten sowie von dynamischen Bestandteilen
	der Website vor. Dieses Modul ist in allen Editionen verfügbar.</li>

    <li>Das Modul <b>Workflows</b> sieht sowohl das Verfahren einer sequentiellen Bearbeitung von Elementen der Informationsblöcke
	(für sich selbst stehender linearer Prozess mit beschränktem Zeitraum), als auch die Erstellung eines Algorithmus für kompliziertere Prozesse mit
	Status und unbeschränktem Zeitraum vor. Dieses Modul ist in Form von vorgefertigten <b>Standardprozessen</b> in den ersten zwei Editionen enthalten. Die
	vollständige Funktionalität (eigene Geschäftsprozesse entwerfen und Änderungen an vorhandenen vornehmen) ist jedoch nur in der höchsten Edition, dem
	<b>Bitrix Intranet BizSpace</b> verfügbar.</li>
   </ul>

  <p>Welches der beiden Module nun für die Arbeit mit dem jeweiligen Dokument benutzt wird, wird organisatorisch durch den Unternehmensleiter und technisch
  durch den Portaladministrator entschieden.</p>

  <h1><a name='workflow'></a>Workflow</h1>

  <p>Das Modul <b>Workflow</b> dient der sequentiellen Bearbeitung von Dokumenten. Das Arbeitsprinzip des Moduls besteht darin, dass Dokumente in Abhängigkeit
  vom jeweiligen Arbeitsalgorithmus von einem Status auf den anderen gesetzt werden.</p>

  <p>Im Intranet-Paket sind standardmäßig drei Status enthalten, die für einfachste Algorithmen des Workflows ausreichen. Für reale, kompliziertere
  Arbeitsabläufe, die bei konkreten Projekten verwendet werden können, müssen jedoch weitere zusätzliche Status hinzugefügt werden. Diese weiteren
  Status kann entweder Portaladministrator, oder auch Mitarbeiter mit entsprechenden Zugriffsberechtigungen erstellen.</p>
 <img border='1' title='Documents and statuses' alt='Documents and statuses' src='#SITE#images/de/bp/1.webp' />
  <p>Das <b>Workflow</b>-Modul ermöglicht es Ihnen, Mitarbeiter zu bestimmen, die für Statusänderungen verantwortlich, oder die zur Bearbeitung von
  Dokumenten mit einem bestimmten Status berechtigt sind. Auch können mit diesem Modul Kopien des Dokumentes in Abhängigkeit von bestimmten
  Moduleinstellungen aufbewahrt werden. Einstellungen dazu erfolgen jedoch nur durch den Portaladministrator.</p>

  <h1><a name='bizproc'></a>Workflows</h1>

  <p>Das Modul der <b>Workflows</b> ist ein Werkzeug, mit dem Sie alle Informationsabläufe steuern können. Dieses Modul hat wesentlich
  mehr Funktionen als das <b>Workflow</b>-Modul.</p>

  <p><i><b>Workflows</b> stellen Prozesse der Informations- und Dokumentenlenkung innerhalb eines vorgegebenen Algorithmus dar.
  Der Algorithmus des Geschäftsprozesses kann dabei Folgendes enthalten:</i></p>

  <ul>
    <li><i>Einen oder mehrere Inputs und Outputs;</i></li>
    <li><i>Reihenfolge von Aktionen (oder Schritten, Phasen, Funktionen), die nach einer vorgegebenen Ordnung und unter bestimmten Bedingungen durchgeführt werden.</i></li>
   </ul>

  <p>Die Prozesse des Informationsablaufs können in der wirklichen Geschäftstätigkeit sehr verschieden sein. Es können verschiedene Aktionsordnungen
  oder auch verschiedene Bearbeitungsbedingungen und Benachrichtigungsmodalitäten angegeben werden, damit das Dokument veröffentlicht werden kann.</p>

  <p>Das Modul der Geschäftsprozesse verfügt über ein universales Mittel, mit dem Workflow auch von einfachen Mitarbeitern ohne
  Programmierkenntnisse erstellt und bearbeitet werden können. Dabei muss man aber berücksichtigen, dass der Algorithmus der Workflows
  eine bestimmte analytische Denkweise und detaillierte Kenntnisse über den realen Workflows des Unternehmens verlangt.</p>

  <p>Dieses universale Mittel ist eine Technik zum visuellen Programmieren. <b>Drag&Drop</b> ist jedem Computernutzer bekannt und verständlich.
  Die Workflowvorlagen werden innerhalb eines speziellen visuellen Konstruktors erstellt. Das <b>Workflow</b>-Modul ermöglicht es den
  Mitarbeitern, ein konkretes Ablaufschema bzgl. des Umgangs mit beispielsweise einem Dokument zu bestimmen und spezifische Bedingungen dieses Ablaufs
  mit Hilfe von einfachen graphischen Darstellungen anzugeben.</p>

  <p>Die Reihenfolge der Informationsflüsse im Unternehmen wird mit einer Geschäftsprozessvorlage definiert, welche wiederum aus einer Reihe von gewissen
  Aktionen besteht. Unter Aktion ist dabei alles Mögliche zu verstehen - angefangen bei der Erstellung eines Dokumentes über das Senden von E-Mails bis
  hin zur Erneuerung einer Zeile in der Datenbank und vieles mehr.</p>

  <p>Das Produktpaket enthält eine ganze Reihe von integrierten Aktionen und Standardgeschäftsprozessen, welche bei üblichen Arbeitsprozessen benutzt
  werden können. Es gibt einige Dutzende von verschiedenen Aktionen und einige vorgefertigte Standardgeschäftsprozesse.</p>

  <p>Mit dem Modul Geschäftsprozesse können zwei verschiedene Typen des Workflows erstellt werden:</p>

  <ul>
    <li>Ein regelmäßiger Geschäftsprozess: Aktionen werden hierbei nacheinander durchgeführt - vom Input bis zum Output; </li>

    <li>Ein Geschäftsprozess mit Status: Ein solcher Prozess hat weder einen Anfang noch ein Ende. Bei seiner Ausführung wird lediglich von einem Zustand
	(Status) zum anderen gewechselt, wobei der Prozess in einem beliebigen Punkt beendet werden kann.</li>
   </ul>

  <h2> <b>Regelmäßiger Geschäftsprozess</b></h2>

  <p>Ein regelmäßiger Algorithmus kann bei solchen Prozessen verwendet werden, die einen beschränkten Lebenszyklus haben (beispielsweise die
  Erstellung, Genehmigung und Veröffentlichung eines Textdokumentes). Ein solcher Prozessalgorithmus besteht aus einigen Aktionen verschiedenen
  Typs, die zwischen dem Anfangs- und Endpunkt des Prozesses liegen.</p>

  <p><img border='1' alt='Example: simple linear process' title='Example: simple linear process' src='#SITE#images/de/bp/2.webp' /></p>

  <h2>Geschäftsprozess mit Status</h2>

  <p>Ein Prozess mit Status ist besonders praktisch bei Workflows, die keinen bestimmten oder vorgegebenen Zeitrahmen haben.
  Solche Workflows können sich wiederholen und betriebsbedingt von einem Zustand zum anderen wechseln (beispielsweise eine stetige
  Aktualisierung der technischen Dokumentation für die herzustellenden Produkte). Status sind nicht nur Vermerke darüber, inwiefern ein bestimmtes
  Dokument fertig ist. Vielmehr ermöglichen die Status auch eine Beschreibung des Kreislaufs eines realen Prozesses im Unternehmen mit Mitteln des
  <b>Workflow-Moduls</b> und erleichtern eben diese Beschreibung auch wesentlich.</p>

  <p>Eine solche Vorlage zu erstellen ist schwieriger als die Erstellung einer sequentiellen, aber die Vorlage für Workflows mit
  Status bietet zahlreiche Möglichkeiten für Automatisierungen in der Informationsverarbeitung. Der Prozessalgorithmus besteht aus einigen Status,
  welche bestimmte Aktionen und Bedingungen zum Statuswechsel beinhalten.</p>
 <img border='1' alt='Example: process with statuses' title='Example: process with statuses' src='#SITE#images/de/bp/3.webp' />
  <p>Jede Aktion innerhalb des Status stellt in der Regel einen selbstständigen sequentiellen Prozess dar, welcher entsprechend dem jeweiligen Status
  der Informationsverarbeitung geplant wird. </p>

  <h1> <a name='tipical'></a>Standardworkflows</h1>

  <p>Standardworkflows sind in den ersten beiden Editionen des <b>Bitrix Intranets</b>, also im <b>InfoSpace</b> und im <b>TeamSpace</b> in Form von unveränderbaren
  Prozessen enthalten. Natürlich können diese Prozesse für die Arbeit mit den Mitarbeitern benutzt werden, jedoch kann der Algorithmus des
  Workflows nicht geändert werden. Dafür gibt es in der Edition <b>Bitrix Intranet BizSpace</b> einen visuellen Konstruktor, der es Ihnen ermöglicht,
  Standardgeschäftsprozesse zu ändern oder sogar eigene Prozesse zu erstellen.</p>

  <h2>Regelmäßiger Prozess 'Einfache Genehmigung/Abstimmung'</h2>

  <p>Dieser Prozess wird für Situationen empfohlen, in welchen eine Entscheidung durch einfache Stimmenmehrheit getroffen werden kann.</p>

  <h2>Regelmäßiger Prozess 'Erste Genehmigung'</h2>

  <p>Dieser Prozess wird für Situationen empfohlen, in welchen eine Expertenmeinung aus einer bestimmten Community für die Entscheidung ausreicht.</p>

  <h2>Prozess mit Status 'Dokument mit Status genehmigen'</h2>

  <p>Dieser Prozess wird immer dann empfohlen, wenn für die zu treffende Entscheidung ein gemeinsames Einvernehmen, also die Zustimmung mehrerer
  Personen erforderlich ist.</p>

  <h2>Regelmäßiger Prozess 'Zweistufige Genehmigung'</h2>

  <p>Dieser Prozess wird für Situationen empfohlen, bei welchen vor der Genehmigung des Dokuments eine Expertenbewertung einzuholen ist.
  Während der ersten Prozessstufe wird das Dokument durch die Experten bewertet. Wenn einer der Experten das Dokument ablehnt, geht das
  Dokument an den Verfasser zurück. Wird es positiv bewertet, geht es zur endgültigen Abstimmung an die Gruppe der ausgewählten Mitarbeiter.
  Die Abstimmung erfolgt mit einfacher Mehrheit. Wenn die endgültige Abstimmung scheitert geht das Dokument wieder an den Verfasser zurück. </p>

  <h2>Regelmäßiger Prozess 'Expertenmeinung'</h2>

  <p>Dieser Prozess wird für Situationen empfohlen, in denen eine Person ein Dokument bestätigen oder ablehnen soll und dafür vorher die Meinungen mehrerer
  Experten benötigt. Die Meinungen werden an die Person überreicht, die die endgültige Entscheidung trifft. </p>

  <h2>Regelmäßiger Prozess 'Dokument lesen'</h2>

  <p>Dieser Prozess passt ideal für Situation, wenn Sie sicher gehen wollen, dass alle, die mit einem Dokument vertraut gemacht werden
  sollen, es auch wirklich gelesen haben.
  </p>
 <img border='1' src='#SITE#images/de/bp/11.webp' alt='Business processes page' title='Business processes page' />
<p>Auf dieser Seite können bereits existierende Geschäftsprozesse geändert, sowie neue Geschäftsprozesse erstellt werden.</p>

  <h1><a name='work'></a>Erstellung von Geschäftsprozessen</h1>

  <p>Geschäftsprozesse können in einem speziellen visuellen Kunstruktor erstellt und bearbeitet werden. Dieser Kontruktor ist jedoch
  nur in der Edition <b>Bitrix Intranet BizSpace</b> verfügbar.</p>

  <p>Bei der Erstellung eines Geschäftsprozesses wird zuerst sein Typ definiert. Ein Geschäftsprozess kann, wie bereits oben erwähnt
  wurde, entweder sequentiell oder mit Status sein. Das Layout des Visuellen Konstruktors ist genau davon abhängig. Der Typ des
  Geschäftsprozesses wird im Panel über der Vorlagenliste ausgewählt.</p>

  <p>Wenn ein Geschäftsprozess erstellt wird, müssen zuerst seine Parameter definiert werden. Die Prozessparameter sind Daten, welche bei
  jedem Befehl oder in jeder Aktion benutzt werden können. Im nächsten Schritt erfolgen dann die Erstellung selbst sowie die Einstellung des Geschäftsprozesses.</p>
 <img border='1' title='Setting process parameters' alt='Setting process parameters' src='#SITE#images/de/bp/6.webp' />

  <h2>Erstellung eines Geschäftsprozesses mit Status</h2>

  <p>Bei der Erstellung eines Geschäftsprozesses mit Status müssen zuerst die benötigten Status erstellt sowie derer Parameter
  definiert werden. Danach werden die verschiedenen Befehlstypen für diesen Status vorgegeben. Dabei stellt jeder einzelne Befehl einen
  einzelnen sequentiellen Prozess dar.</p>
   <img border='1' src='#SITE#images/de/bp/7.webp' alt='Assigning actions in statuses' title='Assigning actions in statuses' />

  <h2>Erstellung eines sequentiellen Prozesses</h2>

  <p>Bei der Erstellung eines sequentiellen Prozesses wird im visuellen Konstruktor eine Liste der Aktionen angezeigt, die durch eine einfache Technik
  hinzugefügt und/oder geändert werden können.</p>

  <p>Das Hinzufügen der einzelnen Aktionen erfolgt im visuellen Konstruktor mit Hilfe der allen bekannten und verständlichen Technik
  des <b>Drag&Drops</b>. Danach erfolgt die Parametereinstellung. Jedes Dialogfenster bei der Parametereinstellung hat sein eigenes Layout,
  abhängig vom Aktionstyp.</p>
 <img border='1' title='Adding actions in the visual editor' alt='Adding actions in the visual editor' src='#SITE#images/de/bp/8.webp' /><br /><br />
  <h1><a name='perfomance'></a>Initiierung und Ausführung eines Geschäftsprozesses</h1>

  <p>Ein Geschäftsprozess kann sowohl manuell als auch automatisch initiiert werden, abhängig von seinen Einstellungen. Die Initiierungsart
  beeinflusst dabei nicht die Ausführung des Prozesses. Ein Geschäftsprozess kann außerdem mehrere Versionen haben, die alle unabhängig
  voneinander funktionieren können.</p>

  <p>Um einen Geschäftsprozess für ein bestimmtes Dokument zu initiieren, wählen Sie in der Aktionsliste des Dokumentes <b>Neuer
  Geschäftsprozess</b> und dann in der Auswahlliste den benötigten Geschäftsprozess aus.</p>
 <img border='1' src='#SITE#images/de/bp/5.webp' alt='Launching a business process for a document' title='Launching a business process for a document' />
  <p>Jetzt müssen Sie in dem erschienenen Formular bestimmte Felder ausfüllen (diese werden für jeden Prozesstyp unterschiedlich sein). Anschließend
  klicken Sie auf <b>Start</b>.</p>
 <img border='1' title='Setting up a business process' alt='Setting up a business process' src='#SITE#images/de/bp/9.webp' />
  <p>Sieht der Geschäftsprozess Benachrichtigungen vor, so wird der entsprechende Mitarbeiter genau dann benachrichtigt,
  wenn der Geschäftsprozess sich auf einer Ausführungsstufe befindet, in welche dieser Mitarbeiter involviert ist.
  Um sich durch einen Geschäftsprozess anfallende Aufgaben anzuschauen und diese zu erledigen, öffnen Sie die Registerkarte
  <b>Geschäftsprozesse</b> auf Ihrer persönlichen Seite.</p>
 </div>
";
?>
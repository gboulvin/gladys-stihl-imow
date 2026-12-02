# STIHL iMOW

Überwache und steuere deine STIHL iMOW Mähroboter über die STIHL-Cloud direkt in Gladys.

## Installation

1. Öffne in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suche **STIHL iMOW** und klicke auf **Installieren**.
3. Warte, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Gib **E-Mail** und **Passwort** des Kontos ein, das du in der STIHL iMOW-App verwendest, und speichere. Die Integration meldet sich in der STIHL-Cloud an (Internet erforderlich, nichts läuft lokal) und zeigt den Verbindungsstatus. Die Schaltfläche **Verbindung testen** zählt die gefundenen Mähroboter. Das Aktualisierungsintervall beträgt mindestens eine Minute.

Das Passwort wird von Gladys gespeichert und nie in die Logs geschrieben.

## Verwendung

Öffne den Tab **Erkennung** und füge deine Mähroboter hinzu. Jeder hat drei Funktionen: **Akku** (%), **Mähen** (an startet das Mähen, aus schickt den Mähroboter zur Station) und **Status** (mäht, Rückkehr, in der Station, lädt, pausiert, Fehler).

## Szenen und Dashboards

- **Auslöser**: _Mähen gestartet_, _Mähroboter in der Station_, _Fehler des Mähroboters_, _Akku schwach_ (20 % oder weniger). Jeder lässt sich nach Mähroboter filtern.
- **Aktionen**: _Mähen starten_, _Zur Station zurückkehren_, _Mähroboter aktualisieren_.
- **Widget** _Mähroboter_: Akku, Status und ein Knopf zur Rückkehr in die Station pro Mähroboter.

## Hilfe

Eine Frage oder ein Problem? Frage im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffne ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-stihl-imow/issues).

STIHL veröffentlicht keine offizielle API: Die Integration folgt der API der STIHL iMOW-Web-App, die sich ohne Vorankündigung ändern kann.

# Onyx Klar Dashboard

Ruhige, dunkle Startseite für Home Assistant als Custom Card. Sie zeigt, was gerade wichtig ist, dazu Licht, Rollläden, Wärme und Musik, Szenen sowie eine Raumklima-Seite mit Tagesverlauf. Verlauf und Solltemperatur nutzen RoomMind, Essensplan und Einkauf nutzen Mealie.

## Installation

1. In Home Assistant im Marketplace dieses Repository als eigenes Repository hinzufügen (Kategorie Dashboard).
2. „Onyx Klar Dashboard“ herunterladen. Die Ressource wird im Storage-Modus automatisch eingetragen.
3. Karte in einer Panel-Ansicht verwenden:

```yaml
type: custom:onyx-klar-dashboard
weather: weather.home
lights:
  - entity: light.beispiel
    name: Beispiel
    area: wohnzimmer
    dimmer: true
rooms:
  - id: wohnzimmer
    name: Wohnzimmer
    temperature: sensor.beispiel_temperatur
    humidity: sensor.beispiel_luftfeuchtigkeit
    schedule: schedule.beispiel_heizung
```

`rooms[].schedule` ist optional: ein über die Oberfläche angelegter Zeitplan-Helfer, dessen Blöcke die Solltemperatur unter `data.temperature` tragen. Die Raumklima-Seite zeigt dann den Heizplan, Administratoren können ihn dort ändern.

Für Waschmaschine (`washdata`), Spülmaschine (`dishwasher`) und Trockner (`dryer`) nennt `maintenance` den WashData-Sensor „Wartung fällig“. Ein Tippen auf den Hinweis zeigt die einzelnen Aufgaben, dort lassen sie sich als erledigt abhaken.

Alle Entitäten kommen aus der Dashboard-Konfiguration, im Code sind keine hinterlegt.

## Entwicklung

Änderungen gehören in `src/onyx-klar-dashboard.js`. `npm ci && npm run build` erzeugt daraus `dist/onyx-klar-dashboard.js`. Für eine neue Version die Nummer im Kopfkommentar, in `VERSION` und in `package.json` erhöhen. Ausgeliefert wird der Stand des Standard-Branches.

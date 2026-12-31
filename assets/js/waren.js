/* Ware für die Bestellseite (bestellen.html). TEST: alle Artikel und Preise sind Beispiele.
   preis:   Preis in Euro für "je"
   je:      "kg", "100 g" oder "Stück"
   start:   Menge beim ersten Klick, schritt: Menge je weiterem Klick (bei kg und 100 g in Gramm, sonst in Stück)
   inhalt:  Füllmenge in Gramm bei Dosen und Gläsern, daraus wird der Preis je Kilo berechnet */
window.WAREN = {
  test: true,
  server: "",             // Adresse des Bestellservers, zum Beispiel "https://bestellung.metzgerei-konrad-gue.de". Leer: Es wird nur vorgeführt
  vorlaufStunden: 24,
  tageImVoraus: 3,        // so viele Öffnungstage sind im Kalender wählbar, Ruhetage und Urlaub zählen nicht mit
  gruppen: [
    { name: "Fleisch", ware: [
      { name: "Hackfleisch gemischt", info: "Rind und Schwein", preis: 11.90, je: "kg", start: 500, schritt: 250 },
      { name: "Schweineschnitzel", info: "Aus der Oberschale, geschnitten", preis: 13.90, je: "kg", start: 500, schritt: 250 },
      { name: "Schweinebraten", info: "Aus der Schulter", preis: 10.90, je: "kg", start: 1000, schritt: 250 },
      { name: "Rindergulasch", info: "Gewürfelt", preis: 17.90, je: "kg", start: 500, schritt: 250 }
    ] },
    { name: "Wurst", ware: [
      { name: "Fränkische Bratwurst", info: "Roh, zum Braten oder Grillen", preis: 1.40, je: "Stück", start: 4, schritt: 1 },
      { name: "Gekochter Schinken", info: "Aufgeschnitten", preis: 2.19, je: "100 g", start: 200, schritt: 50 },
      { name: "Gelbwurst", info: "Aufgeschnitten", preis: 1.59, je: "100 g", start: 200, schritt: 50 },
      { name: "Leberwurst, grob", info: "Am Stück", preis: 1.39, je: "100 g", start: 200, schritt: 50 }
    ] },
    { name: "Dosen und Gläser", ware: [
      { name: "Leberwurst in der Dose", info: "200 g", preis: 3.20, je: "Stück", inhalt: 200, start: 1, schritt: 1 },
      { name: "Roter Presssack in der Dose", info: "200 g", preis: 3.20, je: "Stück", inhalt: 200, start: 1, schritt: 1 },
      { name: "Bratwurst im Glas", info: "400 g", preis: 5.90, je: "Stück", inhalt: 400, start: 1, schritt: 1 }
    ] }
  ]
};

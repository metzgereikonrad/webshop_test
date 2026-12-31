/* Warenkorb zum Reservieren und Abholen.
   Steht in waren.js eine Serveradresse, geht die Reservierung dorthin: E-Mail, Abholnummer und Etikett macht dann der Server.
   Ohne Adresse wird alles nur vorgeführt: Es wird nichts verschickt, das Etikett erscheint auf dem Bildschirm. */
(function () {
  "use strict";
  var W = window.WAREN, Z = (window.METZGEREI || {}).oeffnungszeiten || {}, H = window.HINWEIS || {};
  var TAGE = ["sonntag", "montag", "dienstag", "mittwoch", "donnerstag", "freitag", "samstag"];
  var alle = [], korb = {}, SERVER = (W && W.server || "").replace(/\/+$/, ""), volleTage = [];

  function $(id) { return document.getElementById(id); }
  function neu(art, text, klasse) {
    var x = document.createElement(art);
    if (text) x.textContent = text;
    if (klasse) x.className = klasse;
    return x;
  }
  function euro(x) { return x.toFixed(2).replace(".", ",") + " €"; }
  function istStueck(a) { return a.je === "Stück"; }
  function menge(a, n) { return istStueck(a) ? n + " Stück" : n >= 1000 ? String(n / 1000).replace(".", ",") + " kg" : n + " g"; }
  function summe(a, n) { return Math.round(a.preis * (istStueck(a) ? n : a.je === "kg" ? n / 1000 : n / 100) * 100 + 1e-6) / 100; }   // auf Cent, fester Preis
  function preis(a) { return euro(a.preis) + (istStueck(a) ? " je Stück" : a.je === "kg" ? " je kg" : " je 100 g"); }
  function grundpreis(a) { return a.inhalt ? euro(a.preis / a.inhalt * 1000) + " je kg" : a.je === "100 g" ? euro(a.preis * 10) + " je kg" : ""; }

  /* ---------- Abholtermine ---------- */
  function iso(d) { return d.toISOString().slice(0, 10); }
  function plus(d, n) { return new Date(d.getTime() + n * 864e5); }
  function feiertag(d) {                                   // Bayern einschließlich Mariä Himmelfahrt, wie in seite.js
    var j = d.getUTCFullYear(), a = j % 19, b = Math.floor(j / 100), c = j % 100;
    var h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    var ostern = new Date(Date.UTC(j, Math.floor(n / 31) - 1, n % 31 + 1));
    return ["01-01", "01-06", "05-01", "08-15", "10-03", "11-01", "12-25", "12-26"].indexOf(iso(d).slice(5)) > -1 ||
      [-2, 1, 39, 50, 60].some(function (x) { return iso(plus(ostern, x)) === iso(d); });
  }
  /* Heiligabend und Silvester nur telefonisch, dort können die Zeiten abweichen */
  function offen(d) {
    if (feiertag(d) || ["12-24", "12-31"].indexOf(iso(d).slice(5)) > -1) return null;
    if (H.aktiv && H.von && H.bis && iso(d) >= H.von && iso(d) <= H.bis) return null;
    return Z[TAGE[d.getUTCDay()]] || null;
  }
  /* Frühester Zeitpunkt, als deutsche Uhrzeit */
  function frueh() {
    var p = {};
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(Date.now() + W.vorlaufStunden * 36e5)).forEach(function (x) { p[x.type] = x.value; });
    return { tag: p.year + "-" + p.month + "-" + p.day, zeit: p.hour * 60 + +p.minute };
  }
  function voll(tag) { return SERVER ? volleTage.indexOf(tag) > -1 : vergeben(tag) >= HOECHSTENS; }
  function uhrzeiten(tag) { return voll(tag) ? [] : zeiten(tag); }
  function zeiten(tag) {
    var h = offen(new Date(tag + "T00:00:00Z")), f = frueh(), liste = [];
    if (!h || tag < f.tag) return liste;
    var min = function (s) { return s.slice(0, 2) * 60 + +s.slice(3); };
    for (var m = min(h[0]); m <= min(h[1]) - 30; m += 30)
      if (tag > f.tag || m >= f.zeit) liste.push(("0" + Math.floor(m / 60)).slice(-2) + ":" + ("0" + m % 60).slice(-2));
    return liste;
  }
  function wahl(feld, werte, texte, leer) {
    var alt = feld.value;
    feld.textContent = "";
    feld.appendChild(neu("option", leer)).value = "";
    werte.forEach(function (w, i) { feld.appendChild(neu("option", texte[i])).value = w; });
    feld.value = werte.indexOf(alt) > -1 ? alt : "";
  }
  function langesDatum(tag) {
    return new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(tag + "T00:00:00Z"));
  }
  /* Kalender: wählbar sind nur Tage, an denen geöffnet ist und die Vorlaufzeit reicht */
  var monat = null, WOCHEN = 10;
  function datum(tag) { return new Date(tag + "T00:00:00Z"); }
  /* Letzter Tag, für den reserviert werden kann: der dritte mögliche Öffnungstag (Anzahl steht in waren.js) */
  function letzter() {
    var d = datum(frueh().tag), n = 0, tag = "";
    for (var i = 0; i <= WOCHEN * 7 && n < W.tageImVoraus; i++, d = plus(d, 1)) if (zeiten(iso(d)).length) { tag = iso(d); n++; }
    return tag;
  }
  function frei(tag) { return tag <= letzter() && uhrzeiten(tag).length > 0; }
  function ersterFreier(ab, bis) {
    for (var d = datum(ab); iso(d) <= bis; d = plus(d, 1)) if (frei(iso(d))) return iso(d);
    return "";
  }
  function kalenderZeichnen() {
    var y = monat.getUTCFullYear(), m = monat.getUTCMonth(), start = plus(monat, -((monat.getUTCDay() + 6) % 7)), koerper = $("kal-tage"), ende = datum(letzter() || frueh().tag);
    $("kal-monat").textContent = new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", month: "long", year: "numeric" }).format(monat);
    $("kal-zurueck").disabled = iso(monat).slice(0, 7) <= frueh().tag.slice(0, 7);
    $("kal-vor").disabled = iso(monat).slice(0, 7) >= iso(ende).slice(0, 7);
    koerper.textContent = "";
    for (var w = 0; w < 6; w++) {
      if (w > 3 && plus(start, w * 7).getUTCMonth() !== m) break;
      var tr = koerper.appendChild(neu("tr"));
      for (var t = 0; t < 7; t++) {
        var d = plus(start, w * 7 + t), td = tr.appendChild(neu("td"));
        if (d.getUTCMonth() !== m || d.getUTCFullYear() !== y) continue;
        var k = td.appendChild(neu("button", String(d.getUTCDate())));
        k.type = "button";
        k.dataset.datum = iso(d);
        k.disabled = !frei(iso(d));
        k.setAttribute("aria-label", langesDatum(iso(d)) + (k.disabled ? ", nicht möglich" : ""));
        if (iso(d) === $("tag").value) k.setAttribute("aria-pressed", "true");
      }
    }
  }
  function kalender(auf) {
    $("kalender").hidden = !auf;
    $("tag-knopf").setAttribute("aria-expanded", String(auf));
    if (!auf) return;
    var ziel = $("tag").value || ersterFreier(frueh().tag, letzter());
    monat = datum((ziel || frueh().tag).slice(0, 7) + "-01");
    kalenderZeichnen();
    tagFokus(ziel);
  }
  function tagFokus(tag) {
    var k = $("kal-tage").querySelector('[data-datum="' + tag + '"]:not(:disabled)') || $("kal-tage").querySelector("button:not(:disabled)");
    if (k) k.focus();
  }
  function blaettern(n) {
    monat = new Date(Date.UTC(monat.getUTCFullYear(), monat.getUTCMonth() + n, 1));
    kalenderZeichnen();
    var knopf = $(n > 0 ? "kal-vor" : "kal-zurueck");
    if (knopf.disabled) $(n > 0 ? "kal-zurueck" : "kal-vor").focus(); else knopf.focus();
  }
  function tagWaehlen(tag) {
    $("tag").value = tag;
    $("tag-knopf").textContent = tag ? langesDatum(tag) : "Tag im Kalender wählen";
    fehler("tag", "");
    zeitFuellen();
  }
  /* Pfeiltasten springen zum nächsten wählbaren Tag, auch über den Monat hinaus */
  function kalenderTaste(e) {
    if (e.key === "Escape") { e.preventDefault(); kalender(false); $("tag-knopf").focus(); return; }
    var schritt = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], von = e.target.dataset.datum;
    if (!schritt || !von) return;
    e.preventDefault();
    for (var i = 1; i <= WOCHEN * 7; i++) {
      var ziel = iso(plus(datum(von), schritt * i));
      if (!frei(ziel)) continue;
      if (ziel.slice(0, 7) !== iso(monat).slice(0, 7)) { monat = datum(ziel.slice(0, 7) + "-01"); kalenderZeichnen(); }
      return tagFokus(ziel);
    }
  }
  function zeitFuellen() {
    var t = $("tag").value, u = t ? uhrzeiten(t) : [];
    wahl($("zeit"), u, u.map(function (x) { return "ab " + x + " Uhr"; }), t ? "Bitte wählen" : "Zuerst den Tag wählen");
    $("zeit").disabled = !t;
  }

  /* ---------- Ware und Warenkorb ---------- */
  function aendern(a, n) {
    if (n < (istStueck(a) ? 1 : 50)) delete korb[a.id]; else korb[a.id] = Math.min(n, istStueck(a) ? 99 : 20000);
    zeichnen();
  }
  function mehr(a) { aendern(a, korb[a.id] ? korb[a.id] + a.schritt : a.start); }
  function weniger(a) { aendern(a, korb[a.id] - a.schritt < Math.min(a.start, a.schritt) ? 0 : korb[a.id] - a.schritt); }
  function runder(zeichen, name, was) {
    var k = neu("button", zeichen, "rund");
    k.type = "button";
    k.setAttribute("aria-label", name);
    k.addEventListener("click", was);
    return k;
  }
  function sichtbar(a) { return a.aktiv !== false; }
  function wareBauen() {
    var nr = 0;
    W.gruppen.forEach(function (g) {
      /* Ausgeblendete Artikel und leere Gruppen erscheinen nicht */
      if (!g.ware.some(sichtbar)) return;
      var s = $("ware").appendChild(neu("section", "", "gruppe"));
      var titel = s.appendChild(neu("h2", g.name)), sprung = $("sprung").appendChild(neu("a", g.name));
      titel.id = "gruppe-" + ($("sprung").children.length);
      sprung.href = "#" + titel.id;
      var ul = s.appendChild(neu("ul", "", "ware"));
      g.ware.filter(sichtbar).forEach(function (a) {
        a.id = "w" + ++nr;
        alle.push(a);
        var li = ul.appendChild(neu("li")), text = li.appendChild(neu("div", "", "was")), g2 = grundpreis(a);
        text.appendChild(neu("h3", a.name));
        if (a.info) text.appendChild(neu("span", a.info));
        if (a.zutaten) {
          var zu = text.appendChild(neu("details"));
          zu.appendChild(neu("summary", "Zutaten und Allergene"));
          zu.appendChild(neu("p", a.zutaten));
        }
        var p = li.appendChild(neu("div", "", "kostet"));
        p.appendChild(neu("b", preis(a)));
        if (g2) p.appendChild(neu("span", g2));
        a.ort = li.appendChild(neu("div", "", "waehlen"));
        a.rein = neu("button", "In den Korb", "knopf");
        a.rein.type = "button";
        a.rein.setAttribute("aria-label", a.name + " in den Korb");
        a.rein.addEventListener("click", function () { mehr(a); a.plus.focus(); });
        a.zaehler = neu("div", "", "zaehler");
        a.zaehler.hidden = true;
        a.minus = runder("−", a.name + ": weniger", function () { weniger(a); if (!korb[a.id]) a.rein.focus(); });
        a.zahl = neu("output");
        a.plus = runder("+", a.name + ": mehr", function () { mehr(a); });
        a.zaehler.appendChild(a.minus); a.zaehler.appendChild(a.zahl); a.zaehler.appendChild(a.plus);
        a.ort.appendChild(a.rein); a.ort.appendChild(a.zaehler);
      });
    });
  }
  function gewaehlt() { return alle.filter(function (a) { return korb[a.id]; }); }
  function gesamt() { return gewaehlt().reduce(function (s, a) { return s + summe(a, korb[a.id]); }, 0); }
  function telefonPflicht() { return W.telefonAb > 0 && gesamt() >= W.telefonAb; }
  function stand(n) {
    $("stand").hidden = !n;
    [].forEach.call($("stand").children, function (li, i) {
      li.className = i + 1 < n ? "fertig" : "";
      if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
  }
  function zeichnen() {
    if (gewaehlt().length) $("danke").hidden = true;
    $("schritt").hidden = true;
    $("weiter").hidden = false;
    alle.forEach(function (a) {
      var n = korb[a.id];
      a.rein.hidden = !!n;
      a.zaehler.hidden = !n;
      a.zahl.textContent = n ? menge(a, n) : "";
    });
    var liste = gewaehlt(), ul = $("korb-liste");
    ul.textContent = "";
    liste.forEach(function (a) {
      var li = ul.appendChild(neu("li")), z = neu("div", "", "zaehler"), zahl = neu("output", menge(a, korb[a.id]));
      var name = li.appendChild(neu("span", a.name, "k-name"));
      if (a.info) name.appendChild(neu("small", a.info));
      /* Nach dem Ändern wird die Liste neu gebaut, der Fokus bleibt auf demselben Knopf */
      [["−", "weniger", weniger, "minus"], ["+", "mehr", mehr, "plus"]].forEach(function (x) {
        var k = runder(x[0], a.name + ": " + x[1], function () {
          x[2](a);
          var neuer = document.querySelector('#korb-liste [data-knopf="' + a.id + x[3] + '"]');
          (neuer || $("korb-titel")).focus();
        });
        k.dataset.knopf = a.id + x[3];
        z.appendChild(k);
        if (x[3] === "minus") z.appendChild(zahl);
      });
      li.appendChild(z);
      li.appendChild(neu("b", euro(summe(a, korb[a.id]))));
      li.appendChild(runder("×", a.name + " entfernen", function () { aendern(a, 0); $("korb-titel").focus(); }));
    });
    $("korb-leer").hidden = liste.length > 0;
    $("korb-voll").hidden = !liste.length;
    $("summe").textContent = euro(gesamt());
    var pflicht = telefonPflicht();
    $("telefon-frei").hidden = $("telefon-hilfe").hidden = true;
    $(pflicht ? "telefon-hilfe" : "telefon-frei").hidden = false;
    $("telefon-hilfe").textContent = pflicht ? "Ab " + euro(W.telefonAb).replace(",00", "") + " brauchen wir Ihre Telefonnummer, damit wir Rückfragen zu Ihrer Reservierung klären können." : "";
    if (pflicht) $("telefon").setAttribute("aria-required", "true"); else { $("telefon").removeAttribute("aria-required"); if (!wert("telefon")) fehler("telefon", ""); }
    /* Leiste am unteren Rand und Stand im Fenster */
    $("leiste").hidden = !liste.length;
    $("leiste-zahl").textContent = liste.length + " Artikel";
    $("leiste-summe").textContent = "etwa " + $("summe").textContent;
    stand(liste.length ? 1 : 0);
    /* Zähler am Symbol: Anzahl verschiedener Artikel */
    var z = $("korb-zahl");
    if (String(liste.length) !== z.textContent && liste.length) { z.classList.remove("neu"); void z.offsetWidth; z.classList.add("neu"); }
    z.textContent = liste.length;
    z.hidden = !liste.length;
    $("korb-oeffnen").setAttribute("aria-label", "Warenkorb, " + (liste.length ? liste.length + " Artikel, " + $("summe").textContent : "leer"));
  }

  /* ---------- Absenden ---------- */
  function wert(id) { return $(id).value.replace(/[ \t]+/g, " ").trim(); }
  function abholung() { return langesDatum(wert("tag")) + ", ab " + wert("zeit") + " Uhr"; }
  function fehler(id, text) {
    $(id + "-fehler").textContent = text;
    var feld = $(id === "tag" ? "tag-knopf" : id);
    if (text) feld.setAttribute("aria-invalid", "true"); else feld.removeAttribute("aria-invalid");
  }
  var FELDER = [["zeit", "Bitte wählen Sie eine Uhrzeit."], ["vorname", "Bitte geben Sie Ihren Vornamen ein."], ["nachname", "Bitte geben Sie Ihren Nachnamen ein."]];
  function pruefen() {
    if (wert("tag") && !frei(wert("tag"))) tagWaehlen(""); else if (wert("tag") && uhrzeiten(wert("tag")).indexOf(wert("zeit")) < 0) zeitFuellen();   // Seite war lange offen
    fehler("tag", wert("tag") ? "" : "Bitte wählen Sie einen Abholtag.");
    FELDER.forEach(function (x) { fehler(x[0], wert(x[0]) ? "" : x[1]); });
    /* E-Mail ist Pflicht, weil darüber bestätigt wird. Telefon ist erst ab dem Betrag in den Einstellungen Pflicht. */
    var tel = wert("telefon"), mail = wert("email");
    fehler("email", !mail ? "Bitte geben Sie Ihre E-Mail-Adresse ein." : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail) ? "Bitte prüfen Sie die E-Mail-Adresse." : "");
    fehler("telefon", !tel && telefonPflicht() ? "Bitte geben Sie Ihre Telefonnummer ein." : tel && tel.replace(/\D/g, "").length < 5 ? "Bitte prüfen Sie die Telefonnummer." : "");
    var falsch = document.querySelector("#bestellen [aria-invalid=true]");
    if (falsch) falsch.focus();
    return !falsch;
  }
  /* Abholnummer: Datum des Abholtags (JJMMTT) und dahinter die laufende Zahl für diesen Tag.
     Von 001 bis 999, danach ist der Tag voll. Es wird nur weitergezählt, nie zurück, auch nicht nach einer Stornierung.
     TEST: Der Zählerstand liegt nur in diesem Browser. Im echten Betrieb zählt allein der Server,
     sonst könnten zwei Kunden gleichzeitig dieselbe Nummer bekommen. */
  var zaehlerstand = {}, HOECHSTENS = 999;
  function vergeben(tag) {
    try { zaehlerstand = JSON.parse(localStorage.getItem("test-abholnummern")) || zaehlerstand; } catch (e) { /* Speicher gesperrt */ }
    return zaehlerstand[tag] || 0;
  }
  function neueNummer(tag) {
    var n = vergeben(tag) + 1;   // liest zuerst den gespeicherten Stand
    zaehlerstand[tag] = n;
    try { localStorage.setItem("test-abholnummern", JSON.stringify(zaehlerstand)); } catch (e) { /* Speicher gesperrt */ }
    return { datum: tag.slice(2).replace(/-/g, ""), zahl: ("00" + n).slice(-3) };
  }
  function nummerZeigen(wo, nr) {
    wo.textContent = "";
    wo.appendChild(neu("span", nr.datum));
    wo.appendChild(document.createTextNode(" "));
    wo.appendChild(neu("b", nr.zahl));
    return wo;
  }
  /* So käme die Bestellung aus dem Drucker: Rolle 80 mm breit, Länge je nach Bestellung */
  function etikett(nr) {
    var e = $("etikett"), t = wert("tag").split("-"), kurz = new Intl.DateTimeFormat("de-DE", { timeZone: "UTC", weekday: "short" }).format(datum(wert("tag")));
    e.textContent = "";
    var oben = e.appendChild(neu("div", "", "e-oben"));
    nummerZeigen(oben.appendChild(neu("div", "", "e-nummer")), nr);
    var kopf = oben.appendChild(neu("div", "", "e-kopf"));
    kopf.appendChild(neu("b", kurz.replace(".", "") + " " + t[2] + "." + t[1] + "."));
    kopf.appendChild(neu("b", wert("zeit") + " Uhr"));
    e.appendChild(neu("div", wert("vorname") + " " + wert("nachname"), "e-name"));
    if (wert("telefon")) e.appendChild(neu("div", "Tel. " + wert("telefon")));
    else e.appendChild(neu("div", wert("email")));
    var ul = e.appendChild(neu("ul"));
    gewaehlt().forEach(function (a) {
      var li = ul.appendChild(neu("li"));
      li.appendChild(neu("i"));
      li.appendChild(neu("b", menge(a, korb[a.id])));
      li.appendChild(neu("span", a.name + (a.inhalt ? " (" + a.inhalt + "\u00a0g)" : "")));
    });
    if (wert("bemerkung")) {
      var w = e.appendChild(neu("div", "", "e-wunsch"));
      w.appendChild(neu("small", "Wunsch"));
      w.appendChild(document.createTextNode(wert("bemerkung")));
    }
    var s = e.appendChild(neu("div", "", "e-summe"));
    s.appendChild(neu("span", "Etwa"));
    s.appendChild(neu("span", euro(gesamt())));
    var f = e.appendChild(neu("div", "", "e-fuss")), zeit = f.appendChild(neu("span")), logo = f.appendChild(neu("img"));
    zeit.textContent = "Reserviert " + new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date());
    logo.src = "assets/images/schriftzug-schwarz.svg";
    logo.alt = "Metzgerei Konrad";
  }
  function bestellen(e) {
    e.preventDefault();
    if (!pruefen()) return;
    if (SERVER) return senden();
    $("schritt-mail").textContent = wert("email");
    $("mail-text").textContent = "Guten Tag " + wert("vorname") + " " + wert("nachname") + ", Sie möchten am " + abholung() + " abholen:";
    $("mail-ware").textContent = "";
    $("mail-summe").textContent = euro(gesamt());
    gewaehlt().forEach(function (a) { $("mail-ware").appendChild(neu("li", menge(a, korb[a.id]) + " " + a.name)); });
    $("korb-voll").hidden = $("weiter").hidden = true;
    stand(2);
    zeigen("schritt");
  }
  /* Echter Betrieb: an den Server schicken */
  function sendeFehler(text) { $("senden-fehler").textContent = text; }
  function senden() {
    var knopf = $("senden"), mail = wert("email"), felder = { firma: $("firma").value, tag: wert("tag"), zeit: wert("zeit") };
    if (knopf.disabled) return;
    ["vorname", "nachname", "email", "telefon", "bemerkung"].forEach(function (id) { felder[id] = wert(id); });
    felder.ware = gewaehlt().map(function (a) { return { name: a.name, info: a.info || "", je: a.je, preis: a.preis, menge: korb[a.id] }; });
    knopf.disabled = true;
    knopf.textContent = "Wird gesendet …";
    sendeFehler("");
    fetch(SERVER + "/bestellen.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(felder), credentials: "omit" })
      .then(function (r) { return r.json(); })
      .then(function (a) {
        if (!a.ok) {
          if (["tag", "vorname", "nachname", "email", "telefon"].indexOf(a.feld) > -1) { fehler(a.feld, a.text); $(a.feld === "tag" ? "tag-knopf" : a.feld).focus(); }
          else sendeFehler(a.text);
          if (a.feld === "tag") serverFragen();
          return;
        }
        korb = {};
        $("bestellen").reset();
        tagWaehlen("");
        zeichnen();
        $("schritt-mail").textContent = mail;
        $("korb-leer").hidden = true;
        stand(2);
        zeigen("schritt");
      })
      .catch(function () { sendeFehler("Der Bestellserver ist gerade nicht erreichbar. Bitte versuchen Sie es gleich noch einmal oder rufen Sie uns an: 09365 / 2069251"); })
      .then(function () { knopf.disabled = false; knopf.textContent = "Jetzt reservieren"; });
  }
  /* Welche Tage sind voll, nimmt der Laden gerade Reservierungen an? */
  function serverFragen() {
    return fetch(SERVER + "/bestellen.php", { credentials: "omit" }).then(function (r) { return r.json(); }).then(function (a) {
      volleTage = a.voll || [];
      naechsterTermin();
      if (a.pause) sendeFehler("Wir nehmen gerade keine Reservierungen im Internet an. Rufen Sie uns gern an: 09365 / 2069251");
    }).catch(function () { /* beim Absenden kommt eine Meldung */ });
  }
  function naechsterTermin() {
    var erster = ersterFreier(frueh().tag, letzter());
    if (erster) $("naechster-text").textContent = langesDatum(erster) + ", ab " + uhrzeiten(erster)[0] + "\u00a0Uhr";
    $("naechster").hidden = !erster;
  }
  function zeigen(id) {
    $(id).hidden = false;
    $(id + "-titel").focus({ preventScroll: true });
    $("korb").scrollTop = 0;
  }
  function zurueck() {
    zeichnen();
    $("email").focus();
  }
  /* Erst nach der Bestätigung geht die Bestellung an den Laden und den Drucker */
  function bestaetigt() {
    if (!frei(wert("tag"))) { zurueck(); pruefen(); return; }   // Tag ist inzwischen voll oder vorbei
    var nr = neueNummer(wert("tag"));
    etikett(nr);
    $("danke-text").textContent = "Abholung: " + abholung() + ". Nennen Sie im Laden einfach Ihre Abholnummer. Dort berechnen wir den Endpreis und Sie bezahlen.";
    nummerZeigen($("danke-nr"), nr);
    korb = {};
    zeichnen();
    $("korb-leer").hidden = true;
    stand(3);
    zeigen("danke");
  }
  function vonVorn() {
    $("danke").hidden = true;
    $("bestellen").reset();
    tagWaehlen("");
    zeichnen();
    $("korb-titel").focus();
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!W || !$("ware")) return;
    /* Seite und Skript müssen vom selben Stand sein, sonst lieber ein Hinweis als eine kaputte Liste */
    if (["schritt", "stand", "leiste", "sprung", "naechster", "tage-hinweis", "mail-probe", "senden-fehler", "vorlauf", "telefon-hilfe"].some(function (id) { return !$(id); })) {
      $("ware").appendChild(neu("p", "Diese Seite wurde gerade aktualisiert. Bitte laden Sie sie neu, am Computer mit Strg und F5."));
      return;
    }
    wareBauen();
    tagWaehlen("");
    $("test").hidden = !W.test;
    $("vorlauf").textContent = W.vorlaufStunden > 0 ? "Bitte mindestens " + W.vorlaufStunden + (W.vorlaufStunden === 1 ? " Stunde" : " Stunden") + " vorher reservieren." : "";
    $("tage-hinweis").textContent = W.tageImVoraus > 1 ? "Reservieren können Sie immer für unsere nächsten " + W.tageImVoraus + " Öffnungstage." : "Reservieren können Sie immer für unseren nächsten Öffnungstag.";
    naechsterTermin();
    $("mail-probe").hidden = !!SERVER;
    if (SERVER) { $("test").firstElementChild.textContent = "Testseite: Artikel und Preise sind nur Beispiele."; serverFragen(); }
    $("tag-knopf").addEventListener("click", function () { kalender($("kalender").hidden); });
    $("kalender").addEventListener("keydown", kalenderTaste);
    $("kal-zurueck").addEventListener("click", function () { blaettern(-1); });
    $("kal-vor").addEventListener("click", function () { blaettern(1); });
    $("kal-tage").addEventListener("click", function (e) {
      if (!e.target.dataset.datum) return;
      tagWaehlen(e.target.dataset.datum);
      kalender(false);
      $("zeit").focus();
    });
    ["zeit", "vorname", "nachname", "email", "telefon"].forEach(function (id) {
      $(id).addEventListener("input", function () { fehler(id, ""); });
    });
    $("bestellen").addEventListener("submit", bestellen);
    $("bestaetigen").addEventListener("click", bestaetigt);
    $("zurueck").addEventListener("click", zurueck);
    $("nochmal").addEventListener("click", vonVorn);
    zeichnen();
    var korbFenster = $("korb"), von = $("korb-oeffnen");
    [$("korb-oeffnen"), $("leiste-knopf")].forEach(function (k) {
      k.addEventListener("click", function () { von = k; korbFenster.showModal(); $("korb-titel").focus(); });
    });
    $("korb-schliessen").addEventListener("click", function () { korbFenster.close(); });
    $("weiter").addEventListener("click", function () { korbFenster.close(); });
    korbFenster.addEventListener("click", function (e) { if (e.target === korbFenster) korbFenster.close(); });   // Klick neben das Fenster
    korbFenster.addEventListener("close", function () { kalender(false); ($("leiste").hidden ? $("korb-oeffnen") : von).focus({ preventScroll: true }); });
  });
})();

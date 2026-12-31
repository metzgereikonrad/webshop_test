/* Nur auf der Testseite: Hinweis oben und Schutz davor, von hier aus die echte Website zu ändern.
   Diese Datei gehört nicht auf metzgerei-konrad-gue.de. */
(function () {
  "use strict";
  var ECHT = /(^|\/)metzgerei-konrad-gue(\.git)?\/?$/i;
  document.addEventListener("DOMContentLoaded", function () {
    var p = document.createElement("p"), sprung = document.querySelector(".sprung");
    p.className = "testbalken";
    p.textContent = "Testseite der Metzgerei Konrad";
    document.body.insertBefore(p, sprung ? sprung.nextSibling : document.body.firstChild);
    var repo = document.getElementById("repo"), formular = repo && repo.form;
    if (!formular) return;
    var warnung = document.createElement("p");
    warnung.className = "testwarnung";
    warnung.setAttribute("role", "alert");
    repo.parentNode.insertBefore(warnung, repo.nextSibling);
    function echt() {
      var ja = ECHT.test(repo.value.trim());
      warnung.textContent = ja ? "Das ist die echte Website. Bitte tragen Sie hier den Namen des Test-Repositorys ein." : "";
      return ja;
    }
    repo.addEventListener("input", echt);
    formular.addEventListener("submit", function (e) {
      if (!echt()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (repo.closest("details")) repo.closest("details").open = true;
      repo.focus();
    }, true);
  });
})();

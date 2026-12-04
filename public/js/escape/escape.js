// Cyber Escape Challenge — page /escape
// Sans ce script, les formulaires marchent quand même (rechargement de page) :
// le script ajoute juste la vérification sans recharger + les animations.
(function () {
  "use strict";

  function demarrer() {
    const page = document.querySelector(".escape");
    if (!page) return;

    const sortie = document.getElementById("escape-sortie");

    function allumer(numero) {
      const carte = page.querySelector('.enigme[data-enigme="' + numero + '"]');
      if (!carte) return;
      carte.classList.add("enigme--resolue");
      const voyant = carte.querySelector("[data-voyant]");
      if (voyant) voyant.classList.add("voyant--allume", "voyant--flash");
      const mini = page.querySelector('[data-voyant-global="' + numero + '"]');
      if (mini) mini.classList.add("voyant--allume");
      carte.querySelectorAll(".enigme-form input, .enigme-form button").forEach(function (el) {
        el.disabled = true;
      });
    }

    function afficherSortie() {
      if (!sortie) return;
      sortie.classList.remove("escape-sortie--cachee");
      sortie.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    page.querySelectorAll(".enigme").forEach(function (carte) {
      const numero = carte.dataset.enigme;
      const form = carte.querySelector(".enigme-form");
      const champ = form.querySelector('input[name="reponse"]');
      const jeton = form.querySelector('input[name="csrf_token"]');
      const retour = carte.querySelector(".enigme-retour");

      function erreur(message) {
        retour.textContent = message;
        retour.classList.add("enigme-retour--erreur");
        form.classList.remove("enigme-form--erreur");
        void form.offsetWidth; // relance l'animation de secousse
        form.classList.add("enigme-form--erreur");
      }

      form.addEventListener("submit", async function (evt) {
        evt.preventDefault();
        retour.classList.remove("enigme-retour--erreur");
        retour.textContent = "Vérification…";

        const entetes = { "Content-Type": "application/json", Accept: "application/json" };
        if (jeton) entetes["X-CSRFToken"] = jeton.value;

        let reponse;
        try {
          reponse = await fetch(form.action, {
            method: "POST",
            headers: entetes,
            credentials: "same-origin",
            body: JSON.stringify({ reponse: champ.value }),
          });
        } catch (e) {
          erreur("Impossible de joindre le serveur du musée.");
          return;
        }

        let data = null;
        try {
          data = await reponse.json();
        } catch (e) {
          // Le serveur n'a pas renvoyé de JSON : on affiche le code pour aider à déboguer.
          erreur("Erreur serveur (" + reponse.status + "). Regarde le terminal Flask.");
          console.error("[escape] Réponse non JSON", reponse.status, form.action);
          return;
        }

        if (data.succes === true) {
          retour.textContent = "Mot de passe accepté. Voyant allumé !";
          allumer(numero);
          (data.resolues || []).forEach(allumer);
          if (data.toutes_resolues) afficherSortie();
        } else {
          erreur(data.erreur ? "Erreur : " + data.erreur : "Accès refusé. Réessaie.");
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", demarrer);
  } else {
    demarrer();
  }
})();

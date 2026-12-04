// Panneau des salles : liste des salles et de leurs objets, ouverture et fermeture du panneau.
import { globe } from "./etat.js";
import { donneesIndisponibles, objetsDeLaSalle, zones, zonesParId } from "./donnees.js";
import { viser } from "./camera.js";
import { altitudeVueEnsemble } from "./cadrage.js";
import { ALTITUDE_SALLE, mouvementReduit, SEUIL_OBJETS } from "./reglages.js";

const listeSalles = document.getElementById("liste-salles");
const modeleObjet = document.getElementById("modele-objet");
const boutonVueEnsemble = document.getElementById("vue-ensemble");
const boutonFermerPanneau = document.getElementById("fermer-panneau");
const boutonOuvrirPanneau = document.getElementById("ouvrir-panneau");

function allerDansSalle(id) {
  const zone = zonesParId.get(id);
  if (zone) viser(zone, Math.min(zone.altitude ?? ALTITUDE_SALLE, SEUIL_OBJETS * 0.9));
}

// Une ligne « titre … année » qui ouvre la fiche de l'objet (salles, résultats, « Voir aussi »).
export function ligneObjet(objet) {
  const ligne = modeleObjet.content.firstElementChild.cloneNode(true);
  const bouton = ligne.querySelector("button");
  bouton.dataset.objet = objet.id;
  bouton.querySelector(".objet-titre").textContent = objet.titre;
  bouton.querySelector(".annee").textContent = objet.annee;
  return ligne;
}

export function construirePanneau() {
  if (!zones.length) {
    listeSalles.textContent = donneesIndisponibles ? "Impossible de charger les salles du musée." : "Les salles arrivent bientôt.";
    return;
  }
  const modeleSalle = document.getElementById("modele-salle");

  listeSalles.replaceChildren(
    ...zones.map((zone) => {
      const salle = modeleSalle.content.firstElementChild.cloneNode(true);
      const contenu = objetsDeLaSalle(zone.id);
      salle.dataset.zone = zone.id;
      salle.querySelector(".salle-nom").textContent = zone.nom;
      salle.querySelector(".salle-nombre").textContent = contenu.length;
      const description = salle.querySelector(".salle-description");
      if (zone.description) description.textContent = zone.description;
      else description.remove();

      salle.querySelector(".salle-objets").append(...contenu.map(ligneObjet));
      // Ouvrir une salle emmène la caméra (une seule salle ouverte à la fois).
      salle.addEventListener("toggle", () => {
        if (salle.open) allerDansSalle(zone.id);
      });
      return salle;
    }),
  );
}

// Clic sur une salle du globe : on l'ouvre dans le panneau.
function ouvrirSalle(id) {
  const salle = listeSalles.querySelector(`[data-zone="${CSS.escape(id)}"]`);
  if (!salle) return allerDansSalle(id);
  if (salle.open) allerDansSalle(id);
  else salle.open = true;
  salle.scrollIntoView({ block: "nearest", behavior: mouvementReduit ? "auto" : "smooth" });
}

document.addEventListener("click", (evenement) => {
  const repere = evenement.target.closest("[data-salle]");
  if (repere) ouvrirSalle(repere.dataset.salle);
});

boutonVueEnsemble.addEventListener("click", () => {
  listeSalles.querySelectorAll("details[open]").forEach((salle) => (salle.open = false));
  const { lat, lng } = globe.pointOfView();
  viser({ lat, lng }, altitudeVueEnsemble());
});

export const panneauOuvert = () => !document.body.classList.contains("panneau-ferme");

export function afficherPanneau(ouvert) {
  document.body.classList.toggle("panneau-ferme", !ouvert);
  boutonOuvrirPanneau.hidden = ouvert;
}

boutonFermerPanneau.addEventListener("click", () => {
  afficherPanneau(false);
  boutonOuvrirPanneau.focus();
});
boutonOuvrirPanneau.addEventListener("click", () => {
  afficherPanneau(true);
  boutonFermerPanneau.focus();
});

// Repères sur le globe : les salles de loin, les objets de près (seulement ceux des filtres).
// Un clic sur un repère est traité par panneau.js (data-salle) et fiche.js (data-objet).
import { altitudeLimite, etape, globe } from "./etat.js";
import { objets, objetsDeLaSalle, zones } from "./donnees.js";
import { POINT_NEMO, SEUIL_OBJETS } from "./reglages.js";

const tousReperesObjets = objets.map((objet) => ({ ...objet, type: "objet" }));
const repereNemo = { ...POINT_NEMO, id: "point-nemo", type: "jeu" }; // visible de loin comme de près, hors filtres
let idsVisibles = new Set(objets.map((objet) => objet.id));
let reperesAffiches = null;

function reperes(niveau) {
  if (niveau === "aucun") return [];
  if (niveau === "objets") {
    return [...tousReperesObjets.filter((repere) => idsVisibles.has(repere.id)), repereNemo];
  }
  const salles = zones
    .map((zone) => ({
      ...zone,
      type: "salle",
      nombre: objetsDeLaSalle(zone.id).filter((objet) => idsVisibles.has(objet.id)).length,
    }))
    .filter((repere) => repere.nombre > 0);
  return [...salles, repereNemo];
}

function niveauReperes(altitude) {
  if (altitude > altitudeLimite * 1.05) return "aucun"; // de trop loin (accueil), rien
  return altitude < SEUIL_OBJETS ? "objets" : "salles";
}

export function choisirReperes(altitude, forcer = false) {
  const voulu = niveauReperes(altitude);
  if (voulu === reperesAffiches && !forcer) return;
  reperesAffiches = voulu;
  globe.htmlElementsData(reperes(voulu));
}

export function rafraichirReperes() {
  if (globe) choisirReperes(globe.pointOfView().altitude, true);
}

// N'affiche que les objets trouvés par les filtres.
export function filtrerReperes(ids) {
  idsVisibles = ids;
  rafraichirReperes();
}

export function creerRepere(donnee) {
  // Point Nemo : un vrai lien vers le jeu (clic, clic molette, « ouvrir dans un onglet » marchent tous).
  if (donnee.type === "jeu") {
    const lien = document.createElement("a");
    lien.href = donnee.lien;
    lien.tabIndex = -1; // au clavier, on passe par le lien du panneau
    lien.className = "repere repere-nemo";
    lien.dataset.titre = "Point Nemo — Cyber Escape";
    if (etape === "entree") lien.classList.add("apparait");
    return lien;
  }

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.tabIndex = -1; // au clavier, on passe par le panneau
  if (etape === "entree") bouton.classList.add("apparait"); // fondu à la fin du zoom d'entrée
  if (donnee.type === "objet") {
    bouton.classList.add("repere");
    bouton.dataset.titre = `${donnee.titre} (${donnee.annee})`;
    bouton.dataset.objet = donnee.id;
    return bouton;
  }
  bouton.classList.add("repere-salle");
  bouton.dataset.salle = donnee.id;
  const nom = document.createElement("span");
  nom.className = "repere-salle-nom";
  nom.textContent = donnee.nom;
  const nombre = document.createElement("span");
  nombre.className = "repere-salle-nombre";
  nombre.textContent = donnee.nombre;
  bouton.append(nom, nombre);
  return bouton;
}

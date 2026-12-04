// Maquette 3D de la fiche objet, affichée avec model-viewer.
import { MODEL_VIEWER, mouvementReduit } from "./reglages.js";

const emplacementModele = document.getElementById("fiche-modele");
let modelViewer = null;

// model-viewer n'est téléchargé qu'une fois : pendant l'accueil, ou au premier modèle ouvert.
export function chargerVisionneuse() {
  modelViewer ??= import(MODEL_VIEWER);
  return modelViewer;
}

export function retirerModele() {
  emplacementModele.replaceChildren();
}

export function afficherModele(objet) {
  chargerVisionneuse().catch(() => {
    emplacementModele.textContent = "Le modèle 3D n'a pas pu être chargé.";
  });

  const viewer = document.createElement("model-viewer");
  viewer.setAttribute("src", objet.modele); // chemin complet dans objets.json, ex. « /models/ips.glb »
  viewer.setAttribute("alt", objet.alt ?? objet.titre);
  viewer.setAttribute("camera-controls", "");
  // On peut seulement faire tourner la maquette : ni la déplacer, ni la recentrer, ni zoomer.
  viewer.setAttribute("disable-pan", "");
  viewer.setAttribute("disable-tap", "");
  viewer.setAttribute("disable-zoom", "");
  viewer.setAttribute("touch-action", "pan-y");
  viewer.setAttribute("shadow-intensity", "1");
  if (!mouvementReduit) viewer.setAttribute("auto-rotate", "");
  viewer.addEventListener("load", () => viewer.classList.add("apparu")); // lance l'animation d'apparition
  viewer.addEventListener("error", () => {
    emplacementModele.textContent = "Le modèle 3D n'a pas pu être chargé.";
  });
  emplacementModele.append(viewer);
}

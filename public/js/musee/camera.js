// Caméra : rotation automatique et déplacements vers une salle ou un objet.
import { etape, globe } from "./etat.js";
import { terminerEntree } from "./accueil.js";
import { DUREE } from "./reglages.js";

const boutonRotation = document.getElementById("rotation");

export function faireTourner(actif) {
  if (!globe) return;
  globe.controls().autoRotate = actif;
  boutonRotation.setAttribute("aria-pressed", String(actif));
}

boutonRotation.addEventListener("click", () => {
  faireTourner(boutonRotation.getAttribute("aria-pressed") !== "true");
});

export function viser({ lat, lng }, altitude) {
  if (!globe) return;
  if (etape === "entree") terminerEntree();
  faireTourner(false);
  globe.pointOfView({ lat, lng, altitude }, DUREE);
}

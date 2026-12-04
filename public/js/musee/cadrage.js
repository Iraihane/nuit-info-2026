// Cadrage : où placer la Terre à l'écran et à quelle distance, selon l'étape et la taille de la fenêtre.
import { etape, globe, altitudeLimite, limiterDezoom } from "./etat.js";
import { rafraichirReperes } from "./reperes.js";
import { grandEcran, MARGE_DEZOOM, TAILLE_TERRE_ACCUEIL, TAILLE_TERRE_DEPART } from "./reglages.js";

const panneau = document.querySelector(".panneau");
const accueil = document.getElementById("accueil");

// La place laissée par le panneau des salles (à droite sur grand écran, en bas sur mobile).
export function espaceLibre() {
  const [gauche, droite, haut, bas] = grandEcran.matches
    ? [0, panneau.offsetLeft, 0, window.innerHeight]
    : [0, window.innerWidth, 0, panneau.offsetTop];
  return {
    largeur: droite - gauche,
    hauteur: bas - haut,
    decalage: [(gauche + droite - window.innerWidth) / 2, (haut + bas - window.innerHeight) / 2],
  };
}

// Sur l'accueil : la place entre le titre et le bouton, sans dépasser un tiers de l'écran.
function espaceAccueil() {
  const haut = accueil.querySelector(".accueil-haut").getBoundingClientRect().bottom;
  const bas = accueil.querySelector(".accueil-bas").getBoundingClientRect().top;
  return {
    largeur: window.innerWidth / 2,
    hauteur: Math.max(Math.min(bas - haut, window.innerHeight / 3), 80),
    decalage: [0, (haut + bas - window.innerHeight) / 2],
  };
}

// Altitude pour que la Terre entière occupe cette fraction de l'espace donné.
function altitudePour({ largeur, hauteur }, fraction) {
  const demiChamp = ((globe.camera().fov / 2) * Math.PI) / 180;
  const t = ((fraction * Math.min(largeur, hauteur)) / window.innerHeight) * Math.tan(demiChamp);
  return 1 / Math.sin(Math.atan(t)) - 1;
}
export const altitudeVueEnsemble = () => altitudePour(espaceLibre(), TAILLE_TERRE_DEPART);
const altitudeAccueil = () => altitudePour(espaceAccueil(), TAILLE_TERRE_ACCUEIL);

export function ajusterTaille() {
  globe.width(window.innerWidth).height(window.innerHeight);
  limiterDezoom(altitudeVueEnsemble() * MARGE_DEZOOM);
  if (etape === "accueil") {
    globe.globeOffset(espaceAccueil().decalage).pointOfView({ altitude: altitudeAccueil() });
  } else {
    globe.globeOffset(espaceLibre().decalage);
    if (etape === "visite") globe.controls().maxDistance = globe.getGlobeRadius() * (1 + altitudeLimite);
  }
  rafraichirReperes();
}

// Accueil : barre de progression du bouton « Entrer », puis zoom d'entrée dans le musée.
import { etape, globe, passerA } from "./etat.js";
import { ajusterTaille, altitudeVueEnsemble, espaceLibre } from "./cadrage.js";
import { chargerVisionneuse } from "./modele3d.js";
import { DUREE_ENTREE, VITESSE_ACCUEIL, VITESSE_ROTATION } from "./reglages.js";

const boutonEntrer = document.getElementById("entrer");
const etatChargement = document.getElementById("accueil-chargement");

// Le bouton se remplit à mesure que la Terre (« globe ») et les tuiles (« tuiles ») se chargent.
const progression = { globe: 0, tuiles: 0 };
export function signalerProgression(partie, fraction) {
  progression[partie] = fraction;
  boutonEntrer.style.setProperty("--progression", `${((progression.globe + progression.tuiles) / 2) * 100}%`);
}

export function ouvrirLaPorte() {
  if (!boutonEntrer.disabled) return;
  boutonEntrer.disabled = false;
  boutonEntrer.classList.add("pret");
  boutonEntrer.style.setProperty("--progression", "100%");
  etatChargement.textContent = globe ? "La planète est prête." : "";
  etatChargement.classList.add("pret");
  if (document.activeElement === document.body) boutonEntrer.focus();
  chargerVisionneuse().catch(() => {}); // se télécharge en attendant le clic ; l'erreur sera affichée à l'ouverture d'une fiche
}

// La caméra se rapproche pendant que la Terre continue de tourner, puis le dézoom est bloqué.
function entrerDansLeMusee() {
  if (etape !== "accueil") return;
  passerA("entree");
  document.body.classList.replace("accueil-actif", "entree");
  document.getElementById("titre-salles").focus();
  if (!globe) return terminerEntree();

  const camera = globe.camera();
  const controles = globe.controls();
  const distanceDepart = camera.position.length();
  const distanceFin = globe.getGlobeRadius() * (1 + altitudeVueEnsemble());
  const decalageDepart = [...globe.globeOffset()];
  const decalageFin = espaceLibre().decalage;
  const debut = performance.now();

  function image(maintenant) {
    if (etape !== "entree") return; // interrompu (clic sur une salle pendant le zoom)
    const p = DUREE_ENTREE ? Math.min((maintenant - debut) / DUREE_ENTREE, 1) : 1;
    const e = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2; // lent au départ et à l'arrivée
    camera.position.setLength(distanceDepart * (distanceFin / distanceDepart) ** e); // la Terre grossit régulièrement
    globe.globeOffset(decalageDepart.map((valeur, i) => valeur + (decalageFin[i] - valeur) * e));
    controles.autoRotateSpeed = VITESSE_ACCUEIL + (VITESSE_ROTATION - VITESSE_ACCUEIL) * e;
    if (p < 1) requestAnimationFrame(image);
    else terminerEntree();
  }
  requestAnimationFrame(image);
}

export function terminerEntree() {
  if (etape === "visite") return;
  passerA("visite");
  document.body.classList.remove("accueil-actif", "entree");
  document.body.classList.add("accueil-ferme");
  boutonEntrer.hidden = etatChargement.hidden = true;
  if (!globe) return;
  globe.controls().autoRotateSpeed = VITESSE_ROTATION;
  ajusterTaille(); // pose la limite de dézoom
}

boutonEntrer.addEventListener("click", entrerDansLeMusee);

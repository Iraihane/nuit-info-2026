// Page d'accueil : crée le globe et relie les modules du musée (dossier musee/).
import { ALTITUDE_MIN, GLOBE_GL, IMAGES, mouvementReduit, NIVEAU_MAX_TUILES, VITESSE_ACCUEIL } from "./musee/reglages.js";
import { definirGlobe, etape, globe } from "./musee/etat.js";
import { signalerProgression, ouvrirLaPorte } from "./musee/accueil.js";
import { ajusterTaille } from "./musee/cadrage.js";
import { faireTourner } from "./musee/camera.js";
import { construirePanneau } from "./musee/panneau.js";
import { preparerFiltres } from "./musee/filtres.js";
import { choisirReperes, creerRepere } from "./musee/reperes.js";
import { choisirSurface, habillerFondDesTuiles, prechargerTuiles } from "./musee/surface.js";
import "./musee/fiche.js"; // ouvre la fiche au clic sur un objet

const conteneur = document.getElementById("globe");
const message = document.getElementById("globe-message");

construirePanneau();
preparerFiltres();
const tuilesPretes = prechargerTuiles((fraction) => signalerProgression("tuiles", fraction));

try {
  await import(GLOBE_GL); // crée window.Globe
  let signalerGlobePret;
  const globePret = new Promise((resoudre) => (signalerGlobePret = resoudre));
  definirGlobe(
    new window.Globe(conteneur, { animateIn: !mouvementReduit })
      .globeImageUrl(`${IMAGES}/earth-blue-marble.jpg`)
      .bumpImageUrl(`${IMAGES}/earth-topology.png`) // relief
      .backgroundImageUrl(`${IMAGES}/night-sky.png`)
      .globeTileEngineMaxLevel(NIVEAU_MAX_TUILES)
      .htmlElement(creerRepere)
      .htmlTransitionDuration(0)
      .onGlobeReady(() => {
        habillerFondDesTuiles();
        signalerProgression("globe", 1);
        signalerGlobePret();
      })
      .onZoom(({ altitude }) => {
        choisirReperes(altitude);
        choisirSurface(altitude);
      }),
  );

  globe.pointOfView({ lat: 25, lng: 10 });
  ajusterTaille(); // Terre petite, sous le titre de l'accueil
  window.addEventListener("resize", ajusterTaille);
  document.fonts?.ready.then(() => etape === "accueil" && ajusterTaille()); // le titre change de taille avec sa police
  choisirSurface(globe.pointOfView().altitude);

  const controles = globe.controls();
  controles.autoRotateSpeed = VITESSE_ACCUEIL;
  faireTourner(!mouvementReduit);
  controles.minDistance = globe.getGlobeRadius() * (1 + ALTITUDE_MIN);
  controles.addEventListener("start", () => {
    faireTourner(false); // l'utilisateur prend la main
  });
  message.textContent = "";

  // « Entrer » s'active quand la Terre et les tuiles sont chargées, ou au bout de 6 s
  // (les tuiles restantes continuent de se charger pendant la visite).
  const delaiMax = new Promise((fini) => setTimeout(fini, 6000));
  Promise.race([Promise.all([globePret, tuilesPretes]), delaiMax]).then(ouvrirLaPorte);
} catch (erreur) {
  console.error(erreur);
  definirGlobe(null);
  message.textContent = "Le globe 3D ne peut pas s'afficher sur cet appareil. Le panneau des salles reste disponible.";
  document.getElementById("vue-ensemble").hidden = true;
  document.getElementById("rotation").hidden = true;
  ouvrirLaPorte();
}

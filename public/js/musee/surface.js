// Surface : une image NASA de loin, des tuiles NASA nettes de près.
import { globe } from "./etat.js";
import { NIVEAU_PRECHARGE, SEUIL_TUILES, TUILES } from "./reglages.js";

const urlTuile = (x, y, niveau) => `${TUILES}/${niveau}/${y}/${x}.jpeg`;
let tuilesActives = false;

export function choisirSurface(altitude) {
  const voulu = altitude < SEUIL_TUILES;
  if (voulu === tuilesActives) return;
  tuilesActives = voulu;
  globe.globeTileEngineUrl(voulu ? urlTuile : null);
}

// Sous les tuiles, globe.gl pose une sphère noire : une tuile lente ou en échec (jamais retentée)
// laisse un trou noir, voire toute la planète noire. On l'habille de l'image NASA du globe.
export function habillerFondDesTuiles() {
  const image = globe.globeMaterial();
  const rayonFond = globe.getGlobeRadius() * 0.99; // rayon de la sphère noire dans globe.gl
  globe.scene().traverse((objet) => {
    if (objet.isMesh && objet.material !== image && Math.abs(objet.geometry.parameters?.radius - rayonFond) < 1e-6) {
      objet.material = image; // même image et même relief que le globe
      objet.rotation.y = -Math.PI / 2; // globe.gl tourne son globe d'un quart de tour
    }
  });
}

// Dès que les tuiles s'activent, globe.gl cache l'image NASA : une tuile pas encore chargée est noire.
// Le navigateur garde celles-ci en cache, donc la première salle ouverte est nette tout de suite.
// surProgression reçoit la part des tuiles déjà chargées, de 0 à 1.
export function prechargerTuiles(surProgression) {
  const urls = [];
  const cote = 2 ** NIVEAU_PRECHARGE;
  for (let x = 0; x < cote; x++) for (let y = 0; y < cote; y++) urls.push(urlTuile(x, y, NIVEAU_PRECHARGE));
  let chargees = 0;
  const charger = (url) =>
    new Promise((fini) => {
      const image = new Image();
      image.crossOrigin = "anonymous"; // comme les tuiles du globe, pour retomber sur la même entrée du cache
      image.onload = image.onerror = () => {
        surProgression(++chargees / urls.length);
        fini();
      };
      image.src = url;
    });
  return Promise.all(urls.map(charger));
}

// Page d'accueil : le globe (globe.gl + tuiles Stadia), la liste des salles et la fiche objet. 

// --- Réglages faciles à changer ----------------------------------------------
// Styles Stadia : alidade_smooth_dark, alidade_smooth, outdoors, osm_bright, stamen_terrain…
// Aperçus : https://docs.stadiamaps.com/themes/
const STYLE_TUILES = "alidade_smooth_dark";
const ALTITUDE_DEPART = 2.5; // distance de la caméra au chargement (en rayons du globe)
const ALTITUDE_SALLE = 1.2; // dans une salle, si la salle ne précise pas son « altitude »
const ALTITUDE_OBJET = 0.6; // quand on ouvre la fiche d'un objet
const VITESSE_ROTATION = 0.4; // rotation automatique au repos

const GLOBE_GL = "https://cdn.jsdelivr.net/npm/globe.gl@2.46.2/dist/globe.gl.min.js";
const MODEL_VIEWER = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js";
// ------------------------------------------------------------------------------

const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DUREE = mouvementReduit ? 0 : 1500; // durée des déplacements de caméra (ms)

const conteneur = document.getElementById("globe");
const message = document.getElementById("globe-message");
const fiche = document.getElementById("fiche");
const emplacementModele = document.getElementById("fiche-modele");

let globe = null; // reste null si le globe ne peut pas s'afficher (pas de WebGL, CDN injoignable…)
let modelViewer = null; // promesse de chargement de <model-viewer>, lancée au premier modèle ouvert

async function chargerJson(url) {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${url} : erreur ${reponse.status}`);
  return reponse.json();
}

let zones = [];
let objets = [];
try {
  [zones, objets] = await Promise.all([chargerJson("/api/zones"), chargerJson("/api/objets")]);
} catch (erreur) {
  console.error(erreur);
  message.textContent = "Impossible de charger les objets du musée.";
}
const zonesParId = new Map(zones.map((zone) => [zone.id, zone]));
const objetsParId = new Map(objets.map((objet) => [objet.id, objet]));

// --- Caméra -------------------------------------------------------------------

function viser({ lat, lng }, altitude) {
  if (!globe) return;
  globe.controls().autoRotate = false; // on arrête de tourner dès qu'on vise quelque chose
  globe.pointOfView({ lat, lng, altitude }, DUREE);
}

function allerDansSalle(id) {
  const zone = zonesParId.get(id);
  if (!zone) return;
  viser(zone, zone.altitude ?? ALTITUDE_SALLE);
  conteneur.scrollIntoView({ behavior: mouvementReduit ? "auto" : "smooth", block: "nearest" });
}

// --- Fiche objet ----------------------------------------------------------------

function afficherModele(objet) {
  modelViewer ??= import(MODEL_VIEWER);
  modelViewer.catch(() => {
    emplacementModele.textContent = "Le modèle 3D n'a pas pu être chargé.";
  });

  const viewer = document.createElement("model-viewer");
  viewer.setAttribute("src", `/models/${encodeURIComponent(objet.modele)}`);
  viewer.setAttribute("alt", objet.alt ?? objet.titre);
  viewer.setAttribute("camera-controls", "");
  viewer.setAttribute("touch-action", "pan-y");
  viewer.setAttribute("shadow-intensity", "1");
  if (!mouvementReduit) viewer.setAttribute("auto-rotate", "");
  viewer.addEventListener("error", () => {
    emplacementModele.textContent = "Le modèle 3D n'a pas pu être chargé.";
  });
  emplacementModele.append(viewer);
}

function ouvrirFiche(id) {
  const objet = objetsParId.get(id);
  if (!objet) return;
  document.getElementById("fiche-titre").textContent = objet.titre;
  document.getElementById("fiche-meta").textContent = [objet.annee, objet.lieu].filter(Boolean).join(" · ");
  document.getElementById("fiche-resume").textContent = objet.resume;
  emplacementModele.replaceChildren();
  if (objet.modele) afficherModele(objet);
  viser(objet, ALTITUDE_OBJET);
  fiche.showModal(); 
}

fiche.addEventListener("close", () => emplacementModele.replaceChildren());

document.addEventListener("click", (evenement) => {
  const boutonObjet = evenement.target.closest("[data-objet]");
  if (boutonObjet) return ouvrirFiche(boutonObjet.dataset.objet);
  const boutonSalle = evenement.target.closest("[data-zone]");
  if (boutonSalle) allerDansSalle(boutonSalle.dataset.zone);
});

// --- Globe ----------------------------------------------------------------------

function creerRepere(objet) {
  const repere = document.createElement("button");
  repere.type = "button";
  repere.className = "repere";
  repere.tabIndex = -1;
  repere.dataset.titre = `${objet.titre} (${objet.annee})`;
  repere.addEventListener("click", () => ouvrirFiche(objet.id));
  return repere;
}

try {
  await import(GLOBE_GL); // ce fichier crée window.Globe
  globe = new window.Globe(conteneur, { animateIn: !mouvementReduit })
    // Tuiles Stadia : globe.gl demande des tuiles plus fines quand on zoome.
    .globeTileEngineUrl(
      (x, y, niveau) => `https://tiles.stadiamaps.com/tiles/${STYLE_TUILES}/${niveau}/${x}/${y}@2x.png`,
    )
    .backgroundColor("rgba(0, 0, 0, 0)")
    .atmosphereColor("#a5b4fc")
    .htmlElementsData(objets.map((objet) => ({ ...objet })))
    .htmlElement(creerRepere)
    .htmlTransitionDuration(0)
    .pointOfView({ lat: 30, lng: 0, altitude: ALTITUDE_DEPART });

  const controles = globe.controls();
  controles.autoRotate = !mouvementReduit;
  controles.autoRotateSpeed = VITESSE_ROTATION;
  conteneur.addEventListener("pointerdown", () => {
    controles.autoRotate = false;
  });

  new ResizeObserver(() => globe.width(conteneur.clientWidth).height(conteneur.clientHeight)).observe(conteneur);
  message.textContent = "";
} catch (erreur) {
  console.error(erreur);
  globe = null;
  message.textContent = "Le globe 3D ne peut pas s'afficher sur cet appareil. La liste des salles reste disponible.";
  document.querySelectorAll("[data-zone]").forEach((bouton) => (bouton.hidden = true));
}

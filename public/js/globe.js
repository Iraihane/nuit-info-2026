// Page d'accueil : globe plein écran, panneau des salles et fiche objet.

// --- Réglages ----------------------------------------------------------------
const TAILLE_TERRE_DEPART = 0.85; 
const SEUIL_OBJETS = 1.1; 
const SEUIL_TUILES = 1.5; // en dessous, tuiles nettes à la place de l'image NASA
const ALTITUDE_MIN = 0.1; // zoom max : au-delà, les tuiles NASA deviennent floues
const ALTITUDE_SALLE = 0.8;
const ALTITUDE_OBJET = 0.4;
const VITESSE_ROTATION = -0.3;
const COLLECTION = [2006, 2046]; // les salles exposent la collection permanente

const URL_ZONES = "/api/zones";
const URL_OBJETS = "/api/objets";

const CDN = "https://cdn.jsdelivr.net/npm";
const GLOBE_GL = `${CDN}/globe.gl@2.46.2/dist/globe.gl.min.js`;
const MODEL_VIEWER = `${CDN}/@google/model-viewer@4.4.0/dist/model-viewer.min.js`;
const IMAGES = `${CDN}/three-globe@2.45.7/example/img`; // images NASA (domaine public)
const TUILES = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8";
const NIVEAU_MAX_TUILES = 8;
// --- Préparation ---------------------------------------------------------------
const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const grandEcran = window.matchMedia("(min-width: 48rem)"); // même seuil que style.css
const DUREE = mouvementReduit ? 0 : 1500;

const conteneur = document.getElementById("globe");
const panneau = document.querySelector(".panneau");
const titre = document.querySelector(".titre-musee");
const listeSalles = document.getElementById("liste-salles");
const boutonVueEnsemble = document.getElementById("vue-ensemble");
const boutonRotation = document.getElementById("rotation");
const boutonFermerPanneau = document.getElementById("fermer-panneau");
const boutonOuvrirPanneau = document.getElementById("ouvrir-panneau");
const message = document.getElementById("globe-message");
const fiche = document.getElementById("fiche");
const emplacementModele = document.getElementById("fiche-modele");
const modeleObjet = document.getElementById("modele-objet");
const champRecherche = document.getElementById("recherche");
const champAnneeMin = document.getElementById("annee-min");
const champAnneeMax = document.getElementById("annee-max");
const choixCategorie = document.getElementById("categorie");
const nombreResultats = document.getElementById("nombre-resultats");
const boutonEffacer = document.getElementById("effacer-filtres");
const listeResultats = document.getElementById("resultats");

let globe = null; // reste null si le globe ne peut pas s'afficher
let modelViewer = null;

// --- Données --------------------------------------------------------------------
async function chargerJson(url) {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${url} : erreur ${reponse.status}`);
  return reponse.json();
}

let zones = [];
let objets = [];
try {
  [zones, objets] = await Promise.all([chargerJson(URL_ZONES), chargerJson(URL_OBJETS)]);
} catch (erreur) {
  console.error(erreur);
  listeSalles.textContent = "Impossible de charger les salles du musée.";
}
const zonesParId = new Map(zones.map((zone) => [zone.id, zone]));
const objetsParId = new Map(objets.map((objet) => [objet.id, objet]));
const objetsDeLaSalle = (id) =>
  objets.filter((objet) => objet.zone === id && objet.annee >= COLLECTION[0] && objet.annee <= COLLECTION[1]);

// --- Caméra ---------------------------------------------------------------------
function faireTourner(actif) {
  if (!globe) return;
  globe.controls().autoRotate = actif;
  boutonRotation.setAttribute("aria-pressed", String(actif));
}

boutonRotation.addEventListener("click", () => {
  faireTourner(boutonRotation.getAttribute("aria-pressed") !== "true");
});

function viser({ lat, lng }, altitude) {
  if (!globe) return;
  faireTourner(false);
  globe.pointOfView({ lat, lng, altitude }, DUREE);
}

function allerDansSalle(id) {
  const zone = zonesParId.get(id);
  if (zone) viser(zone, Math.min(zone.altitude ?? ALTITUDE_SALLE, SEUIL_OBJETS * 0.9));
}

const panneauOuvert = () => !document.body.classList.contains("panneau-ferme");
function espaceLibre() {
  const t = titre.getBoundingClientRect();
  const [gauche, droite, haut, bas] = grandEcran.matches
    ? [0, panneau.offsetLeft, 0, window.innerHeight]
    : [0, window.innerWidth, t.bottom, panneau.offsetTop];
  return {
    largeur: droite - gauche,
    hauteur: bas - haut,
    decalage: [(gauche + droite - window.innerWidth) / 2, (haut + bas - window.innerHeight) / 2],
  };
}

// Altitude pour que la Terre entière occupe TAILLE_TERRE_DEPART de l'espace libre.
function altitudeVueEnsemble() {
  const { largeur, hauteur } = espaceLibre();
  const demiChamp = ((globe.camera().fov / 2) * Math.PI) / 180;
  const t = ((TAILLE_TERRE_DEPART * Math.min(largeur, hauteur)) / window.innerHeight) * Math.tan(demiChamp);
  return 1 / Math.sin(Math.atan(t)) - 1;
}

// --- Panneau des salles ----------------------------------------------------------
// Une ligne « titre … année » qui ouvre la fiche de l'objet (salles, résultats, « Voir aussi »).
function ligneObjet(objet) {
  const ligne = modeleObjet.content.firstElementChild.cloneNode(true);
  const bouton = ligne.querySelector("button");
  bouton.dataset.objet = objet.id;
  bouton.querySelector(".objet-titre").textContent = objet.titre;
  bouton.querySelector(".annee").textContent = objet.annee;
  return ligne;
}

function construirePanneau() {
  if (!zones.length) {
    listeSalles.textContent = "Les salles arrivent bientôt.";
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

boutonVueEnsemble.addEventListener("click", () => {
  listeSalles.querySelectorAll("details[open]").forEach((salle) => (salle.open = false));
  const { lat, lng } = globe.pointOfView();
  viser({ lat, lng }, altitudeVueEnsemble());
});

function afficherPanneau(ouvert) {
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

// --- Fiche objet ----------------------------------------------------------------
function afficherModele(objet) {
  modelViewer ??= import(MODEL_VIEWER); // chargé une seule fois, au premier modèle ouvert
  modelViewer.catch(() => {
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

// Liens vers les sources, affichés avec le seul nom du site.
function afficherSources(sources) {
  const zone = document.getElementById("fiche-sources");
  const liens = sources
    .filter((url) => /^https?:\/\//.test(url))
    .map((url) => {
      const lien = document.createElement("a");
      lien.href = url;
      lien.target = "_blank";
      lien.rel = "noopener";
      lien.textContent = url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      return lien;
    });
  zone.replaceChildren(liens.length > 1 ? "Sources : " : "Source : ", ...liens.flatMap((lien, i) => (i ? [", ", lien] : [lien])));
  zone.hidden = !liens.length;
}

// « reel » (2006-2026) n'a pas d'étiquette ; les autres sont imaginés.
const PERIODES = { anticipation: "Anticipation", futur: "Futur imaginé" };

function ouvrirFiche(id) {
  const objet = objetsParId.get(id);
  if (!objet) return;
  const remplir = (idElement, texte) => (document.getElementById(idElement).textContent = texte ?? "");
  remplir("fiche-titre", objet.titre);
  remplir("fiche-meta", [objet.annee, objet.lieu, objet.categorie, PERIODES[objet.periode]].filter(Boolean).join(" · "));
  remplir("fiche-accroche", objet.accroche);
  remplir("fiche-description", objet.description ?? objet.resume);
  remplir("fiche-anecdote-texte", objet.anecdote);
  document.getElementById("fiche-anecdote").hidden = !objet.anecdote;
  const liens = (objet.liens ?? []).map((idLien) => objetsParId.get(idLien)).filter(Boolean);
  document.getElementById("liste-liens").replaceChildren(...liens.map(ligneObjet));
  document.getElementById("fiche-liens").hidden = !liens.length;
  afficherSources(objet.sources ?? []);
  fiche.querySelector(".fiche-texte").scrollTop = 0; // en venant d'un « Voir aussi », on repart du haut
  emplacementModele.replaceChildren();
  if (objet.modele) afficherModele(objet);
  afficherPanneau(false);
  viser(objet, ALTITUDE_OBJET);
  fiche.show(); 
  document.getElementById("fiche-titre").focus(); 
}

fiche.addEventListener("close", () => {
  emplacementModele.replaceChildren();
  if (document.activeElement === document.body && !panneauOuvert()) boutonOuvrirPanneau.focus();
});

document.addEventListener("keydown", (evenement) => {
  if (evenement.key === "Escape" && fiche.open) fiche.close();
});

document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("[data-objet]");
  if (bouton) ouvrirFiche(bouton.dataset.objet);
});

// --- Recherche et filtres -----------------------------------------------------------
const simplifier = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
let idsVisibles = new Set(objets.map((objet) => objet.id));

function preparerFiltres() {
  if (!objets.length) return;
  const annees = objets.map((objet) => objet.annee);
  for (const champ of [champAnneeMin, champAnneeMax]) {
    champ.min = Math.min(...annees);
    champ.max = Math.max(...annees);
  }
  champAnneeMin.placeholder = champAnneeMin.min;
  champAnneeMax.placeholder = champAnneeMax.max;
  const categories = [...new Set(objets.map((objet) => objet.categorie).filter(Boolean))];
  categories.sort((a, b) => a.localeCompare(b, "fr"));
  choixCategorie.append(...categories.map((categorie) => new Option(categorie, categorie)));
}

// Dès qu'un filtre est actif, la liste des résultats (triés par année) remplace les salles.
function appliquerFiltres() {
  const texte = simplifier(champRecherche.value.trim());
  const min = Number(champAnneeMin.value) || -Infinity; // champ vide : pas de limite
  const max = Number(champAnneeMax.value) || Infinity;
  const categorie = choixCategorie.value;
  const trouves = objets.filter(
    (objet) =>
      simplifier(objet.titre).includes(texte) &&
      objet.annee >= min &&
      objet.annee <= max &&
      (!categorie || objet.categorie === categorie),
  );
  idsVisibles = new Set(trouves.map((objet) => objet.id));

  const actif = Boolean(texte || champAnneeMin.value || champAnneeMax.value || categorie);
  listeSalles.hidden = actif;
  listeResultats.hidden = !actif;
  boutonEffacer.hidden = !actif;
  const n = trouves.length;
  nombreResultats.textContent = !actif ? "" : n ? `${n} résultat${n > 1 ? "s" : ""}` : "Aucun objet ne correspond.";
  trouves.sort((a, b) => a.annee - b.annee || a.titre.localeCompare(b.titre, "fr"));
  listeResultats.replaceChildren(...(actif ? trouves : []).map(ligneObjet));
  rafraichirReperes();
}

for (const champ of [champRecherche, champAnneeMin, champAnneeMax, choixCategorie]) {
  champ.addEventListener("input", appliquerFiltres);
}
// Taper une année complète emmène la caméra sur l'objet de cette année.
for (const champ of [champAnneeMin, champAnneeMax]) {
  champ.addEventListener("input", () => {
    if (!/^\d{4}$/.test(champ.value)) return;
    const objet = objets.find((o) => o.annee === Number(champ.value));
    if (objet) viser(objet, ALTITUDE_OBJET);
  });
}
boutonEffacer.addEventListener("click", () => {
  champRecherche.value = champAnneeMin.value = champAnneeMax.value = choixCategorie.value = "";
  appliquerFiltres();
  champRecherche.focus();
});

// --- Repères : les salles de loin, les objets de près (seulement ceux des filtres) ----
const tousReperesObjets = objets.map((objet) => ({ ...objet, type: "objet" }));
let reperesAffiches = null;

function reperes(niveau) {
  if (niveau === "objets") return tousReperesObjets.filter((repere) => idsVisibles.has(repere.id));
  return zones
    .map((zone) => ({
      ...zone,
      type: "salle",
      nombre: objetsDeLaSalle(zone.id).filter((objet) => idsVisibles.has(objet.id)).length,
    }))
    .filter((repere) => repere.nombre > 0);
}

function choisirReperes(altitude, forcer = false) {
  const voulu = altitude < SEUIL_OBJETS ? "objets" : "salles";
  if (voulu === reperesAffiches && !forcer) return;
  reperesAffiches = voulu;
  globe.htmlElementsData(reperes(voulu));
}

function rafraichirReperes() {
  if (globe) choisirReperes(globe.pointOfView().altitude, true);
}

function creerRepere(donnee) {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.tabIndex = -1; // au clavier, on passe par le panneau
  if (donnee.type === "objet") {
    bouton.className = "repere";
    bouton.dataset.titre = `${donnee.titre} (${donnee.annee})`;
    bouton.addEventListener("click", () => ouvrirFiche(donnee.id));
    return bouton;
  }
  bouton.className = "repere-salle";
  const nom = document.createElement("span");
  nom.className = "repere-salle-nom";
  nom.textContent = donnee.nom;
  const nombre = document.createElement("span");
  nombre.className = "repere-salle-nombre";
  nombre.textContent = donnee.nombre;
  bouton.append(nom, nombre);
  bouton.addEventListener("click", () => ouvrirSalle(donnee.id));
  return bouton;
}

// --- Surface : une image NASA de loin, des tuiles NASA nettes de près ----------------
const urlTuile = (x, y, niveau) => `${TUILES}/${niveau}/${y}/${x}.jpeg`;
let tuilesActives = false;

function choisirSurface(altitude) {
  const voulu = altitude < SEUIL_TUILES;
  if (voulu === tuilesActives) return;
  tuilesActives = voulu;
  globe.globeTileEngineUrl(voulu ? urlTuile : null);
}

// --- Création du globe -------------------------------------------------------------
function ajusterTaille() {
  globe.width(window.innerWidth).height(window.innerHeight).globeOffset(espaceLibre().decalage);
}

construirePanneau();
preparerFiltres();

try {
  await import(GLOBE_GL); // crée window.Globe
  globe = new window.Globe(conteneur, { animateIn: !mouvementReduit })
    .globeImageUrl(`${IMAGES}/earth-blue-marble.jpg`)
    .bumpImageUrl(`${IMAGES}/earth-topology.png`) // relief
    .backgroundImageUrl(`${IMAGES}/night-sky.png`)
    .globeTileEngineMaxLevel(NIVEAU_MAX_TUILES)
    .htmlElement(creerRepere)
    .htmlTransitionDuration(0)
    .onZoom(({ altitude }) => {
      choisirReperes(altitude);
      choisirSurface(altitude);
    });

  ajusterTaille();
  window.addEventListener("resize", ajusterTaille);

  const altitudeDepart = altitudeVueEnsemble();
  globe.pointOfView({ lat: 25, lng: 10, altitude: altitudeDepart });
  choisirReperes(altitudeDepart);
  choisirSurface(altitudeDepart);

  const controles = globe.controls();
  controles.autoRotateSpeed = VITESSE_ROTATION;
  faireTourner(!mouvementReduit);
  controles.minDistance = globe.getGlobeRadius() * (1 + ALTITUDE_MIN);
  controles.addEventListener("start", () => {
    faireTourner(false); // l'utilisateur prend la main
  });
  message.textContent = "";
} catch (erreur) {
  console.error(erreur);
  globe = null;
  message.textContent = "Le globe 3D ne peut pas s'afficher sur cet appareil. Le panneau des salles reste disponible.";
  boutonVueEnsemble.hidden = true;
  boutonRotation.hidden = true;
}

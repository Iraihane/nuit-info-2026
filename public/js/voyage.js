// Voyage entre les objets du musée : rejoue le trajet précalculé public/data/voyage.json
// (généré par outils/generer_voyage.py) sur le globe créé par globe.js.
// Aucun calcul de distance ni de terre/mer ici : tout est déjà dans le fichier.
// Un bouton avion dans l'en-tête des salles allume ou éteint le voyage. Pendant un trajet, la caméra suit
// le véhicule ; à chaque arrêt, elle est rendue à l'utilisateur et la fiche de l'objet s'ouvre.
// Même version que celle intégrée à globe.gl 2.46.2 (r185) : deux versions différentes ne cohabitent pas.
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.185.0/+esm";
import { GLTFLoader } from "https://cdn.jsdelivr.net/npm/three@0.185.0/examples/jsm/loaders/GLTFLoader.js/+esm";

// --- Réglages ----------------------------------------------------------------
const DUREE_ETAPE = 2000; // ms par étape, quelle que soit la distance
const PAUSE_AUTO = 2500; // ms d'arrêt sur chaque objet en lecture automatique
const ALTITUDE_AVION = 0.25; // hauteur max de l'arc d'avion (en rayons terrestres)
const ALTITUDE_SOL = 0.004;
const ZOOM = 1.5; // caméra 1,5 fois plus proche que la vue d'ensemble de l'étape
const INCLINAISON = 75; // degrés au-dessus de l'horizon, derrière le véhicule
const RAYON = 100; // rayon du globe dans la scène globe.gl
const ENTREE = 1000; // ms pour passer de la vue libre à la vue de suivi
const SORTIE = 700; // ms pour rendre la caméra à l'utilisateur à l'arrivée
const URL_VOYAGE = "/data/voyage.json";
const URL_OBJETS = "/api/objets";

const MOYENS = { avion: "en avion", voiture: "en voiture" };
const COULEURS = { avion: "#facc15", voiture: "#4ade80" };
// Traîne : la dernière étape en trait plein, les 2 d'avant en pointillés ; la plus ancienne
// se rétracte par la queue pendant le trajet suivant, puis disparaît.
const ETAPES_PLEINES = 1;
const ETAPES_POINTILLEES = 2;
const TIRET_KM = 120; // longueur d'un tiret sur la Terre, identique quelle que soit l'étape
const ESPACE_KM = 90; // espace entre deux tirets

const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const duree = mouvementReduit ? 0 : DUREE_ETAPE;

// --- Interface ------------------------------------------------------------------
const barre = document.createElement("section");
barre.className = "voyage";
barre.hidden = true;
barre.setAttribute("aria-label", "Voyage entre les objets du musée");
barre.innerHTML = `
  <p class="voyage-etat" aria-live="polite"></p>
  <div class="voyage-boutons">
    <button type="button" class="voyage-principal">Étape suivante ▶</button>
    <label class="voyage-auto"><input type="checkbox"> Lecture automatique</label>
    <button type="button" class="voyage-recommencer">⟲ Recommencer</button>
  </div>`;
const etat = barre.querySelector(".voyage-etat"); // lu par les lecteurs d'écran seulement
const boutonPrincipal = barre.querySelector(".voyage-principal");
const caseAuto = barre.querySelector(".voyage-auto input");
const boutonRecommencer = barre.querySelector(".voyage-recommencer");

// Bouton rond (icône d'avion) à côté de ceux de l'en-tête des salles.
const boutonVoyage = document.createElement("button");
boutonVoyage.type = "button";
boutonVoyage.className = "bouton-icone";
boutonVoyage.id = "voyage";
boutonVoyage.setAttribute("aria-pressed", "false");
boutonVoyage.setAttribute("aria-label", "Voyager d'objet en objet");
boutonVoyage.title = "Voyager d'objet en objet";
boutonVoyage.innerHTML = `
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
    <path d="M10.5 20.5 12 17l1.5 3.5M12 3c.8 0 1.3.9 1.3 2v4.2l7.2 4v1.8l-7.2-2.2v4.4L12 17l-1.3.2v-4.4l-7.2 2.2v-1.8l7.2-4V5c0-1.1.5-2 1.3-2Z"/>
  </svg>`;

// --- Modèles 3D (public/models/vehicules/*.glb, faits par outils/vehicules/build_vehicules.py) ---
// Dans les fichiers glTF, le nez pointe vers +Z et le toit vers +Y : c'est ce qu'attend lookAt.
const LONGUEUR = { avion: 1.1, voiture: 0.9 }; // taille à l'écran (unités du globe)

const porteur = new THREE.Group(); // positionné et orienté à chaque image
const modeles = {};
porteur.visible = false;

async function chargerModeles() {
  const chargeur = new GLTFLoader();
  await Promise.all(Object.keys(LONGUEUR).map(async (mode) => {
    const modele = (await chargeur.loadAsync(`/models/vehicules/${mode}.glb`)).scene;
    // Mise à l'échelle sur la longueur, puis centré et posé sur le sol (y = 0).
    const boite = new THREE.Box3().setFromObject(modele);
    const taille = boite.getSize(new THREE.Vector3());
    modele.scale.setScalar(LONGUEUR[mode] / Math.max(taille.x, taille.y, taille.z));
    boite.setFromObject(modele);
    const centre = boite.getCenter(new THREE.Vector3());
    modele.position.set(-centre.x, -boite.min.y, -centre.z);
    const enveloppe = new THREE.Group();
    enveloppe.add(modele);
    enveloppe.visible = false;
    modeles[mode] = enveloppe;
    porteur.add(enveloppe);
  }));
}

// --- Données --------------------------------------------------------------------
let globe = null;
let voyage = null;
let objetsParId = new Map();
let actif = false; // bouton avion de l'en-tête
let commence = false;
let position = 0; // index de l'objet où l'on se trouve dans voyage.ordre
let enRoute = false;
let minuterie = null;
const etapesFaites = []; // points des étapes terminées (les plus récentes seulement)
let enCours = null; // { points, f } de l'étape en train d'être parcourue
let repereVol = null; // pendant un trajet, seul le repère de la destination est affiché
let attenteReperes = null; // après l'arrivée : { position, depuis } pour attendre une caméra immobile
const CAMERA_STABLE = 300; // ms sans mouvement de caméra avant de réafficher tous les repères

function attendreGlobe() {
  if (window.museeGlobe) return Promise.resolve(window.museeGlobe);
  return new Promise((resoudre) =>
    window.addEventListener("musee:globe-pret", () => resoudre(window.museeGlobe), { once: true }),
  );
}

async function charger() {
  const [v, objets] = await Promise.all(
    [URL_VOYAGE, URL_OBJETS].map((url) => fetch(url).then((r) => {
      if (!r.ok) throw new Error(`${url} : erreur ${r.status}`);
      return r.json();
    })),
  );
  voyage = v;
  objetsParId = new Map(objets.map((o) => [o.id, o]));
}

// --- Géométrie d'une étape -------------------------------------------------------
// Arc de grand cercle très finement découpé entre deux points [lat, lng] : avion comme voiture,
// on recalcule ici une courbe lisse au lieu des 40 points du fichier (qui faisaient des à-coups).
const POINTS_ARC = 200;
function arcLisse([lat1, lng1], [lat2, lng2]) {
  const rad = Math.PI / 180;
  const vers = (lat, lng) => [Math.cos(lat * rad) * Math.cos(lng * rad), Math.cos(lat * rad) * Math.sin(lng * rad), Math.sin(lat * rad)];
  const a = vers(lat1, lng1);
  const b = vers(lat2, lng2);
  const angle = Math.acos(Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (angle < 1e-9) return [[lat1, lng1], [lat2, lng2]];
  return Array.from({ length: POINTS_ARC + 1 }, (_, i) => {
    const t = i / POINTS_ARC;
    const ka = Math.sin((1 - t) * angle) / Math.sin(angle);
    const kb = Math.sin(t * angle) / Math.sin(angle);
    const [x, y, z] = [0, 1, 2].map((j) => ka * a[j] + kb * b[j]);
    return [Math.atan2(z, Math.hypot(x, y)) / rad, Math.atan2(y, x) / rad];
  });
}

// Transforme les tronçons en une liste de points { lat, lng, alt, mode, f } (f : fraction parcourue).
function preparerEtape(etape) {
  const points = [];
  let cumul = 0;
  const kmTotal = etape.troncons.reduce((s, t) => s + t.km, 0) || 1;
  for (const troncon of etape.troncons) {
    const liste = arcLisse(troncon.points[0], troncon.points.at(-1));
    const n = liste.length - 1;
    liste.forEach(([lat, lng], i) => {
      if (points.length && i === 0) return; // point de jonction déjà présent
      const km = cumul + (n ? (troncon.km * i) / n : 0);
      let alt = ALTITUDE_SOL;
      if (troncon.mode === "avion") {
        const f = n ? i / n : 0;
        alt = ALTITUDE_SOL + ALTITUDE_AVION * Math.min(1, troncon.km / 6000) * Math.sin(Math.PI * f);
      }
      points.push({ lat, lng, alt, mode: troncon.mode, f: km / kmTotal });
    });
    cumul += troncon.km;
  }
  points.km = kmTotal;
  return points;
}

function pointA(points, f) {
  let i = 1;
  while (i < points.length - 1 && points[i].f < f) i++;
  const a = points[i - 1];
  const b = points[i];
  const t = b.f > a.f ? (f - a.f) / (b.f - a.f) : 1;
  let dLng = b.lng - a.lng;
  if (dLng > 180) dLng -= 360; // passage de l'antiméridien (ex. Nouvelle-Zélande -> Chili)
  if (dLng < -180) dLng += 360;
  return {
    lat: a.lat + (b.lat - a.lat) * t,
    lng: a.lng + dLng * t,
    alt: a.alt + (b.alt - a.alt) * t,
    mode: b.mode,
  };
}

// --- Dessin ----------------------------------------------------------------------
// Tracés (un par moyen de transport) d'une étape entre les fractions debut et fin.
function tracesEntre(points, debut, fin) {
  const traces = [];
  let courant = null;
  const ajouter = (p) => {
    if (!courant || courant.mode !== p.mode) {
      courant = { mode: p.mode, debut: p.f, points: courant ? [courant.points.at(-1)] : [] };
      traces.push(courant);
    }
    courant.points.push([p.lat, p.lng, p.alt]);
    courant.fin = p.f;
  };
  ajouter({ ...pointA(points, debut), f: debut });
  for (const p of points) if (p.f > debut && p.f < fin) ajouter(p);
  ajouter({ ...pointA(points, fin), f: fin });
  // Pointillés à pas fixe sur la Terre : les valeurs de globe.gl sont relatives à la longueur du
  // tracé, on les convertit. Le décalage garde les tirets immobiles quand la queue se rétracte.
  for (const trace of traces) {
    const km = Math.max(1, (trace.fin - trace.debut) * points.km);
    const periode = TIRET_KM + ESPACE_KM;
    const dejaPasse = (trace.debut * points.km) % periode;
    trace.tiret = TIRET_KM / km;
    trace.espace = ESPACE_KM / km;
    trace.decalage = dejaPasse ? (periode - dejaPasse) / km : 0;
  }
  return traces;
}

function dessiner() {
  if (!actif) return globe.pathsData([]);
  const traces = [];
  const ajouter = (liste, pointille) => traces.push(...liste.map((t) => ({ ...t, pointille })));
  const faites = etapesFaites.slice(-(ETAPES_PLEINES + ETAPES_POINTILLEES));
  if (enCours) {
    // L'étape qui sort de la traîne se rétracte par la queue au rythme du trajet.
    const sortante = etapesFaites.length > ETAPES_PLEINES + ETAPES_POINTILLEES - 1
      ? etapesFaites.at(-(ETAPES_PLEINES + ETAPES_POINTILLEES)) : null;
    if (sortante && enCours.f < 1) ajouter(tracesEntre(sortante, enCours.f, 1), true);
    faites.slice(-(ETAPES_POINTILLEES)).forEach((pts) => ajouter(tracesEntre(pts, 0, 1), true));
    if (enCours.f > 0) ajouter(tracesEntre(enCours.points, 0, enCours.f), false);
  } else {
    faites.forEach((pts, i) => ajouter(tracesEntre(pts, 0, 1), faites.length - i > ETAPES_PLEINES));
  }
  globe.pathsData(traces);
}

function versScene(p) {
  const { x, y, z } = globe.getCoords(p.lat, p.lng, p.alt);
  return new THREE.Vector3(x, y, z);
}

// Taille du véhicule : proportionnelle à la distance de la caméra, pour rester visible.
// Calculée sur la caméra affichée : même formule en vol, pendant la transition et à l'arrêt (pas de saut).
function ajusterTaille() {
  const altitude = Math.max(0, globe.camera().position.length() / RAYON - 1);
  porteur.scale.setScalar(1.2 + 2.2 * Math.min(2.5, altitude));
}

// Pose le modèle au point p, toit vers l'extérieur de la Terre, nez vers le point « devant ».
function placerVehicule(p, devant) {
  const pos = versScene(p);
  porteur.position.copy(pos);
  porteur.up.copy(pos).normalize();
  if (devant) {
    const cible = versScene(devant);
    if (cible.distanceToSquared(pos) > 1e-8) porteur.lookAt(cible);
  }
  for (const [mode, modele] of Object.entries(modeles)) modele.visible = mode === p.mode;
  ajusterTaille();
  porteur.visible = actif;
}

// --- Caméra ---------------------------------------------------------------------------
// « libre » : globe.gl et ses contrôles, sans aucune intervention (comme sans le voyage).
// « suivi » : pendant un trajet, derrière le véhicule, inclinée à 75°.
// « sortie » : à l'arrivée, on rend la main en fondant la vue de suivi dans la vue de globe.gl.
const camera = {
  mode: "libre",
  debut: 0,
  dernier: 0,
  distance: 60,
  distanceVoulue: 60,
  sens: new THREE.Vector3(), // sens de la marche, lissé pour tourner en douceur
  depart: null, // pose affichée au début d'une transition
};

function pose(cam) {
  return { position: cam.position.clone(), rotation: cam.quaternion.clone() };
}

function distancePour(km) {
  const recul = Math.min(2.5, Math.max(0.6, km / 4000)); // altitude de la vue d'ensemble
  return (recul * RAYON) / ZOOM;
}

function lancerSuivi(distance) {
  camera.depart = pose(globe.camera());
  camera.distance = camera.distanceVoulue = distance;
  camera.sens.set(0, 0, 1).applyQuaternion(porteur.quaternion);
  camera.debut = camera.dernier = performance.now();
  camera.mode = "suivi";
  globe.controls().enabled = false;
  arreterElan();
}

// Élan des contrôles (rotation automatique de l'accueil, glisser…) : gelé pendant le suivi, il ferait
// encore tourner la Terre quelques secondes après l'arrivée. On le remet à zéro.
function arreterElan() {
  const controles = globe.controls();
  controles._sphericalDelta?.set(0, 0, 0);
  controles._panOffset?.set(0, 0, 0);
}

function rendreCamera(enDouceur) {
  arreterElan();
  globe.controls().enabled = true;
  if (camera.mode !== "suivi" || !enDouceur || mouvementReduit) {
    camera.mode = "libre";
    return;
  }
  camera.depart = pose(globe.camera());
  camera.debut = performance.now();
  camera.mode = "sortie";
}

function poseDeSuivi(maintenant) {
  const dt = Math.min(0.1, (maintenant - camera.dernier) / 1000);
  camera.dernier = maintenant;
  const k = mouvementReduit ? 1 : 1 - Math.exp(-4 * dt); // lissage de la rotation et du recul
  const n = porteur.position.clone().normalize(); // verticale locale
  const d = new THREE.Vector3(0, 0, 1).applyQuaternion(porteur.quaternion); // sens de la marche
  camera.sens.lerp(d, k);
  camera.sens.addScaledVector(n, -camera.sens.dot(n)); // reste à l'horizontale
  if (camera.sens.lengthSq() < 1e-8) camera.sens.copy(d).addScaledVector(n, -d.dot(n));
  camera.sens.normalize();
  camera.distance += (camera.distanceVoulue - camera.distance) * k;
  const a = THREE.MathUtils.degToRad(INCLINAISON);
  const oeil = porteur.position.clone()
    .addScaledVector(n, Math.sin(a) * camera.distance)
    .addScaledVector(camera.sens, -Math.cos(a) * camera.distance);
  const haut = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(camera.sens, Math.sin(a));
  const matrice = new THREE.Matrix4().lookAt(oeil, porteur.position, haut);
  return { position: oeil, rotation: new THREE.Quaternion().setFromRotationMatrix(matrice) };
}

function appliquer(cam, de, vers, t) {
  const e = t * t * (3 - 2 * t);
  cam.position.lerpVectors(de.position, vers.position, e);
  cam.quaternion.slerpQuaternions(de.rotation, vers.rotation, e);
  cam.updateMatrixWorld();
}

// Tous les repères reviennent seulement quand l'avion est posé et que la caméra ne bouge plus.
function surveillerReperes(maintenant) {
  if (!repereVol) return;
  if (globe.htmlElementsData() !== repereVol) globe.htmlElementsData(repereVol);
  if (!attenteReperes || camera.mode !== "libre") return;
  const position = globe.camera().position;
  if (position.distanceToSquared(attenteReperes.position) > 1e-6) {
    attenteReperes = { position: position.clone(), depuis: maintenant };
  } else if (maintenant - attenteReperes.depuis >= CAMERA_STABLE) {
    afficherTousLesReperes();
  }
}

function afficherTousLesReperes() {
  repereVol = null;
  attenteReperes = null;
  window.museeChoisirReperes?.(0, true);
}

// Juste avant chaque rendu, après la mise à jour des contrôles de globe.gl.
function avantRendu() {
  surveillerReperes(performance.now());
  if (camera.mode === "libre") return;
  const cam = globe.camera();
  const maintenant = performance.now();
  if (camera.mode === "suivi") {
    const voulue = poseDeSuivi(maintenant);
    const t = mouvementReduit ? 1 : Math.min(1, (maintenant - camera.debut) / ENTREE);
    appliquer(cam, camera.depart, voulue, t);
    ajusterTaille();
    return;
  }
  // Sortie : le déplacement de globe.js (ouverture de la fiche) réécrit la caméra à chaque image ;
  // on affiche un mélange entre la vue de suivi et la sienne. La caméra n'est pas restaurée après le
  // rendu : les repères HTML et l'avion sont ainsi dessinés avec la même caméra et restent alignés.
  const t = Math.min(1, (maintenant - camera.debut) / SORTIE);
  appliquer(cam, camera.depart, pose(cam), t);
  ajusterTaille();
  if (t >= 1) camera.mode = "libre";
}

// --- Déroulé -----------------------------------------------------------------------
function decrireObjet(id) {
  const o = objetsParId.get(id);
  return o ? `${o.titre} (${o.annee}) — ${o.lieu}` : id;
}

function majInterface() {
  const fini = position >= voyage.ordre.length - 1;
  boutonPrincipal.textContent = fini ? "✓ Voyage terminé" : "Étape suivante ▶";
  boutonPrincipal.disabled = enRoute || fini;
}

// Véhicule posé sur l'objet courant, tourné vers la prochaine étape.
function poserSurObjet() {
  const etape = voyage.etapes[Math.min(position, voyage.etapes.length - 1)];
  const points = preparerEtape(etape);
  if (position < voyage.etapes.length) placerVehicule(points[0], points[1]);
  else placerVehicule({ ...points.at(-1) }, null);
}

function arriver() {
  enRoute = false;
  rendreCamera(true);
  if (!actif) {
    if (repereVol) afficherTousLesReperes();
    return;
  }
  if (repereVol) attenteReperes = { position: globe.camera().position.clone(), depuis: performance.now() };
  const id = voyage.ordre[position];
  const n = voyage.ordre.length;
  etat.textContent = `${position + 1} sur ${n} : ${decrireObjet(id)}`;
  majInterface();
  window.museeOuvrirFiche?.(id); // modèle 3D et présentation de l'objet, comme un clic sur son repère
  if (caseAuto.checked && position < n - 1) minuterie = setTimeout(avancer, PAUSE_AUTO);
}

function avancer() {
  clearTimeout(minuterie);
  if (!actif || enRoute || position >= voyage.ordre.length - 1) return;
  const etape = voyage.etapes[position];
  const points = preparerEtape(etape);
  document.getElementById("fiche")?.close(); // on referme la fiche pendant le trajet
  enRoute = true;
  majInterface();
  const modes = [...new Set(etape.troncons.map((t) => MOYENS[t.mode]))].join(" puis ");
  etat.textContent = `${etape.km.toLocaleString("fr-FR")} km ${modes} vers ${decrireObjet(etape.vers)}`;

  globe.controls().autoRotate = false;
  placerVehicule(points[0], points[1]);
  lancerSuivi(distancePour(etape.km));
  enCours = { points, f: 0 };
  const destination = objetsParId.get(etape.vers);
  repereVol = destination ? [{ ...destination, type: "objet" }] : null;
  attenteReperes = null;
  if (repereVol) globe.htmlElementsData(repereVol);

  const debut = performance.now();
  const image = (maintenant) => {
    // Voyage éteint en route : on termine l'étape d'un coup.
    const t = !actif || !duree ? 1 : Math.min(1, (maintenant - debut) / duree);
    const f = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2; // accélère puis freine
    const p = pointA(points, f);
    enCours.f = f;
    dessiner();
    // Direction : un point un peu plus loin (ou, en toute fin, le prolongement du dernier segment).
    const devant = f < 0.995 ? pointA(points, Math.min(1, f + 0.01)) : null;
    placerVehicule(devant ? p : { ...p, mode: points.at(-1).mode }, devant);
    if (t < 1) return requestAnimationFrame(image);
    etapesFaites.push(points);
    etapesFaites.splice(0, etapesFaites.length - (ETAPES_PLEINES + ETAPES_POINTILLEES));
    enCours = null;
    dessiner();
    position += 1;
    arriver();
  };
  requestAnimationFrame(image);
}

function commencer() {
  clearTimeout(minuterie);
  commence = true;
  position = 0;
  enRoute = false;
  etapesFaites.length = 0;
  enCours = null;
  dessiner();
  globe.controls().autoRotate = false;
  poserSurObjet();
  arriver();
  boutonPrincipal.focus();
}

// Bouton avion : allume ou éteint le voyage ; éteint, on reste sur l'objet atteint.
function basculer() {
  actif = !actif;
  boutonVoyage.setAttribute("aria-pressed", String(actif));
  barre.hidden = !actif;
  clearTimeout(minuterie);
  if (!actif) {
    porteur.visible = false;
    rendreCamera(false);
    if (repereVol && !enRoute) afficherTousLesReperes();
    dessiner();
    return;
  }
  if (!commence) return commencer();
  dessiner();
  if (!enRoute) {
    poserSurObjet();
    arriver();
  }
}

// --- Démarrage -------------------------------------------------------------------------
try {
  globe = await attendreGlobe();
  await Promise.all([charger(), chargerModeles()]);
  document.body.append(barre);
  const entete = document.querySelector(".panneau-entete");
  entete?.insertBefore(boutonVoyage, entete.querySelector(".bouton-icone"));
  const scene = globe.scene();
  scene.add(porteur);
  scene.onBeforeRender = avantRendu;
  globe
    .pathPoints("points")
    .pathPointLat((p) => p[0])
    .pathPointLng((p) => p[1])
    .pathPointAlt((p) => p[2])
    .pathColor((t) => COULEURS[t.mode])
    .pathStroke(2)
    .pathDashLength((t) => (t.pointille ? t.tiret : 1))
    .pathDashGap((t) => (t.pointille ? t.espace : 0))
    .pathDashInitialGap((t) => (t.pointille ? t.decalage : 0))
    .pathTransitionDuration(0);

  // Le modèle 3D tourne avec la Terre tout seul ; on ajuste juste sa taille au zoom.
  globe.controls().addEventListener("change", () => {
    if (porteur.visible) ajusterTaille();
  });

  boutonVoyage.addEventListener("click", basculer);
  boutonPrincipal.addEventListener("click", avancer);
  boutonRecommencer.addEventListener("click", commencer);
  caseAuto.addEventListener("change", () => {
    clearTimeout(minuterie);
    if (caseAuto.checked && !enRoute) avancer();
  });
} catch (erreur) {
  console.error("Voyage indisponible :", erreur);
}

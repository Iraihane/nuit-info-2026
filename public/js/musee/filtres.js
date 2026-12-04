// Recherche et filtres : dès qu'un filtre est actif, la liste des résultats remplace les salles.
import { objets } from "./donnees.js";
import { viser } from "./camera.js";
import { ligneObjet } from "./panneau.js";
import { filtrerReperes } from "./reperes.js";
import { ALTITUDE_OBJET } from "./reglages.js";

const listeSalles = document.getElementById("liste-salles");
const champRecherche = document.getElementById("recherche");
const champAnneeMin = document.getElementById("annee-min");
const champAnneeMax = document.getElementById("annee-max");
const choixCategorie = document.getElementById("categorie");
const nombreResultats = document.getElementById("nombre-resultats");
const boutonEffacer = document.getElementById("effacer-filtres");
const listeResultats = document.getElementById("resultats");

const simplifier = (texte) => texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function preparerFiltres() {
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

// Les résultats sont triés par année ; les repères du globe suivent les mêmes filtres.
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

  const actif = Boolean(texte || champAnneeMin.value || champAnneeMax.value || categorie);
  listeSalles.hidden = actif;
  listeResultats.hidden = !actif;
  boutonEffacer.hidden = !actif;
  const n = trouves.length;
  nombreResultats.textContent = !actif ? "" : n ? `${n} résultat${n > 1 ? "s" : ""}` : "Aucun objet ne correspond.";
  trouves.sort((a, b) => a.annee - b.annee || a.titre.localeCompare(b.titre, "fr"));
  listeResultats.replaceChildren(...(actif ? trouves : []).map(ligneObjet));
  filtrerReperes(new Set(trouves.map((objet) => objet.id)));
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

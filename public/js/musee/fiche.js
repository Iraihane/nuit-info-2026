// Fiche objet : texte, liens, sources et maquette 3D d'un objet.
// Tout bouton qui porte data-objet (panneau, résultats, « Voir aussi », repères du globe) l'ouvre.
import { objetsParId } from "./donnees.js";
import { viser } from "./camera.js";
import { afficherPanneau, ligneObjet, panneauOuvert } from "./panneau.js";
import { afficherModele, retirerModele } from "./modele3d.js";
import { ALTITUDE_OBJET } from "./reglages.js";

const fiche = document.getElementById("fiche");
const boutonOuvrirPanneau = document.getElementById("ouvrir-panneau");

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
  retirerModele();
  if (objet.modele) afficherModele(objet);
  afficherPanneau(false);
  viser(objet, ALTITUDE_OBJET);
  fiche.show();
  document.getElementById("fiche-titre").focus();
}

fiche.addEventListener("close", () => {
  retirerModele();
  if (document.activeElement === document.body && !panneauOuvert()) boutonOuvrirPanneau.focus();
});

document.addEventListener("keydown", (evenement) => {
  if (evenement.key === "Escape" && fiche.open) fiche.close();
});

document.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest("[data-objet]");
  if (bouton) ouvrirFiche(bouton.dataset.objet);
});

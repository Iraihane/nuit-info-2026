// Données du musée : salles (zones) et objets, chargées une fois depuis l'API.
import { COLLECTION, URL_OBJETS, URL_ZONES } from "./reglages.js";

async function chargerJson(url) {
  const reponse = await fetch(url);
  if (!reponse.ok) throw new Error(`${url} : erreur ${reponse.status}`);
  return reponse.json();
}

export let zones = [];
export let objets = [];
export let donneesIndisponibles = false;
try {
  [zones, objets] = await Promise.all([chargerJson(URL_ZONES), chargerJson(URL_OBJETS)]);
} catch (erreur) {
  console.error(erreur);
  donneesIndisponibles = true;
}

export const zonesParId = new Map(zones.map((zone) => [zone.id, zone]));
export const objetsParId = new Map(objets.map((objet) => [objet.id, objet]));
export const objetsDeLaSalle = (id) =>
  objets.filter((objet) => objet.zone === id && objet.annee >= COLLECTION[0] && objet.annee <= COLLECTION[1]);

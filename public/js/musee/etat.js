// État partagé entre les modules. Les autres modules lisent ces variables, toujours à jour
// (les imports JavaScript suivent la valeur), mais seules les fonctions ci-dessous les changent.

export let globe = null; // reste null si le globe ne peut pas s'afficher
export let etape = "accueil"; // puis "entree" (zoom après le clic sur Entrer), puis "visite"
export let altitudeLimite = Infinity; // dézoom maximum, au-delà les étiquettes des salles se chevauchent

export function definirGlobe(valeur) {
  globe = valeur;
}

export function passerA(valeur) {
  etape = valeur;
}

export function limiterDezoom(valeur) {
  altitudeLimite = valeur;
}

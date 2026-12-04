# Contrôle Zzz... — Nuit de l'Info 2026

Starter Flask, déployé automatiquement sur Vercel (offre Hobby, gratuite).

- **Production** : chaque push sur `main` met le site en ligne.
- **Preview** : chaque autre branche (ou pull request) reçoit sa propre URL de test.

## Lancer en local

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
flask run --debug
```

Puis ouvrir http://127.0.0.1:5000. La page doit afficher « API OK — local ».

## Structure

| Chemin | Rôle |
|---|---|
| `app.py` | L'appli Flask. Vercel cherche la variable `app` dans ce fichier. |
| `templates/` | Pages HTML (Jinja). `base.html` contient l'en-tête et le pied de page communs. |
| `public/` | CSS, JS, images. Servi par le CDN de Vercel, aux URL `/css/...`, `/js/...`. |
| `requirements.txt` | Dépendances Python, installées par Vercel à chaque déploiement. |
| `.python-version` | Version de Python utilisée par Vercel (3.13). |

## Défi « Bug dans la matrice »

> À lire seulement après la visite : cette section donne les réponses.

**Le projet.** Un musée des réussites de l'Humanité de 2006 à 2046, posé sur une Terre en 3D. Chaque salle est un continent, chaque pin ouvre la fiche d'un objet et sa maquette 3D. Les archives de ce musée ont traversé le temps… et quelques erreurs se sont glissées dans la matrice.

**Nombre d'incohérences : 6.**

| # | Incohérence | Où la voir | Intention |
|---|---|---|---|
| 1 | **La Terre tourne à l'envers**, d'est en ouest, alors que l'icône du bouton montre une flèche vers l'est. | Le globe, et le bouton « Faire tourner la Terre » en haut du panneau des salles. | Le détail que tout le monde a sous les yeux et que presque personne ne vérifie. |
| 2 | **Le compteur ment** : la salle Europe annonce 9 objets, mais en zoomant on compte 10 pins. Le 10ᵉ, à Saint-Nazaire, n'est dans aucune salle : c'est le musée lui-même, daté de 2047, hors de sa propre collection (2006 → 2046). | Salle « Europe » du panneau, puis zoom sur l'Europe. Le filtre des années propose aussi « 2047 » comme maximum. | Un objet non catalogué qui s'expose lui-même : le visiteur découvre qu'il est à l'intérieur de la collection. |
| 3 | **Le texte contredit la maquette** : la fiche du kilogramme dit que l'étalon était gardé « sous trois cloches de verre », la maquette n'en montre que deux. | Fiche « Le nouveau kilogramme » (2018). | Le texte dit vrai : c'est la maquette qui a perdu une cloche. Il faut observer l'objet, pas seulement lire. |
| 4 | **Paradoxe temporel** : le premier rein imprimé est greffé en 2036, mais son premier patient aurait été « opéré en 2034 ». | Fiche « Le premier rein imprimé » (2036). | Une date qui précède l'invention : les archives du futur se mélangent. |
| 5 | **Un lieu impossible** : la batterie géante de Jamestown (Australie-Méridionale) a son pin en plein Pacifique, au sud du Japon. La salle Océanie annonce 7 objets, on n'y voit que 6 pins. | Pin de « La batterie géante d'Australie » (2017). | Un signe perdu : la latitude est passée de sud à nord, comme un vrai bug de données. |
| 6 | **Une date hors du sujet** : « Registre des collections vérifié le 01/01/1970 », alors que le musée couvre 2006 → 2046. | Tout en bas du panneau des salles. | Le 1er janvier 1970 est l'« an zéro » des ordinateurs (le temps Unix) : la date qu'affiche une machine qui a oublié l'heure. C'est aussi l'indice qui invite à se méfier des archives. |

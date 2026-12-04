# Contrôle Zzz... — Nuit de l'Info 2026

**Le musée des réussites de l'Humanité** : les inventions, découvertes et innovations de 2006 à 2046, exposées sur une Terre en 3D. Chaque salle est un continent, chaque pin ouvre la fiche d'un objet et sa maquette 3D.

**Le site en ligne : https://nuit-info-2026-rust.vercel.app**

| Défi | En bref | Détails |
|---|---|---|
| Sujet national | Le musée sur le globe 3D, ses salles et ses fiches objets | Ce README |
| Bug dans la matrice | 5 incohérences cachées dans le musée | [Plus bas](#défi--bug-dans-la-matrice-) et [bug-dans-la-matrice.pdf](bug-dans-la-matrice.pdf) |
| Détective Anti-IA | Un chatbot qui démasque les IA qui se font passer pour des humains | [Plus bas](#défi-détective-anti-ia) et [le rapport PDF](<Rapport — Détective Anti-IA (Nuit de l'Info 2026).pdf>) |
| Cyber Escape | Un escape game caché au point Nemo | [Plus bas](#défi-cyber-escape) |

## Voir le site

- **En ligne** : https://nuit-info-2026-rust.vercel.app (déployé automatiquement sur Vercel à chaque fusion dans `main`).
- **En local** :

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt
flask run --debug
```

Puis ouvrir http://127.0.0.1:5000. Pour que le Détective Anti-IA réponde en local, il faut une clé Groq dans un fichier `.env` : `GROQ_API_KEY=...`.

Les tests : `pytest`.

## Structure

| Chemin | Rôle |
|---|---|
| `app.py` | L'appli Flask. Vercel cherche la variable `app` dans ce fichier. |
| `templates/` | Pages HTML (Jinja). `base.html` contient l'en-tête et le pied de page communs. |
| `public/` | CSS, JS, images et maquettes 3D. Servi par le CDN de Vercel, aux URL `/css/...`, `/js/...`. |
| `data/` | Les objets et les salles du musée (JSON), et la base de l'escape game. |
| `chatbot/` | Le Détective Anti-IA : règles de détection et appel au modèle. |
| `escape/` | Le Cyber Escape : les énigmes et la création de sa base. |
| `tests/` | Tests lancés sur chaque pull request. |
| `requirements.txt` | Dépendances Python, installées par Vercel à chaque déploiement. |
| `.python-version` | Version de Python utilisée par Vercel (3.13). |

## Défi « Bug dans la matrice »

> À lire seulement après la visite : cette section donne les réponses.

**Le projet.** Un musée des réussites de l'Humanité de 2006 à 2046, posé sur une Terre en 3D. Chaque salle est un continent, chaque pin ouvre la fiche d'un objet et sa maquette 3D. Les archives de ce musée ont traversé le temps… et quelques erreurs se sont glissées dans la matrice.

**Nombre d'incohérences : 5.**

| # | Incohérence | Où la voir | Intention |
|---|---|---|---|
| 1 | **La Terre tourne à l'envers**, d'est en ouest, au lieu d'ouest en est. | Le globe, et le bouton « Faire tourner la Terre » en haut du panneau des salles. | Le détail que tout le monde a sous les yeux et que presque personne ne vérifie. |
| 2 | **Le compteur ment** : la salle Europe annonce 9 objets, mais en zoomant on compte 10 pins. Le 10ᵉ, à Saint-Nazaire, n'est dans aucune salle : c'est le musée lui-même, daté de 2047, hors de sa propre collection (2006 → 2046). | Salle « Europe » du panneau, puis zoom sur l'Europe. Le filtre des années propose aussi « 2047 » comme maximum. | Un objet non catalogué qui s'expose lui-même : le visiteur découvre qu'il est à l'intérieur de la collection. |
| 3 | **Le texte contredit la maquette** : la fiche du kilogramme dit que l'étalon était gardé « sous trois cloches de verre », la maquette n'en montre que deux. | Fiche « Le nouveau kilogramme » (2018). | Le texte dit vrai : c'est la maquette qui a perdu une cloche. Il faut observer l'objet, pas seulement lire. |
| 4 | **Paradoxe temporel** : le premier rein imprimé est greffé en 2036, mais son premier patient aurait été « opéré en 2034 ». | Fiche « Le premier rein imprimé » (2036). | Une date qui précède l'invention : les archives du futur se mélangent. |
| 5 | **Un objet d'avant le musée** : le champ « de » des filtres d'années propose 1970 en grisé, alors que le musée couvre 2006 → 2046. Taper 1970 emmène la caméra sur un pin du New Jersey : « L'heure zéro des ordinateurs », absent de toutes les salles (Amérique du Nord annonce 7 objets, on y voit 8 pins). | Panneau des salles → « Filtres » → Années. | Le 1er janvier 1970 est l'« an zéro » des ordinateurs (le temps Unix) : la date qu'affiche une machine qui a oublié l'heure. L'indice est suggéré par l'interface elle-même, il suffit de suivre le conseil. |

Le dossier complet du défi : [bug-dans-la-matrice.pdf](bug-dans-la-matrice.pdf).

## Défi Détective Anti-IA

Un détective sarcastique mène un interrogatoire en 6 échanges pour savoir si son interlocuteur est un humain ou une IA qui se fait passer pour un humain. Le rapport complet, avec les conversations de test, est dans [Rapport — Détective Anti-IA (Nuit de l'Info 2026).pdf](<Rapport — Détective Anti-IA (Nuit de l'Info 2026).pdf>).

- **Où le trouver** : la bulle 🕵️ en bas à droite du musée. Elle s'ouvre aussi au clavier, et Échap la referme.
- **Trois couches de détection**, qui font varier un score de suspicion parti de 50 % :
  1. **Des règles côté serveur** (`chatbot/poids.json` et Python). Font monter le score : les connecteurs formels (« cependant », « en résumé »), la neutralité qui évite de choisir, les tentatives d'injection de prompt, la typographie des IA (apostrophes courbes, puces). Le font baisser : les abréviations (« mdr », « jsp ») et l'absence de majuscules.
  2. **Le comportement dans le navigateur** : un copier-coller ajoute 25 %. Une réponse d'au moins 50 caractères tapée à plus de 20 caractères par seconde ajoute 20 %.
  3. **L'interrogatoire mené par une IA**, qui reçoit le score et les indices sans que l'utilisateur les voie. Elle repère les fautes naturelles, vanne les copier-coller sans dire comment elle les a vus, et revient sur les contradictions des réponses précédentes.
- **Le modèle** : `openai/gpt-oss-120b` sur Groq Cloud, choisi pour ses réponses en moins d'une seconde. Deux consignes séparées : l'enquête (tours 1 à 5) et le verdict (tour 6).
- **Les tests du rapport** : un humain termine à **5 %**, verdict « humain certifié ». Une IA qui joue un boulanger termine à **100 %**, verdict « IA démasquée ».

## Défi Cyber Escape

### L'histoire

Sur le globe du musée, un point clignote au milieu du Pacifique Sud : le **point Nemo**, le lieu de l'océan le plus éloigné de toute terre. En cliquant dessus, le visiteur **se perd**. Le seul moyen de s'en sortir : retrouver les **3 mots de passe**. Chaque mot de passe trouvé allume un voyant vert. Quand les trois sont allumés, le chemin du musée se rouvre.

### Comment y jouer

1. Ouvrir le musée : https://nuit-info-2026-rust.vercel.app
2. Cliquer sur « Entrer », puis tourner la Terre jusqu'au Pacifique Sud.
3. Cliquer sur le **pin cyan qui pulse** au point Nemo. Un clic, et tu te perds.

Au clavier ou avec un lecteur d'écran, le lien « Point Nemo : Cyber Escape », en bas du panneau des salles, mène au même endroit.

### Les trois énigmes

| # | Salle | Ce qu'il faut savoir faire |
|---|---|---|
| 1 | **La porte du coffre** : un terminal demande le mot de passe de l'administrateur, que personne ne connaît. | Injection SQL |
| 2 | **La salle de l'Antiquité** : un message de Jules César, chiffré. | Cryptographie (chiffre de César) |
| 3 | **Le firmware de la machine à remonter le temps** : le code décompilé du programme qui vérifie le mot de passe. | Lecture de code |

Chaque énigme a un indice à déplier. Le message de César change à chaque visite. L'injection SQL est voulue et sans danger : la base est ouverte en lecture seule, elle ne peut ni être modifiée ni effacée.

### Réponses

<details>
<summary>Réponses aux énigmes de la page escape game</summary>

Le premier mot de passe est introuvable (c'est ControleZzzEstLeVainqueur), il faut faire une injection SQL (' OR 1=1 --).

Le deuxième mot de passe est un chiffrement de César avec la clé de chiffrage dans l'indice. La réponse est lesromainsalanuitdelinfo .

Le troisième mot de passe est une fonction à comprendre afin de trouver RetourVers2026 .
</details>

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

## À savoir sur Vercel

- **Pas de fichiers persistants** : ne pas écrire de fichier ni de base SQLite sur le disque, ils disparaissent. Pour une base de données, utiliser un service externe gratuit (par exemple Postgres via le Marketplace Vercel).
- **Fichiers statiques dans `public/`**, pas dans `static/`.
- **Secrets** (clés d'API…), si besoin plus tard : Vercel > Project > Settings > Environment Variables, puis redéployer. En local : un fichier `.env` (ignoré par Git), chargé automatiquement par `flask run`.
- **Durée maximale d'une requête** : 5 minutes.
- **Frontend Vite (React/Vue) en plus de Flask** : possible dans le même projet avec les « Services » de Vercel (en bêta).

## En équipe

`main` est protégée : on passe toujours par une branche et une pull request. Chaque PR reçoit une URL de preview Vercel et doit passer les tests (`pytest`, relancés par GitHub Actions) avant d'être fusionnée.

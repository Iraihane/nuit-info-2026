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

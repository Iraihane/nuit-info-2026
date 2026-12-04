"""Point d'entrée Flask. Vercel détecte automatiquement `app` dans app.py."""
import json
import os
from pathlib import Path

from flask import Flask, jsonify, render_template, request
from chatbot.chatbot import repondre_detective

ON_VERCEL = bool(os.environ.get("VERCEL"))
DATA_DIR = Path(__file__).parent / "data"

app = Flask(
    __name__,
    static_folder=None if ON_VERCEL else "public",
    static_url_path="",
)

def lire_json(nom):
    """Lit un fichier de data/ zone ou objet, relu à chaque requête.

    Renvoie une liste vide si le fichier n'existe pas encore, pour que la page s'affiche quand même.
    """
    chemin = DATA_DIR / nom
    if not chemin.is_file():
        return []
    with open(chemin, encoding="utf-8") as f:
        return json.load(f)


@app.get("/")
def index():
    return render_template("index.html")

@app.post("/api/detective")
def api_detective():
    data = request.get_json() or {}
    resultat = repondre_detective(data)
    return jsonify(resultat)
  
@app.get("/api/zones")
def api_zones():
    """zones.json range les zones par id ({"europe": {...}}) ; la page attend une liste avec l'id dedans."""
    zones = lire_json("zones.json")
    if isinstance(zones, dict):
        zones = [{"id": id_zone, **zone} for id_zone, zone in zones.items()]
    return jsonify(zones)

@app.get("/api/objets")
def api_objets():
    return jsonify(lire_json("objets.json"))


@app.get("/api/health")
def health():
    return jsonify(
        status="ok",
        env=os.environ.get("VERCEL_ENV", "local"),
        commit=os.environ.get("VERCEL_GIT_COMMIT_SHA", "local")[:7],
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)

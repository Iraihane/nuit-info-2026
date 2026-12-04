"""Point d'entrée Flask. Vercel détecte automatiquement `app` dans app.py."""
import json
import os
from pathlib import Path
from flask import redirect, request, session, url_for
from escape import logique as escape_logique
from flask import Flask, jsonify, render_template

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

if not app.secret_key:
    app.secret_key = "cyber-escape-nuit-de-l-info"

escape_logique.assurer_bdd()


def _escape_resolues():
    return set(session.get("escape_resolues", []))


@app.route("/escape")
def escape_page():
    resolues = _escape_resolues()
    dernier = session.pop("escape_dernier", None)  # retour du formulaire sans JS
    return render_template(
        "escape/escape.html",
        resolues=resolues,
        toutes_resolues=len(resolues) == escape_logique.NB_ENIGMES,
        dernier=dernier,
        enigme2=escape_logique.preparer_enigme_2(),
        enigme3=escape_logique.preparer_enigme_3(),
    )


@app.route("/escape/verifier/<int:numero>", methods=["POST"])
def escape_verifier(numero):
    # Accepte le JSON envoyé par escape.js ET le formulaire classique (sans JS).
    if request.is_json:
        saisie = (request.get_json(silent=True) or {}).get("reponse", "")
    else:
        saisie = request.form.get("reponse", "")

    succes = escape_logique.verifier(numero, saisie)
    if succes is None:
        return jsonify({"erreur": "Énigme inconnue"}), 404

    resolues = _escape_resolues()
    if succes:
        resolues.add(numero)
        session["escape_resolues"] = sorted(resolues)

    if not request.is_json:
        session["escape_dernier"] = {"numero": numero, "succes": succes}
        return redirect(url_for("escape_page") + f"#enigme-{numero}")

    return jsonify({
        "succes": succes,
        "resolues": sorted(resolues),
        "toutes_resolues": len(resolues) == escape_logique.NB_ENIGMES,
    })


@app.route("/escape/recommencer", methods=["POST"])
def escape_recommencer():
    session.pop("escape_resolues", None)
    return redirect(url_for("escape_page"))


if __name__ == "__main__":
    app.run(debug=True, port=5000)

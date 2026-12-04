"""Point d'entrée Flask. Vercel détecte automatiquement `app` dans app.py."""
import os

from flask import Flask, jsonify, render_template, request
from chatbot.chatbot import repondre_detective

ON_VERCEL = bool(os.environ.get("VERCEL"))

app = Flask(
    __name__,
    static_folder=None if ON_VERCEL else "public",
    static_url_path="",
)


@app.get("/")
def index():
    return render_template("index.html")

@app.post("/api/detective")
def api_detective():
    data = request.get_json() or {}
    resultat = repondre_detective(data)
    return jsonify(resultat)

@app.get("/api/health")
def health():
    return jsonify(
        status="ok",
        env=os.environ.get("VERCEL_ENV", "local"),
        commit=os.environ.get("VERCEL_GIT_COMMIT_SHA", "local")[:7],
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)

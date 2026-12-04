"""Tests de base lancés sur chaque pull request.

Ils vérifient que l'appli démarre, que toutes les pages répondent sans erreur 500
et que tous les templates sont valides. Personne n'a besoin d'écrire de test
pour en profiter : une nouvelle route ou un nouveau template est testé automatiquement.
"""
import pytest

from app import app


@pytest.fixture
def client():
    return app.test_client()


def test_accueil(client):
    assert client.get("/").status_code == 200


def test_accueil_complete(client):
    """L'accueil doit hériter de base.html (sinon plus de CSS) et contenir la bulle du détective."""
    html = client.get("/").get_data(as_text=True)
    assert "/css/style.css" in html, "index.html doit commencer par {% extends \"base.html\" %}"
    assert 'id="chat-toggle"' in html, "la chatbox doit être incluse dans index.html"


def test_api_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.get_json()["status"] == "ok"


def test_aucune_page_ne_plante(client):
    for rule in app.url_map.iter_rules():
        if "GET" in rule.methods and not rule.arguments:
            r = client.get(rule.rule)
            assert r.status_code < 500, f"{rule.rule} renvoie une erreur {r.status_code}"


def test_templates_valides():
    for name in app.jinja_env.list_templates():
        app.jinja_env.get_template(name)


def test_pas_de_url_for_static():
    """Sur Vercel, Flask n'a pas de dossier statique : url_for('static') y fait planter la page (erreur 500).
    Les fichiers de public/ s'écrivent en chemin absolu, par exemple /css/style.css."""
    for name in app.jinja_env.list_templates():
        source = app.jinja_env.loader.get_source(app.jinja_env, name)[0]
        assert "url_for('static'" not in source and 'url_for("static"' not in source, (
            f"{name} utilise url_for('static') : remplace-le par un chemin absolu"
        )

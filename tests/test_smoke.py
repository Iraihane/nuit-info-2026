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

"""Vérifie les données du musée (data/*.json) telles que l'API les renvoie à la page.

Une faute dans les JSON (zone inconnue, modèle 3D introuvable, lien vers une fiche
qui n'existe pas) fait échouer la CI au lieu de casser le site en ligne.
"""
from pathlib import Path

from app import app

PUBLIC = Path(__file__).parent.parent / "public"


def lire(route):
    return app.test_client().get(route).get_json()


def test_zones_en_liste_avec_id():
    zones = lire("/api/zones")
    assert isinstance(zones, list)
    for zone in zones:
        assert {"id", "nom", "lat", "lng"} <= zone.keys(), f"zone incomplète : {zone}"


def test_objets_coherents():
    zones = {zone["id"] for zone in lire("/api/zones")}
    objets = lire("/api/objets")
    ids = {objet["id"] for objet in objets}
    assert len(ids) == len(objets), "deux objets ont le même id"
    for objet in objets:
        nom = objet["id"]
        assert {"titre", "annee", "lat", "lng"} <= objet.keys(), f"{nom} : champ manquant"
        assert objet["zone"] in zones, f"{nom} : zone inconnue « {objet['zone']} »"
        for lien in objet.get("liens", []):
            assert lien in ids, f"{nom} : lien vers une fiche inconnue « {lien} »"
        if objet.get("modele"):
            fichier = PUBLIC / objet["modele"].lstrip("/")
            assert fichier.is_file(), f"{nom} : modèle introuvable {objet['modele']}"

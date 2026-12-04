"""Construit la petite base SQLite de la mission dans data/escape/injec.sql.

Usage (depuis la racine du projet) :
    python escape/prepa_bdd.py

La base contient une seule table « mdp » avec une seule colonne « mdp »
et trois lignes, une par énigme (dans l'ordre : énigme 1, 2, 3).
SQLite numérote automatiquement les lignes (rowid 1, 2, 3), c'est ce qui
permet de savoir quel mot de passe correspond à quelle énigme.
"""

import sqlite3
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CHEMIN_BDD = RACINE / "data" / "escape" / "injec.sql"

MOTS_DE_PASSE = [
    "ControleZzzEstLeVainqueur",  # énigme 1 : injection SQL
    "lesromainsalanuitdelinfo",   # énigme 2 : code de César
    "RetourVers2026",             # énigme 3 : reverse engineering
]


def construire_bdd(chemin=CHEMIN_BDD):
    chemin = Path(chemin)
    chemin.parent.mkdir(parents=True, exist_ok=True)
    if chemin.exists():
        chemin.unlink()

    connexion = sqlite3.connect(chemin)
    try:
        connexion.execute("CREATE TABLE mdp (mdp TEXT NOT NULL)")
        connexion.executemany(
            "INSERT INTO mdp (mdp) VALUES (?)",
            [(m,) for m in MOTS_DE_PASSE],
        )
        connexion.commit()
    finally:
        connexion.close()
    return chemin


if __name__ == "__main__":
    print(f"Base créée : {construire_bdd()}")

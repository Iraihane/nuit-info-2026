"""Logique des trois énigmes du Cyber Escape Challenge."""

import random
import sqlite3
import string

from escape.prepa_bdd import CHEMIN_BDD, MOTS_DE_PASSE, construire_bdd

NB_ENIGMES = 3
REPONSE_CESAR = "lesromainsalanuitdelinfo"

_bdd_verifiee = False


# ---------------------------------------------------------------------------
# Base de données
# ---------------------------------------------------------------------------

def _bdd_correcte():
    """Vrai si injec.sql est une base SQLite avec la table mdp et les 3 bons mots de passe."""
    if not CHEMIN_BDD.exists():
        return False
    try:
        connexion = sqlite3.connect(f"file:{CHEMIN_BDD}?mode=ro", uri=True)
        try:
            lignes = connexion.execute("SELECT mdp FROM mdp ORDER BY rowid").fetchall()
        finally:
            connexion.close()
    except sqlite3.Error:
        return False
    return [l[0] for l in lignes] == MOTS_DE_PASSE


def assurer_bdd():
    """(Re)construit la base si elle manque, est cassée ou contient d'autres mots de passe."""
    global _bdd_verifiee
    if not _bdd_verifiee:
        if not _bdd_correcte():
            construire_bdd()
        _bdd_verifiee = True


def _connexion_lecture_seule():
    """Ouvre la base en LECTURE SEULE.

    L'énigme 1 est volontairement vulnérable à l'injection SQL : la base est
    ouverte en mode « ro » pour qu'un joueur ne puisse rien modifier ni supprimer.
    """
    assurer_bdd()
    return sqlite3.connect(f"file:{CHEMIN_BDD}?mode=ro", uri=True)


def mot_de_passe(numero):
    """Mot de passe de l'énigme `numero` (requête paramétrée, sûre)."""
    connexion = _connexion_lecture_seule()
    try:
        ligne = connexion.execute(
            "SELECT mdp FROM mdp WHERE rowid = ?", (numero,)
        ).fetchone()
    finally:
        connexion.close()
    return ligne[0] if ligne else ""


# ---------------------------------------------------------------------------
# Énigme 1 : la serrure qu'on crochète (injection SQL)
# ---------------------------------------------------------------------------

def verifier_enigme_1(saisie):
    """VOLONTAIREMENT VULNÉRABLE : la saisie est collée telle quelle dans la requête.

    Passent :  ControleZzzEstLeVainqueur   ' OR '1'='1   ' OR 1=1 --
    sqlite3.execute() refuse plusieurs instructions d'un coup et la base est en
    lecture seule : pas de « ; DROP TABLE » possible.
    """
    requete = f"SELECT mdp FROM mdp WHERE rowid = 1 AND mdp = '{saisie}'"
    connexion = _connexion_lecture_seule()
    try:
        return len(connexion.execute(requete).fetchall()) > 0
    except sqlite3.Error:
        return False  # injection mal formée : simple échec
    finally:
        connexion.close()


# ---------------------------------------------------------------------------
# Énigme 2 : le code de César
# ---------------------------------------------------------------------------

def chiffrer_cesar(texte, decalage):
    resultat = []
    for lettre in texte:
        if lettre in string.ascii_lowercase:
            resultat.append(chr((ord(lettre) - ord("a") + decalage) % 26 + ord("a")))
        elif lettre in string.ascii_uppercase:
            resultat.append(chr((ord(lettre) - ord("A") + decalage) % 26 + ord("A")))
        else:
            resultat.append(lettre)
    return "".join(resultat)


def preparer_enigme_2():
    """Tire un décalage au hasard (1 à 25).

    - message : la réponse chiffrée en avançant de `decalage` lettres ;
    - tours   : le X de l'indice = de combien de lettres AVANCER pour retrouver
                la réponse (26 - decalage : « une lettre avant » = « 25 devant »).
    """
    decalage = random.randint(1, 25)
    return {"message": chiffrer_cesar(REPONSE_CESAR, decalage), "tours": 26 - decalage}


def _normaliser(texte):
    """Minuscules, sans accents, espaces ni ponctuation."""
    texte = texte.lower().translate(str.maketrans("àâäéèêëîïôöùûüç", "aaaeeeeiioouuuc"))
    return "".join(c for c in texte if c in string.ascii_lowercase)


def verifier_enigme_2(saisie):
    return _normaliser(saisie) == _normaliser(mot_de_passe(2))


# ---------------------------------------------------------------------------
# Énigme 3 : le firmware décompilé (reverse engineering)
# ---------------------------------------------------------------------------

def preparer_enigme_3():
    """Le « code décompilé » affiché contient le mot de passe écrit à l'envers."""
    return {"cle_inversee": mot_de_passe(3)[::-1]}


def verifier_enigme_3(saisie):
    return saisie.strip() == mot_de_passe(3)


VERIFICATEURS = {1: verifier_enigme_1, 2: verifier_enigme_2, 3: verifier_enigme_3}


def verifier(numero, saisie):
    """Renvoie True/False, ou None si l'énigme n'existe pas."""
    verificateur = VERIFICATEURS.get(numero)
    if verificateur is None:
        return None
    return verificateur(str(saisie or "")[:200])
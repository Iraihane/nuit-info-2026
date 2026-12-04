"""Retire le socle (disque bleu + base grise) et la tige « support » des maquettes 3D.

Les maquettes sont générées avec Blender par outils/modeles/build.py (branche
objets/test-modeles), qui pose chaque objet sur un socle commun. Ce script l'enlève
directement dans les .glb, sans Blender : il retire ces nœuds de la scène.
Le relancer sur un modèle déjà traité ne change rien.

    python outils/retirer_socles.py
"""
import json
import struct
from pathlib import Path

DOSSIER = Path(__file__).resolve().parents[1] / "public" / "models"
PIECES_DU_SOCLE = {"socle_base", "socle_plateau"}


def a_retirer(noeud, noeuds):
    """Le socle est le groupe qui contient exactement socle_base et socle_plateau."""
    enfants = {noeuds[i].get("name") for i in noeud.get("children", [])}
    return enfants == PIECES_DU_SOCLE or noeud.get("name") == "support"


def traiter(chemin):
    """Retire les nœuds du socle d'un .glb et renvoie leur nombre (0 = rien à faire)."""
    donnees = chemin.read_bytes()
    if donnees[:4] != b"glTF":
        raise ValueError(f"{chemin.name} n'est pas un fichier .glb")
    taille_json = struct.unpack_from("<I", donnees, 12)[0]
    gltf = json.loads(donnees[20:20 + taille_json])
    binaire = donnees[20 + taille_json:]  # morceau des géométries, gardé tel quel

    retires = 0
    for scene in gltf["scenes"]:
        garder = [i for i in scene["nodes"] if not a_retirer(gltf["nodes"][i], gltf["nodes"])]
        retires += len(scene["nodes"]) - len(garder)
        scene["nodes"] = garder
    if not retires:
        return 0

    texte = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    texte += b" " * (-len(texte) % 4)  # le format GLB aligne chaque morceau sur 4 octets
    entete_json = struct.pack("<I4s", len(texte), b"JSON")
    total = 12 + len(entete_json) + len(texte) + len(binaire)
    chemin.write_bytes(struct.pack("<4sII", b"glTF", 2, total) + entete_json + texte + binaire)
    return retires


if __name__ == "__main__":
    for chemin in sorted(DOSSIER.glob("*.glb")):
        nombre = traiter(chemin)
        print(f"{chemin.name} : {nombre} nœud(s) retiré(s)" if nombre else f"{chemin.name} : déjà sans socle")

"""Génère public/data/voyage.json : le trajet fixe entre les objets du musée, dans l'ordre chronologique.

À lancer une seule fois (ou après modification de data/objets.json) :

    python outils/generer_voyage.py chemin/vers/ne_50m_land.geojson [annee|geo]

Ordre des étapes :
- annee (défaut) : chronologique, de 2006 à 2046 (beaucoup d'avions : on saute d'un continent à l'autre) ;
- geo : tournée géographique (voisin le plus proche + 2-opt), départ au plus ancien objet.

Le fichier de contours des terres vient de Natural Earth (domaine public) :
https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_land.geojson

Pour chaque étape A -> B (arc de grand cercle), deux moyens seulement :
- avion si l'étape dépasse SEUIL_AVION km ou passe au-dessus de la mer ;
- voiture sinon (trajet entièrement terrestre). On échantillonne le trajet tous les PAS_KM km
  et on classe chaque point terre/mer pour le savoir.
Le site ne fait aucun calcul : il rejoue simplement ce fichier.
"""
import json
import math
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
RAYON_TERRE = 6371.0
SEUIL_AVION = 3000  # km
PAS_KM = 20  # échantillonnage terre/mer
MIN_TRONCON_KM = 40  # tronçon plus court -> fusionné avec ses voisins (rivière, côte…)
POINTS_MAX = 40  # points gardés par tronçon dans le JSON


# --- Géométrie sphérique -------------------------------------------------------------
def distance_km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * RAYON_TERRE * math.asin(math.sqrt(h))


def vers_xyz(p):
    la, lo = map(math.radians, p)
    return (math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))


def vers_latlng(v):
    x, y, z = v
    return (math.degrees(math.atan2(z, math.hypot(x, y))), math.degrees(math.atan2(y, x)))


def interpoler(a, b, t):
    """Point à la fraction t du grand cercle a -> b."""
    va, vb = vers_xyz(a), vers_xyz(b)
    d = math.acos(max(-1.0, min(1.0, sum(i * j for i, j in zip(va, vb)))))
    if d < 1e-9:
        return a
    s = math.sin(d)
    k1, k2 = math.sin((1 - t) * d) / s, math.sin(t * d) / s
    return vers_latlng(tuple(k1 * i + k2 * j for i, j in zip(va, vb)))


# --- Terre ou mer ----------------------------------------------------------------------
def charger_terres(chemin):
    anneaux = []
    for f in json.loads(Path(chemin).read_text(encoding="utf-8"))["features"]:
        g = f["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            for anneau in poly:  # contour extérieur + trous (lacs)
                xs = [p[0] for p in anneau]
                ys = [p[1] for p in anneau]
                anneaux.append((anneau, min(xs), max(xs), min(ys), max(ys)))
    return anneaux


def sur_terre(p, anneaux):
    lat, lng = p
    dedans = False
    for anneau, x0, x1, y0, y1 in anneaux:
        if not (x0 <= lng <= x1 and y0 <= lat <= y1):
            continue
        j = len(anneau) - 1
        for i in range(len(anneau)):
            xi, yi = anneau[i]
            xj, yj = anneau[j]
            if (yi > lat) != (yj > lat) and lng < (xj - xi) * (lat - yi) / (yj - yi) + xi:
                dedans = not dedans
            j = i
    return dedans


# --- Découpage d'une étape ------------------------------------------------------------
def alleger(points):
    if len(points) <= POINTS_MAX:
        return points
    pas = (len(points) - 1) / (POINTS_MAX - 1)
    return [points[round(i * pas)] for i in range(POINTS_MAX)]


def arrondir(points):
    return [[round(la, 3), round(lo, 3)] for la, lo in points]


def decouper(a, b, anneaux):
    total = distance_km(a, b)
    if total > SEUIL_AVION:
        n = max(2, int(total // 100))
        pts = [interpoler(a, b, i / n) for i in range(n + 1)]
        return [{"mode": "avion", "km": round(total), "points": arrondir(alleger(pts))}]

    n = max(2, math.ceil(total / PAS_KM))
    pts = [interpoler(a, b, i / n) for i in range(n + 1)]
    terre = [sur_terre(p, anneaux) for p in pts]
    terre[0] = terre[-1] = True  # les musées sont à terre (point parfois sur la côte)

    # Regroupe les points consécutifs de même nature : [nature, debut, fin]
    blocs = []
    for i, t in enumerate(terre):
        if blocs and blocs[-1][0] == t:
            blocs[-1][2] = i
        else:
            blocs.append([t, i, i])
    # Fusionne les blocs trop courts (petite rivière, île minuscule, côte imprécise)
    km_par_pas = total / n
    change = True
    while change and len(blocs) > 1:
        change = False
        for k, (t, d, f) in enumerate(blocs):
            if (f - d + 1) * km_par_pas < MIN_TRONCON_KM and 0 < k < len(blocs) - 1:
                blocs[k - 1][2] = blocs[k + 1][2]
                del blocs[k:k + 2]
                change = True
                break

    mode = "voiture" if all(t for t, _, _ in blocs) else "avion"  # un bout de mer -> avion
    return [{"mode": mode, "km": round(total), "points": arrondir(alleger(pts))}]


# Easter eggs, pas sur le trajet : l'heure zéro d'Unix (1970) et le musée lui-même (2047).
HORS_VOYAGE = {"heure-zero", "musee"}


def tournee_geo(objets):
    """Tournée courte : voisin le plus proche puis améliorations 2-opt."""
    pos = {o["id"]: (o["lat"], o["lng"]) for o in objets}
    d = lambda a, b: distance_km(pos[a], pos[b])
    tour = [objets[0]["id"]]
    reste = set(pos) - {tour[0]}
    while reste:
        suivant = min(reste, key=lambda r: d(tour[-1], r))
        tour.append(suivant)
        reste.remove(suivant)
    ameliore = True
    while ameliore:
        ameliore = False
        for i in range(1, len(tour) - 2):
            for j in range(i + 1, len(tour) - 1):
                avant = d(tour[i - 1], tour[i]) + d(tour[j], tour[j + 1])
                apres = d(tour[i - 1], tour[j]) + d(tour[i], tour[j + 1])
                if apres < avant - 1e-6:
                    tour[i:j + 1] = reversed(tour[i:j + 1])
                    ameliore = True
    par_id = {o["id"]: o for o in objets}
    return [par_id[i] for i in tour]


def main():
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] not in ("annee", "geo")):
        sys.exit(__doc__)
    mode_ordre = sys.argv[2] if len(sys.argv) == 3 else "annee"
    anneaux = charger_terres(sys.argv[1])
    objets = json.loads((RACINE / "data" / "objets.json").read_text(encoding="utf-8"))
    objets = [o for o in objets if o["id"] not in HORS_VOYAGE]
    ordre = sorted(objets, key=lambda o: o["annee"])  # tri stable : ordre du fichier à année égale
    if mode_ordre == "geo":
        ordre = tournee_geo(ordre)

    etapes = []
    for a, b in zip(ordre, ordre[1:]):
        pa, pb = (a["lat"], a["lng"]), (b["lat"], b["lng"])
        etapes.append({
            "de": a["id"],
            "vers": b["id"],
            "km": round(distance_km(pa, pb)),
            "troncons": decouper(pa, pb, anneaux),
        })

    sortie = {
        "description": f"Trajet fixe entre les objets du musée (ordre : {mode_ordre}). Généré par outils/generer_voyage.py.",
        "ordre": [o["id"] for o in ordre],
        "etapes": etapes,
    }
    (RACINE / "public" / "data").mkdir(exist_ok=True)
    (RACINE / "public" / "data" / "voyage.json").write_text(json.dumps(sortie, ensure_ascii=False, indent=1), encoding="utf-8")

    for i, e in enumerate(etapes, 1):
        modes = " > ".join(f'{t["mode"]} {t["km"]}km' for t in e["troncons"])
        print(f'{i:2}. {e["de"]} -> {e["vers"]} ({e["km"]} km) : {modes}')


if __name__ == "__main__":
    main()

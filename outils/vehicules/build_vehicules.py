"""Génère les 2 véhicules 3D du voyage (avion, voiture) en .glb, avec Blender.

    blender --background --python outils/vehicules/build_vehicules.py

Même principe que les maquettes du musée : formes construites par script (aucun modèle
téléchargé), pièces nommées, couleurs unies sans texture, matériaux nommés
« couleur|m<métal>|r<rugosité>|a<alpha>|e<émission> ».
Repère Blender : nez vers -Y, toit vers +Z, longueur ~1 (après export glTF : nez vers +Z, toit vers +Y).
Sortie : public/models/vehicules/{avion,voiture}.glb
"""
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

SORTIE = Path(__file__).resolve().parents[2] / "public" / "models" / "vehicules"

COULEURS = {
    "blanc": (0.92, 0.93, 0.95), "bleu": (0.06, 0.22, 0.62), "gris": (0.62, 0.64, 0.67),
    "noir": (0.02, 0.02, 0.025), "acier": (0.72, 0.74, 0.77), "rouge": (0.72, 0.06, 0.06),
    "vert": (0.08, 0.42, 0.2), "orange": (0.9, 0.42, 0.06), "jaune": (0.95, 0.78, 0.1),
    "vitre": (0.04, 0.07, 0.11), "phare": (1.0, 0.96, 0.82), "feu": (0.95, 0.05, 0.05),
    "anthracite": (0.14, 0.15, 0.17), "marine": (0.05, 0.09, 0.2), "ciel": (0.35, 0.6, 0.95),
}
_materiaux = {}


def materiau(nom, m=0.0, r=0.5, e=0.0):
    cle = f"{nom}|m{m}|r{r}|a1.0|e{e}"
    if cle not in _materiaux:
        mt = bpy.data.materials.new(cle)
        mt.use_nodes = True
        bsdf = mt.node_tree.nodes["Principled BSDF"]
        couleur = (*COULEURS[nom], 1.0)
        bsdf.inputs["Base Color"].default_value = couleur
        bsdf.inputs["Metallic"].default_value = m
        bsdf.inputs["Roughness"].default_value = r
        if e:
            bsdf.inputs["Emission Color"].default_value = couleur
            bsdf.inputs["Emission Strength"].default_value = e
        _materiaux[cle] = mt
    return _materiaux[cle]


# --- Construction --------------------------------------------------------------------------
def creer_objet(nom, bm, mat, lisse=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nom)
    bm.to_mesh(me)
    bm.free()
    if lisse:
        for p in me.polygons:
            p.use_smooth = True
        if hasattr(me, "set_sharp_from_angle"):
            me.set_sharp_from_angle(angle=math.radians(35))
    ob = bpy.data.objects.new(nom, me)
    ob.data.materials.append(mat)
    bpy.context.collection.objects.link(ob)
    return ob


def loft(nom, sections, mat, lisse=True):
    """Surface passant par des anneaux successifs : sections = [(y, [(x, z), ...]), ...]."""
    bm = bmesh.new()
    anneaux = [[bm.verts.new((x, y, z)) for x, z in pts] for y, pts in sections]
    n = len(anneaux[0])
    for a, b in zip(anneaux, anneaux[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(anneaux[0][::-1])
    bm.faces.new(anneaux[-1])
    return creer_objet(nom, bm, mat, lisse)


def superellipse(rx, rz, cz=0.0, p=2.0, n=28, zmin=None, zmax=None):
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        c, s = math.cos(t), math.sin(t)
        x = rx * math.copysign(abs(c) ** (2 / p), c)
        z = cz + rz * math.copysign(abs(s) ** (2 / p), s)
        if zmin is not None:
            z = max(z, zmin)
        if zmax is not None:
            z = min(z, zmax)
        pts.append((x, z))
    return pts


def ajouter_boite(bm, taille, centre):
    res = bmesh.ops.create_cube(bm, size=1.0)
    for v in res["verts"]:
        v.co = Vector((v.co.x * taille[0] + centre[0], v.co.y * taille[1] + centre[1], v.co.z * taille[2] + centre[2]))
    return res["verts"]


def boites(nom, liste, mat, biseau=0.0):
    """Plusieurs boîtes dans un seul objet : liste de (taille, centre)."""
    bm = bmesh.new()
    for taille, centre in liste:
        ajouter_boite(bm, taille, centre)
    if biseau:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=biseau, segments=2, affect="EDGES", profile=0.5)
    return creer_objet(nom, bm, mat, lisse=bool(biseau))


def cylindres(nom, liste, mat, segments=24):
    """Cylindres : liste de (rayon, longueur, centre, axe 'X'|'Y'|'Z')."""
    bm = bmesh.new()
    for rayon, longueur, centre, axe in liste:
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=rayon, radius2=rayon, depth=longueur)
        if axe != "Z":
            rot = Matrix.Rotation(math.pi / 2, 3, "Y" if axe == "X" else "X")
            bmesh.ops.rotate(bm, verts=res["verts"], cent=(0, 0, 0), matrix=rot)
        bmesh.ops.translate(bm, verts=res["verts"], vec=centre)
    return creer_objet(nom, bm, mat)


def plaque(nom, contour, epaisseur, mat, plan="XY", decalage=0.0, rotation=None):
    """Plaque à partir d'un contour 2D, extrudée perpendiculairement au plan (ailes, dérive…)."""
    bm = bmesh.new()

    def point(u, v, w):
        return (u, v, w) if plan == "XY" else (w, u, v)  # "YZ" : contour (y, z), épaisseur en x

    bas = [bm.verts.new(point(u, v, decalage - epaisseur / 2)) for u, v in contour]
    haut = [bm.verts.new(point(u, v, decalage + epaisseur / 2)) for u, v in contour]
    bm.faces.new(bas[::-1])
    bm.faces.new(haut)
    n = len(contour)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bas[i], bas[j], haut[j], haut[i]))
    if rotation:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=rotation[0], matrix=rotation[1])
    return creer_objet(nom, bm, mat, lisse=False)


def ellipsoide(nom, rayons, centre, mat, inclinaison=0.0):
    bm = bmesh.new()
    res = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=1.0)
    for v in res["verts"]:
        v.co = Vector((v.co.x * rayons[0], v.co.y * rayons[1], v.co.z * rayons[2]))
    if inclinaison:
        bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(inclinaison, 3, "X"))
    bmesh.ops.translate(bm, verts=bm.verts, vec=centre)
    return creer_objet(nom, bm, mat)


def lisser(t):
    return t * t * (3 - 2 * t)


# --- Avion de ligne -----------------------------------------------------------------------------
def avion():
    R = 0.058
    sections = []
    for k in range(41):
        y = -0.5 + k / 40
        cz = 0.0
        if y < -0.36:  # nez arrondi
            s = (y + 0.5) / 0.14
            r = R * math.sqrt(max(0.0004, 1 - (1 - s) ** 2))
            cz = -0.012 * (1 - s)
        elif y > 0.22:  # queue relevée et effilée
            s = (y - 0.22) / 0.28
            r = R * (1 - 0.8 * lisser(s))
            cz = 0.034 * lisser(s)
        else:
            r = R
        sections.append((y, superellipse(r, r * 1.04, cz, n=24)))
    loft("fuselage", sections, materiau("blanc", r=0.35))

    # Pare-brise et hublots
    ellipsoide("pare_brise", (0.044, 0.035, 0.016), (0, -0.425, 0.03), materiau("vitre", r=0.15), inclinaison=-0.35)
    hublots = []
    for i in range(22):
        y = -0.33 + i * 0.026
        for x in (-R - 0.0004, R + 0.0004):
            hublots.append(((0.003, 0.012, 0.009), (x, y, 0.018)))
    boites("hublots", hublots, materiau("vitre", r=0.15))
    boites("bande", [((2 * R + 0.002, 0.62, 0.006), (0, -0.04, -0.002))], materiau("bleu", r=0.4))

    # Ailes en flèche avec dièdre
    for cote, nom in ((1, "aile_droite"), (-1, "aile_gauche")):
        contour = [(0.03, -0.09), (0.5, 0.11), (0.5, 0.165), (0.03, 0.09)]
        contour = [(cote * x, y) for x, y in contour]
        if cote < 0:
            contour = contour[::-1]
        rot = Matrix.Rotation(-cote * math.radians(5), 3, "Y")  # dièdre : bouts d'aile relevés
        plaque(nom, contour, 0.012, materiau("gris", r=0.45), decalage=-0.03, rotation=((0, 0, -0.03), rot))
        bout = 0.5 * math.cos(math.radians(5))
        plaque(f"winglet_{nom[5:]}", [(0.09, 0.0), (0.16, 0.0), (0.17, 0.05), (0.14, 0.05)], 0.006,
               materiau("bleu", r=0.4), plan="YZ", decalage=cote * bout).location = (0, 0, -0.03 + bout * math.tan(math.radians(5)) - 0.002)

        # Réacteur + mât
        x = cote * 0.17
        z = -0.03 + 0.17 * math.tan(math.radians(5)) - 0.04
        cylindres(f"reacteur_{nom[5:]}", [(0.027, 0.13, (x, -0.03, z), "Y")], materiau("acier", m=0.6, r=0.3))
        cylindres(f"entree_{nom[5:]}", [(0.021, 0.004, (x, -0.0965, z), "Y")], materiau("anthracite", r=0.6))
        boites(f"mat_{nom[5:]}", [((0.008, 0.08, 0.03), (x, -0.01, z + 0.025))], materiau("gris", r=0.45))

    # Empennage
    for cote in (1, -1):
        contour = [(0.01, 0.36), (0.17, 0.45), (0.17, 0.485), (0.01, 0.46)]
        contour = [(cote * x, y) for x, y in contour]
        if cote < 0:
            contour = contour[::-1]
        plaque(f"stabilisateur_{'droit' if cote > 0 else 'gauche'}", contour, 0.008, materiau("gris", r=0.45), decalage=0.03)
    plaque("derive", [(0.3, 0.04), (0.47, 0.04), (0.49, 0.2), (0.42, 0.2)], 0.01, materiau("bleu", r=0.4), plan="YZ")


# --- Voiture -------------------------------------------------------------------------------
def voiture():
    def haut_caisse(y):
        pts = [(-0.5, 0.17), (-0.46, 0.22), (-0.3, 0.245), (0.35, 0.26), (0.47, 0.25), (0.5, 0.2)]
        for (y0, z0), (y1, z1) in zip(pts, pts[1:]):
            if y0 <= y <= y1:
                return z0 + (z1 - z0) * lisser((y - y0) / (y1 - y0))
        return pts[-1][1]

    sections = []
    for k in range(37):
        y = -0.5 + k / 36
        bout = min(y + 0.5, 0.5 - y)
        w = 0.215 * (0.86 + 0.14 * lisser(min(1.0, bout / 0.12)))
        bas, haut = 0.07, haut_caisse(y)
        sections.append((y, superellipse(w, (haut - bas) / 2, (haut + bas) / 2, p=4.0, n=28)))
    loft("carrosserie", sections, materiau("rouge", m=0.3, r=0.25))

    # Habitacle : vitres à flancs inclinés (section trapézoïdale), pare-brise et lunette couchés
    CEINTURE, TOIT = 0.245, 0.37

    def trapeze(haut, bas_larg=0.185, haut_larg=0.15):
        return [(-bas_larg, CEINTURE - 0.01), (bas_larg, CEINTURE - 0.01), (haut_larg, haut), (-haut_larg, haut)]

    profil = ((-0.25, CEINTURE + 0.004), (-0.07, TOIT), (0.17, TOIT), (0.33, CEINTURE + 0.008))
    loft("vitres", [(y, trapeze(z)) for y, z in profil], materiau("vitre", r=0.1), lisse=False)

    # Toit posé exactement sur le haut de l'habitacle, montants (pieds) couleur carrosserie
    rouge = materiau("rouge", m=0.3, r=0.25)
    toit = [(y, [(-0.152, TOIT - 0.002), (0.152, TOIT - 0.002), (0.148, TOIT + 0.008), (-0.148, TOIT + 0.008)])
            for y in (-0.075, 0.175)]
    loft("toit", toit, rouge, lisse=False)
    # Flanc de l'habitacle : de x=0.185 (ceinture) à x=0.15 (toit) -> incliné vers l'intérieur
    bas_z, inclinaison = CEINTURE - 0.01, math.atan2(0.185 - 0.15, TOIT - (CEINTURE - 0.01))
    for cote in (-1, 1):
        cg = "g" if cote < 0 else "d"
        # Pied milieu : posé sur le flanc incliné
        ob = boites(f"pied_milieu_{cg}", [((0.008, 0.024, TOIT - bas_z), (0, 0, 0))], rouge)
        ob.location = (cote * (0.185 + 0.15) / 2 + cote * 0.004, 0.05, (TOIT + bas_z) / 2)
        ob.rotation_euler = (0, -cote * inclinaison, 0)  # le haut penche vers l'intérieur, comme le flanc
        # Pieds avant et arrière : sur l'arête entre pare-brise (ou lunette) et vitre latérale
        for (y0, z0), (y1, z1), nom in ((profil[0], profil[1], "av"), (profil[2], profil[3], "ar")):
            long = math.hypot(y1 - y0, z1 - z0)
            ob = boites(f"pied_{nom}_{cg}", [((0.014, long, 0.014), (0, 0, 0))], rouge)
            ob.location = (cote * 0.15, (y0 + y1) / 2, (z0 + z1) / 2)
            ob.rotation_euler = (math.atan2(z1 - z0, y1 - y0), 0, 0)

    # Roues : pneus + jantes
    roues = [(0.075, 0.06, (x, y, 0.075), "X") for x in (-0.2, 0.2) for y in (-0.31, 0.3)]
    cylindres("pneus", roues, materiau("noir", r=0.85))
    jantes = [(0.045, 0.064, (x, y, 0.075), "X") for x in (-0.2, 0.2) for y in (-0.31, 0.3)]
    cylindres("jantes", jantes, materiau("acier", m=0.8, r=0.25))

    boites("phares", [((0.06, 0.012, 0.022), (x, -0.497, 0.185)) for x in (-0.14, 0.14)], materiau("phare", e=3.0))
    boites("feux", [((0.07, 0.012, 0.02), (x, 0.497, 0.21)) for x in (-0.14, 0.14)], materiau("feu", e=2.0))
    boites("calandre", [((0.16, 0.008, 0.03), (0, -0.499, 0.14))], materiau("anthracite", r=0.6))
    boites("retros", [((0.035, 0.018, 0.022), (x, -0.2, CEINTURE + 0.018)) for x in (-0.2, 0.2)], rouge, biseau=0.004)


# --- Export --------------------------------------------------------------------------------------
def exporter(nom, construire):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materiaux.clear()
    construire()
    SORTIE.mkdir(parents=True, exist_ok=True)
    chemin = SORTIE / f"{nom}.glb"
    bpy.ops.export_scene.gltf(filepath=str(chemin), export_format="GLB", export_yup=True, export_apply=True)
    print(f"OK {chemin.name} : {len(bpy.data.objects)} pièces, {chemin.stat().st_size // 1024} Ko")


for nom, fonction in (("avion", avion), ("voiture", voiture)):
    exporter(nom, fonction)

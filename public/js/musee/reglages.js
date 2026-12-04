// Réglages du musée : tailles, vitesses, seuils de zoom et adresses.

export const TAILLE_TERRE_DEPART = 0.85;
export const SEUIL_OBJETS = 1.1;
export const SEUIL_TUILES = 1; // en dessous, tuiles NASA du niveau 4 et plus, au moins aussi nettes que l'image NASA
export const ALTITUDE_MIN = 0.1; // zoom max : au-delà, les tuiles NASA deviennent floues
export const ALTITUDE_SALLE = 0.8;
export const ALTITUDE_OBJET = 0.4;
export const VITESSE_ROTATION = -0.3;
export const COLLECTION = [2006, 2046]; // les salles exposent la collection permanente
export const MARGE_DEZOOM = 1.3; // on peut reculer un peu au-delà de la vue d'ensemble (la Terre tourne plus vite au glisser)
export const TAILLE_TERRE_ACCUEIL = 0.8; // sur l'accueil, la Terre est petite, entre le titre et le bouton
export const VITESSE_ACCUEIL = VITESSE_ROTATION * 5; // même sens de rotation, plus vite
export const NIVEAU_PRECHARGE = 4; // niveau affiché sous SEUIL_TUILES : ses 256 tuiles sont téléchargées pendant l'accueil

export const URL_ZONES = "/api/zones";
export const URL_OBJETS = "/api/objets";

// Point Nemo (Pacifique Sud), le point de l'océan le plus éloigné de toute terre : son pin lance le Cyber Escape.
export const POINT_NEMO = { lat: -48.8767, lng: -123.3933, lien: "/escape" };

const CDN = "https://cdn.jsdelivr.net/npm";
export const GLOBE_GL = `${CDN}/globe.gl@2.46.2/dist/globe.gl.min.js`;
export const MODEL_VIEWER = `${CDN}/@google/model-viewer@4.4.0/dist/model-viewer.min.js`;
export const IMAGES = `${CDN}/three-globe@2.45.7/example/img`; // images NASA (domaine public)
export const TUILES = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8";
export const NIVEAU_MAX_TUILES = 8;

export const mouvementReduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const grandEcran = window.matchMedia("(min-width: 48rem)"); // même seuil que style.css
export const DUREE = mouvementReduit ? 0 : 1500;
export const DUREE_ENTREE = mouvementReduit ? 0 : 2800;

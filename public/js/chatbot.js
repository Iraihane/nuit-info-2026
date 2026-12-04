let historique = [];
let score = 50;
let tour = 1;
let termine = false;

let aColle = false;
let debutFrappe = null;

const MESSAGE_ACCUEIL = "Halte là ! Avant d'aller plus loin, prouve-moi que tu es humain. Qui es-tu ?";

const btnToggle = document.getElementById("chat-toggle");
const btnClose = document.getElementById("chat-close");
const btnRestart = document.getElementById("chat-restart");
const fenetre = document.getElementById("chat-window");
const zoneMessages = document.getElementById("chat-messages");
const formulaire = document.getElementById("chat-form");
const champTexte = document.getElementById("chat-input");
const btnEnvoyer = document.getElementById("chat-send");
const statut = document.getElementById("chat-status");

// Ouvrir : on met le curseur dans le champ (ou sur « Nouvel interrogatoire » si c'est fini).
function ouvrirChat() {
    fenetre.classList.remove("chat-hidden");
    btnToggle.setAttribute("aria-expanded", "true");
    (champTexte.disabled ? btnRestart : champTexte).focus();
}

// Fermer : on rend le focus à la bulle, pour ne pas perdre les personnes au clavier.
function fermerChat() {
    fenetre.classList.add("chat-hidden");
    btnToggle.setAttribute("aria-expanded", "false");
    btnToggle.focus();
}

btnToggle.addEventListener("click", () => {
    if (fenetre.classList.contains("chat-hidden")) {
        ouvrirChat();
    } else {
        fermerChat();
    }
});

btnClose.addEventListener("click", fermerChat);

// Échap ferme la discussion, sans fermer aussi la fiche objet ouverte derrière.
fenetre.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        e.stopPropagation();
        fermerChat();
    }
});

champTexte.addEventListener("paste", () => {
    aColle = true;
    if (debutFrappe === null) {
        debutFrappe = Date.now();
    }
});

champTexte.addEventListener("input", () => {
    if (champTexte.value.trim() === "") {
        debutFrappe = null;
        aColle = false;
    } else if (debutFrappe === null) {
        debutFrappe = Date.now();
    }
});

btnRestart.addEventListener("click", () => {
    historique = [];
    score = 50;
    tour = 1;
    termine = false;
    aColle = false;
    debutFrappe = null;

    zoneMessages.innerHTML = "";
    ajouterMessage(MESSAGE_ACCUEIL, "msg-bot");

    statut.textContent = "Tour 1/6 • IA: 50%";
    champTexte.disabled = false;
    btnEnvoyer.disabled = false;
    champTexte.value = "";
    champTexte.placeholder = "Réponds au détective...";
    btnRestart.classList.add("chat-hidden");
    champTexte.focus();
});

function ajouterMessage(texte, classe) {
    const div = document.createElement("div");
    div.className = classe;
    div.textContent = texte;
    zoneMessages.appendChild(div);
    zoneMessages.scrollTop = zoneMessages.scrollHeight;
}

function afficherChargement() {
    const div = document.createElement("div");
    div.className = "msg-bot typing-indicator";
    div.setAttribute("aria-hidden", "true");
    div.innerHTML = "<span></span><span></span><span></span>";
    zoneMessages.appendChild(div);
    zoneMessages.scrollTop = zoneMessages.scrollHeight;
    return div;
}

formulaire.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (termine) return;

    const message = champTexte.value.trim();
    if (message === "") return;

    const tempsEcriture = debutFrappe ? (Date.now() - debutFrappe) / 1000 : 0;
    const estColle = aColle;

    aColle = false;
    debutFrappe = null;

    ajouterMessage(message, "msg-user");
    champTexte.value = "";
    btnEnvoyer.disabled = true;

    const bulleChargement = afficherChargement();
    // Pendant l'attente, les lecteurs d'écran patientent ; ils liront la réponse quand elle arrive.
    zoneMessages.setAttribute("aria-busy", "true");

    try {
        const reponse = await fetch("/api/detective", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: message,
                historique: historique,
                score: score,
                tour: tour,
                a_colle: estColle,
                temps_ecriture: tempsEcriture
            })
        });

        const data = await reponse.json();
        bulleChargement.remove();
        zoneMessages.setAttribute("aria-busy", "false");

        // Si le bot est saturé, on affiche le message sans avancer le tour
        if (data.indisponible) {
            ajouterMessage(data.reponse, "msg-bot");
            btnEnvoyer.disabled = false;
            champTexte.focus();
            return;
        }

        historique.push({ role: "user", content: message });
        historique.push({ role: "assistant", content: data.reponse });
        score = data.score;
        termine = data.termine;

        ajouterMessage(data.reponse, "msg-bot");

        if (termine) {
            statut.textContent = "Verdict • IA: " + score + "%";
            champTexte.disabled = true;
            btnEnvoyer.disabled = true;
            champTexte.placeholder = "Interrogatoire terminé.";
            btnRestart.classList.remove("chat-hidden");
        } else {
            tour = tour + 1;
            statut.textContent = "Tour " + tour + "/6 • IA: " + score + "%";
            btnEnvoyer.disabled = false;
            champTexte.focus();
        }
    } catch (erreur) {
        bulleChargement.remove();
        zoneMessages.setAttribute("aria-busy", "false");
        ajouterMessage("Erreur de connexion au QG du détective.", "msg-bot");
        btnEnvoyer.disabled = false;
    }
});
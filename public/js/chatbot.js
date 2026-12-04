// État de la partie
let historique = [];
let score = 50;
let tour = 1;
let termine = false;

// Éléments HTML
const btnToggle = document.getElementById("chat-toggle");
const btnClose = document.getElementById("chat-close");
const fenetre = document.getElementById("chat-window");
const zoneMessages = document.getElementById("chat-messages");
const formulaire = document.getElementById("chat-form");
const champTexte = document.getElementById("chat-input");
const btnEnvoyer = document.getElementById("chat-send");
const statut = document.getElementById("chat-status");

// Ouvrir / fermer la fenêtre
btnToggle.addEventListener("click", () => {
    fenetre.classList.toggle("chat-hidden");
});

btnClose.addEventListener("click", () => {
    fenetre.classList.add("chat-hidden");
});

// Fonction pour ajouter une bulle de message dans le chat
function ajouterMessage(texte, classe) {
    const div = document.createElement("div");
    div.className = classe;
    div.textContent = texte;
    zoneMessages.appendChild(div);
    zoneMessages.scrollTop = zoneMessages.scrollHeight;
}

// Envoi du message au serveur Flask
formulaire.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (termine) return;

    const message = champTexte.value.trim();
    if (message === "") return;

    // Affiche le message du joueur et bloque le bouton pendant le chargement
    ajouterMessage(message, "msg-user");
    champTexte.value = "";
    btnEnvoyer.disabled = true;

    try {
        const reponse = await fetch("/api/detective", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: message,
                historique: historique,
                score: score,
                tour: tour
            })
        });

        const data = await reponse.json();

        // Met à jour l'historique et les stats
        historique.push({ role: "user", content: message });
        historique.push({ role: "assistant", content: data.reponse });
        score = data.score;
        termine = data.termine;

        // Affiche la réponse du détective
        ajouterMessage(data.reponse, "msg-bot");

        if (termine) {
            statut.textContent = "Verdict • IA: " + score + "%";
            champTexte.disabled = true;
            champTexte.placeholder = "Interrogatoire terminé.";
        } else {
            tour = tour + 1;
            statut.textContent = "Tour " + tour + "/6 • IA: " + score + "%";
            btnEnvoyer.disabled = false;
            champTexte.focus();
        }
    } catch (erreur) {
        ajouterMessage("Erreur de connexion au QG du détective.", "msg-bot");
        btnEnvoyer.disabled = false;
    }
});